# Game collection

**English** · [简体中文](README.zh-CN.md) · [Back to the project](../README.md)

The room discovers local GBA cartridges on startup. Place a raw `.gba` file in [gba/](gba/) or create `local-cartridges/` at the project root. Restart `npm run dev` or `npm run preview`, open the loopback address and choose **My shelf**. Matching files share one case and save identity.

| Game | How to play | Files and credits |
| --- | --- | --- |
| Apotris 4.1.0 | Insert from the middle shelf | [GBA release, source and notices](../public/games/apotris/) |
| BlindJump 2021.11.20.0 | Insert from the middle shelf | [GBA release, source and notices](../public/games/blindjump/) |
| Personal GBA games | Use the folders above or choose **Library → Import** | Bring your own file, up to 32 MiB |

Keep private files out of Git and `public/`. The local server lists case metadata first and sends the game bytes to the browser on insertion. Both cartridge folders are outside the static build. Removing a disk-backed case hides it in this browser and keeps its file on disk. Reimport it to bring it back.

A browser import is also available on a static deployment. It stores the file in IndexedDB. See [saves and backups](../README.md#bring-a-cartridge-and-keep-your-save).
