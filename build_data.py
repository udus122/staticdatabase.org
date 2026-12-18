"""Build a local, versioned DuckLake store and portable exports. Never target a remote."""
from contextlib import closing
import json
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory

import duckdb
from fdl.build import read_json, write_tables


TABLES = {
    "sections": ("title", "category", "body"),
    "technologies": ("id", "name", "category", "url", "logo", "wasm", "description"),
    "showcases": ("id", "title", "description", "url", "publisher", "kind"),
    "showcase_technologies": ("showcase_id", "technology_id"),
}


def export_tables(conn, directory, tables):
    with closing(sqlite3.connect(directory / "catalog.sqlite")) as db, db:
        for name, columns in TABLES.items():
            schema = ", ".join(f"{column} TEXT NOT NULL" for column in columns)
            insert = f"INSERT INTO {name} VALUES ({', '.join('?' for _ in columns)})"
            values = [tuple(row[c] for c in columns) for row in tables[name]]
            for target in (conn, db):
                target.execute(f"CREATE TABLE {name} ({schema})")
                if values:
                    target.executemany(insert, values)
            path = str(directory / f"{name}.parquet").replace("'", "''")
            conn.execute(f"COPY {name} TO '{path}' (FORMAT PARQUET)")


def build(lang, tables):
    if lang not in ("ja", "en"):
        raise ValueError("Unknown language")
    root = Path("static/data", lang).resolve()
    version = write_tables(root, tables, author={"name": "staticdatabase"}, message=f"Guide {lang}")
    output = root / "export"
    output.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=output) as tmp, duckdb.connect() as conn:
        directory = Path(tmp)
        export_tables(conn, directory, tables)
        for file in directory.iterdir():
            file.replace(output / file.name)
    return version.id


if __name__ == "__main__":
    print(json.dumps(build(sys.argv[1], read_json(sys.stdin))))
