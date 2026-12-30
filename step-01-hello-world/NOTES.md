Live MCP URL: https://learn-mcp-step-01.khashir657.workers.dev/mcp

# Step 01: Hello world

A remote MCP server on Cloudflare Workers with two read-only tools:

- `greet`: takes a required `name` (up to 100 characters; letters of any language, spaces, hyphens and apostrophes) and returns a greeting.
- `get_time`: takes an optional IANA `timezone` (default UTC). A wrong one returns an error that shows the right format.

## Run

```bash
npm install
npm run dev        # http://localhost:5173/mcp
```

To try the tools, run `npx @modelcontextprotocol/inspector`, choose Streamable HTTP and enter the URL above.

## Test

```bash
npm test
npm run typecheck
```

The test sends 20 concurrent `greet` calls and checks that each reply has its own name. It does **not** detect a shared `McpServer`: it still passed when Claude tried one temporarily.

## Deploy

```bash
npx cf auth login  # once; approve in the browser
npm run deploy
```

On Windows, if `cf` fails with `spawn cmd.exe ENOENT`, `C:\Windows\System32` is missing from `PATH`.

## Client status

- Claude (claude.ai): works, see `claude.png`.
- ChatGPT: not working yet. The form says "Some app settings were rejected", although the server's logs show ChatGPT's `server/discover` and `tools/list` requests returning 200.

## Known limit

`allowedOriginHostnames` is `"*"`, so any website can call this server from a browser. This is only acceptable while there is no private data.

## Reflection

- What I learned: I learned the workflow of MCP: what happens when the MCP server is running and its tools are called.
- What was hard and how I got past it: The hard part was understanding how the tool and the MCP server manage it when, for example, 20 users come together and call the same tool. I tested it from all sides and then understood the workflow.
- What I will learn next on my own: I will learn about the different MCP logs from the MCP Inspector.
