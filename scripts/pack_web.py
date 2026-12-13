#!/usr/bin/env python3
"""Gzip-pack web_src/ assets into data/ for ESP32-S2 LittleFS and verify storage budget."""

import gzip
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB_SRC = ROOT / "web_src"
DATA_DIR = ROOT / "data"
BUDGET_BYTES = 250 * 1024
LITTLEFS_PARTITION_BYTES = 0x2D0000  # from partitions.csv (spiffs)
MAX_USERS = 3
PER_USER_SAVE_BUDGET = 220 * 1024    # ~4 gzipped states + thumbs + .sav files
MIN_FREE_FLASH_BYTES = 64 * 1024


def pack_assets() -> None:
    total_gz_bytes = 0
    packed_files = []

    for src_path in sorted(WEB_SRC.rglob("*")):
        if not src_path.is_file():
            continue
        rel = src_path.relative_to(WEB_SRC)
        dst_path = DATA_DIR / (str(rel) + ".gz")
        dst_path.parent.mkdir(parents=True, exist_ok=True)

        raw = src_path.read_bytes()
        compressed = gzip.compress(raw, compresslevel=9, mtime=0)
        dst_path.write_bytes(compressed)

        total_gz_bytes += len(compressed)
        packed_files.append((str(rel) + ".gz", len(raw), len(compressed)))

    # Include non-ROM uncompressed metadata in data/ (games.json, placeholder.svg)
    extra_bytes = 0
    for extra_rel in ("games.json", "covers/placeholder.svg"):
        p = DATA_DIR / extra_rel
        if p.exists():
            sz = p.stat().st_size
            extra_bytes += sz
            packed_files.append((extra_rel, sz, sz))

    print(f"{'Asset':<32} {'Raw':>9} {'LittleFS':>9}")
    print("-" * 52)
    for name, raw_sz, fs_sz in packed_files:
        print(f"{name:<32} {raw_sz:>8}B {fs_sz:>8}B")
    print("-" * 52)
    grand_total = total_gz_bytes + extra_bytes
    print(f"Total non-ROM LittleFS usage: {grand_total:,} bytes ({grand_total / 1024:.1f} KB)")
    print(f"Storage budget (250 KB):      {BUDGET_BYTES:,} bytes")
    if grand_total > BUDGET_BYTES:
        raise SystemExit(f"ERROR: Exceeded 250 KB budget by {grand_total - BUDGET_BYTES:,} bytes!")
    print("Budget check: PASS")

    total_data_bytes = sum(p.stat().st_size for p in DATA_DIR.rglob("*") if p.is_file())
    reserved_user_bytes = MAX_USERS * PER_USER_SAVE_BUDGET + MIN_FREE_FLASH_BYTES
    free_after_data = LITTLEFS_PARTITION_BYTES - total_data_bytes
    print(f"Total data/ (with ROMs+covers): {total_data_bytes:,} bytes ({total_data_bytes / 1024:.1f} KB)")
    print(f"Free flash before saves:        {free_after_data:,} bytes ({free_after_data / 1024:.1f} KB)")
    print(f"Save reserve ({MAX_USERS} users + 64KB):  {reserved_user_bytes:,} bytes ({reserved_user_bytes / 1024:.1f} KB)")
    if free_after_data < reserved_user_bytes:
        print(f"WARNING: Remaining flash ({free_after_data / 1024:.1f} KB) is below {MAX_USERS}-user reserve ({reserved_user_bytes / 1024:.1f} KB)!")
    else:
        print(f"User-space check ({MAX_USERS} users): PASS")


if __name__ == "__main__":
    pack_assets()
