import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { provisionStaff } from "../lib/assistance/store.ts";

const password = process.env.CIVITOWN_QA_STAFF_PASSWORD;
if (!password)
  throw new Error("Start the isolated test server through Playwright.");

const directory = await mkdtemp(join(tmpdir(), "civitown-e2e-"));
process.env.CIVITOWN_DB_PATH = join(directory, "assistance.sqlite");
let server;
function stop() {
  server?.kill("SIGTERM");
}

try {
  await provisionStaff("petugas-qa", password, "Petugas Pengujian");
  const env = { ...process.env };
  delete env.CIVITOWN_QA_STAFF_PASSWORD;
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3187",
    ],
    { env, stdio: "inherit" },
  );
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  const [code] = await once(server, "exit");
  process.exitCode = code ?? 0;
} finally {
  process.removeListener("SIGTERM", stop);
  process.removeListener("SIGINT", stop);
  await rm(directory, { recursive: true, force: true });
}
