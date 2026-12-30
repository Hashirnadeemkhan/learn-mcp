import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

const VERSION = "2026-07-28";

// Send one tools/call request to the Worker, the way an MCP client would.
async function greet(name: string, id: number): Promise<string> {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": VERSION,
      "mcp-method": "tools/call",
      "mcp-name": "greet",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: {
        name: "greet",
        arguments: { name },
        _meta: {
          "io.modelcontextprotocol/protocolVersion": VERSION,
          "io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  // The reply is plain JSON or a one-message event stream.
  const body = await response.text();
  const json = body.startsWith("{") ? body : (/^data: (.*)$/m.exec(body)?.[1] ?? body);
  const message = JSON.parse(json) as {
    id: number;
    result?: { structuredContent?: { greeting?: string } };
  };
  expect(message.id, body).toBe(id);
  return message.result?.structuredContent?.greeting ?? body;
}

it("gives each of 20 concurrent calls its own name", async () => {
  const names = [
    "Ali", "Sara", "Ahmed", "Fatima", "Bilal", "Ayesha", "Hamza", "Zainab", "Omar", "Maryam",
    "Usman", "Hira", "Danish", "Noor", "Faisal", "Sana", "Kamran", "Iqra", "Taha", "Mahnoor",
  ];
  const greetings = await Promise.all(names.map((name, i) => greet(name, i + 1)));
  expect(greetings).toEqual(names.map((name) => `Hello, ${name}!`));
}, 30_000); // the first run also has to load the Worker
