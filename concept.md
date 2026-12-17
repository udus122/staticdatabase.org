## Why use a static database?

A static database is a set of files that readers can query on their own devices. You decide which data to publish. Readers decide how to explore it.

### Skip database maintenance

Serve a snapshot from the same storage you use for your website. A CDN can cache the files, and each reader’s device runs the queries. As more people visit, you can serve the same files without provisioning a database server for their queries.

### Explore without a new API

Suppose a report shows yearly totals and you want a monthly breakdown. If the published data includes dates, change the SQL in your browser. You can answer the question without asking the publisher to build a new endpoint.

### Reproduce past results

Give each snapshot its own URL. Share a query with the version you used, and a colleague can check your numbers even after the next update. Keep the old files available for as long as readers need them.

## Use cases

### Add search to a documentation site

This guide turns Markdown headings and paragraphs into a table at build time. The same files power the category filter, keyword search, and SQL editor. The site runs without a separate search service.

### Let readers explore a report

Publish the data behind a chart alongside the report. Readers can filter by region, change the date range, or compare releases without waiting for another export.

## Limits

### Check who can read the files

Anyone who can download a file can inspect every row. Publish only data those readers may access. Applications that need per-user permissions or frequent concurrent writes need additional infrastructure. Check download size and device memory before shipping large datasets.
