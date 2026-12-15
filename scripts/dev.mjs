import { fork } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { startApi } from "../backend/src/http.mjs";

const args = process.argv.slice(2);
const mock = args.some(
  (arg, i) =>
    arg === "--mode=contact-mock" ||
    ((arg === "--mode" || arg === "-m") && args[i + 1] === "contact-mock"),
);
const frontend = new URL("../frontend/", import.meta.url);
const resolve = createRequire(new URL("package.json", frontend)).resolve;
const vite = join(dirname(resolve("vite/package.json")), "bin", "vite.js");
// Reserve an unused loopback port before Vite starts. Only this port is
// needed by the proxy. The browser always posts to the relative API URL.
const api = await startApi({ port: 0, mock });
const port = api.address().port;
console.log(
  "Contact API (" +
    (mock ? "memory mock" : "disabled") +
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
