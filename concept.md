A static database publishes data and optional search indexes as static files. A query engine embedded in the application uses that data to run queries.

### Static database architecture

- **Open Data Formats** Share data across tools.
- **Static File Hosting** Serve files over HTTP.
- **Embedded Query Engines** Execute queries

## Three key features

### What gets shared?

Publishers share the data behind the results as files. Anyone who receives a copy can keep that version.

### Where do queries run?

You can query the same files on your own device or on a server.

### Who defines the query?

You choose which fields to use, which records to include, and how to group them.

## Operational benefits

### Availability

Once you have the data you need locally, you can keep running queries even if the file host goes offline.

### Scalability

When each user’s device runs its own queries, the workload stays distributed as usage grows. A CDN can help distribute the files.

### Maintainability

An engine inside the app runs queries. That leaves you with no dedicated database server to monitor or patch.

### Cost efficiency

Running queries on users’ devices saves the cost of keeping a compute server running. Storage and data transfer can still incur charges.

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

### Getting started

#### Does sharing a file make it a static database?

It depends on how you use it. Offering trip records for download is file distribution. If an app queries those records to count trips by hour whenever you select a station on a map, the file serves as a database.

#### Can the data in a static database change?

Yes. When prices change, for example, publish a new catalog file and point the app to it. An open page shows the new prices once it fetches that version.

#### Do I have to download the entire dataset every time?

You can fetch a small list once and reuse it. For a large Parquet table, a reader can fetch just the columns you need if both the reader and the host support HTTP range requests.

### Using existing data

#### Can I distribute an existing SQLite file?

An app with SQLite embedded can open the file and run SQL queries. For public releases, export only the tables and columns you intend to share into a fresh file. The original file may still contain deleted data.

#### Do I need to migrate my existing database?

You can keep it. For example, publish a product catalog as Parquet alongside your HTML. Shoppers can filter it in their browser with DuckDB-Wasm, and you can analyze the same table with Python. Your existing database still reserves stock at checkout.

### Updates and access

#### How do I keep the data and search index in sync?

Give each version its own URLs. Switch to the new version once both files are available. Keep each search on one version until the results appear so that cached files from an earlier release stay separate.

#### Can I restrict which rows each member sees?

Anyone who receives a file can read every row, including rows hidden in the interface. If access varies by member, check permissions on the server and return only the rows each member may see.

#### Does withdrawing data remove earlier copies?

Removing data from a new release leaves older versions accessible at their original URLs. Stop serving those versions and clear caches you control. Copies that users have saved are beyond your control.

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
