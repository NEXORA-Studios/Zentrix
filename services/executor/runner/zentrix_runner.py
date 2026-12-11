#!/usr/bin/env python3
"""ZENTRIX sandbox runner.

Reads one JSON job from stdin, executes the notebook, and writes exactly one
JSON document to stdout. Learner output never reaches stdout directly: child
processes are piped and truncated, so the response cannot be forged or flooded.

Job (test):
    {"kind": "test", "snapshot": {"cells": [...]},
     "test_config": {"mode": "io" | "pytest", "tests": [...]}}

Job (run):
    {"kind": "run", "snapshot": {"cells": [...]}, "cell_index": <int|null>}

Result (test):
    {"status": "passed" | "failed", "score": 0..100,
     "public_result": {"public_tests": [{"name": str, "passed": bool}]}}

Result (run):
    {"status": "ok" | "failed", "outputs": [{"stdout": str, "stderr": str, "failed": bool}]}

Only public test names and pass/fail flags are returned. Hidden test inputs,
expected output and pytest source are never serialised into the result.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
import time
import traceback

from zentrix_hidden_pytest import HarnessError, evaluate_pytest_isolated, prepare_test_source

MAX_TESTS = 100
MAX_OUTPUT_BYTES = 64 * 1024
TOTAL_BUDGET_SECONDS = 240.0
PER_TEST_TIMEOUT_SECONDS = 20.0
MAX_SOURCE_BYTES = 1024 * 1024

started_at = time.monotonic()


def remaining_budget() -> float:
    return TOTAL_BUDGET_SECONDS - (time.monotonic() - started_at)


def fail(message: str) -> dict:
    return {"status": "failed", "score": 0, "public_result": {"public_tests": []}, "error": message}


def cell_source(cell: dict) -> str:
    source = cell.get("source", "")
    if isinstance(source, str):
        return source
    if isinstance(source, list):
        return "".join(part for part in source if isinstance(part, str))
    return ""


def notebook_code(snapshot: dict) -> str:
    cells = snapshot.get("cells")
    if not isinstance(cells, list):
        raise ValueError("snapshot.cells must be an array")
    chunks = [cell_source(cell) for cell in cells if isinstance(cell, dict) and cell.get("cell_type") == "code"]
    code = "\n\n".join(chunk for chunk in chunks if chunk.strip())
    if len(code.encode("utf-8")) > MAX_SOURCE_BYTES:
        raise ValueError("notebook source exceeds the 1 MiB limit")
    return code


def run_child(argv: list[str], *, stdin_text: str = "", cwd: str, timeout: float) -> tuple[int, str, str, bool]:
    """Run a child process, capture bounded output, and never leak it to stdout."""
    try:
        completed = subprocess.run(
            argv,
            input=stdin_text.encode("utf-8"),
            cwd=cwd,
            env={
                "PATH": "/usr/local/bin:/usr/bin:/bin",
                "HOME": cwd,
                "PYTHONDONTWRITEBYTECODE": "1",
                "PYTHONNOUSERSITE": "1",
                "PYTHONIOENCODING": "utf-8",
                "PYTHONPATH": cwd,
                "TMPDIR": "/tmp",
                "LC_ALL": "C.UTF-8",
            },
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=max(1.0, timeout),
            check=False,
        )
        return (
            completed.returncode,
            completed.stdout[:MAX_OUTPUT_BYTES].decode("utf-8", "replace"),
            completed.stderr[:MAX_OUTPUT_BYTES].decode("utf-8", "replace"),
            False,
        )
    except subprocess.TimeoutExpired as exc:
        return (
            -1,
            (exc.stdout or b"")[:MAX_OUTPUT_BYTES].decode("utf-8", "replace"),
            (exc.stderr or b"")[:MAX_OUTPUT_BYTES].decode("utf-8", "replace"),
            True,
        )


def normalize_output(value: str) -> str:
    return value.replace("\r\n", "\n").strip()


def public_name(index: int) -> str:
    return f"Test {index + 1}"


def evaluate_io(code: str, tests: list[dict]) -> list[bool]:
    results: list[bool] = []
    with tempfile.TemporaryDirectory(dir="/tmp") as workdir:
        script = os.path.join(workdir, "solution.py")
        with open(script, "w", encoding="utf-8") as handle:
            handle.write(code)
        for test in tests:
            expected = test.get("expectedOutput")
            provided = test.get("input")
            if not isinstance(expected, str) or not isinstance(provided, str):
                raise ValueError("io test is missing input or expectedOutput")
            budget = min(PER_TEST_TIMEOUT_SECONDS, remaining_budget())
            if budget <= 0:
                results.append(False)
                continue
            stdin_text = provided if provided.endswith("\n") else provided + "\n"
            returncode, stdout, _, timed_out = run_child(
                [sys.executable, "-I", script], stdin_text=stdin_text, cwd=workdir, timeout=budget
            )
            results.append(not timed_out and returncode == 0 and normalize_output(stdout) == normalize_output(expected))
    return results


def evaluate_pytest(code: str, tests: list[dict]) -> list[bool]:
    results: list[bool] = []
    with tempfile.TemporaryDirectory(dir="/tmp") as workdir:
        with open(os.path.join(workdir, "solution.py"), "w", encoding="utf-8") as handle:
            handle.write(code)
        tests_dir = os.path.join(workdir, "tests")
        os.makedirs(tests_dir, exist_ok=True)
        for index, test in enumerate(tests):
            test_code = test.get("code")
            if not isinstance(test_code, str):
                raise ValueError("pytest test is missing code")
            budget = min(PER_TEST_TIMEOUT_SECONDS, remaining_budget())
            if budget <= 0:
                results.append(False)
                continue
            path = os.path.join(tests_dir, f"test_case_{index + 1}.py")
            with open(path, "w", encoding="utf-8") as handle:
                handle.write("from solution import *\n\n" + prepare_test_source(test_code))
            returncode, _, _, timed_out = run_child(
                [sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", path],
                cwd=workdir,
                timeout=budget,
            )
            results.append(not timed_out and returncode == 0)
    return results


def handle_test(payload: dict) -> dict:
    snapshot = payload.get("snapshot")
    config = payload.get("test_config")
    if not isinstance(snapshot, dict) or not isinstance(config, dict):
        return fail("snapshot and test_config are required")

    mode = config.get("mode")
    tests = config.get("tests")
    if mode not in ("io", "pytest"):
        return fail("unsupported test mode")
    if not isinstance(tests, list) or not 1 <= len(tests) <= MAX_TESTS:
        return fail("test_config.tests must contain 1-100 cases")

    points: list[float] = []
    for test in tests:
        if not isinstance(test, dict):
            return fail("test case must be an object")
        value = test.get("points")
        if not isinstance(value, (int, float)) or isinstance(value, bool) or value <= 0:
            return fail("test case points must be positive")
        points.append(float(value))

    code = notebook_code(snapshot)
    if mode == "io":
        outcomes = evaluate_io(code, tests)
    elif any(test.get("visibility") == "hidden" for test in tests):
        outcomes = evaluate_pytest_isolated(code, tests)
    else:
        outcomes = evaluate_pytest(code, tests)

    earned = sum(point for point, ok in zip(points, outcomes) if ok)
    total = sum(points)
    score = round(earned / total * 100, 2) if total > 0 else 0.0
    public_tests = [
        {"name": public_name(index), "passed": bool(ok)}
        for index, (test, ok) in enumerate(zip(tests, outcomes))
        if test.get("visibility") == "public"
    ]
    return {
        "status": "passed" if all(outcomes) else "failed",
        "score": score,
        "public_result": {"public_tests": public_tests[:MAX_TESTS]},
    }


def handle_run(payload: dict) -> dict:
    snapshot = payload.get("snapshot")
    if not isinstance(snapshot, dict):
        return {"status": "failed", "outputs": []}
    cells = snapshot.get("cells")
    if not isinstance(cells, list):
        return {"status": "failed", "outputs": []}
    cell_index = payload.get("cell_index")
    targets = [
        (index, cell)
        for index, cell in enumerate(cells)
        if isinstance(cell, dict) and cell.get("cell_type") == "code" and (cell_index is None or index == cell_index)
    ]
    outputs = []
    failed = False
    with tempfile.TemporaryDirectory(dir="/tmp") as workdir:
        for index, cell in targets:
            budget = min(PER_TEST_TIMEOUT_SECONDS, remaining_budget())
            if budget <= 0:
                outputs.append({"index": index, "stdout": "", "stderr": "execution budget exhausted", "failed": True})
                failed = True
                continue
            returncode, stdout, stderr, timed_out = run_child(
                [sys.executable, "-I", "-c", cell_source(cell)], cwd=workdir, timeout=budget
            )
            if timed_out:
                stderr = f"{stderr}\nexecution timed out"
            outputs.append(
                {"index": index, "stdout": stdout, "stderr": stderr, "failed": bool(timed_out or returncode != 0)}
            )
            failed = failed or timed_out or returncode != 0
    return {"status": "failed" if failed else "ok", "outputs": outputs}


def main() -> int:
    kind = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        payload = json.load(sys.stdin)
    except Exception:
        payload = None
    if not isinstance(payload, dict):
        json.dump(fail("invalid job payload"), sys.stdout)
        return 1

    hard_failure = False
    try:
        result = handle_test(payload) if kind == "test" else handle_run(payload)
    except HarnessError as exc:
        detail = re.sub(r"\s+", " ", f"{type(exc).__name__}: {exc}")[:200]
        result = fail(detail) if kind == "test" else {"status": "failed", "outputs": []}
        hard_failure = True
        traceback.print_exc(file=sys.stderr)
    except Exception as exc:  # never surface a traceback to the caller
        detail = re.sub(r"\s+", " ", f"{type(exc).__name__}: {exc}")[:200]
        if kind == "test":
            result = fail(detail)
        else:
            result = {"status": "failed", "outputs": []}
        traceback.print_exc(file=sys.stderr)

    json.dump(result, sys.stdout, ensure_ascii=False, separators=(",", ":"))
    if kind == "test":
        return 1 if hard_failure else 0
    return 0 if result.get("status") == "ok" else 1


if __name__ == "__main__":
    raise SystemExit(main())
