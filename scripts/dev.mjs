import { existsSync } from "node:fs";
import { fork } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { startApi } from "../backend/src/http.mjs";

const args = process.argv.slice(2);
const modeIndex = args.findIndex((arg) => arg === "--mode" || arg === "-m");
const mode =
  args.find((arg) => arg.startsWith("--mode="))?.slice("--mode=".length) ??
  (modeIndex >= 0 ? args[modeIndex + 1] : undefined);
const mock = mode === "contact-mock";
const live = mode === "contact-live";
if (mock && live) throw new Error("Choose one contact mode");
if (live) {
  for (const file of ["../.env", "../backend/.env"]) {
    const path = fileURLToPath(new URL(file, import.meta.url));
    if (existsSync(path)) loadEnvFile(path);
  }
  process.env.CONTACT_MODE = "resend";
  const missing = ["RESEND_API_KEY", "CONTACT_FROM", "CONTACT_TO"].filter(
    (name) => !process.env[name],
  );
  if (missing.length) {
    console.error("contact-live needs in .env: " + missing.join(", "));
    process.exit(1);
  }
}
const frontend = new URL("../frontend/", import.meta.url);
const resolve = createRequire(new URL("package.json", frontend)).resolve;
const vite = join(dirname(resolve("vite/package.json")), "bin", "vite.js");
// Reserve an unused loopback port before Vite starts. Only this port is
// needed by the proxy. The browser always posts to the relative API URL.
const api = await startApi({ port: 0, mock, live });
const port = api.address().port;
console.log(
  "Contact API (" +
    (mock ? "memory mock" : live ? "live" : "disabled") +
    ") on http://127.0.0.1:" +
    port,
);
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !/^(CONTACT_|RESEND_|PUBLIC_ORIGIN$)/i.test(key),
  ),
);
const web = fork(vite, args, {
  cwd: frontend,
  env: { ...env, PORTFOLIO_API_PORT: String(port) },
  stdio: "inherit",
});
function stop() {
  api.close();
  if (web.exitCode === null && !web.killed) web.kill();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);
web.on("exit", (code) => {
  api.close();
  process.exitCode = code ?? 0;
});
