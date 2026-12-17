## Principles

A static database is a set of files that people can query in their own environment. Build a snapshot, publish it to any file host, and let readers decide which questions to ask.

The host serves files. A browser or another application selects rows, joins tables, and calculates totals.

For example, a city can publish a Parquet file on its website. Readers can use DuckDB-Wasm to analyze it. Other formats and query engines work too.

### Publish static files

Choose a format that fits your data, such as JSON, SQLite, or Parquet. You can serve these files from the same host as a static website.

### Query locally

In this guide, FDL.js uses HTTP Range to read the title and category columns from Parquet. Your browser filters the rows. SQL and text search also read the body column. Only SQL queries load SQLite.

### Version your data

Publish a new snapshot when the data changes. Keep previous snapshots at their own URLs so readers can choose when to update.

## Use cases

### Search documentation

This site turns Markdown headings and paragraphs into a table at build time. Switch to Search in the demo to find sections by keyword in that same table.

### Reproduce a report

Publish the SQL and the exact data version behind a report. Readers can reproduce your results and try different filters.

## Limits

### Check access and size

Readers can inspect every row in a downloaded file. Row-level permissions and concurrent inventory updates need additional infrastructure. For large files, check bandwidth and memory use on the devices your readers use.
