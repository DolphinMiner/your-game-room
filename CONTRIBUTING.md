# Contributing to Your Game Room

Use English for shared documentation and filenames. When a change affects players, update both [English](README.md) and [Simplified Chinese](README.zh-CN.md) instructions.

Read the [code of conduct](CODE_OF_CONDUCT.md). Fork the repository and open a pull request against `main`. The **Room checks** workflow verifies the public file list, cartridge hashes, unit tests and browser flows. Resolve open review threads and update your branch before merging.

## Run a change locally

1. Use Node.js 22.12 or newer. Run `npm ci` and `npm run dev`.
2. Make a focused change on a branch. Keep the room usable without a network connection after installation.
3. Run `npm test` and `npm run build`. For UI changes, install Chromium with `npx playwright install chromium` and run `npm run test:languages`. Run `npm run test:e2e` for changes to controls, the shelf, play or saves.
4. Describe the user-visible result, checks performed and any known limitations in the pull request. Attach desktop and phone screenshots for visual changes. Remove private notes, images and game files from examples.

## Translation workflow

The initial locale is English. The selection lives under `your-game-room:language` in localStorage. A language change updates the existing room and player in place.

- Use a descriptive key in [en.json](src/i18n/en.json) and [zh-CN.json](src/i18n/zh-CN.json). Keep numbered placeholders such as `{0}` intact. Translate the whole sentence so the order can change.
- Read a string with `t('section.key')` when rendering. HTML uses `data-i18n` for leading text and separate attributes such as `data-i18n-aria-label` for accessible names. Maintain the English fallback in the markup.
- Keep game IDs, platform, colors and codes in [catalog.json](src/library/catalog.json). Put localized names, genres, descriptions, notes and controls in both `src/i18n/catalog.*.json` files. Never use translated text as a save key.
- For another locale, register its dictionaries in [i18n/index.js](src/i18n/index.js) and [collection.js](src/library/collection.js), add its native name to the language selector in [index.html](index.html), then extend parity tests and browser checks.
- Do not translate personal notes, user-provided filenames or the contents of a ROM. Test a switch during a paused game and on a narrow phone.

## Assets and saves

Use the bundled Apotris fixture or synthetic data for tests. Keep saves, personal cartridges, commercial box art and BIOS files out of commits. Run `node scripts/export-source.mjs --check-public` against your commit to check the release list and bundled cartridge hashes. Document the source, redistribution terms and any required source archives for new assets in [THIRD_PARTY.md](THIRD_PARTY.md). Avoid logging file contents. See the [release checklist](docs/RELEASING.md) before packaging.
