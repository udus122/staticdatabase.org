"""Local text tables. FDL validates names and rows and owns the version history."""
from contextlib import ExitStack, closing
import json
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory

import duckdb
from fdl.build import read_json, write_tables


def export_tables(directory, tables, formats):
    with ExitStack() as stack:
        targets = []
        if "sqlite" in formats:
            db = stack.enter_context(closing(sqlite3.connect(directory / "catalog.sqlite")))
            targets.append(stack.enter_context(db))
        if "parquet" in formats:
            conn = stack.enter_context(duckdb.connect())
            targets.append(conn)
        for name, rows in tables.items():
            columns = list(rows[0])
            schema = ", ".join(f'"{column}" TEXT NOT NULL' for column in columns)
            params = ", ".join("?" for _ in columns)
            values = [tuple(row[c] for c in columns) for row in rows]
            for target in targets:
                target.execute(f'CREATE TABLE "{name}" ({schema})')
                target.executemany(f'INSERT INTO "{name}" VALUES ({params})', values)
            if "parquet" in formats:
                path = str(directory / f"{name}.parquet")
                conn.table(name).write_parquet(path)


def build(tables, root, author, message, *formats):
    version = write_tables(root, tables, author={"name": author}, message=message)
    if formats:
        output = Path(root).resolve() / "export"
        output.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=output) as tmp:
            directory = Path(tmp)
            export_tables(directory, tables, formats)
            for file in directory.iterdir():
                file.replace(output / file.name)
    return {"id": version.id}


if __name__ == "__main__":
    print(json.dumps(build(read_json(sys.stdin), *sys.argv[1:])))
