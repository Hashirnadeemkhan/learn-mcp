// A deliberately bad version of create_note, for comparison only.
// The server does not import this file, so it is never registered or deployed.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadTool(server: McpServer): void {
  server.registerTool(
    "handle_data", // vague name: none of the words a user would say
    {
      // no description: nothing says what the tool does or when to use it
      inputSchema: z.object({
        customer: z.number().optional(), // a name can't be a number
        d: z.string().optional(), // unclear field, no limit, not required
      }),
    },
    ({ customer, d }) => ({ content: [{ type: "text", text: `ok ${customer} ${d}` }] }),
  );
}
