import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadDotEnv() {
  const envPath = resolve(rootDir, ".env");
  const loaded = { ...process.env };

  if (!existsSync(envPath)) {
    return loaded;
  }

  const content = readFileSync(envPath, "utf8");

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");

    if (separatorIndex <= 0) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();

    if (!(key in loaded)) {
      loaded[key] = value;
    }
  }

  return loaded;
}

function resolveBin(name) {
  return process.platform === "win32"
    ? resolve(rootDir, "node_modules", ".bin", `${name}.cmd`)
    : resolve(rootDir, "node_modules", ".bin", name);
}

const childEnv = loadDotEnv();
const children = [];
let shuttingDown = false;
let exitCode = 0;

function terminateAll(signal = "SIGTERM") {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  for (const child of children) {
    if (!child.killed) {
      child.kill(signal);
    }
  }
}

function startProcess(label, command, args) {
  const child = spawn(command, args, {
    cwd: rootDir,
    env: childEnv,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      if (signal) {
        console.error(`[${label}] terminó por señal ${signal}.`);
      } else if ((code ?? 0) !== 0) {
        console.error(`[${label}] terminó con código ${code}.`);
      }

      exitCode = exitCode || code || 0;
      terminateAll();
    }
  });

  children.push(child);
}

process.on("SIGINT", () => terminateAll("SIGINT"));
process.on("SIGTERM", () => terminateAll("SIGTERM"));

startProcess("web", resolveBin("next"), ["dev"]);
startProcess("notifications", resolveBin("tsx"), ["src/infrastructure/workers/run-notification-worker.ts"]);

Promise.all(
  children.map(
    (child) =>
      new Promise((resolvePromise) => {
        child.on("exit", () => resolvePromise(undefined));
      }),
  ),
).then(() => {
  process.exit(exitCode);
});
