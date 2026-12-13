# Apotris：游戏、源码与许可

本房间内置 **Apotris 4.1.0 的完整 GBA 正式版**，作者为 **akouzoukos 与贡献者**。
它是可直接游玩的独立方块游戏；本项目没有修改游戏 ROM。

- [游戏文件](./apotris.gba) — 4,194,304 字节
- [对应版本 GBA 源码包](./apotris-4.1.0-gba-source.tar.gz) — 包含图像、音频、构建脚本及本地 GBA 依赖
- [完整 AGPL-3.0 许可证](./LICENSE.txt)
- [作者、音乐与组件致谢](./CREDITS.md)
- [构建说明与验证范围](./BUILD.md)
- [精确版本、依赖与校验清单](./manifest.json)

## 官方出处

作者的[官网正式下载页](https://akouzoukos.com/apotris/downloads)列出 v4.1.0，
GBA 下载指向其
[官方发行包](https://apotrisstorage.blob.core.windows.net/binaries/Apotris-v4.1.0GBA.zip)。
官网的 “Source Code” 按钮指向作者的
[Gitea 仓库](https://gitea.com/akouzoukos/apotris)。GitHub 同名仓库已迁移，仅作信息与问题追踪。

对应源码为 [v4.1.0 tag](https://gitea.com/akouzoukos/apotris/src/tag/v4.1.0)，
提交 `892b7317a200df30430a89556552d0d27218a3ba`，标签时间为 2025-04-18。
使用该标签下真实的 `LICENSE.txt`（GNU Affero GPL v3）；`meson.build`
中简写的 `GPL3` 没有被当成另一份授权依据。

游戏文件与源码可以按照所附 AGPL 条款再分发、修改；需要保留许可与版权说明，
并为接收者提供对应源码。本目录随游戏实际提供源码文件，非仅外部网址。
本项目采用原样分发；不以游戏作者名义背书房间产品。
组件原有许可继续适用，详见归档内各组件的许可证。

## 文件与验证

`apotris.gba` 从官方 zip 中的 `Apotris.gba` 原样提取：

```text
SHA256 e5e7b124407d97cb1268b3bde4239bd2f018e133b1cb7990a635fc01937e78f6
```

已检查官方 zip 完整性、GBA 标头校验、版本字符串与源包中的 50 份音频/资源一致性。
本地封面来自同版源码中的 `dist/Apotris-switch.jpg`，原样保存为 `upstream-cover.jpg`。

源码包包含完整官方标签树及 GBA 构建所用的 13 个依赖/工具源代码。
保留了其原始许可，并补齐上游 Meson 的构建文件覆盖层。
上游有一项依赖使用移动分支而非精确 SHA；此处按发行日期固定，
具体说明见 [BUILD.md](./BUILD.md)。未宣称与作者构建环境字节级复现一致。

这里只分发 Apotris homebrew，不包含宝可梦或其他商业游戏的 ROM，也不包含主机 BIOS。
