# A bad tool and a good one

`handle_data` (`src/bad-tool.ts`, never registered) against `create_note` (`src/index.ts`).

| What the model sees | Bad | Good | Why it matters |
| --- | --- | --- | --- |
| Name | `handle_data` | `create_note` | A request such as "note this about Ali" matches "note". Nothing matches "handle data". |
| Description | none | says what it does and when to use it | Without one, the model has to guess whether the tool saves, reads or deletes. |
| `customer` | number, optional | text, required, 1 to 100 characters | A customer's name can't be sent as a number, so the call fails or the model makes a number up. |
| `d` / `description` | unnamed, optional, no limit | `description`, required, up to 500 characters, with an example | The model knows what to put there and how much. |
| Reply | `ok …` | the saved note and its id | The model can confirm what was saved and use the id later. |

The model never reads the server's code. It chooses and fills a tool from its name, description
and schema, so a mistake in any of the three becomes a wrong call.
