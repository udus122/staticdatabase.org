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

The standalone demo is available at /fdl/ and /ja/fdl/. Its code samples come from examples/guide.md and examples/guide.ja.md. The guide and its search index exclude these drafts.

## Data flow

1. build.mjs renders Markdown and extracts one row per third-level heading. The demo queries all sections in the current guide.
2. build_data.py writes the rows into DuckLake with inlining disabled. The pinned FDL CLI commits and pushes to a local folder under dist/data for each language. No remote is configured. Identical inputs reuse their stored version IDs. A clean build creates fresh IDs.
3. The HTML pins the FDL ID for its language. The worker reads main.sections once via FDL.js. Search matches substrings in titles and body text. SQL lazily loads sql.js and copies the same rows into a read-only SQLite database. It accepts a single SELECT or WITH query and displays up to 500 rows.
4. Counters sum successful data and metadata response bodies consumed since page load, including cached responses. They exclude HTTP headers, scripts, and WASM. A host that ignores Range may send the whole file multiple times.

This local preview includes the history of local builds. Use public content only. There is no production deployment, Queria registration or remote data upload in these commands.

## Browser checks

With the preview running, run `npx playwright-core install chromium` once and then `npm test`. Alternatively set CHROMIUM to an installed Chromium executable. Tests cover both languages, 206 responses, offline text search, SQL execution, lazy WASM loading, and viewport widths from 320 to 1440 pixels.

## Comparing runtimes

During npm run build, verify.mjs serves dist temporarily on loopback. It runs the Node CLI and a local Cloudflare Worker (Miniflare/workerd) against the same FDL snapshot for each language. The local Worker routes file requests through a loopback-only fetch adapter. The build checks the counts and saves them in data/{lang}/verified.json. The page checks the snapshot ID and compares those recorded counts with a live browser search. No Worker is deployed.

The CLI bundle accepts a data root URL ending in a slash and a snapshot ID. The demo details include the exact command. The Worker bundle expects DATA_ROOT and SNAPSHOT bindings.

The readership slider illustrates five searches per reader on already loaded data. It counts where those searches execute. It does not measure throughput or estimate delivery cost.

## Ecosystem and Showcase

See [CONTRIBUTING.md](CONTRIBUTING.md) to add a technology or example. The build reads data/technologies and data/showcases, then writes technologies, showcases and showcase_technologies alongside sections in each language's FDL snapshot.

The directories at /ecosystem/ and /showcase/ read those three tables through FDL.js and filter in the browser. The SQL editor at /explore/ loads all four tables into SQLite in a worker. Downloads under /data/{lang}/export/ contain the current build's catalog.sqlite and one Parquet file per table. These export URLs follow the latest build. Save the files and the displayed FDL version together to reproduce a query.

The DuckDB examples on /explore/ attach the site's versioned DuckLake metadata read-only. The examples use the preview origin when running locally. Run `TEST_DUCKDB=1 node directory-test.cjs` with the preview running to compare each DuckDB result against the corresponding SQLite query. DuckDB may download the httpfs and DuckLake extensions on first use.
