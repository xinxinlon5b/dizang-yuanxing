import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Dizang offering-first practice flow", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>地藏愿行｜沉浸式地藏法门修学<\/title>/i);
  assert.match(html, /四事供养/);
  assert.match(html, /地藏菩萨相/);
  assert.match(html, /供养已毕 · 前往诵经/);
  assert.match(html, /全身/);
  assert.match(html, /经藏/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});
