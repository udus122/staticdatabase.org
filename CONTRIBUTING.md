# Contributing to Ecosystem and Showcase

Add one JSON file per tool or example. Submit the files in a pull request with a link to the documentation, article or demo that supports the entry. Use public data only. The build includes these records in downloadable snapshots.

## Ecosystem

Copy data/technologies/lancedb.json to data/technologies/<id>.json. Use a stable lowercase ID with hyphens that matches the filename. Include the project name, official HTTPS URL and a short description in Japanese and English. Explain the project's role in publishing or querying static files. Choose one category from format, storage, engine, reader, search, runtime and publishing. A logo is optional.

## Showcase

Copy data/showcases/duckdb-parquet.json to data/showcases/<id>.json. Set kind to article, demo or project. Include the original publisher and HTTPS URL. Write your own title and short description in both languages. List the IDs of the technologies demonstrated by the source in the technologies array. The build generates the links in both directions.

## Check the change

Follow README.md to install dependencies and run npm start. Inspect /ecosystem/ and /showcase/ in English and under /ja/ in Japanese. Run npm test in a second terminal with the preview open. The build checks required translations, IDs, links between records and local logo paths. Verify external destinations manually.
