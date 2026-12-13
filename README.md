# Keychain Arcade (ESP32-S2 Mini)

A tiny, self-contained, offline arcade. A ~\$5 ESP32-S2 Mini board creates its own Wi-Fi network; you join it with a phone or laptop, and a game library opens in your browser. Power it from any USB charger.

It includes:
* **14 built-in browser games**:
  * **13 multiplayer / race games** (Lode Runner JS, 2048 Race, Minesweeper Race, Slingshot Golf, Reaction Duel, Tron Lightcycles, Flick Sumo, Dots & Boxes, Air Hockey, Tank Duel, Wordle Duel, Battleship, Mastermind) for 2–6 devices over Wi-Fi (plus local pass-and-play/solo modes on supported games).
  * **Sudoku** (1P browser game).
* **A retro emulator frontend** (NES and Game Boy) that runs *games you supply yourself*. **No ROMs or cover art are included in this repository.**

## How it works

```
 Phone / laptop  <--- Wi-Fi --->  ESP32-S2 Mini
   (browser)                       ├─ Wi-Fi access point (its own network, no internet)
   runs the games                  ├─ tiny web server (serves the files below)
   runs the emulators              ├─ flash storage (LittleFS) holding web pages, ROMs, saves
                                   └─ WebSocket relay (passes multiplayer messages between players)
```

* The ESP32 is **just a file server and message relay**. It is far too small to run emulators.
* Your phone downloads the emulator (JavaScript/WebAssembly) and the game file from the board, then **runs everything locally**. That is why games run at full speed.
* Multiplayer games run in each player's browser. The board relays messages between them.
* In-game SRAM saves (`.sav` for battery-backed Game Boy games) and **4 save-state slots with screenshot thumbnails** (NES & Game Boy) are stored on the board's flash for up to `3` saved user profiles (`max_users` in `src/main.cpp`), with **Guest mode** for extra multiplayer players and **local `.state` / `.sav` file download & load-from-device** for everyone.
* It never connects to other Wi-Fi networks, and when powered from a charge-only USB cable or wall adapter it doesn't present itself as a USB device.

Default network: `Keychain Arcade - <NAME>`, password `keychainarcade`. Once connected, open a browser and go to `http://192.168.4.1/`. There is no captive portal, so the page won't pop up on its own.

## Legal note: ROMs and cover art

This repo ships **only the original code and the original browser games**. Commercial game ROMs and box art are copyrighted, so they are **not included and must not be committed**. `.gitignore` blocks `data/roms/` and `data/covers/` (and `.nes`, `.gb`, `.gbc`, `.sav` files) to prevent accidents.

The Emulator games stay hidden in the UI until you toggle the **Illegal** filter (it's funny). Without any ROMs, the arcade works fine with the built-in browser games.

## What you need

* An **ESP32-S2 Mini** board (LOLIN/Wemos S2 Mini, 4 MB flash).
* *(Optional)* A 3D-printed enclosure from [keychain_arcade_case.step](keychain_arcade_case.step).
* A USB **data** cable (needed once for flashing).
* A computer (Mac, Linux, or Windows) with:
  * [PlatformIO](https://platformio.org/install) (the VS Code extension is easiest, or the `pio` command line tool)
  * Python 3 (PlatformIO installs its own; you only need it separately for the helper scripts)

## Build and flash from source

You do two uploads: the **firmware** (the program) and the **filesystem** (web pages, games, ROMs).

1. Clone and open the project:
   ```
   git clone <this repo's URL>
   cd keychain-arcade
   ```
2. (Optional) Personalize it in [platformio.ini](platformio.ini) under `build_flags`:
   * `ARCADE_OWNER_NAME` becomes the Wi-Fi name suffix.
   * `ARCADE_WIFI_PASS` is the Wi-Fi password (8+ characters, or empty for an open network).
3. Plug in the board. Build and upload the firmware:
   ```
   pio run -t upload
   ```
4. Upload the filesystem (everything in the `data/` folder):
   ```
   pio run -t uploadfs
   ```
5. Unplug, replug, and look for the `Keychain Arcade - ...` Wi-Fi network.

If upload can't find the board, hold **BOOT**, tap **RST**, release **BOOT** to enter bootloader mode, then retry.

> `data/` already contains the pre-compressed web files, so step 4 works without extra tools. If you edit anything in `web_src/`, regenerate them first:
> ```
> python3 scripts/pack_web.py
> ```
> Edit files in `web_src/` and never edit the `.gz` files in `data/` directly.

## Adding your own ROMs

Skip this section if you only want the built-in browser games.

1. Obtain NES (`.nes`) or Game Boy (`.gb`) ROM files.
2. Compress each with gzip, and name it to match the `rom` entry in [data/games.json](data/games.json), plus `.gz`. For example, the entry `"rom": "/roms/tetris.gb"` needs `data/roms/tetris.gb.gz`:
   ```
   gzip -9 -c "My Tetris.gb" > data/roms/tetris.gb.gz
   gzip -9 -c "Super Mario Bros.nes" > data/roms/smb.nes.gz
   ```
3. Re-upload the filesystem:
   ```
   pio run -t uploadfs
   ```
4. On the arcade page, turn on the **Illegal** filter to show the emulator games.

The flash has only about 2.8 MB for everything, so ROMs have to be small. NES ROMs are typically 40–400 KB and Game Boy ROMs 32 KB–1 MB, so you can fit roughly a dozen or so. Anything not found shows a "ROM missing" message in the UI.

### Adding a game not in the list

Add an entry to [data/games.json](data/games.json):

```json
{ "id": "my_game", "title": "My Game", "system": "NES", "rom": "/roms/my_game.nes", "cover": "/covers/my_game.jpg", "has_save": false }
```

* `system` is `NES` or `GB`.
* `has_save: true` enables persistent saves for games with battery-backed saves (e.g. Pokémon).
* Then add `data/roms/my_game.nes.gz` and re-upload the filesystem.

## Adding cover art (optional)

Covers are small JPEGs (about 160×220) in `data/covers/`, named by game `id` (e.g. `data/covers/tetris.jpg`). Missing covers show a placeholder.

* Use your own images or screenshots, or art you have the right to use. **Don't commit box art** (it's git-ignored).
* [scripts/fetch_covers.py](scripts/fetch_covers.py) is a convenience that downloads box art from the public libretro-thumbnails project for **your personal local use**. It uses the macOS `sips` tool to resize, so on other systems resize images by hand. Run it with `python3 scripts/fetch_covers.py`.

Then re-run `pio run -t uploadfs`.

## Project layout

```
platformio.ini           Board config, Wi-Fi name/password, libraries
partitions.csv           Flash layout (small app area, ~2.8 MB for files)
keychain_arcade_case.step 3D-printable keychain enclosure (STEP)
src/main.cpp             Firmware: Wi-Fi AP, web server, save/state API, WebSocket relay
web_src/                 Editable web source (index.html, app.js, emulators, multiplayer games)
data/                    What gets uploaded to the board (gzipped web files, games.json)
  roms/                  YOUR ROMs go here (git-ignored)
  covers/                YOUR cover art goes here (git-ignored)
scripts/                 pack_web.py (compress + space check), check_levels.py, fetch_covers.py, upload helper
```

## Troubleshooting

* **Can't find the Wi-Fi network:** give it ~10 seconds after power-up, and make sure the board is getting 5V.
* **Phone says "no internet":** expected. Choose to stay connected.
* **A game says ROM missing:** the `.gz` file name doesn't match `games.json`, or you forgot `uploadfs`.
* **Filesystem upload fails with "no space":** your ROMs are too big in total. Remove some.

## Third-party components

Emulators in `web_src/emu/` are [jsnes](https://github.com/bfirsh/jsnes) (NES, Apache-2.0) and [binjgb](https://github.com/binji/binjgb) (Game Boy, MIT). See their projects for licenses.

## License

The code in this repository is released under the [MIT License](LICENSE): free to use, modify, and sell, as long as you keep the copyright notice (attribution). The license does not cover any ROMs or cover art you add yourself.

## Disclaimer

This project is not affiliated with or endorsed by Nintendo or any game publisher. All trademarks belong to their owners.
