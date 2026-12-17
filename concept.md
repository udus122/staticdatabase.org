## Why use a static database?

A static database is a set of files you can query. The publisher prepares the data once. Each reader decides what to ask and runs the query in a browser, an app, or an environment they control.

### Handle spikes in traffic

When a report goes viral, a CDN can serve the same files to thousands of readers. Each reader’s device handles its own queries, so a burst of interest doesn’t turn into a queue of SQL jobs on your database.

### Cut idle costs

A dataset that gets a few visits a month can stay on object storage between visits. You pay for storage, builds, and delivery without keeping a dedicated database running around the clock.

### Spend less time on maintenance

Add a publishing step to an existing SQL or dbt workflow. Once the files are ready, your site can serve them without a separate database to patch, monitor, or back up.

### Recover from a bad update

Publish each snapshot at a new URL. If a build fails, readers can keep using the previous release. If an error slips through, point the app back to a known good version while you fix it.

### Choose where to host

Put the files on your own server, object storage, or a CDN. To move, copy the files and change the base URL. Check that the new host supports the access rules and byte ranges your app needs.

### Reuse data across tools

An open format like Parquet lets a web app and a Python notebook read the same published table. Analysts can join it with their own data without asking the publisher for another export.

### Reproduce past results

Save the query and the snapshot ID with a report. As long as that snapshot is available, a colleague can check last quarter’s figures against the same inputs after the data changes.

### Ask new questions locally

Want monthly totals instead of annual figures? If the table includes dates, edit the SQL in your browser. Once you have the data, you can run another query without a new API endpoint or another download.

## Use cases

### Search a guide without a search service

This site turns Markdown sections into a table. The filter reads just the title and category columns using HTTP Range. Text search also reads the body. Try a second search and watch the additional data counter.

### Share one release across apps and AI tools

Publish a product catalog once. A storefront can filter it by category, an analyst can compare prices with SQL, and an AI assistant can cite the same release through an MCP tool. Each application needs a reader or integration, but they can share one update process.

### Keep the source database private

Build a snapshot from the columns and rows you intend to share. Readers can explore the published data without credentials for your production database. A maintenance window on the source system won’t interrupt access to files already published elsewhere.

## Limits

### Check access, freshness, and size

Anyone with access to a file can inspect every row. Live inventory, concurrent writes, and per-user permissions need additional infrastructure. Some queries read the entire dataset. Check bandwidth, memory, and compute costs on the devices your readers use.
