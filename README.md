# Static Database

The English guide lives in [concept.md](concept.md). [concept.ja.md](concept.ja.md) is its Japanese translation. The matching UI strings live in ui.en.json and ui.ja.json.

## Run locally

Use Node.js 24, Python 3.12 and uv. On the first build DuckDB may download its DuckLake and SQLite extensions.

```sh
uv venv --python 3.12
uv pip install -r requirements.txt
npm ci
npm start
```

Open [English](http://127.0.0.1:8788/) or [Japanese](http://127.0.0.1:8788/ja/). Run `npm run build` after editing and refresh the browser. Set PORT to change the preview port. The server only serves dist/ over loopback and supports byte ranges.

## Data flow

1. build.mjs renders Markdown and extracts one row per third-level heading. The demo compares two sample snapshots. 1.0 omits the third principle. 1.1 includes every section.
2. build_data.py writes the rows into DuckLake with inlining disabled. The pinned FDL CLI commits and pushes to a local folder under dist/data for each language. No remote is configured. Identical inputs reuse their stored version IDs. A clean build creates fresh IDs. The sample labels are local to a build.
3. The HTML pins both FDL IDs. The worker opens an exact ID, reads main.sections via FDL.js, and filters two columns. Search loads all columns and performs substring matching. SQL lazily loads sql.js and copies the same rows into a read-only SQLite database. It accepts a single SELECT or WITH query and displays up to 500 rows.
4. Counters sum successful data and metadata response bodies consumed since selecting a version, including cached responses. They exclude HTTP headers, scripts, and WASM. A host that ignores Range may send the whole file multiple times.

This local preview includes the history of local builds. Use public content only. There is no production deployment, Queria registration or remote data upload in these commands.

## Browser checks

With the preview running, run `npx playwright-core install chromium` once and then `npm test`. Alternatively set CHROMIUM to an installed Chromium executable. Tests cover both languages, 206 responses, filtering, switching snapshots, text search, SQL execution, lazy WASM loading, and viewport widths from 320 to 1440 pixels.
