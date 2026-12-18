## Implementations

### Search guide headings and text

Build the search data alongside your pages and publish both together. This saves you from running a dedicated search server. In this demo, the browser loads headings and body text once and looks for matching substrings locally. Changing the search term makes no requests to a search API.

1. **FDL** Publish a table of headings and body text
2. **Static site** Serve pages and search data together
3. **Browser** Load the table with FDL.js and search locally

```js
import { httpStore, open, readTable } from '@queria-io/fdl'

const store = httpStore(new URL('/data/en/', location.origin).href)
const snapshot = await open(store, 'SNAPSHOT_ID')
const rows = await readTable(store, snapshot, 'main.sections')
const term = 'parquet'
console.table(rows.filter(row =>
  row.title.toLowerCase().includes(term) || row.body.toLowerCase().includes(term)
))
```

[FDL.js](https://www.npmjs.com/package/@queria-io/fdl) — Run in a browser app on this site’s origin with @queria-io/fdl installed.

### Add data previews to a catalog without a dedicated API

The browser reads the published table directly, so you can skip maintaining a preview API or keeping sample CSVs in sync. Before importing a table, readers can check details that column names alone won’t tell them, such as whether product IDs have leading zeros.

1. **Apache Iceberg** Create a snapshot of the table to share
2. **Object storage** Serve metadata and Parquet
3. **Icebird** Read sample rows and display column names and values

```js
import { icebergRead } from 'icebird'

const rows = await icebergRead({
  tableUrl: 'https://data.example.com/iceberg/products',
  rowStart: 0,
  rowEnd: 10
})
console.table(rows)
```

[Icebird](https://www.npmjs.com/package/icebird) — Replace the example URL with your Iceberg table root.

### Analyze logs directly in the browser

When an error rate spikes on a chart, users can select that time window and break down errors by endpoint. The browser reruns the analysis on the same logs as filters change, so developers can add charts without building a dedicated API for each one.

1. **Frozen DuckLake** Publish a read-only table of logs
2. **HTTPS hosting** Serve the catalog and Parquet files
3. **DuckDB-Wasm** Recalculate results for the selected filters and refresh the chart

```sql
ATTACH 'ducklake:https://data.example.com/logs.ducklake'
  AS logs (READ_ONLY);

WITH rates AS (
  SELECT endpoint,
    avg((status BETWEEN 500 AND 599)::INT)
      FILTER (WHERE phase = 'before') AS prior_rate,
    avg((status BETWEEN 500 AND 599)::INT)
      FILTER (WHERE phase = 'after') AS new_rate
  FROM logs.main.requests
  GROUP BY endpoint
)
SELECT endpoint, prior_rate, new_rate,
       100 * (new_rate - prior_rate) AS increase_pp
FROM rates
WHERE new_rate > prior_rate
ORDER BY increase_pp DESC;
```

This query compares error rates before and after a release. [Frozen DuckLake](https://ducklake.select/2025/10/24/frozen-ducklake/) · [DuckDB-Wasm](https://perspective-dev.github.io/guide/use_cases/ducklake.html) — Replace the catalog URL and table name. This example assumes absolute data file URLs.

### Share one database across multiple apps

**Proposed design.** Publish a product catalog as a database with FDL and register its name and location in Queria. A storefront could search the catalog while analysts join the same product table with sales records. The publisher would only need to export the data once per update.

1. **FDL** Publish versioned tables on your own storage
2. **Queria** Find a table’s location and version by name
3. **FDL.js** Load the same version in each app
