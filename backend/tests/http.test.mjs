import { test } from "node:test";
import assert from "node:assert/strict";
import { startApi } from "../src/http.mjs";

async function open(t, mock = false) {
  const api = await startApi({ port: 0, mock });
  t.after(() => api.close());
  return "http://127.0.0.1:" + api.address().port;
}
function submit(origin, from = origin, mode = "mock") {
  return fetch(origin + "/api/contact", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-contact-mode": mode,
      origin: from,
    },
    body: JSON.stringify({ message: "Integration test" }),
  });
}
test("development is disabled unless mock is explicitly requested", async (t) => {
  const origin = await open(t);
  assert.deepEqual(await (await fetch(origin + "/api/contact")).json(), {
    status: "disabled",
  });
  assert.equal((await submit(origin)).status, 503);
  assert.equal((await fetch(origin + "/vi")).status, 404);
});
test("same-origin API accepts memory delivery only, rejects foreign origins and live mode", async (t) => {
  const origin = await open(t, true);
  assert.deepEqual(await (await fetch(origin + "/api/contact")).json(), {
    status: "mock",
  });
  assert.equal((await submit(origin, "https://different.example")).status, 403);
  assert.equal((await submit(origin, origin, "live")).status, 503);
  const accepted = await submit(origin);
  assert.equal(accepted.status, 202);
  assert.deepEqual(await accepted.json(), { status: "mocked" });
});
