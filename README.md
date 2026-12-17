# Puzzle tracker

A small Next.js app that tracks which of your own grid puzzles you have solved.
You write the puzzles as plain text files,
the app draws them and remembers your progress in SQLite.

## Independent project and license

This is an unofficial, independent tracker made for personal play of [Kanoodle](https://www.educationalinsights.com/item-kanoodle-game), a game by Educational Insights.
It is not affiliated with, endorsed by, sponsored by, or supported by Educational Insights or the game's owners.
The game, its puzzles, branding, and other associated rights belong to their respective owners; this project claims no ownership of them.

The original tracker code is open source under the [MIT License](LICENSE.md).
That license does not grant rights to the game or other third-party material.
Photographs, personal puzzle data, and progress databases are not included.

## Quick start

```bash
nvm use            # Node 26, from .nvmrc
make run           # build, then serve on http://127.0.0.1:8228
```

`make dev` runs the hot-reloading dev server instead.
`make examples` serves the made-up puzzles in `examples/` with a throwaway database.
`make targets` lists everything else.
The default `make run` reads your own local puzzle files; add them under `data/puzzles/` first, or use `make examples` to try the app without them.

## Where puzzles come from

The app reads two directories and nothing else.
There is no upload form and no path field in the browser.

```
data/puzzles/
├── flat/
│   ├── pieces.toml     board size, piece colours, optional shapes
│   └── *.txt           one or more grids per file
└── stacked/
    ├── pieces.toml     piece colours
    └── *.txt           one or more stacks per file
```

Edit the files, then press **Reload files** (the page also reloads them when the window regains focus).

### pieces.toml

```toml
[board]
cols = 6                  # flat only: every grid must be this wide
rows = 4                  # flat only: ...and this tall
cell = "round"            # or "square"
background = "#1b1b1f"
hole = "#f4f2ee"

[pieces.t]                # the key is the single character used in the grids
label = "T"               # defaults to the key
color = "#7b4fd6"
shape = ["###", ".#."]    # optional, flat only
```

Keys are case-sensitive.
`.`, `#` and `-` are reserved.
When a flat piece has a `shape`,
every grid must use that piece in some rotation or flip,
and grids that do not are reported on the page instead of being listed.
Without a `shape` the piece is drawn wherever its letter appears.

Every piece in `pieces.toml` is assumed to belong on the board.
When you open a puzzle, the pieces its grid does not use yet are listed beside it as **Pieces to place**:
drawn in their shape when they have one, as a coloured chip otherwise.
Pieces already used in the starting grid are listed separately as **Fixed pieces** below the pieces to place; they cannot be removed.
Temporarily placed pieces stay in the first group and gray out until removed.
When every piece has been placed on a flat puzzle, the viewer celebrates with a **Solved!** dialog and marks it solved automatically.
The viewer has Previous and Next controls for every puzzle, plus Previous unsolved and Next unsolved controls; unsolved navigation wraps around and respects the kind and pieces-to-place filters. **Continue** in the solved dialog advances to the next puzzle when one is available.
A stacked `pieces.toml` may give shapes too, purely for that list.
The **Pieces to place** picker in the header filters the list to puzzles with exactly, up to, or at least that many pieces left (both inclusive),
and **Next unsolved** respects it.

### Flat grids

```
# corner start
l.....
l.....
ll....
......

# two down
iiii..
....oo
....oo
......
```

One character per position, `.` for empty.
A `# name` line names the grid below it,
and a blank line ends a grid.
A grid without a name is called after its file:
`warmups.txt` gives `warmups`, or `warmups-1`, `warmups-2` when the file holds several.

### Stacked grids

```
# small tower
.
-
r.
rr
-
g..
gb.
gbb
```

Layers run from top to bottom with a line of dashes between them.
Rows within one layer must be the same length,
and layers may differ in size.

Opening a stacked puzzle shows both its 2D layers and a bead-style 3D tower.
Drag the tower to rotate it, use the arrow keys to look around, or press **Home** to reset the view.
The tower is for inspection only; temporary piece drawing is available on flat puzzles.

## How progress is tracked

Progress is stored per section and puzzle name in `data/progress.db`,
together with a SHA-256 hash of the puzzle's cells.
A puzzle counts as solved only while its current hash matches the stored one,
so editing a solved puzzle's cells makes it unsolved again.
Its note survives.
Colours, labels, file names and the order of grids in a file do not affect the hash.
Renaming a puzzle starts it fresh, because the name is its identity.

Run `make backup` to copy the database into `data/backups/`.

## Configuration

Set these in the environment or in `.env` (see `.env.example`).

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8228` | Port used by the Makefile targets |
| `PUZZLES_DIR` | `data/puzzles` | Directory holding `flat/` and `stacked/` |
| `DATABASE_PATH` | `data/progress.db` | SQLite file |
| `PHOTOS_DIR` | unset | Opt-in photo sections, see below |

### Photos (off by default)

Setting `PHOTOS_DIR=data` adds two extra sections that show photo crops listed in `data/catalog.json`.
`make photo-assets` regenerates the crops from `photos/` using `tools/build_photo_assets.py`,
which is the only Python left and needs Pillow.
The catalog and photos are not included; nothing is loaded from that directory unless the variable is set.

## Tests

```bash
make test               # everything
make test-unit          # src/**/*.test.ts(x), next to the code
make test-integration   # testing/integration: adapters against real files and SQLite
make test-acceptance    # testing/acceptance: the built app over HTTP
make test-e2e           # testing/e2e: the built app through headless Chromium
make check              # typecheck, lint, build
```

The end-to-end tests drive the system Chromium at `/usr/bin/chromium` through `playwright-core`,
so no browser is downloaded.
Set `CHROMIUM_PATH` to use another binary.
They are skipped when no browser is found.

## Layout

See [ARCHITECTURE.md](ARCHITECTURE.md).

## Earlier Python version

The previous Python implementation may be kept locally in `legacy-python.tar.gz`; the archive is not included in the repository.
