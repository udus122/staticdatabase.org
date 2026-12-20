"""Build one language's FDL snapshot and standalone downloads."""
from contextlib import closing
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory

import duckdb
from fdl.build import read_json, write_tables


def build(lang):
    if lang not in ("en", "ja"):
        raise ValueError("Unknown language")
    root = Path("static/data") / lang
    tables = read_json(sys.stdin)
    version = write_tables(
        root, tables, author={"name": "staticdatabase"}, message=f"Guide {lang}"
    )

    # write_tables has validated identifiers and the all-text, nonempty rows.
    output = root / "export"
    output.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=output) as stage:
        folder = Path(stage)
        with (
            closing(sqlite3.connect(folder / "catalog.sqlite")) as db,
            db,
            duckdb.connect() as duck,
        ):
            for name, rows in tables.items():
                columns = list(rows[0])
                schema = ", ".join(f'"{c}" TEXT NOT NULL' for c in columns)
                marks = ", ".join("?" for _ in columns)
                db.execute(f'CREATE TABLE "{name}" ({schema})')
                db.executemany(
                    f'INSERT INTO "{name}" VALUES ({marks})',
                    (tuple(row[c] for c in columns) for row in rows),
                )
                types = ", ".join(f'"{c}" VARCHAR' for c in columns)
                duck.sql(
                    f"SELECT unnest(?::STRUCT({types})[], recursive := true)",
                    params=[rows],
                ).write_parquet(str(folder / f"{name}.parquet"))
        for path in folder.iterdir():
            path.replace(output / path.name)
    return version.id


if __name__ == "__main__":
    print(build(sys.argv[1]))
