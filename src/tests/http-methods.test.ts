import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createVercelHandler } from "../vercel-handler.js";
import { isMcpTransportMethod } from "../http-methods.js";

test("only POST reaches the MCP transport", () => {
  assert.equal(isMcpTransportMethod("POST"), true);
  assert.equal(isMcpTransportMethod("post"), true);
  for (const method of ["GET", "DELETE", "PUT", "PATCH", "HEAD", undefined]) {
    assert.equal(isMcpTransportMethod(method), false, String(method));
  }
});

test("the official SDK client works against the 405 on GET and DELETE", async () => {
  const handler = createVercelHandler();
  const app = express();
  app.use(express.json());
  app.all("/mcp", (req, res) =>
    handler(
      req as unknown as VercelRequest,
      res as unknown as VercelResponse,
    ),
  );

  const httpServer = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => httpServer.once("listening", resolve));
  const { port } = httpServer.address() as AddressInfo;
  const url = new URL(`http://127.0.0.1:${port}/mcp`);

  try {
    // Le flux GET doit être refusé tout de suite, sans rester ouvert.
    const started = Date.now();
    const getResponse = await fetch(url, {
      headers: { Accept: "text/event-stream" },
    });
    await getResponse.body?.cancel();
    assert.equal(getResponse.status, 405);
    assert.equal(getResponse.headers.get("allow"), "POST, OPTIONS");
    assert.ok(Date.now() - started < 5_000);

    const errors: unknown[] = [];
    const transport = new StreamableHTTPClientTransport(url);
    const client = new Client({ name: "test-client", version: "1.0.0" });
    client.onerror = (error) => errors.push(error);

    // connect() envoie initialize puis ouvre le flux GET, qui reçoit 405.
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.ok(tools.length > 0);

    // La fin de session par DELETE reçoit 405, ce que le SDK accepte.
    await transport.terminateSession();
    await client.close();

    assert.deepEqual(errors, []);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
});
