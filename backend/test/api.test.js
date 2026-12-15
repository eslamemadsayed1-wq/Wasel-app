import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

test("Wasel API integration", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "wasel-api-"));
  const port = 41000 + (process.pid % 10000);
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["src/server.js"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      HOST: "127.0.0.1",
      JWT_SECRET: "integration-test-secret-only",
      DATABASE_FILE: path.join(dir, "test.sqlite"),
      NODE_ENV: "test"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let logs = "";
  child.stdout.on("data", chunk => { logs += chunk.toString(); });
  child.stderr.on("data", chunk => { logs += chunk.toString(); });

  async function waitForServer() {
    for (let i = 0; i < 60; i++) {
      if (child.exitCode !== null) throw new Error(`API exited early: ${logs}`);
      try {
        const response = await fetch(`${base}/api/health`);
        if (response.ok) return;
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error(`API did not become ready: ${logs}`);
  }

  try {
    await waitForServer();
    await t.test("health endpoint responds", async () => {
      const response = await fetch(`${base}/api/health`);
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.ok, true);
    });

    let token;
    await t.test("registers a customer and rejects invalid phone", async () => {
      const bad = await fetch(`${base}/api/auth/register`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "عميل اختبار", phone: "123", password: "password123" })
      });
      assert.equal(bad.status, 400);
      const response = await fetch(`${base}/api/auth/register`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "عميل اختبار", phone: "01012345678", password: "password123" })
      });
      const body = await response.json();
      assert.equal(response.status, 201);
      assert.equal(body.user.role, "customer");
      assert.ok(body.token);
      token = body.token;
    });

    await t.test("lists seeded stores and products", async () => {
      const storesResponse = await fetch(`${base}/api/stores`);
      const storesBody = await storesResponse.json();
      assert.equal(storesResponse.status, 200);
      assert.ok(storesBody.stores.length > 0);
      const productsResponse = await fetch(`${base}/api/stores/${storesBody.stores[0].id}/products`);
      const productsBody = await productsResponse.json();
      assert.equal(productsResponse.status, 200);
      assert.ok(productsBody.products.length > 0);
    });

    let orderId;
    await t.test("creates order using server-side prices", async () => {
      const stores = await (await fetch(`${base}/api/stores`)).json();
      const products = await (await fetch(`${base}/api/stores/${stores.stores[0].id}/products`)).json();
      const response = await fetch(`${base}/api/orders`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({
          storeId: stores.stores[0].id,
          address: "القاهرة - مدينة نصر - شارع الاختبار",
          items: [{ productId: products.products[0].id, quantity: 2 }]
        })
      });
      const body = await response.json();
      assert.equal(response.status, 201);
      assert.equal(body.order.status, "pending");
      assert.ok(body.order.total > 0);
      orderId = body.order.id;
    });

    await t.test("customer cannot access admin courier directory", async () => {
      const response = await fetch(`${base}/api/admin/couriers`, {
        headers: { authorization: `Bearer ${token}` }
      });
      assert.equal(response.status, 403);
    });

    await t.test("customer can view own order but cannot change its status", async () => {
      const headers = { authorization: `Bearer ${token}` };
      const view = await fetch(`${base}/api/orders/${orderId}`, { headers });
      assert.equal(view.status, 200);
      const change = await fetch(`${base}/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ status: "accepted" })
      });
      assert.equal(change.status, 403);
    });
  } finally {
    child.kill("SIGTERM");
    await new Promise(resolve => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", resolve);
      setTimeout(resolve, 2000);
    });
    await rm(dir, { recursive: true, force: true });
  }
});
