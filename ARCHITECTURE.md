# Architecture

One Next.js app holding two hexagons that meet at the HTTP API.
Dependencies point inward in both.

```
browser → ui → command (hook) → client ──HTTP──▶ route.ts → command → client → files / SQLite
          └──── src/features/puzzle-tracker ───┘         └──── backend hexagon ────┘
```

## Backend hexagon

| Layer | Location | Responsibility |
| --- | --- | --- |
| Controller | `src/app/api/**/route.ts` | Turn an HTTP request into one command call. No logic. |
| Boundary handler | `src/app/api/handler.ts` | Map domain errors to HTTP status codes, log unexpected failures. |
| Command | `src/commands/` | `ListPuzzlesCommand`, `UpdatePuzzleCommand`, `ReadPhotoCommand`. |
| Domain | `src/domain/` | Pure functions: grid text parsing, piece orientation matching, hashing. |
| Port | declared beside each client | `IPuzzleFilesClient`, `IProgressClient`, `IPhotoCatalogClient`. |
| Client | `src/clients/<dependency>/` | `puzzle-files` (filesystem and TOML), `progress` (`node:sqlite`), `photo-catalog` (filesystem). |
| Model | `src/models/` | Plain TypeScript types. |
| Typed error | `src/models/errors/` | `NotFoundError`, `BadRequestError`. |
| Composition root | `src/container.ts` | The only place concrete clients are constructed. |
| Config | `src/config/` | Environment-driven, lazy getters. |

### Rules

- Commands depend on port interfaces, never on concrete clients.
- TOML parsing stays inside the `puzzle-files` client.
  The rest of the code sees plain models.
- `ListPuzzlesCommand` never writes.
  Whether a puzzle is solved is derived on every read by comparing the stored hash with the current one.
- `UpdatePuzzleCommand` is the only writer,
  and it stores the hash of the cells the puzzle had at that moment.

### Errors

Clients raise errors in their own terms (`PuzzleFilesError`, `ProgressStoreError`, `PhotoCatalogError`).
`ListPuzzlesCommand` turns a `PuzzleFilesError` into a problem attached to that section,
so one broken directory does not hide the other.
Commands raise `NotFoundError` and `BadRequestError`,
and `handler.ts` maps them to 404 and 400.
Anything else becomes a 500 with a generic message and is logged on the server.

## Frontend hexagon

`src/app/page.tsx` only re-exports the feature's page.
Everything else lives in `src/features/puzzle-tracker/`.

| Layer | Location | Responsibility |
| --- | --- | --- |
| UI | `ui/` | Components. `TrackerView` is presentational and takes the tracker as a prop, `TrackerPage` wires it up. `Board` draws a puzzle as SVG. |
| Command | `commands/` | `usePuzzleTracker` (state, filters, selection, saving) and the pure `tracker-view` helpers. |
| Client | `client/` | `HttpPuzzleApiClient`, the only code that knows about `fetch` and URLs. |
| Model | `model/` | View types. |
| Barrel | `index.ts` | The only import surface for the rest of the app. |

## Tests

| Kind | Location | Real | Faked |
| --- | --- | --- | --- |
| Unit | next to the source | one function, command, hook or component | everything across its boundary |
| Integration | `testing/integration/` | each client with real files or a real SQLite file, and the frontend client with the real route handlers | nothing else is involved |
| Acceptance | `testing/acceptance/` | the built app over HTTP | nothing |
| End-to-end | `testing/e2e/` | the built app through a browser | nothing |

Shared fixtures, fakes and the app launcher are in `testing/helpers/`.
Every test creates its own temporary directory and removes it afterwards,
so nothing touches `data/`.

## Decisions

- **No separate backend service.**
  The work is reading text files and one SQLite table,
  which Next.js route handlers on Node do directly.
- **`node:sqlite` rather than a native module.**
  It ships with Node 26, so there is nothing to compile.
- **Boards are drawn in the browser.**
  The API returns cells and piece styles,
  and `Board` renders SVG, so there is no image endpoint for puzzles.
- **The dev server rebuilds the container on hot reload**, production keeps one per process.
  Otherwise an edit to a command would not take effect until restart.
