"""Isolated grading for hidden pytest cases.

The trusted side (this process) owns the test source and runs pytest in-process.
Test modules import a proxy module named ``solution``; every call is forwarded
over a private pipe to a child process that only has the learner's code. Test
files are unlinked after collection and before the proxy is armed, so the child
never has a readable copy. The parent also disables core dumps so the child
cannot read its memory or descriptors through /proc.

Only JSON-serialisable arguments and return values cross the boundary. This is
deliberate: pickling would execute code in the trusted process.
"""

from __future__ import annotations

import contextlib
import io
import json
import os
import select
import shutil
import subprocess
import sys
import tempfile
import time
import types
from pathlib import Path

CALL_TIMEOUT_SECONDS = 20.0
TOTAL_TIMEOUT_SECONDS = 180.0
MAX_SOURCE_BYTES = 1024 * 1024

CHILD_SERVER = r'''
import importlib.util
import json
import os
import sys

request_fd = int(sys.argv[1])
response_fd = int(sys.argv[2])
requests = os.fdopen(request_fd, "r", encoding="utf-8")
responses = os.fdopen(response_fd, "w", encoding="utf-8", buffering=1)

def send(payload):
    responses.write(json.dumps(payload) + "\n")
    responses.flush()

spec = importlib.util.spec_from_file_location("solution", "solution.py")
module = importlib.util.module_from_spec(spec)
try:
    spec.loader.exec_module(module)
except BaseException as error:
    send({"id": 0, "ok": False, "error": {"type": "ImportError", "message": f"{type(error).__name__}: {error}"}})
    sys.exit(0)
names = [
    name
    for name in dir(module)
    if not name.startswith("_") and callable(getattr(module, name, None))
]
send({"id": 0, "ok": True, "names": names})

for line in requests:
    try:
        request = json.loads(line)
        target = module
        for part in request["call"].split("."):
            target = getattr(target, part)
        result = target(*request.get("args", []), **request.get("kwargs", {}))
        try:
            send({"id": request.get("id"), "ok": True, "result": result})
        except TypeError as error:
            send({"id": request.get("id"), "ok": False, "error": {"type": "UnserializableResult", "message": str(error)}})
    except BaseException as error:
        send({"id": request.get("id"), "ok": False, "error": {"type": type(error).__name__, "message": str(error)[:2000]}})
'''

CONFTEST = r'''
import glob
import os

import hidden_bridge

def pytest_collection_finish(session):
    root = os.path.dirname(__file__)
    for path in glob.glob(os.path.join(root, "test_*.py")):
        os.unlink(path)
    hidden_bridge.arm()
'''

def prepare_test_source(code: str) -> str:
    """Accept both full pytest modules and the bare assertion snippets used by
    the course seeds. A snippet is wrapped in a test function; the learner's
    public callables are injected into scope by the caller (public path: import;
    isolated path: builtins after the child is armed)."""
    import re
    import textwrap

    if re.search(r"(?m)^\s*(?:def\s+test_|class\s+Test)", code):
        return code
    body = code.strip("\n")
    if not body:
        return "def test_case():\n    pass\n"
    return "def test_case():\n" + textwrap.indent(body, "    ") + "\n"


ERROR_TYPES = {
    "AssertionError": AssertionError,
    "AttributeError": AttributeError,
    "ImportError": ImportError,
    "IndexError": IndexError,
    "KeyError": KeyError,
    "NotImplementedError": NotImplementedError,
    "RuntimeError": RuntimeError,
    "TypeError": TypeError,
    "ValueError": ValueError,
    "ZeroDivisionError": ZeroDivisionError,
}


class HarnessError(RuntimeError):
    """A trusted-side failure that should be retried as a platform error."""


def _disable_dumpable() -> None:
    if not sys.platform.startswith("linux"):
        return
    import ctypes

    libc = ctypes.CDLL("libc.so.6", use_errno=True)
    if libc.prctl(4, 0, 0, 0, 0) != 0:  # PR_SET_DUMPABLE = 4
        raise HarnessError(f"prctl(PR_SET_DUMPABLE) failed: errno {ctypes.get_errno()}")


class Rpc:
    def __init__(self, learner_dir: Path) -> None:
        self.learner_dir = learner_dir
        self.process: subprocess.Popen[bytes] | None = None
        self.requests = None
        self.responses = None
        self.armed = False
        self.dead = False
        self.harness_error: str | None = None
        self.import_error: str | None = None
        self.public_names: list[str] = []
        self.next_id = 0
        self.deadline = time.monotonic() + TOTAL_TIMEOUT_SECONDS

    def arm(self) -> None:
        self.armed = True
        try:
            self._start()
        except RuntimeError as error:
            self.import_error = str(error)
            return
        line = self._read_line(10.0)
        if line is None:
            self.import_error = "learner module import timed out"
            self._kill()
            return
        try:
            reply = json.loads(line)
        except json.JSONDecodeError:
            self.import_error = "learner process returned invalid JSON during import"
            self._kill()
            return
        if not reply.get("ok"):
            error = reply.get("error", {})
            self.import_error = error.get("message", "learner module could not be imported")
            self._kill()
            return
        names = reply.get("names")
        self.public_names = [name for name in names if isinstance(name, str)] if isinstance(names, list) else []

    def _read_line(self, timeout: float) -> str | None:
        assert self.responses is not None
        ready, _, _ = select.select([self.responses], [], [], timeout)
        if not ready:
            return None
        line = self.responses.readline()
        return line or None

    def _start(self) -> None:
        if self.process is not None:
            return
        if self.dead:
            raise RuntimeError("learner process is no longer available")
        request_read, request_write = os.pipe()
        response_read, response_write = os.pipe()
        try:
            self.process = subprocess.Popen(
                [sys.executable, "-I", "-B", "child_server.py", str(request_read), str(response_write)],
                cwd=self.learner_dir,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                pass_fds=(request_read, response_write),
                close_fds=True,
                env={
                    "PATH": "/usr/local/bin:/usr/bin:/bin",
                    "HOME": str(self.learner_dir),
                    "PYTHONIOENCODING": "utf-8",
                    "LC_ALL": "C.UTF-8",
                    "TMPDIR": "/tmp",
                },
            )
        except OSError as error:
            self.harness_error = f"could not start learner process: {error}"
            raise RuntimeError(self.harness_error) from error
        finally:
            os.close(request_read)
            os.close(response_write)
        self.requests = os.fdopen(request_write, "w", encoding="utf-8", buffering=1)
        self.responses = os.fdopen(response_read, "r", encoding="utf-8", buffering=1)

    def _kill(self) -> None:
        self.dead = True
        for handle in (self.requests, self.responses):
            try:
                handle and handle.close()
            except OSError:
                pass
        self.requests = None
        self.responses = None
        if self.process is not None:
            self.process.terminate()
            try:
                self.process.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.process.kill()
            self.process = None

    def call(self, name: str, args: tuple, kwargs: dict) -> object:
        if not self.armed:
            raise RuntimeError("hidden tests are not armed yet")
        if self.import_error:
            raise ImportError(self.import_error)
        if time.monotonic() > self.deadline:
            self._kill()
            raise TimeoutError("hidden pytest time budget exhausted")
        try:
            json.dumps(args)
            json.dumps(kwargs)
        except TypeError as error:
            raise TypeError(f"arguments for {name} are not JSON-serialisable: {error}") from error
        self._start()
        assert self.requests is not None and self.responses is not None
        self.next_id += 1
        request_id = self.next_id
        try:
            self.requests.write(
                json.dumps({"id": request_id, "call": name, "args": list(args), "kwargs": kwargs}) + "\n"
            )
            self.requests.flush()
        except (BrokenPipeError, OSError) as error:
            self._kill()
            raise RuntimeError(f"learner process is unavailable: {error}") from error

        while True:
            ready, _, _ = select.select([self.responses], [], [], CALL_TIMEOUT_SECONDS)
            if not ready:
                self._kill()
                raise TimeoutError(f"{name} timed out")
            line = self.responses.readline()
            if not line:
                self._kill()
                raise RuntimeError("learner process exited")
            try:
                reply = json.loads(line)
            except json.JSONDecodeError as error:
                self._kill()
                raise RuntimeError("learner process returned invalid JSON") from error
            if reply.get("id") is None and reply.get("ok") is False:
                error = reply.get("error", {})
                raise ImportError(error.get("message", "learner module could not be imported"))
            if reply.get("id") != request_id:
                self._kill()
                raise RuntimeError("learner process returned a mismatched response")
            break

        if reply.get("ok"):
            return reply.get("result")
        error = reply.get("error", {})
        kind = error.get("type", "RuntimeError")
        message = error.get("message", "")
        mapped = ERROR_TYPES.get(kind, RuntimeError)
        raise mapped(f"{kind}: {message}" if mapped is RuntimeError else message)

    def close(self) -> None:
        self._kill()


class _Proxy(types.ModuleType):
    def __init__(self, rpc: Rpc) -> None:
        super().__init__("solution")
        self._rpc = rpc

    def __getattr__(self, name: str):
        if name.startswith("__"):
            raise AttributeError(name)
        return lambda *args, **kwargs: self._rpc.call(name, args, kwargs)


class _Collector:
    def __init__(self) -> None:
        self.files: dict[str, bool] = {}

    def pytest_runtest_logreport(self, report) -> None:
        filename = os.path.basename(report.nodeid.split("::", 1)[0])
        self.files[filename] = self.files.get(filename, True) and not report.failed

    def pytest_collectreport(self, report) -> None:
        if report.failed:
            filename = os.path.basename(report.nodeid.split("::", 1)[0])
            self.files[filename] = False


def evaluate_pytest_isolated(code: str, tests: list[dict]) -> list[bool]:
    if not tests:
        return []
    if len(code.encode("utf-8")) > MAX_SOURCE_BYTES:
        raise HarnessError("learner source exceeds the 1 MiB limit")
    _disable_dumpable()

    root = Path(tempfile.mkdtemp(prefix="zentrix-hidden-", dir="/tmp"))
    tests_dir = root / "tests"
    learner_dir = root / "learner"
    tests_dir.mkdir()
    learner_dir.mkdir()
    (learner_dir / "solution.py").write_text(code, encoding="utf-8")
    (learner_dir / "child_server.py").write_text(CHILD_SERVER, encoding="utf-8")
    (tests_dir / "conftest.py").write_text(CONFTEST, encoding="utf-8")
    for index, test in enumerate(tests, start=1):
        source = test.get("code")
        if not isinstance(source, str):
            raise HarnessError("pytest test case is missing code")
        (tests_dir / f"test_case_{index}.py").write_text(prepare_test_source(source), encoding="utf-8")

    rpc = Rpc(learner_dir)
    proxy = _Proxy(rpc)
    bridge = types.ModuleType("hidden_bridge")
    import builtins

    injected: dict[str, object] = {}
    missing = object()

    def arm() -> None:
        rpc.arm()
        for name in rpc.public_names:
            if name not in injected:
                injected[name] = getattr(builtins, name, missing)
            setattr(builtins, name, getattr(proxy, name))

    bridge.arm = arm
    collector = _Collector()
    old_dont_write_bytecode = sys.dont_write_bytecode
    sys.modules["solution"] = proxy
    sys.modules["hidden_bridge"] = bridge
    sys.path.insert(0, str(tests_dir))
    sys.dont_write_bytecode = True
    output = io.StringIO()
    exit_code = 1
    try:
        import pytest  # noqa: F401  (imported here so failures are HarnessError)

        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            try:
                exit_code = pytest.main(
                    [
                        str(tests_dir),
                        "-q",
                        "-p",
                        "no:cacheprovider",
                        "--tb=short",
                        "--disable-warnings",
                        "-o",
                        "addopts=",
                    ],
                    plugins=[collector],
                )
            except SystemExit as error:
                exit_code = int(error.code) if isinstance(error.code, int) else 2
    except HarnessError:
        raise
    except Exception as error:
        raise HarnessError(f"hidden pytest harness failed: {type(error).__name__}: {error}") from error
    finally:
        rpc.close()
        for name, previous in injected.items():
            if previous is missing:
                delattr(builtins, name)
            else:
                setattr(builtins, name, previous)
        sys.path.remove(str(tests_dir))
        sys.modules.pop("solution", None)
        sys.modules.pop("hidden_bridge", None)
        sys.dont_write_bytecode = old_dont_write_bytecode
        shutil.rmtree(root, ignore_errors=True)

    if rpc.harness_error:
        raise HarnessError(rpc.harness_error)
    if exit_code in (3, 4):
        raise HarnessError(f"pytest exited with code {exit_code}")
    if rpc.import_error:
        return [False for _ in tests]
    return [collector.files.get(f"test_case_{index}.py", False) for index in range(1, len(tests) + 1)]
