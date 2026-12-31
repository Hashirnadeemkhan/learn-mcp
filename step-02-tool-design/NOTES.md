Live MCP URL: https://learn-mcp-step-02.khashir657.workers.dev/mcp

# Step 02: Designing good tools

A notes server for sales reps, with four tools. Notes are stored in Workers KV (`NOTES`), never in the Worker's memory.

| Tool | Inputs | Annotations |
| --- | --- | --- |
| `list_notes` | `limit` (1 to 50, default 20), `cursor` | read-only |
| `get_note` | `id` | read-only |
| `create_note` | `customer` (required, 100), `description` (required, 500), `location` (optional, 100) | not destructive |
| `delete_note` | `id` | destructive |

Each tool returns a short text and structured content. Errors say what to do next: for a wrong `id`, call `list_notes` and find the note by customer name and description.

`TOOL-COMPARISON.md` compares `create_note` with a deliberately bad tool (`src/bad-tool.ts`), which the server does not load.

## Run, test and deploy

```bash
npm install
npm run typecheck
npm test
npm run deploy
```

## Client status

- Claude (claude.ai): five requests, none naming a tool, all handled correctly (`claude.png`). It used `create_note`, `list_notes` and `delete_note`, and answered the question about one note from the chat's context without calling `get_note`.
- ChatGPT: not tested for this step.

## Known limits

- There is no sign-in: anyone with the URL can read and delete notes, so it holds made-up data only.
- `allowedOriginHostnames` is `"*"`, so any website can call this server from a browser.

## Reflection

- What I learned: I learned about MCP tool annotations: what their values are and how they are used.
- What was hard and how I got past it: It was hard to understand the terms KV and Worker: what they are, and where and why they are used. I understood them once I looked at the data flow.
- What I will learn next on my own: I will learn and improve at reading and writing the code that you are writing by yourself.
