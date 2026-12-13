# 你的游戏房

[English](README.md) · **简体中文** | [快速开始](#快速开始) · [操作](#操作) · [导入卡带](#导入卡带与备份存档)

回到 2004 年的夏夜，挑一盒游戏，插好卡带，坐到老电视前。浏览器里的这间 3D 游戏房有 **7 款内置游戏**，也给你的 GBA 收藏留了位置。

[![窗外是城市夜景，书架旁的老电视上正进行着一场《宝可梦 绿宝石》对战](docs/images/night-battle.png)](docs/images/night-battle.png)

*图中是个人收藏。《绿宝石》等商业游戏需[自行导入卡带文件](#导入卡带与备份存档)。*

## 快速开始

需要 **Node.js 22.12+**、npm 和支持 WebGL 2 的浏览器。克隆项目后启动本地服务。

```sh
git clone https://github.com/DolphinMiner/your-game-room.git
cd your-game-room
npm ci
npm run dev
```

打开终端显示的本机地址，通常是 [http://127.0.0.1:5173](http://127.0.0.1:5173)。

首次启动默认英文。选择 **[Options](docs/images/options-en.jpg) → Language → 简体中文** 即可切换，浏览器会记住你的选择。

第一局推荐 **挑一盘游戏 → 灯火巷 → 插入主机**。用方向键移动，按空格切换十字范围内的灯光。无需注册，也无需额外下载游戏。

## 从架上挑一盒

拖动卡盒看看书脊，按 **F** 翻到背面，用左右方向键换一盒。你可以收藏喜欢的游戏、写笔记，也可以给自己的卡带换封面、改书脊颜色。

<p align="center">
  <a href="docs/images/case-fire-emblem.png"><img src="docs/images/case-fire-emblem.png" width="348" alt="《火焰纹章 圣魔之光石》的卡盒正面，旁边可以载入匹配的 GBA 文件"></a>
  <a href="docs/images/case-kirby.png"><img src="docs/images/case-kirby.png" width="375" alt="转动《星之卡比 镜之迷宫》的卡盒，同时看到封面与书脊"></a>
</p>

[卡带目录](docs/images/library-zh.jpg)默认有 **67 盒游戏**，公开版的商业游戏封面由程序绘制。可以按中英文名称、游戏代码或笔记搜索。游玩手记会记录时长、成绩和通关情况。

- **7 款可以直接玩**。五款原创游戏是《灯火巷》《黄昏邮差》《霓虹弹球》《星际信号》和《贪吃蛇俱乐部》。Apotris 和 BlindJump 通过本机的 mGBA WebAssembly 核心运行。
- **55 盒 GBA 游戏**可以载入匹配的游戏文件。导入目录之外的游戏，架上就会多一盒。
- **5 盒 Nintendo DS 游戏**仅供翻阅。

## 坐到电视前

游戏默认在大屏启动。按 **V** 切到房间里的老电视，再按一次就能回到大屏，接着玩同一局。按 **F** 进入全屏，玩 GBA 时还可以按 **H** 开启高清增强。

<p align="center">
  <a href="docs/images/room-at-night.png"><img src="docs/images/room-at-night.png" width="381" alt="房间全景，电视和落地灯亮着，窗外是夜色中的城市"></a>
  <a href="docs/images/crt-emerald.png"><img src="docs/images/crt-emerald.png" width="342" alt="老电视特写，《宝可梦 绿宝石》的主角站在屋前，屏幕下方显示对话框"></a>
</p>

选 **去窗边坐坐**，点落地窗玻璃切换晴天、下雨和落雪，点台灯就能开关灯。打开 **布置房间**，可以在「氛围」里调时间和灯光，在「陈设」里换主机配色、地毯和海报，在「游玩」里调画面和按键。游戏与环境音量可以在「选项」里分别调节。

## 操作

| 场景 | 操作 |
| --- | --- |
| 在房间里 | 拖动环顾，WASD 或方向键走动，滚轮缩放 |
| 找游戏 | `/` 搜索，`?` 打开帮助和键盘物件入口 |
| 拿起卡盒 | 拖动旋转，F 翻面，左右键换盒，Enter 插卡，Esc 放回 |
| 游玩 | V 切换电视与大屏，F 切换全屏，H 开启 GBA 高清增强，P 暂停或继续。全屏时先按 Esc 退出全屏，再按 Esc 返回房间 |
| 声音 | − / + 调整游戏音量，M 静音或恢复 |
| GBA | 方向键或 WASD 移动，Z 或空格对应 A，X 对应 B，Enter 对应 Start，Shift 对应 Select，Q / E 对应 L / R |
| 原创游戏 | R 重新开始。房间里的游戏杂志收录了各款攻略 |

在 **[选项](docs/images/options-zh.jpg) → 语言** 中可以切回英文。房间、目录、卡盒文字、帮助和五款原创游戏会跟随切换。导入的游戏、自定义名称和笔记保留原文。

游玩时支持标准手柄和触屏按键。GBA 保持 3∶2 比例。在 **选项 → 画面滤镜** 中也可选择原像素、扫描线或柔和。高清增强基于原始 240 × 160 画面平滑斜线、保留文字笔画，无法还原原版素材中没有的细节。

## 导入卡带与备份存档

1. 在 **卡带目录 → 导入卡带** 中选择文件，或将有权使用的原始 `.gba` 文件拖入目录。文件最大 32 MiB。
2. 预览卡盒，按需上传封面和封底，点击 **放上卡架**。也可以拿起已有的 GBA 收藏，再载入匹配的文件。
3. 先在游戏里保存。暂停后打开 **选项 → 主机与存档**，可以导出或导入 `.sav`，也可以还原上次备份。重启主机会结束当前一局。

导入文件、封面、游玩记录和存档保存在浏览器中。文件内容的哈希值决定使用哪份存档。更换浏览器、主机名或端口会使用不同的存储空间。清除网站数据前请导出存档。希望本机启动时自动上架，可查看[游戏集合说明](game-collection/README.zh-CN.md)。

## 开发与测试

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行单元测试，检查翻译和游戏资料是否齐全 |
| `npm run build` | 构建静态网站到 `dist/` |
| `npm run preview` | 在本机预览构建结果 |
| `npm run test:languages` | 测试语言切换与记忆、搜索、游戏状态和手机布局 |
| `npm run test:e2e` | 验证房间与播放器的完整流程，截图保存在 `work/e2e/` |
| `npm run export:source` | 从已提交的 Git 版本生成公开源码压缩包 |

浏览器测试可用本机 Chrome，也可以先运行 `npx playwright install chromium`。GBA 需要在本机地址或 HTTPS 下运行。Vite 开发和预览服务已设置以下响应头，自行部署时也要配置。

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

### 项目目录

| 路径 | 内容 |
| --- | --- |
| [src/main.js](src/main.js) · [src/state.js](src/state.js) | 应用入口、输入与房间状态 |
| [src/room/](src/room/) | Three.js 场景、家具、灯光、声音与实体卡盒 |
| [src/library/](src/library/) | 游戏目录、搜索、手记、卡盒编辑和绘制 |
| [src/player/](src/player/) | GBA 核心适配、存档、手柄和画面缩放 |
| [src/games/](src/games/) | 五款原创游戏 |
| [src/i18n/](src/i18n/) · [src/styles/](src/styles/) | 语言资源、游戏介绍和响应式样式 |
| [public/](public/) | 运行时资源、内置游戏及对应源码 |
| [tests/](tests/) · [scripts/](scripts/) | 单元测试、浏览器测试与打包工具 |
| [docs/](docs/) | [产品说明](docs/PRODUCT.md)、[设计说明](docs/DESIGN.md)与[发布流程](docs/RELEASING.md) |

## 参与贡献与许可

提交改动和添加语言请看[贡献指南](CONTRIBUTING.md)，并遵守[社区行为准则](CODE_OF_CONDUCT.md)。安全问题请按[安全说明](SECURITY.md)私下报告。

原创代码采用 [Apache-2.0](LICENSE)。第三方游戏、模拟器、字体与图片按各自许可使用，详见 [NOTICE](NOTICE) 和[第三方资源说明](THIRD_PARTY.md)。BlindJump 的部分素材有额外使用限制。公开源码包采用程序绘制的卡盒，排除个人卡带、单独的商业封面文件、存档和 Git 历史。公开私有项目之前，请先阅读[发布流程](docs/RELEASING.md)。
