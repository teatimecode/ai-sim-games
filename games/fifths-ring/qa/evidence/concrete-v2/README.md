# 一屏布局与弹窗具象化 · 验收证据

测试环境：本地静态服务 + 真实 Chromium（Puppeteer），状态为第一间房 `r-c-major` 全新档。实测时间：2026-12-22。

## 桌面一屏实测

| 视口 | innerHeight | scrollHeight | 12 个 `g[data-pc]` 是否都在视口内 | 「呈交」按钮是否在视口内 |
|---|---:|---:|---|---|
| 1920×1080 | 1080 | 1080 | 是（top 181 / bottom 515） | 是（top 1030 / bottom 1064） |
| 1440×900 | 900 | 900 | 是（top 177.6 / bottom 485.4） | 是（top 850 / bottom 884） |
| 1366×768 | 768 | 768 | 是（top 171.8 / bottom 434.4） | 是（top 718 / bottom 752） |

- 三档桌面视口均满足 `scrollHeight <= innerHeight`。
- 桌面视图：左侧水彩场景横幅与对白卡，中间五度环作业区，右侧提示与元信息栏；`body.is-room` 生效。
- 任务说明在桌面收起为一行摘要，`mission-summary` 可见、`mission-detail` 隐藏；点击展开走覆盖层 `#missionVeil`，打开前后 `scrollHeight` 均为 768，不把页面撑高。
- 视口 <1200px（390×844 复测）：横向溢出 0，任务摘要隐藏、完整任务说明显示，页面保持可滚动版式。

## 弹窗与五度环

- **先听浮层**：无旧线稿环；场景 `assets/scenes/quarry-wip.webp` 加载成功；头像 `assets/cast/vis-calm.webp` 加载成功；两个按钮「听一遍 / 直接开始」；点击「听一遍」沿用现有 Web Audio 播放逻辑并更新提示。
- **校毕遮罩**：顶部 `quarry-done` 场景缩略高 120px、`object-fit: cover` 且加载成功；头像为 `vis-nod.webp`；`verdictBody` 内无默认抽象 Avatar SVG；校记卡 `.card-offer` 使用纸纹背景。
- **提示 / 怎么玩 / 讲解**：统一 `.sheet` 纸纹；提示头像为 `vis-calm.webp`（维斯），怎么玩为当前房间角色头像（`r-c-major` 为维斯），讲解按内容选择角色——`r-c-major` 用 `elaine-calm.webp`，`r-normal` 用 `noor-calm.webp`。
- **五度环**：保留 12 个可点击节点与键盘可达；基准描边实测 `rgb(138, 122, 102)`（`#8A7A66`），选中态 CSS 使用 `#A9503C`，底层加纸底/石圈渐变纹理。

## 截图

- `qa/evidence/concrete-v2/modal-warmup.png`：先听浮层
- `qa/evidence/concrete-v2/modal-verdict.png`：校毕结算遮罩
- `qa/evidence/concrete-v2/modal-hint.png`：提示浮层
- `qa/evidence/concrete-v2/room-1366x768.png`：1366×768 房间整页

## 回归

- `node tests/check.js`：`passed: 907  failed: 0`
- 真实点击：选石保持同一 SVG 与 12 个节点引用、焦点留在被点石头；通关后 `cleared["r-c-major"]=true`、场景切 `quarry-done`、结算头像 `vis-nod`；控制台与页面无错误。
