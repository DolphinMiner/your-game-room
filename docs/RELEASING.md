# Preparing a public release

## Keep private history separate

A private fork may already contain commercial cartridge data, private saves or retail box scans in earlier commits. Changing visibility exposes reachable history. Keeping the private repository private and starting a **new repository from an inspected source archive** avoids transferring that history. Deleting a file in a later commit or adding it to `.gitignore` leaves earlier commits intact.

## Produce and verify the source archive

1. Check the intended commit with `git status` and `git log -1`. Run `npm test` and commit the release changes. The exporter reads `HEAD`, so uncommitted changes are omitted.
2. Run `npm run export:source`. The ZIP under `releases/` contains one source tree. It excludes Git metadata, both local cartridge folders’ contents, the private cover archive, browser data, test captures, dependencies and build output. The placeholder in `game-collection/gba/` preserves the folder.
3. Extract to a new empty directory. Inspect the files, including screenshots and every asset or bundled archive you added. Only the two documented GBA releases belong under `public/games/`. Their source archives, attribution and license files must travel with them. The exporter checks their ROM hashes.
4. In the extracted project, run `npm ci`, `npm test`, `npx playwright install chromium`, `npm run test:languages` and `npm run test:e2e`. Check the room in English and Chinese, generated covers, saves and controller input.
5. Start the public project with a fresh Git history in the inspected directory. Do not push old branches, tags or repository metadata. Check [third-party notices](../THIRD_PARTY.md), particularly the BlindJump media restrictions, before distribution.

## Deploy a static build

Build from that clean source tree with `npm run build`. Publish only the contents of `dist/` at the site root. Include the headers in the [setup guide](../README.md#development) on HTML, workers and emulator resources. Check that the browser reports `crossOriginIsolated` and that a built-in GBA game starts. Local folder discovery runs only on the local Vite servers. Browser import remains available on a static host.

## 中文发布提示

如果私有仓库的提交记录里出现过私人卡带或商业封面，请保持原仓库私有。先提交准备发布的改动，再运行 `npm run export:source`。解压并核对 `releases/` 中的源码包，在新目录里重新安装、测试、构建。确认后用清洁源码新建仓库，避免带入旧分支、标签或 Git 历史。静态网站只部署清洁源码构建出的 `dist/`。内置游戏及素材仍受各自的许可和使用条件约束。
