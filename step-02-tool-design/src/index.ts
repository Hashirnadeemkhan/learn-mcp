import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { z } from "zod";

// Notes live in Workers KV, never in a variable: Cloudflare can run many copies
// of this Worker and stop any of them, so memory is not shared and not kept.
const PREFIX = "note:";

// One shape for a note, used for the TypeScript type and every output schema.
const noteSchema = z.object({
  id: z.string(),
  customer: z.string(),
  location: z.string().optional(),
  description: z.string(),
  createdAt: z.string(),
});
type Note = z.infer<typeof noteSchema>;

const noteId = z
  .string()
  .max(50)
  .regex(/^[0-9a-f-]+$/, "Use an id exactly as list_notes returns it.")
  .describe("The note's id, exactly as list_notes returns it.");

const listNotesInput = z.object({
  limit: z.number().int().min(1).max(50).default(20).describe("How many notes to return."),
  cursor: z
    .string()
    .max(1024)
    .optional()
    .describe("nextCursor from an earlier list_notes call, to get older notes."),
});

const getNoteInput = z.object({ id: noteId });

const createNoteInput = z.object({
  customer: z
    .string()
    .trim()
    .min(1, "customer is empty. Ask the user which customer the note is about.")
    .max(100, "customer is over 100 characters. Send only the customer's name.")
    .describe("The customer the note is about, e.g. 'Karachi Foods'."),
  description: z
    .string()
    .trim()
    .min(1, "description is empty. Ask the user what the note should say.")
    .max(500, "description is over 500 characters. Shorten it and keep the key facts.")
    .describe("What happened or what the customer needs, e.g. 'Wants a price list on Friday'."),
  location: z
    .string()
    .trim()
    .max(100, "location is over 100 characters. Send only the area or city.")
    .optional()
    .describe("Where the customer is. Leave out if the user did not say."),
});

const deleteNoteInput = z.object({ id: noteId });

// The short text is for people, structuredContent is for the model and any UI.
function reply<T extends Record<string, unknown>>(text: string, structuredContent: T) {
  return { content: [{ type: "text" as const, text }], structuredContent };
}

// Ids are in the text too, for clients that show the model only the text.
function summary(note: Note): string {
  const place = note.location ? ` (${note.location})` : "";
  return `${note.customer}${place}: ${note.description} [id ${note.id}]`;
}

// Hints for the host, not a lock: it decides what to confirm with the user.
const readOnly = { readOnlyHint: true, openWorldHint: false };

function notFound(id: string) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: `No note with id "${id}". Call list_notes, find the note by customer name and description, then use its id.`,
      },
    ],
  };
}

// Called for every request, so no request ever sees another one's server.
function createServer(): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-02", version: "0.1.0" });

  server.registerTool(
    "list_notes",
    {
      description:
        "List saved customer notes, newest first. Use when the user asks to see or find notes, or to get a note's id.",
      inputSchema: listNotesInput,
      outputSchema: z.object({ notes: z.array(noteSchema), nextCursor: z.string().nullable() }),
      annotations: { title: "List notes", ...readOnly },
    },
    async ({ limit, cursor }) => {
      const page = await env.NOTES.list({ prefix: PREFIX, limit, cursor: cursor ?? null });
      const keys = page.keys.map((key) => key.name);
      const values = keys.length ? await env.NOTES.get<Note>(keys, "json") : new Map<string, Note>();
      const notes = keys.flatMap((key) => values.get(key) ?? []);
      const nextCursor = page.list_complete ? null : page.cursor;
      const more = nextCursor ? " There are older notes: use nextCursor." : "";
      const text = [`${notes.length} note(s).${more}`, ...notes.map(summary)].join("\n");
      return reply(text, { notes, nextCursor });
    },
  );

  server.registerTool(
    "get_note",
    {
      description: "Read one customer note by its id.",
      inputSchema: getNoteInput,
      outputSchema: noteSchema,
      annotations: { title: "Get note", ...readOnly },
    },
    async ({ id }) => {
      const note = await env.NOTES.get<Note>(PREFIX + id, "json");
      return note ? reply(summary(note), note) : notFound(id);
    },
  );

  server.registerTool(
    "create_note",
    {
      description:
        "Save a new note about a customer. Use when the user asks to note, record or remember something about a customer.",
      inputSchema: createNoteInput,
      outputSchema: noteSchema,
      annotations: {
        title: "Create note",
        readOnlyHint: false,
        destructiveHint: false, // only adds, never overwrites
        idempotentHint: false, // calling twice saves two notes
        openWorldHint: false,
      },
    },
    async (input) => {
      // KV lists keys in order, so a number that shrinks with time puts newest first.
      const id = `${1e13 - Date.now()}-${crypto.randomUUID()}`;
      const note: Note = { id, ...input, createdAt: new Date().toISOString() };
      await env.NOTES.put(PREFIX + id, JSON.stringify(note));
      return reply(`Saved. ${summary(note)}`, note);
    },
  );

  server.registerTool(
    "delete_note",
    {
      description:
        "Permanently delete one customer note by its id. Use only when the user asks to delete or remove a note.",
      inputSchema: deleteNoteInput,
      outputSchema: z.object({ deleted: z.string() }),
      annotations: {
        title: "Delete note",
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true, // a second call deletes nothing more
        openWorldHint: false,
      },
    },
    async ({ id }) => {
      // KV deletes silently, so check first and don't report a delete that did nothing.
      if (!(await env.NOTES.get(PREFIX + id))) return notFound(id);
      await env.NOTES.delete(PREFIX + id);
      return reply(`Deleted note ${id}.`, { deleted: id });
    },
  );

  return server;
}

// The handler holds no request data, so it is safe to create once.
// "*" lets any website call this server from a browser, so ChatGPT can connect.
// With no sign-in, anyone who has the URL can read and delete notes: use made-up
// data only, until step 4 adds sign-in.
const handler = createMcpHandler(createServer, { route: "/mcp", allowedOriginHostnames: "*" });

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler;
