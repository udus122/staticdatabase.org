"""Build a local, versioned DuckLake store. Never target a remote."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import duckdb


def fdl(*args):
    subprocess.run([Path(sys.executable).with_name("fdl"), *args], check=True,
                   stdout=sys.stderr)


def build(lang, snapshots):
    root = Path("dist/data", lang).resolve()
    if not (root / "fdl.json").exists():
        fdl("init", root)
    versions = {}
    for name, rows in snapshots.items():
        raw = json.dumps(rows, ensure_ascii=False).encode()
        digest = hashlib.sha256(raw).hexdigest()
        marker = root / "snapshots" / (digest + ".txt")
        if not marker.exists():
            with TemporaryDirectory() as tmp:
                meta = Path(tmp) / "work.sqlite"
                source = Path(tmp) / "sections.json"
                source.write_bytes(raw)
                fdl("clone", root, meta)
                with duckdb.connect() as conn:
                    path = str(root / "tables").replace("'", "''")
                    conn.execute(f"""ATTACH 'ducklake:{meta}' AS lake (
                        DATA_PATH '{path}/', OVERRIDE_DATA_PATH true,
                        META_TYPE 'sqlite', DATA_INLINING_ROW_LIMIT 0,
                        META_JOURNAL_MODE 'WAL', BUSY_TIMEOUT 5000)""")
                    conn.execute("""CREATE OR REPLACE TABLE lake.main.sections AS
                        SELECT title, category, body FROM read_json_auto(?)""", [str(source)])
                fdl("commit", meta, "-m", f"Guide {lang} {name}", "--author", "staticdatabase")
                fdl("push", meta)
                marker.parent.mkdir(exist_ok=True)
                marker.write_text((root / "refs/heads/main").read_text())
        versions[name] = marker.read_text().strip()
    return versions


print(json.dumps(build(sys.argv[1], json.load(sys.stdin))))
