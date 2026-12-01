#!/usr/bin/env node

/**
 * Run the workspace dev servers against the remote staging Supabase.
 *
 * The staging host is SNI-filtered on some networks and Node's server-side
 * fetch ignores HTTPS_PROXY unless `--use-env-proxy` is honoured, so instead of
 * proxying we forward the remote API gateway to 127.0.0.1:54321 over SSH. The
 * app environments point at that local port, so server and browser both reach
 * Supabase through the tunnel.
 *
 *   pnpm dev:remote
 *   ZENTRIX_TUNNEL_HOST=root@other-host ZENTRIX_TUNNEL_PORT=54321 pnpm dev:remote
 */
import { spawn } from "node:child_process";
import process from "node:process";

const host = process.env.ZENTRIX_TUNNEL_HOST ?? "root@hk.yuns-lab.tech";
const localPort = process.env.ZENTRIX_TUNNEL_PORT ?? "54321";
const remoteTarget = process.env.ZENTRIX_TUNNEL_TARGET ?? "127.0.0.1:8000";

const tunnel = spawn(
    "ssh",
    [
        "-o",
        "BatchMode=yes",
        "-o",
        "ExitOnForwardFailure=yes",
        "-N",
        "-L",
        `${localPort}:${remoteTarget}`,
        host,
    ],
    { stdio: ["ignore", "inherit", "inherit"] }
);

tunnel.on("error", (error) => {
    process.stderr.write(`Could not start the staging tunnel: ${error.message}\n`);
    process.exit(1);
});
tunnel.on("exit", (code) => {
    if (code !== 0) process.stderr.write(`Staging tunnel exited with code ${code}\n`);
});

const child = spawn("pnpm", ["exec", "turbo", "dev"], {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env },
});

const shutdown = () => {
    child.kill();
    tunnel.kill();
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

child.on("exit", (code) => {
    tunnel.kill();
    process.exitCode = code ?? 1;
});
