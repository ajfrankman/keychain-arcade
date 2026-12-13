#!/usr/bin/env python3
"""Sanity-check Lode Runner stages in web_src/mp/lode_runner.js.

Usage: python3 scripts/check_levels.py [path/to/lode_runner.js]
       python3 scripts/check_levels.py --txt levels.txt   (plain-text drafts)

Checks size (28x16), legend, spawns, gold count, and runs an OPTIMISTIC
reachability solver (ignores guards and pit refill timing, assumes dug bricks
stay open). If it says a level is unsolvable, it really is; if it passes, the
level is at least possible, so still playtest it.
"""
import re
import sys
from pathlib import Path

COLS, ROWS = 28, 16
DEFAULT = Path(__file__).resolve().parent.parent / "web_src" / "mp" / "lode_runner.js"


def load_stages(path):
    text = Path(path).read_text()
    m = re.search(r"const stages = \[(.*?)\n  \];", text, re.S)
    if not m:
        raise SystemExit("could not find `const stages = [` block")
    body = m.group(1)
    stages = []
    for block in re.findall(r"\[\s*((?:'[^']*',?\s*)+)\]", body):
        stages.append(re.findall(r"'([^']*)'", block))
    return stages


def load_txt(path):
    """Plain-text levels: '== name' line, then 16 rows. '|' and spaces are ignored."""
    stages, cur = [], None
    for line in Path(path).read_text().splitlines():
        if line.startswith("=="):
            cur = []
            stages.append(cur)
        elif line.strip() and cur is not None:
            cur.append(line.replace("|", "").strip())
    return stages


def solve(stage):
    """Return (errors, info)."""
    errs = []
    g = [list(r) for r in stage]
    gold, pq = [], {}
    guards = 0
    for y in range(ROWS):
        for x in range(COLS):
            c = g[y][x]
            if c in "$*":
                gold.append((x, y))
            elif c in "PQ":
                pq[c] = (x, y)
            elif c == "G":
                guards += 1
    if "P" not in pq or "Q" not in pq:
        errs.append("needs one P and one Q spawn")
        return errs, {}
    if len(gold) == 0 or len(gold) > 24:
        errs.append(f"gold count {len(gold)} (want 1-24)")
    if not any(g[0][x] == "E" for x in range(COLS)):
        errs.append("no E escape ladder reaching row 0")

    def reach(start_set, dug, escape):
        def cell(x, y):
            if x < 0 or x >= COLS or y < 0 or y >= ROWS:
                return "@"
            c = g[y][x]
            if (x, y) in dug:
                return "."
            return c

        def solid(x, y):
            return cell(x, y) in "#@"

        def solid_orig(x, y):
            if x < 0 or x >= COLS or y < 0 or y >= ROWS:
                return True
            return g[y][x] in "#@"

        def ladder(x, y):
            c = cell(x, y)
            return c == "H" or (escape and c == "E")

        def rope(x, y):
            return cell(x, y) in "-*"

        def passable(x, y):
            return not solid(x, y)

        def supported(x, y):
            return solid_orig(x, y + 1) or ladder(x, y + 1) or ladder(x, y) or rope(x, y)

        seen = set(start_set)
        stack = list(start_set)
        new_dug = set()
        while stack:
            x, y = stack.pop()
            nxt = []
            if y + 1 < ROWS and passable(x, y + 1):
                nxt.append((x, y + 1))
            if supported(x, y):
                for d in (-1, 1):
                    if 0 <= x + d < COLS and passable(x + d, y):
                        nxt.append((x + d, y))
                    # dig diagonally down
                    if (
                        0 <= x + d < COLS
                        and y + 1 < ROWS
                        and cell(x + d, y + 1) == "#"
                        and cell(x + d, y) in ".-*$GPQ"
                    ):
                        new_dug.add((x + d, y + 1))
            if ladder(x, y) and y > 0 and passable(x, y - 1):
                nxt.append((x, y - 1))
            for n in nxt:
                if n not in seen:
                    seen.add(n)
                    stack.append(n)
        return seen, new_dug

    def closure(start, escape):
        dug = set()
        while True:
            seen, nd = reach({start}, dug, escape)
            if nd <= dug:
                return seen, dug
            dug |= nd

    for name, start in pq.items():
        seen, dug = closure(start, False)
        miss = [p for p in gold if p not in seen]
        if miss:
            errs.append(f"{name} cannot reach gold at {miss}")
            continue
        seen2, _ = closure(start, True)
        # after all gold is collected the E ladder works; allow dug state to carry over
        seen2, _ = reach(seen, dug, True)
        top = [x for x in range(COLS) if g[0][x] in "EH" and (x, 0) in seen2]
        if not top:
            errs.append(f"{name} cannot reach the escape ladder top")
    return errs, {"gold": len(gold), "guards": guards}


def main():
    args = [a for a in sys.argv[1:] if a != "--txt"]
    path = args[0] if args else DEFAULT
    stages = load_txt(path) if "--txt" in sys.argv else load_stages(path)
    bad = 0
    for i, st in enumerate(stages, 1):
        errs = []
        if len(st) != ROWS:
            errs.append(f"{len(st)} rows (want {ROWS})")
        for r, row in enumerate(st):
            if len(row) != COLS:
                errs.append(f"row {r} has {len(row)} chars (want {COLS})")
            for ch in row:
                if ch not in ".#@H-*$EPQG":
                    errs.append(f"row {r} bad char {ch!r}")
                    break
        info = {}
        if not errs:
            errs, info = solve(st)
        status = "OK " if not errs else "BAD"
        print(f"stage {i:2d}: {status} gold={info.get('gold','?')} guards={info.get('guards','?')}")
        for e in errs:
            print("   -", e)
        bad += bool(errs)
    print(f"{len(stages)} stages, {bad} with problems")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
