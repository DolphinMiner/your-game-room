# GBA core vendor provenance

Vendored on 2026-10-18 from the npm publisher's public release, with no runtime CDN requests.

- Package: [`@thenick775/mgba-wasm` 2.5.1](https://www.npmjs.com/package/@thenick775/mgba-wasm/v/2.5.1).
- Source: [thenick775/mgba, pinned source commit](https://github.com/thenick775/mgba/tree/e974b288bd7e5cfc7c7b96f8b4d32b673ddfb68c). This is the maintained `feature/wasm` fork of [mGBA](https://github.com/mgba-emu/mgba), not an official mGBA binary release.
- Tarball: https://registry.npmjs.org/@thenick775/mgba-wasm/-/mgba-wasm-2.5.1.tgz
- License: Mozilla Public License 2.0, preserved in `LICENSE`, retrieved from the exact source commit. Corresponding source is available at the pinned repository link above. Runtime files are unmodified.
- Publisher metadata, package tarball integrity and source `gitHead` are preserved in `package-provenance.json`. Tarball SHA-512 integrity was verified before extraction.
- Runtime files: `mgba.js` and `mgba.wasm`. `mgba.d.ts`, `README.md`, and `PACKAGE.json` preserve the package's API and build metadata. Debug source maps are omitted.

The adapter uses only GBA ROM bytes supplied by the host, a 240×160 canvas, manual button input, native battery saves, and sound. Core auto-save states, rewind, and automatic keyboard capture are disabled. The core's built-in BIOS replacement is used; no Nintendo BIOS or commercial game ROM is included.

`/data` is the core's IndexedDB-backed filesystem. Battery save filenames contain the SHA-256 of the ROM; the ROM itself is held only in `/tmp` inside the core. `FSSync()` is awaited before reporting persistence success. Save errors reject and are reported separately from fatal core failures. The adapter retains exportable save bytes after a failed stop-time sync. A completed game save is still necessary; this does not invent progress or replace the game's own save operation.

The host must serve COOP `same-origin` and COEP `require-corp`; WebGL2, WebAssembly, SharedArrayBuffer, and IndexedDB are required. AudioContext resume must originate from an allowed browser user gesture. A tab/page termination can interrupt asynchronous browser storage; in-game battery-change callbacks reduce this window, while stop awaits the final synchronization.

## Checksums

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `mgba.js` | 246508 | `98e6f460fa2f95846bf79c3b1c42ecf3acca0ce11937ba0d4aa693438402a473` |
| `mgba.wasm` | 1833656 | `c4c647d455840df684396b0a03833c1c2332793b73fabbba37d64323ad0c4c8d` |
| `LICENSE` | 16726 | `fab3dd6bdab226f1c08630b1dd917e11fcb4ec5e1e020e2c16f83a0a13863e85` |
