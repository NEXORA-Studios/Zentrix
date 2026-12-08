#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

// Resolve paths relative to the script directory
const Root = path.dirname(fileURLToPath(import.meta.url));
const UserDataRoot = path.resolve(Root, "../../temp/dev/chrome-user-data");

// Chrome executable detection
function findChrome() {
    const candidates = [];

    if (process.platform === "win32") {
        const programFiles = process.env.ProgramFiles;
        const programFilesX86 = process.env["ProgramFiles(x86)"];
        const localAppData = process.env.LOCALAPPDATA;

        if (programFiles) {
            candidates.push(path.join(programFiles, "Google/Chrome/Application/chrome.exe"));
        }

        if (programFilesX86) {
            candidates.push(path.join(programFilesX86, "Google/Chrome/Application/chrome.exe"));
        }

        if (localAppData) {
            candidates.push(path.join(localAppData, "Google/Chrome/Application/chrome.exe"));
        }
    } else if (process.platform === "darwin") {
        candidates.push(
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            path.join(os.homedir(), "Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        );
    } else {
        candidates.push(
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser"
        );
    }

    return candidates.find((candidate) => fs.existsSync(candidate));
}

const Chrome = findChrome();

if (!Chrome) {
    throw new Error("Google Chrome executable not found.");
}

// Profiles and corresponding URLs
const Instances = [
    // { Name: "site", Port: 3000 },
    { Name: "student", Port: 8401 },
    { Name: "teacher", Port: 8402 },
    { Name: "admin", Port: 8403 },
];

// Create root directory if needed
fs.mkdirSync(UserDataRoot, { recursive: true });

for (const Instance of Instances) {
    const { Name, Port } = Instance;
    const UserDataDir = path.join(UserDataRoot, Name);
    const Url = `http://localhost:${Port}`;

    fs.mkdirSync(UserDataDir, { recursive: true });

    console.log(`Launching ${Name} -> ${Url}`);

    const args = [`--user-data-dir=${UserDataDir}`, "--no-first-run", "--no-default-browser-check", "--new-window", Url];

    const child = spawn(Chrome, args, {
        detached: true,
        stdio: "ignore",
    });

    child.unref();
}

console.log("All Chrome instances launched.");

