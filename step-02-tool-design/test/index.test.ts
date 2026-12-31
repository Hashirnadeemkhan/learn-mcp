import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

const VERSION = "2026-07-28";

interface ToolResult {
  isError?: boolean;
  content: { text: string }[];
  structuredContent?: unknown;
}

// Send one tools/call request to the Worker, the way an MCP client would.
async function call(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": VERSION,
      "mcp-method": "tools/call",
      "mcp-name": name,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name,
        arguments: args,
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
  const message = JSON.parse(json) as { result?: ToolResult };
  if (!message.result) throw new Error(body);
  return message.result;
}

const data = <T>(result: ToolResult) => result.structuredContent as T;

it("creates, reads, lists and deletes a note", async () => {
  const first = data<{ id: string }>(
    await call("create_note", { customer: "Karachi Foods", description: "Wants a price list" }),
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  const second = data<{ id: string }>(
    await call("create_note", { customer: "City Mart", description: "Late delivery" }),
  );

  expect(data(await call("get_note", { id: first.id }))).toMatchObject({ customer: "Karachi Foods" });

  const listed = data<{ notes: { id: string }[] }>(await call("list_notes", {}));
  expect(listed.notes.map((note) => note.id)).toEqual([second.id, first.id]);

  await call("delete_note", { id: first.id });
  expect((await call("get_note", { id: first.id })).isError).toBe(true);
  expect((await call("delete_note", { id: first.id })).isError).toBe(true);
}, 30_000); // the first run also has to load the Worker

it("says how to fix bad input", async () => {
  const long = await call("create_note", { customer: "Ali", description: "x".repeat(501) });
  expect(long.isError).toBe(true);
  expect(long.content[0]!.text).toContain("Shorten it");

  const empty = await call("create_note", { customer: " ", description: "Late delivery" });
  expect(empty.content[0]!.text).toContain("which customer");

  const missing = await call("get_note", { id: "abc" });
  expect(missing.isError).toBe(true);
  expect(missing.content[0]!.text).toContain("Call list_notes");

  console.log([long, empty, missing].map((result) => result.content[0]!.text).join("\n"));
});
