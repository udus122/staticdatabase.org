A static database is data, often with search indexes, published as static files. The query engine is built into the app, so users can filter and aggregate the data however they like.

### Static database architecture

- **Open Data Formats** Share data across tools.
- **Static File Hosting** Serve files over HTTP.
- **Embedded Query Engines** Run queries.

## Operational benefits

### Availability

Once the data is on your device, you can keep running queries even if the file host goes down.

### Scalability

Each user’s device can run its own queries, so more users don’t mean more work for a single server. A CDN can deliver the files.

### Maintainability

Queries run inside the app, so there is no database server to set up, monitor or patch.

### Cost efficiency

If queries run on users’ devices, you don’t pay for a server that is always on. You may still pay for storage and data transfer.

## Use cases

### Full-text search for documentation

Build a search index when you publish the docs, and readers can search the full text in their browser. You don’t need to run a search server.

[Search the Godot documentation](/resources/#godot-search)

### Catalog filters

This site loads its whole technology list into the browser at the start. After that, changing the category or the search term sends no more requests.

[How this site filters its technology directory](/resources/#static-database-guide)

### Analyzing historical data

Publish taxi trip records as Parquet files, split by month. To count trips by hour, analysts read only the months and columns they need.

[Analyze taxi trips with DuckDB](/resources/#duckdb-parquet)

### Store locations on a map

Put store locations into map tiles. The browser then fetches only the tiles in view, not every store in the country.

[Display a map with PMTiles and MapLibre](/resources/#pmtiles-map)

### Walking routes

Publish a file describing how sidewalks connect and how steep they are. The browser can then compare the shortest route with one that avoids steep slopes. Changing the settings doesn’t send a request to a server.

[Compare routes with OpenSidewalkMap](/resources/#opensidewalkmap)

### Estimating population in a trade area

Publish population counts for small grid cells. To compare possible store locations, draw a trade area around each one and estimate how many people live inside it, all from the same file.

[Draw an area with MapPopulation](/resources/#map-population)

## FAQ

### Getting started

#### Is any shared file a static database?

No, it depends on what happens after the download. If people just download trip records, you are sharing a file. If an app counts trips by hour from those records each time you pick a station on a map, the file is working as a database.

#### Can the data in a static database change?

Yes. When prices change, for example, publish a new catalog file and point the app to it. Pages that are already open show the new prices after they fetch the new file.

#### Do I have to download the entire dataset every time?

No. An app can download a small list once and reuse it. With a large Parquet table, it can fetch only the columns it needs, as long as the host and the Parquet reader both support HTTP range requests.

### Using existing data

#### Can I distribute an existing SQLite file?

Yes. An app with SQLite built in can open the file and run SQL on it. Before you publish, export only the tables and columns you want to share to a new file, because the original may still contain deleted data.

#### Do I need to migrate my existing database?

No, you can use both. For example, an online store can publish its product catalog as Parquet next to its HTML. Shoppers filter it in their browser with DuckDB-Wasm, and you can analyze the same table with Python. Your existing database still reserves stock at checkout.

### Updates and access

#### How do I keep the data and search index in sync?

Give each version its own URLs, and point the app to the new version only after both files are up. Use the same version from the start of a search until the results appear. That way, old cached files never get mixed with new data.

#### Can I restrict which rows each member sees?

Not with files alone. Anyone who has the file can read every row, even rows the app hides. If members should see different rows, check permissions on a server and return only the rows each member is allowed to see.

#### If I take data down, do older copies disappear?

No. Even if a new version leaves the data out, older versions stay available at their own URLs. Stop serving them and clear the caches you control. You can’t take back copies that users have saved.

## When not to use a static database

Static files don’t work well when updates have to appear right away. If browsers download the files directly, also think about who is allowed to see the data and how much users’ devices can handle.

### Transactions

A published file can’t reserve stock and record an order in one step. An online store needs a relational database transaction for that.

### Real-time updates

Users don’t see other people’s changes until they fetch a new version of the file.

### Dynamic, fine-grained access control

Hiding rows or columns in the browser doesn’t protect them. Anyone can read them in the downloaded file, so filter the data by permission before you send it.

### Repeated full scans

If every query downloads the full logs, the download can take longer than the calculation.

### Compute-intensive analysis

Joining several large tables can use up a device’s memory. You can run the same analysis on the published files from a server or a compute cluster instead.
