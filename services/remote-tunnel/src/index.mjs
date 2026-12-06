#!/usr/bin/env node

/**
 * Keep the SSH port forward to the remote staging Supabase alive for the
 * lifetime of the Turbo dev run. Turbo starts this service alongside the apps.
 *
 *   pnpm dev
 *   ZENTRIX_TUNNEL_HOST=root@other-host ZENTRIX_TUNNEL_PORT=54321 pnpm dev
 */
import { spawn } from "node:child_process";
import process from "node:process";

const host = process.env.ZENTRIX_TUNNEL_HOST ?? "root@hk.yuns-lab.tech";
const localPort = process.env.ZENTRIX_TUNNEL_PORT ?? "54321";
const remoteTarget = process.env.ZENTRIX_TUNNEL_TARGET ?? "127.0.0.1:8000";
const initialRestartDelayMs = 1_000;
const maxRestartDelayMs = 30_000;
const stableConnectionMs = 30_000;

let tunnel;
let restartTimer;
let restartDelayMs = initialRestartDelayMs;
let stopping = false;

function startTunnel() {
    if (stopping) return;

    const startedAt = Date.now();
    let handledExit = false;
    tunnel = spawn(
        "ssh",
        [
            "-o",
            "BatchMode=yes",
            "-o",
            "ExitOnForwardFailure=yes",
            "-o",
            "ConnectTimeout=10",
            "-o",
            "ServerAliveInterval=15",
            "-o",
            "ServerAliveCountMax=3",
            "-N",
            "-L",
            `${localPort}:${remoteTarget}`,
            host,
        ],
        { stdio: ["ignore", "inherit", "inherit"] }
    );
    console.log(`[I] Staging tunnel started | Host: ${host} | Binding localhost:${localPort} -> ${remoteTarget}`);

    const restart = (reason) => {
        if (handledExit) return;
        handledExit = true;
        tunnel = undefined;

        if (stopping) return;

        if (Date.now() - startedAt >= stableConnectionMs) {
            restartDelayMs = initialRestartDelayMs;
        }

        process.stderr.write(
            `[W] Staging tunnel ${reason}; restarting in ${restartDelayMs / 1_000}s.\n`
        );
        restartTimer = setTimeout(() => {
            restartTimer = undefined;
            startTunnel();
        }, restartDelayMs);
        restartDelayMs = Math.min(restartDelayMs * 2, maxRestartDelayMs);
    };

    tunnel.once("error", (error) => {
        process.stderr.write(`[E] Could not start the staging tunnel: ${error.message}\n`);
        restart("failed to start");
    });
    tunnel.once("exit", (code, signal) => {
        const reason = signal
            ? `was terminated by ${signal}`
            : `exited with code ${code}`;
        restart(reason);
    });
}

function stopTunnel() {
    stopping = true;
    clearTimeout(restartTimer);
    restartTimer = undefined;
    tunnel?.kill("SIGTERM");
    console.log("[I] Bye!");
}

for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, stopTunnel);
}

startTunnel();
