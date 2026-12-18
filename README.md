# Static Database

The English guide lives in [concept.md](concept.md). [concept.ja.md](concept.ja.md) is its Japanese translation. The matching UI strings live in ui.en.json and ui.ja.json.

## Run locally

Use Node.js 24, pnpm 10.17.1, Python 3.12, uv and Git. This preview pins development commits of FDL and FDL.js while the new APIs are unreleased. On the first build DuckDB may download its DuckLake and SQLite extensions.

```sh
uv venv --python 3.12
uv pip install -r requirements.txt
pnpm install --frozen-lockfile
pnpm start
```

Open [English](http://127.0.0.1:8788/) or [Japanese](http://127.0.0.1:8788/ja/). Use `pnpm dev` for live editing at http://localhost:4321/. Use `pnpm build` and `pnpm preview` for the static output. Set PORT to change the preview port. The preview serves dist/ over loopback and supports byte ranges.

The pages at /fdl/ and /ja/fdl/ explain how the site builds pages and a static database from the same sources and uses the data for listings and search.

## Data flow

1. Astro Content Collections load the Markdown guides and validate the JSON catalog. `src/lib/site.ts` builds the page content and the FDL rows from the same entries. Each third-level heading under a guide section becomes a searchable row. Keep headings unique within a language.
2. `build_data.py` calls `fdl.build.write_tables` once per language for all four tables. The writer accepts nonempty tables with text values and reuses the current version when the data is unchanged. The local folder is `static/data/{lang}`. SQLite and standalone Parquet exports remain available. Astro copies the files to `dist/data`.
3. HTML pins one version per language. On first use, `src/scripts/database.js` opens it with `openDatabase`. The directory, header and inline search share table reads within that page. Searching after opening a directory only adds the guide sections. Search uses case-insensitive substring matching on this small dataset. It does not build a separate search index.

This local preview includes the history of local builds. Use public content only. There is no production deployment, Queria registration or remote data upload in these commands.

## Development

Astro generates five routes in English and Japanese. Shared markup lives in `src/layouts` and `src/components`. Vite bundles the shared FDL reader and browser scripts from `src/scripts`. Tailwind CSS utilities complement the existing styles in `src/styles` without a global reset.

Run `pnpm check` for Astro, TypeScript, Biome and formatting checks. Use `pnpm format` to format Astro and TypeScript files.

## Browser checks

With the preview running, run `pnpm exec playwright-core install chromium` once and then `pnpm test`. Alternatively set CHROMIUM to an installed Chromium executable. Tests cover both languages, 206 responses, offline text search, the removal of the SQL editor and its assets, and viewport widths from 320 to 1440 pixels.

## Comparing runtimes

During `pnpm build`, verify.mjs serves dist temporarily on loopback. It runs the Node CLI and a local Cloudflare Worker (Miniflare/workerd) against the same FDL snapshot for each language. The local Worker routes file requests through a loopback-only fetch adapter. The build checks the counts and saves them in data/{lang}/verified.json. No Worker is deployed.

The CLI bundle accepts a data root URL ending in a slash and a snapshot ID. The Worker bundle expects DATA_ROOT and SNAPSHOT bindings.

## Ecosystem and Showcase

See [CONTRIBUTING.md](CONTRIBUTING.md) to add a technology or example. The build reads data/technologies and data/showcases, then writes technologies, showcases and showcase_technologies alongside sections in each language's FDL snapshot.

The directories at /ecosystem/ and /showcase/ read those three tables through FDL.js and filter in the browser. A SQLite download remains available for visitors without JavaScript.

## Hosting

GitHub Actions runs the Site workflow for pull requests and pushes to main.
It builds a fresh FDL snapshot for each language, tests the site in Chromium
and checks the Cloudflare Workers Static Assets configuration with a dry run.
A merge alone does not publish the site.

Before the first release, activate the staticdatabase.org zone on Cloudflare
and check that the apex is available for a Worker custom domain. Configure
the GitHub production environment with CLOUDFLARE_ACCOUNT_ID and
CLOUDFLARE_API_TOKEN secrets. Limit the token to the target account and
zone with permission to deploy Workers and configure the custom domain.
Use the same domain in astro.config.ts and wrangler.jsonc.

After approval, run Site manually on main and select the publish checkbox.
The production job uploads the tested dist artifact to staticdatabase-org.
Only the apex domain is configured. Check /ja/, /sitemap.xml and /og.png,
then run a site search in each language after deployment.
