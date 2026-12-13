# Building BlindJump 2021.11.20.0

The supplied `blindjump-2021.11.20.0-source.tar.gz` is the unchanged archive
of the official release commit `5d17b22a0e4ce7a8288265b026ad6182900ea2f6`.
It includes the game, original art/audio sources, generated GBA asset
data, scripts, build files and the four `external/libgba` source files
used by the GBA build. There are no Git submodules to fetch.

Install devkitPro's GBA development tools, including devkitARM and
`gbafix`, and CMake. Set `DEVKITPRO` and `DEVKITARM` to the installed
toolchain directories, as required by upstream `build/devkitarm.cmake`.

```sh
tar -xzf blindjump-2021.11.20.0-source.tar.gz
cd blind-jump-portable-5d17b22a0e4ce7a8288265b026ad6182900ea2f6/build
cmake -DCMAKE_TOOLCHAIN_FILE="$PWD/devkitarm.cmake" .
cmake --build .
```

The result is `build/BlindJump.gba`. The default build uses the included
generated asset data. Rebuilding graphics from edited images additionally
requires the upstream conversion tools, including grit and Python; see
the archive's `build/README.md` and [original project README](./UPSTREAM-README.md).

The source includes the author's original Dockerfile, which installs a
build environment and clones a repository. To build this exact version,
use the supplied archive or pinned commit rather than that Dockerfile's
default branch checkout. General-purpose compiler/toolchain packages are
not copied into this distribution.

This room uses the author's official release binary unchanged. A fresh
build or byte-identical reproduction has not been performed. Upstream
does not pin all host/toolchain package versions, so the build guide is
not a claim that today's toolchain will reproduce the binary byte for byte.

Retain [LICENSE.txt](./LICENSE.txt), [CREDITS.md](./CREDITS.md), original
file notices and the source archive if redistributing the game. Media
permissions have their own noncommercial boundary; see [SOURCES.md](./SOURCES.md).
