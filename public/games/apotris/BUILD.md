# Building the bundled Apotris 4.1.0 GBA source

Download [apotris-4.1.0-gba-source.tar.gz](./apotris-4.1.0-gba-source.tar.gz).
It contains the complete official `v4.1.0` source tree at commit
`892b7317a200df30430a89556552d0d27218a3ba`, including game code, graphics,
audio, original build scripts and notices. The GBA target's 13 dependencies
and build submodules are expanded locally in `subprojects/`.

## Prerequisites

Use a native C/C++ compiler, Python 3, Meson 1.3 or newer, Ninja, and an
`arm-none-eabi-gcc` C/C++ toolchain on `PATH`. Upstream recommends ARM GNU
Toolchain 13.2 or newer. These general-purpose tools are not bundled.
The original [build guide](./UPSTREAM-BUILD.md) and the source's `Dockerfile`
describe upstream's environment and optional Docker build.

## Build from this archive

```sh
tar -xzf apotris-4.1.0-gba-source.tar.gz
cd apotris-4.1.0
meson setup --wrap-mode=nodownload --cross-file=meson/gba.ini --buildtype=release build-gba
meson compile -C build-gba
```

The output is `build-gba/Apotris.gba`. `--wrap-mode=nodownload` prevents
Meson from silently downloading missing source. Existing upstream Meson
`patch_directory` build-file overlays have already been applied to their
local dependency directories. Game code and assets are unchanged.

This package covers the GBA release. It does not expand submodules used
only by desktop, browser-native, Switch or 3DS ports. Those platforms are
not part of this distribution's executable.

## Exactness and verification

- The playable `apotris.gba` is extracted unchanged from the author's
  official `Apotris-v4.1.0GBA.zip`, not compiled or patched by this project.
- All 50 matching audio/resource files in the official binary package
  equal the files in the `v4.1.0` source archive byte for byte.
- Each supplied dependency is recorded in [SOURCE-MANIFEST.json](./SOURCE-MANIFEST.json).
  Tagged and commit-pinned references retain their exact revisions.
- Upstream's `maxmod.wrap` names moving branch `master`, not a build SHA.
  The package fixes it at `cbb3c3b82a676bd12003916634d66674c6405df4`, the last
  commit on that branch before the release timestamp. Upstream's
  `posprintf.wrap` names `main`; its current tip
  `28f354f07b0a1a242135da0787a5f0bd1cfb05df` predates this release.
- A fresh compilation and byte-identical reproduction of the author's
  binary have not been performed. The upstream release does not publish
  its complete compiler environment or its exact moving-branch checkout.

The full upstream license and copyright notices are preserved inside the
archive. See [LICENSE.txt](./LICENSE.txt), [CREDITS.md](./CREDITS.md) and
[SOURCES.md](./SOURCES.md). If redistributing this game, keep the source,
license, notices and source-download access with it.
