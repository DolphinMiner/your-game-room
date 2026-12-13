# Your Game Room

**English** · [简体中文](README.zh-CN.md) | [Play](#start-playing) · [Controls](#controls) · [Import](#bring-a-cartridge-and-keep-your-save)

It’s a summer night in 2004. Pick a game off the shelf, slide the cartridge into the console and settle in front of the CRT. This 3D room runs in your browser, with **7 games ready to play** and space for your own GBA collection.

[![A Pokémon Emerald battle on the CRT beside a bookshelf and a window overlooking the city at night](docs/images/night-battle.png)](docs/images/night-battle.png)

*Screenshots show a personal collection. Games like Pokémon Emerald require [your own cartridge file](#bring-a-cartridge-and-keep-your-save).*

## Start playing

You’ll need **Node.js 22.12+**, npm and a browser with WebGL 2. Clone the project and start the local server.

```sh
git clone https://github.com/DolphinMiner/your-game-room.git
cd your-game-room
npm ci
npm run dev
```

Open the address printed by Vite, usually [http://127.0.0.1:5173](http://127.0.0.1:5173). Choose **Pick a game → Lantern Lane → Insert**. Use the arrow keys to move and Space to toggle the lights around you. You can play right away without an account or extra files.

The room starts in English. Choose **[Options](docs/images/options-en.jpg) → Language → 简体中文** to switch to Chinese. Your browser remembers your choice.

## Pick a case off the shelf

Drag a case to turn it around. Press **F** to read the back or use the arrow keys to browse. Mark a favorite, jot down a note or give a game of your own a custom cover and spine.

<p align="center">
  <a href="docs/images/case-fire-emblem.png"><img src="docs/images/case-fire-emblem.png" width="348" alt="Fire Emblem The Sacred Stones box front and the option to load a matching GBA file"></a>
  <a href="docs/images/case-kirby.png"><img src="docs/images/case-kirby.png" width="375" alt="Kirby and the Amazing Mirror case turned to show its spine and front cover"></a>
</p>

The [library](docs/images/library-en.jpg) starts with **67 cases**. The public release generates illustrated covers for the retail catalog. Search by English or Chinese title, game code or note. The play diary tracks your time, scores and completed games.

- **7 playable games** include five originals (Lantern Lane, Sunset Post, Neon Breaker, Star Signal and Snake Club) plus Apotris and BlindJump running locally through mGBA WebAssembly.
- **55 GBA cases** take a matching game file. Import another game to add a new case to your shelf.
- **5 Nintendo DS cases** are for browsing only.

## Take a seat by the TV

Games start on the big screen. Press **V** to play on the room’s CRT and **V** again to switch back without losing your place. Press **F** for fullscreen or **H** for GBA HD upscaling.

<p align="center">
  <a href="docs/images/room-at-night.png"><img src="docs/images/room-at-night.png" width="381" alt="A wide view of the room with the game on TV, a glowing floor lamp and the city beyond the window"></a>
  <a href="docs/images/crt-emerald.png"><img src="docs/images/crt-emerald.png" width="342" alt="Close-up of the CRT showing a dialogue box outside a house in Pokémon Emerald"></a>
</p>

Choose **Sit by the window** and click the glass to cycle through clear skies, rain and snow. Click the desk lamp to turn it on or off. **Room setup** groups time and lighting under **Mood**, the console, rug and poster under **Decor**, and display and controller settings under **Play**. **Options** has separate sliders for game and room volume.

## Controls

| Where | Action |
| --- | --- |
| Room | Drag to look, WASD or arrows to walk, scroll to zoom |
| Library | `/` to search, `?` for help and keyboard access to objects |
| Case | Drag to rotate, F to flip, arrows to browse, Enter to insert, Esc to put back |
| Playing | V switches TV and big screen, F toggles fullscreen, H enables GBA HD upscaling, P pauses or resumes, Esc returns to the room after leaving fullscreen |
| Sound | − / + adjust game volume, M toggles mute |
| GBA | Arrows or WASD to move, Z or Space for A, X for B, Enter for Start, Shift for Select, Q / E for L / R |
| Originals | R restarts the current game. The magazine has a guide for each game. |

The language setting applies to the room, catalog, labels, help and five original games. Imported games, custom names and notes keep their original language.

A standard gamepad and touch controls are available during play. GBA games keep their 3∶2 aspect ratio. **Options → Display** also offers original pixels, scanlines and soft scaling. The HD filter smooths diagonal outlines and keeps text sharp using the original 240 × 160 frame. It cannot recover artwork detail absent from the cartridge.

## Bring a cartridge and keep your save

1. Open **Library → Import** or drop a raw `.gba` file up to 32 MiB into the Library. Use a file you have permission to use.
2. Preview the case, optionally choose front and back images, then select **Add to shelf**. You can also load a matching file into a catalog case.
3. Save **inside the game**. Pause and open **Options → Console & saves** to export a `.sav`, import one or restore the last backup. A restart ends the current session.

Imports, artwork, records and saves live in browser storage. The file hash identifies the save. Switching browser, host or port gives you different storage. Export saves before clearing site data. For automatic discovery on your machine, see [Game collection](game-collection/README.md).

## Development

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Node tests, including translation and catalog checks |
| `npm run build` | Build the static site in `dist/` |
| `npm run preview` | Serve the current build locally |
| `npm run test:languages` | Exercise language changes, persistence, search, gameplay and mobile layouts in Chromium |
| `npm run test:e2e` | Run the full room and player flows with screenshots in `work/e2e/` |
| `npm run export:source` | Create the public source ZIP from the committed Git tree |

Install the test browser once with `npx playwright install chromium` or use installed Chrome. For GBA play, serve the app on localhost or HTTPS with both of these HTTP response headers. The Vite servers set them automatically.

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

### Project map

| Path | Contents |
| --- | --- |
| [src/main.js](src/main.js) · [src/state.js](src/state.js) | Application entry, input and room transitions |
| [src/room/](src/room/) | Three.js scene, furniture, lighting, audio and physical cases |
| [src/library/](src/library/) | Catalog, search, journal, case editor and artwork |
| [src/player/](src/player/) | GBA runtime, saves, controller input and display scaling |
| [src/games/](src/games/) | Five original games |
| [src/i18n/](src/i18n/) · [src/styles/](src/styles/) | Language resources, catalog copy and responsive styles |
| [public/](public/) | Runtime assets, distributed games and their source archives |
| [tests/](tests/) · [scripts/](scripts/) | Unit tests, browser checks and packaging |
| [docs/](docs/) | [Product](docs/PRODUCT.md), [design](docs/DESIGN.md) and [release guide](docs/RELEASING.md) |

## Contributing and licensing

See [Contributing](CONTRIBUTING.md) for local checks, translation guidelines and pull requests. Please follow the [code of conduct](CODE_OF_CONDUCT.md). Report security issues [privately](SECURITY.md).

The original code is licensed under [Apache-2.0](LICENSE). Read [NOTICE](NOTICE) and [third-party notices](THIRD_PARTY.md) for separate game, emulator, font and artwork terms. BlindJump has additional media restrictions. Public source exports use generated case art and exclude private cartridges, standalone retail cover scans, saves and Git history. Follow the [release guide](docs/RELEASING.md) before publishing a private checkout.
