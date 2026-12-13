# Local PBR texture sources

Downloaded on 2026-10-18 from Poly Haven's official public API and download host. These files are locally served assets; the demo does not require a live Poly Haven API call.

All four source assets are released under **CC0 1.0**. Poly Haven explicitly permits redistribution and commercial use of its asset files. Source/license: https://polyhaven.com/license and https://creativecommons.org/publicdomain/zero/1.0/ . API information: https://polyhaven.com/our-api . Powered by Poly Haven.

The JPGs are the original 1K download files, renamed locally without recompression or format conversion. `*-normal.jpg` uses the **OpenGL** normal convention. Use sRGB for diffuse maps, and linear/non-color data for normal and roughness maps.

| Local prefix | Source asset | Measured tile size | Appearance / use |
| --- | --- | --- | --- |
| `wood` | [Wood Floor](https://polyhaven.com/a/wood_floor) | 1.70 × 1.70 m | Warm brown narrow floorboards, includes board joints. Grain runs vertically in the source image. |
| `plaster` | [Plaster Grey 04](https://polyhaven.com/a/plaster_grey_04) | 1.50 × 1.50 m | Low-contrast grey plaster with irregular fine surface texture. No grid pattern. |
| `fabric` | [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) | 0.27008 × 0.27570 m | Plain grey woven cloth. Slightly non-square source image. |
| `timber` | [Wood Table 001](https://polyhaven.com/a/wood_table_001) | 1.50 × 1.50 m | Fine red-brown finished furniture wood. |

Dimensions are from `https://api.polyhaven.com/assets?t=textures`, converted from millimeters to meters. Download URLs and expected MD5 hashes came from `https://api.polyhaven.com/files/{asset_id}`. Each downloaded file was checked against that MD5 and JPEG magic bytes.

| File | Original download URL | MD5 |
| --- | --- | --- |
| `wood-diff.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_floor/wood_floor_diff_1k.jpg | `b7e927d2bf2f8f103820ff3890c8407c` |
| `wood-normal.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_floor/wood_floor_nor_gl_1k.jpg | `620f174d2c09b579c5d02d37b2106668` |
| `wood-rough.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_floor/wood_floor_rough_1k.jpg | `36146634f1dbd1bc30cd071857584c10` |
| `plaster-diff.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plaster_grey_04/plaster_grey_04_diff_1k.jpg | `bc8a1530a637d36865f90c86391c75c4` |
| `plaster-normal.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plaster_grey_04/plaster_grey_04_nor_gl_1k.jpg | `d1ada132c3eea7bee3abe7624c592391` |
| `plaster-rough.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plaster_grey_04/plaster_grey_04_rough_1k.jpg | `ef0f4120c0b1085db4f6a08f7a0b197d` |
| `fabric-diff.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/poly_wool_herringbone/poly_wool_herringbone_diff_1k.jpg | `5c0981092ba0129d5951720ea23d50c2` |
| `fabric-normal.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/poly_wool_herringbone/poly_wool_herringbone_nor_gl_1k.jpg | `a6371d03b033a1c20e1c2758136ac757` |
| `fabric-rough.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/poly_wool_herringbone/poly_wool_herringbone_rough_1k.jpg | `9f85f667517ee9c7f3cc85214058a7d8` |
| `timber-diff.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_table_001/wood_table_001_diff_1k.jpg | `56652a7339b16a76afad20d3585f66ea` |
| `timber-normal.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_table_001/wood_table_001_nor_gl_1k.jpg | `6360e09967add8baecaa5ecc55fb5e03` |
| `timber-rough.jpg` | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_table_001/wood_table_001_rough_1k.jpg | `05b60bd20a1cc4355c5d73a99b245d44` |
