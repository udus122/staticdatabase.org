# Static Database

A static database lets an app query files served over HTTP. This repository is a guide to static databases in English and Japanese, and the site itself runs on one. Astro builds the pages, and the browser searches the guide and filters the technology and resource directories using data published alongside the HTML.

[English guide](concept.md) · [日本語ガイド](concept.ja.md) · [Contribute](CONTRIBUTING.md) · [Discussions](https://github.com/udus122/staticdatabase.org/discussions)

## Run locally

Use Node.js 24, pnpm 10.17.1, Python 3.12, uv and Git. The project pins development commits of FDL and FDL.js. On the first build DuckDB may download its DuckLake and SQLite extensions.

```sh
uv venv --python 3.12
uv pip install -r requirements.txt
pnpm install --frozen-lockfile
pnpm start
```

Open [English](http://127.0.0.1:8788/) or [Japanese](http://127.0.0.1:8788/ja/). Try searching for `Parquet`, then open [How this site works](http://127.0.0.1:8788/fdl/) to see what the browser loads.

Use `pnpm dev` for live editing at [localhost:4321](http://localhost:4321/). To rebuild and preview the static output, run `pnpm start` again. Set `PORT` to change the preview port.

## Contribute

| Change | Files |
| --- | --- |
| Edit the guide | [concept.md](concept.md) and [concept.ja.md](concept.ja.md) |
| Edit the static database patterns | [patterns.json](patterns.json) |
| Edit the SDB page | [sdb.json](sdb.json) |
| Update labels and page copy | [ui.en.json](ui.en.json), [ui.ja.json](ui.ja.json), [directory.en.json](directory.en.json) and [directory.ja.json](directory.ja.json) |
| Add a technology | [data/technologies](data/technologies) |
| [Share a resource](CONTRIBUTING.md) | [data/showcases](data/showcases) |

Keep guide headings unique within each language. For a catalog entry, follow [the contribution guide](CONTRIBUTING.md) and link the original source in your pull request.

## How the site works

1. [Astro Content Collections](src/content.config.ts) load the guides and validate the catalog. [The site builder](src/lib/site.ts) uses the same entries for pages and searchable rows.
2. [The catalog builder](build_catalog.py) calls `fdl.build.write_tables` to write four tables in one FDL snapshot per language: `sections`, `technologies`, `showcases` and `showcase_technologies`. It also exports SQLite and individual Parquet files. Astro copies the data into `dist/data/`.
3. Each page references a specific snapshot. [The browser reader](src/scripts/database.js) opens it on demand with FDL.js. The directories and search share table reads on that page. Searching from a directory only adds the guide sections. For this small dataset, case-insensitive substring matching is enough.

Local builds retain earlier snapshots in `static/data/`. Use public content only. Build releases from a clean checkout to avoid publishing local history.

## Verify changes

Keep the preview running and use a second terminal.

```sh
pnpm check
pnpm exec playwright-core install chromium
pnpm test
```

You can set `CHROMIUM` to an installed Chromium executable instead of installing one. Browser tests cover both languages, byte-range responses, offline search and viewport widths from 320 to 1440 pixels.

During `pnpm build`, [verify.mjs](verify.mjs) runs a Node CLI and a local Cloudflare Worker against the same snapshots over loopback. It compares search counts and saves the results in `dist/data/{lang}/verified.json`. Everything runs on your machine.

After the build, [verify-catalog.mjs](verify-catalog.mjs) checks that all eight pages in each language (home, architecture, patterns, SDB, ecosystem, resources, FAQ and about) reference the same FDL snapshot. It compares the technologies, resources and their relationships against the source JSON in that snapshot, the SQLite database and the standalone Parquet files. Missing, duplicate, unexpected or changed rows fail the build. To repeat the checks without rebuilding, run `pnpm verify:catalog`. Run `node catalog-test.mjs` to test the verifier against disposable copies with invalid rows, a mismatched Parquet file and an outdated FAQ version.

## Deployment

[Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) publishes [staticdatabase.org](https://staticdatabase.org/) from `main` in this repository. Every push to `main`, including a pull request merge, triggers a production build of `staticdatabase-org`. Preview builds are disabled. Get release approval before merging.

The [Site workflow](.github/workflows/site.yml) runs independently. It checks pull requests and pushes to `main`, runs browser tests in both languages and performs a Wrangler dry run. A green GitHub Actions check alone does not confirm a deployment.

### Workers Builds settings

Use the repository root, Node.js 24 and Python 3.12. Cloudflare installs the JavaScript dependencies from the pnpm lockfile. The build command prepares the Python environment used by the search data generator.

```sh
python -m venv .venv && .venv/bin/python -m pip install -r requirements.txt && pnpm check && pnpm build
```

The deploy command is `pnpm run deploy`. Workers Builds manages its own deploy token. The optional manual GitHub Actions publish job uses separate `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` secrets in the GitHub `production` environment. Use that job only for an approved manual release when automatic deployment is unavailable.

### Verify a release

In Workers Builds, check that a Git push triggered the build for the expected commit. Compare the version ID in the deploy log with the active Worker version serving production traffic.

After deployment, check [English](https://staticdatabase.org/), [Japanese](https://staticdatabase.org/ja/), [robots.txt](https://staticdatabase.org/robots.txt), [the sitemap](https://staticdatabase.org/sitemap.xml) and [the social preview](https://staticdatabase.org/og.png). Try a search in both languages and confirm a missing URL returns HTTP 404 with the bilingual error page. Submit the sitemap to the matching property in [Google Search Console](https://search.google.com/search-console/).

Keep the old custom domain attached for DNS and TLS. In the `udus.dev` zone, configure a Cloudflare Single Redirect matching only `http.host eq "staticdatabase.udus.dev"` with status 301, target `concat("https://staticdatabase.org", http.request.uri.path)` and query string preservation enabled. Verify that `https://staticdatabase.udus.dev/ja/resources/?tech=duckdb` redirects to `https://staticdatabase.org/ja/resources/?tech=duckdb`.
