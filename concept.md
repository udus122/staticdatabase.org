A static database is an architecture for publishing data and optional search indexes as static files that embedded query engines read directly.\
Separating data delivery from query execution simplifies database operations and gives users more freedom to choose how they query the data.

### Static database architecture

- **Open Data Formats** Store data in an open format.
- **Static File Hosting** Serve files over HTTP.
- **Embedded Query Engines** Run queries inside the app.

## Why Static Databases?

### Reliability

Readers can keep querying published files during maintenance on the source database, as long as the files remain available.

### Scalability

A CDN can distribute the same files to browsers, edge locations and serverless functions. Each can run queries independently, so file delivery and query processing can scale separately.

### Maintainability

Readers can answer new questions with Python or SQL. If the columns they need are already there, you can skip building another API endpoint.

### Cost efficiency

When the browser runs the search, you pay no server compute costs per query. Delivery costs depend mainly on how often files are fetched and how much data is transferred.

### Flexibility

Choose where each task runs. A browser can search a public catalog, while a serverless function checks membership before returning special prices.

### Interoperability

Preview a Parquet file in your browser, then use DuckDB to aggregate the same data locally. No file conversion is needed.

## Use cases

### Full-text search for documentation

Build the search index when you publish the docs. Readers can search the full text in their browsers, so you can run the site without a search server.

[Search the Godot documentation](/resources/#godot-search)

### Catalog filters

People often try several filters on the same list of products or tools. Once the browser has the catalog, changing a filter takes no extra round trip to the server.

[How this site filters its technology directory](/resources/#static-database-guide)

### Analyzing historical data

Publish each month’s completed trips as Parquet files. Analysts can count trips by hour while reading only the months and columns they need.

[Analyze taxi trips with DuckDB](/resources/#duckdb-parquet)

### Store locations on a map

Group store locations into map tiles. The browser can fetch just the tiles in view without downloading every store in the country.

[Display a map with PMTiles and MapLibre](/resources/#pmtiles-map)

### Walking routes

Publish a file describing how sidewalks connect and how steep they are. A browser can compare the shortest route with one that avoids steep slopes without asking a server to recalculate each route.

[Compare routes with OpenSidewalkMap](/resources/#opensidewalkmap)

### Estimating population in a trade area

Publish population counts on a grid. When comparing potential store locations, you can redraw the trade area around each one and reuse the same grid to estimate how many people live inside.

[Draw an area with MapPopulation](/resources/#map-population)

## FAQ

### What makes a database static?

The host serves static files. An embedded query engine in the application reads those files directly to search and aggregate the data. You can add search indexes as needed.

### What do I need to build a static database?

One way to start is to export a table as a single Parquet file, host it alongside your HTML, and query it in the browser with DuckDB-Wasm. No specific product is required.

### How is this different from sharing files?

You can now query a collection of files as one table directly from a browser. For example, Iceberg or DuckLake can track monthly files as one table. A compatible engine can then read just the files for the requested months from object storage. DuckDB-Wasm lets you aggregate and join the data in the browser.

### Can the data change?

Yes. Publish a new set of files when the data changes. Each set stays fixed, but readers can ask new questions at any time.

### What happens to cached files after an update?

Give each version its own URLs. An app opening the new version will fetch the new files. The app decides when to switch versions for readers who already have a page open.

### Does deleting a record remove it from older versions?

Anyone with the URL can still read an older version while it remains public. Check previous releases and caches when withdrawing data. You cannot recall copies that readers have already saved.

### How do I keep multiple files in sync?

Publish the data and its search index together under one version. Choose that version at the start of a search and use it to display the results, even if a new version appears in the meantime.

### Can I share a database privately?

Yes. Require sign-in and check permissions before serving the files. Anyone who receives a file can read every row in it. If teams need access to different rows, publish separate files for each team.

### Who runs the query if there’s no database server?

The application reading the data runs the query. In a browser, that means the reader’s device. For an API, it’s the environment hosting the API. The file host serves the requested files or byte ranges.

### Do I have to download the entire dataset every time?

It depends on the query and how the files are organized. For example, a Parquet reader can fetch just the byte ranges it needs for selected columns if both the reader and host support HTTP range requests. Searching every column may require reading the whole file.

### Do I need a search index?

For a small directory, scanning the rows can be enough. This site checks headings and body text for your search term in the browser.

### When should I fetch everything and when should I fetch a subset?

Load a small catalog once if people will filter it repeatedly. For a large map, fetching only the visible area can get the first view on screen sooner.

### Can I use the data offline?

Yes, if you save the app and the files you need on the device. For a trip, download both the map and the routing data for the area before you leave.

### Can I combine full-text and vector search?

Yes. Build a full-text index and a vector index for the same data version and publish them alongside the files. With compatible engines, you can merge the two result lists by document ID and rerank them. This gives you hybrid search that accounts for both keywords and meaning.

### Can I allow search while limiting bulk downloads?

Readers can save any files their browser receives, including search indexes. To limit bulk access, keep the data and indexes private and run searches on a server that checks permissions. Limit the fields and rows returned and the number of requests each user can make.

### How can I handle spikes in search traffic?

Serverless functions that read the same version of the files can handle requests in parallel without synchronizing data with one another. Loading indexes into a new instance takes time, so fetch only the parts you need and cache the ones you use often.

### Which costs grow with traffic?

For browser-based search, the main delivery costs depend on file requests and bytes transferred. If the browser can reuse the data it already has, repeated searches require no additional data transfer.

### Can I reproduce a result after the data changes?

Keep each published snapshot and record the version and query used for the calculation. You can then rerun the query against the same data. If the query spans multiple tables, record the version of each one.

### Can I use a static database alongside an existing database?

Yes. An online store can serve product names and descriptions as static files and use its existing database to check and reserve stock at checkout.

### Can I distribute a SQLite database file as is?

Yes. You can distribute the public tables and indexes in a single SQLite file and query it directly with SQLite embedded in your app.

## When a static database is a poor fit

Static files are a poor fit for immediate updates. When serving files directly to browsers, also consider access permissions and device capacity.

### Transactions

Published files cannot reserve inventory and record an order in one step. An online store can use a relational database transaction to commit both changes together.

### Real-time updates

Readers see other people’s changes only after fetching an updated snapshot.

### Dynamic, fine-grained access control

Readers can inspect hidden rows and columns in any file their browser receives. Apply permissions before sending data.

### Repeated full scans

Downloading all the logs for every query can take longer than the calculation itself.

### Compute-intensive analysis

Joining several large tables can exhaust a device’s memory. A server or a compute cluster can run the same analysis on the published files.
