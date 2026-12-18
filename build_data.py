"""Build a local, versioned DuckLake store and portable exports. Never target a remote."""
from contextlib import closing
import hashlib
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory

import duckdb


TABLES = {
    "sections": ("title", "category", "body"),
    "technologies": ("id", "name", "category", "url", "logo", "wasm", "description"),
    "showcases": ("id", "title", "description", "url", "publisher", "kind"),
    "showcase_technologies": ("showcase_id", "technology_id"),
}


def fdl(*args):
    subprocess.run([Path(sys.executable).with_name("fdl"), *args], check=True,
                   stdout=sys.stderr)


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
    root = Path("dist/data", lang).resolve()
    if not (root / "fdl.json").exists():
        fdl("init", root)
    digest = hashlib.sha256(json.dumps(tables, ensure_ascii=False).encode()).hexdigest()
    marker = root / "snapshots" / (digest + ".txt")
    output = root / "export"
    output.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=output) as tmp, duckdb.connect() as conn:
        directory = Path(tmp)
        export_tables(conn, directory, tables)
        if not marker.exists():
            with TemporaryDirectory() as workspace:
                meta = Path(workspace) / "work.sqlite"
                fdl("clone", root, meta)
                path = str(root / "tables").replace("'", "''")
                conn.execute(f"""ATTACH 'ducklake:{meta}' AS lake (
                    DATA_PATH '{path}/', OVERRIDE_DATA_PATH true,
                    META_TYPE 'sqlite', DATA_INLINING_ROW_LIMIT 0,
                    META_JOURNAL_MODE 'WAL', BUSY_TIMEOUT 5000)""")
                for name in TABLES:
                    conn.execute(f"CREATE OR REPLACE TABLE lake.main.{name} AS SELECT * FROM memory.main.{name}")
                conn.execute("DETACH lake")
                fdl("commit", meta, "-m", f"Guide {lang}", "--author", "staticdatabase")
                fdl("push", meta)
                marker.parent.mkdir(exist_ok=True)
                marker.write_text((root / "refs/heads/main").read_text())
        for file in directory.iterdir():
            file.replace(output / file.name)
    return marker.read_text().strip()


if __name__ == "__main__":
    print(json.dumps(build(sys.argv[1], json.load(sys.stdin))))
