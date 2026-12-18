# Contributing to Ecosystem and Resources

Open a pull request with one JSON file per entry. Include a link to the original documentation, article or demo in the PR description.

- **Ecosystem** — Add a file in [data/technologies](data/technologies). See [LanceDB](data/technologies/lancedb.json) for the fields.
- **Resources** — Add a file in [data/showcases](data/showcases). Set `kind` to `article`, `demo`, `project`, `paper`, `slides` or `video`. Link to the original resource and list the relevant technology IDs as in [DuckDB and Parquet](data/showcases/duckdb-parquet.json).

Use the entry ID as the filename (`<id>.json`). Include Japanese and English descriptions and only information you can share publicly.
