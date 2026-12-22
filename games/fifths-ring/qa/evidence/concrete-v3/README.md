# 第三轮：一屏构图返工 · 验收证据

测试环境：本地静态服务 + 真实 Chromium（Puppeteer），`r-c-major` 全新档。实测时间：2026-12-22。

## 三档视口实测

| 视口 | scrollHeight | innerHeight | 环直径 | 环底到操作条 | 最大连续空白带 | 左栏宽度 | 左栏占比 | 场景高 | 对白头像 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1920×1080 | 1080 | 1080 | 560 px | 13 px | 8 px | 646.4 px | 33.7% | 367.2 px | 160×207 px |
| 1440×900 | 900 | 900 | 504 px | 13 px | 8 px | 477.9 px | 33.2% | 320 px | 160×207 px |
| 1366×768 | 768 | 768 | 430.1 px | 13 px | 8 px | 451.9 px | 33.1% | 320 px | 160×207 px |

补充（用户反馈时的 1920×993 视口）：scrollHeight 993 / innerHeight 993，环直径 556.1px，环底到操作条 13px，最大连续空白带 8px，左栏 646.4px（33.7%），场景高 337.6px，对白头像 160×207px。

- 三档均 `scrollHeight <= innerHeight`；12 个 `g[data-pc]` 与「呈交」按钮全部在视口内。
- 操作条为 `.concrete-actions`，`position: static`，与环居中同宽，位于环下方 13px；按钮为「试听这组石 / 清空重选 / 呈交」。
- 最大连续空白带按「内容或明确框线/纸纹分区」计：三档均为 8px。
- 中间作业区为有框线/纸纹的 `.concrete-work` 与 `.concrete-stage`；左栏对白卡撑满剩余高度。
- `<1200px`（390×844 复测）：溢出 0，任务摘要隐藏、完整任务说明显示，保持可滚动版式。

## 弹层与角色头像

- **先听浮层**：无旧线稿环；`warmupHint` 初始为空且 `display:none`，仅保留一行标题与一行说明；按钮为「听一遍 / 直接开始」；维斯头像 `vis-calm.webp` 位于 hero 右侧/底部各留 16px 内边距（实测 right 16 / bottom 17 / top 19），圆角 6px。
- **校毕遮罩**：`quarry-done` 场景缩略高度 120px、`object-fit:cover`；维斯头像 `vis-nod.webp` 实测 96×124px（≥72px）；结算正文无默认抽象 Avatar SVG；动作按钮为「下一关：把桥板铺满」+ 单个「回环城」。
- **提示 / 怎么玩 / 讲解**：右侧提示卡头像使用角色图，实测 44×44px、圆角 8px，`#avatarBust` 内无默认 SVG 小人；提示一档 `vis-calm.webp`、二档切换 `vis-frown.webp`；怎么玩使用当前房间角色；讲解 `r-c-major` 用 `elaine-calm.webp`，`r-normal` 用 `noor-calm.webp`。
- **五度环**：保留可点击与键盘操作；基准描边 `rgb(138,122,102)`（`#8A7A66`），选中态填充 `#A9503C`，底层纸纹/石圈背景。

## 截图

- `qa/evidence/concrete-v3/room-1920x1080.png`
- `qa/evidence/concrete-v3/room-1440x900.png`
- `qa/evidence/concrete-v3/room-1366x768.png`
- `qa/evidence/concrete-v3/modal-warmup.png`
- `qa/evidence/concrete-v3/modal-verdict.png`
- `qa/evidence/concrete-v3/modal-hint.png`

## 回归

- `node tests/check.js`：`passed: 907  failed: 0`
- 真实点击：选石后 SVG 结构不变、12 个节点引用仍有效、焦点留在被点石头；选中填充实测 `rgb(169, 80, 60)`；通关后场景切 `quarry-done`，结算头像 `vis-nod`，`回环城` 仅 1 个；控制台与页面错误为 0。
- 判定引擎 `judge*` / `scaleSubmit` / `passRoom` / `mastery` 未改动；只修改 `games/fifths-ring/**`。
