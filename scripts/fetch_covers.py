#!/usr/bin/env python3
"""Download official box art from libretro-thumbnails and resize to 160x220 JPEG via macOS sips."""

import subprocess
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COVERS_DIR = ROOT / "data" / "covers"

NES_BASE = "https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Nintendo_Entertainment_System/master/Named_Boxarts/"
GB_BASE = "https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Game_Boy/master/Named_Boxarts/"

CANDIDATES = [
    ("smb", NES_BASE, ["Super Mario Bros. (World).png", "Super Mario Bros. (Japan, USA).png"]),
    ("smb3", NES_BASE, ["Super Mario Bros. 3 (USA).png", "Super Mario Bros. 3 (USA) (Rev 1).png"]),
    ("dig_dug", NES_BASE, ["Dig Dug (Japan).png", "Dig Dug II - Trouble in Paradise (USA).png"]),
    ("lode_runner", NES_BASE, ["Lode Runner (USA).png"]),
    ("dr_mario", NES_BASE, ["Dr. Mario (Japan, USA).png", "Dr. Mario (Japan, USA) (En).png"]),
    ("galaga", NES_BASE, ["Galaga - Demons of Death (USA).png", "Galaga (Japan).png"]),
    ("pacman", NES_BASE, ["Pac-Man (USA) (Namco).png", "Pac-Man (USA) (Tengen).png"]),
    ("donkey_kong", NES_BASE, ["Donkey Kong (World) (Rev 1).png", "Donkey Kong (World) (Rev A).png", "Donkey Kong (USA).png"]),
    ("bomberman", NES_BASE, ["Bomberman (USA).png"]),
    ("excitebike", NES_BASE, ["Excitebike (Japan, USA).png", "Excitebike (Japan, USA) (En).png"]),
    ("contra", NES_BASE, ["Contra (USA).png"]),
    ("mega_man_2", NES_BASE, ["Mega Man 2 (USA).png"]),
    ("1943", NES_BASE, ["1943 - The Battle of Midway (USA).png"]),
    ("pokemon_yellow", GB_BASE, [
        "Pokemon - Yellow Version - Special Pikachu Edition (USA, Europe) (CGB+SGB Enhanced).png",
        "Pokemon - Yellow Version - Special Pikachu Edition (USA, Europe) (GBC,SGB Enhanced).png",
    ]),
    ("tetris", GB_BASE, ["Tetris (World) (Rev 1).png", "Tetris (World) (Rev A).png", "Tetris (World).png"]),
    ("super_mario_land", GB_BASE, ["Super Mario Land (World) (Rev 1).png", "Super Mario Land (World) (Rev A).png", "Super Mario Land (World).png"]),
    ("kirbys_dream_land", GB_BASE, ["Kirby's Dream Land (USA, Europe).png"]),
    ("marios_picross", GB_BASE, [
        "Mario's Picross (USA, Europe) (SGB Enhanced).png",
        "Mario's Picross (USA, Europe).png",
    ]),
]


def download_and_resize() -> None:
    COVERS_DIR.mkdir(parents=True, exist_ok=True)
    missing = []
    total_bytes = 0

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        for game_id, base_url, names in CANDIDATES:
            out_jpg = COVERS_DIR / f"{game_id}.jpg"
            if out_jpg.exists() and out_jpg.stat().st_size > 1000:
                sz = out_jpg.stat().st_size
                total_bytes += sz
                print(f"SKIP  {game_id}.jpg ({sz:,} B)")
                continue

            ok = False
            for fname in names:
                url = base_url + urllib.parse.quote(fname)
                raw_path = tmp / f"{game_id}.png"
                try:
                    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                    with urllib.request.urlopen(req, timeout=15) as resp:
                        data = resp.read()
                    if len(data) < 200 or not data.startswith(b"\x89PNG"):
                        continue
                    raw_path.write_bytes(data)
                    subprocess.run(
                        [
                            "sips",
                            "-s", "format", "jpeg",
                            "-s", "formatOptions", "68",
                            "-Z", "220",
                            str(raw_path),
                            "--out", str(out_jpg),
                        ],
                        check=True,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                    )
                    ok = True
                    break
                except Exception:
                    continue

            if not ok:
                missing.append(game_id)
                print(f"MISS  {game_id}")
                continue

            sz = out_jpg.stat().st_size
            total_bytes += sz
            print(f"OK    {game_id}.jpg ({sz:,} B)")

    print("-" * 40)
    print(f"Total covers size: {total_bytes:,} bytes ({total_bytes / 1024:.1f} KB)")
    if missing:
        print(f"Missing ({len(missing)}): {', '.join(missing)}")


if __name__ == "__main__":
    download_and_resize()
