import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// Letters from any language (with their accent marks), spaces, hyphens and
// apostrophes, so real names like "O'Brien", "Mary-Jane" or "علی" pass.
// The lookahead rejects input with no letter at all, such as "---".
const NAME_PATTERN = /^(?=.*\p{L})[\p{L}\p{M} '’-]+$/u;

const greetInput = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(NAME_PATTERN, "Use only letters, spaces, hyphens and apostrophes, e.g. 'Mary-Jane'.")
    .describe("The person's name, e.g. 'Ali Khan'."),
});

const getTimeInput = z.object({
  timezone: z
    .string()
    .max(64)
    .optional()
    .describe("IANA time zone as Area/City, e.g. 'Asia/Karachi'. Defaults to UTC."),
});

// Both tools only read, and reach nothing outside the Worker.
const readOnly = { readOnlyHint: true, openWorldHint: false };

// Called for every request, so no request ever sees another one's server.
function createServer(): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-01", version: "0.1.0" });

  server.registerTool(
    "greet",
    {
      description: "Greet a person by name. Use when asked to greet or welcome someone.",
      inputSchema: greetInput,
      outputSchema: z.object({ greeting: z.string() }),
      annotations: readOnly,
    },
    ({ name }) => {
      // Spread by code point, so a letter outside the basic range isn't cut in half.
      const [first = "", ...rest] = name;
      const greeting = `Hello, ${first.toLocaleUpperCase()}${rest.join("")}!`;
      return {
        content: [{ type: "text", text: greeting }],
        structuredContent: { greeting },
      };
    },
  );

  server.registerTool(
    "get_time",
    {
      description: "Get the current date and time, optionally in a given time zone.",
      inputSchema: getTimeInput,
      outputSchema: z.object({ timezone: z.string(), time: z.string() }),
      annotations: readOnly,
    },
    ({ timezone = "UTC" }) => {
      let time: string;
      try {
        time = new Intl.DateTimeFormat("en-GB", {
          timeZone: timezone,
          dateStyle: "full",
          timeStyle: "long",
        }).format(new Date());
      } catch {
        // Say what a valid value looks like, so the model can fix it and retry.
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Unknown time zone "${timezone}". Use an IANA name in Area/City form, e.g. "Asia/Karachi" or "Europe/London".`,
            },
          ],
        };
      }
      return {
        content: [{ type: "text", text: `${time} (${timezone})` }],
        structuredContent: { timezone, time },
      };
    },
  );

  return server;
}

// The handler holds no request data, so it is safe to create once.
// "*" lets any website call this server from a browser, so ChatGPT can connect.
// Only acceptable while there is no private data: narrow it before adding any.
const handler = createMcpHandler(createServer, { route: "/mcp", allowedOriginHostnames: "*" });

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler;
