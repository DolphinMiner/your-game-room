# BlindJump：来源、源码与许可

本房间内置 Evan Bowman 的 **BlindJump 2021.11.20.0** 官方完整 GBA
发行版，供当前免费、本地 demo 游玩。ROM、游戏内容和官方截图均未修改。

- [游戏文件](./blindjump.gba) — 16,565,008 字节
- [同版完整源码](./blindjump-2021.11.20.0-source.tar.gz)
- [许可与商用边界](./LICENSE.txt)
- [作者和音乐署名](./CREDITS.md)
- [构建说明](./BUILD.md)
- [精确来源与 SHA256 清单](./manifest.json)

## 官方版本

- [作者游戏页](https://evanbowman.itch.io/blindjump)
- [官方 release 2021.11.20.0](https://github.com/evanbowman/blind-jump-portable/releases/tag/2021.11.20.0)
- 源码提交：`5d17b22a0e4ce7a8288265b026ad6182900ea2f6`
- 原始 ROM 文件名：`BlindJump.gba`；本地只改文件名，不改内容。
- 封面为同版源码 `imgs_for_readme/s2.png` 的原始游戏截图，原样保存为
  `upstream-cover.png`，仅用于标识这款游戏。

```text
ROM SHA256
597d11e93567f14f97ba4bc44bf41691b5e0fbac8dd169e6b559bb9086a1739d

Source archive SHA256
ff7b2294459f424993f8673744fd06ca7343fa979de1b50c9bef75235ac15461
```

## 许可边界

作者的同版 README 明确要求 GBA build 按 GPL 分发；本目录保留该原文，
并实际附上同版完整源码。核心代码的 MIT 许可和 libgba 原始 LGPL v2+
声明也一并保留。不能把这些代码许可等同于所有媒体均可无条件商用。

作者另外声明美术和角色设计未经许可不得商用，部分音乐也有非商业限制。
因此这里按原版整包的免费、非商业用途使用，不拆取素材制作其他作品，
不出售游戏。商用或独立复用媒体需要另行核实并取得相应许可。

已验证下载文件 SHA256、GBA 标头校验、同版源码版本宏、源码归档完整性，
以及封面与源文件字节一致。未进行游戏通关或字节相同的重新编译。
这里不包含商业宝可梦 ROM 或主机 BIOS。
