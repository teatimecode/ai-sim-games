# 真机与听感验收矩阵

> 用途：给「真实设备 / 真人听检」用。自动化测试只能证明渲染与调度，不能证明听感。
> 每条请填设备、系统、浏览器版本；未做就写「未做」，不要留空当成通过。

## 1. 布局与触控

| 项 | 宽度 | 检查点 | 结果 |
|---|---|---|---|
| 地图 | 360 / 390 / 412 竖屏 | 六城区节点可点，Avatar 不挡热区，无横向滚动 | 未做 |
| 首关作答 | 360 / 390 / 412 | 石头/素材可点，提交后出现「下一关」 | 未做 |
| 档案页 | 360 / 390 / 412 | 分栏、计划项、时间线可读，按钮可点 | 未做 |
| 平板/桌面 | 768 / 1280 | 无横向滚动，动作按钮 ≥44 | 未做 |
| 键盘 | 桌面 | Tab 可到城区节点、档案筛选、计划按钮；Enter/Space 生效 | 未做 |

## 2. 音频

| 场景 | 设备/浏览器 | 期望 | 结果 |
|---|---|---|---|
| 首次进入 | iPhone / iPad Safari | 不自动发声；点「启用声音」后测试音可听 | 未做 |
| 静音开关 | iPhone / iPad | 拨到静音后点测试音：出现「不是 CDN/文件问题」+ 静音排查 | 未做 |
| Android Chrome | 任意机型 | 测试音可听；听骨架有拍点 | 未做 |
| 桌面 Chrome / Firefox | — | 同上 | 未做 |
| 听辨挑战 3 题 | 任意真机 | 两段可分辨；重听可用；答错有解释 | 未做 |

## 3. 听感记录表（只有真人能填）

| 项 | 设备 | 是否听见 | 能否辨识 | 是否重听 | 备注 |
|---|---|---|---|---|---|
| 对位（r-cp1） | | | | | |
| 和声（r-func） | | | | | |
| 节奏（r-meter 骨架） | | | | | |
| 曲式（r-theme） | | | | | |
| 常音（地图「听常音」） | | | | | |
| 挑战 1 稳定/紧张 | | | | | |
| 挑战 2 回归/不回归 | | | | | |
| 挑战 3 重复/变化 | | | | | |

## 4. Pacture 沙箱 502 的替代路径

房间正文区点击在沙箱内返回 502，**不得用 dispatchEvent 或直接调用函数冒充真实点击**。替代方案按优先级：

1. 生产 URL 人工操作（https://teatime.lucki.cn/ai-sim-games/games/fifths-ring/），截图 + 文字记录；
2. 用户真机操作后回传记录，按上表填写；
3. 沙箱内只做「同源字节渲染验证」，并明确标注为 B 级。

## 5. 判定口径

- A：真实点击 / 真机 / 人耳实际完成并记录；
- B：状态管线或同源字节渲染验证；
- C：未验证（含沙箱 502、无设备、无听者）。

听辨挑战的自动化用例只覆盖数据、判定、跳过、存档与渲染，**不代表通过听感验收**。

---

## P5 收官验收矩阵（2026-12-23，真实 Chromium 自动验收）

环境：headless Chromium（`/usr/bin/chromium`），本地 Node 静态服务服务 `games/fifths-ring/app`；触屏使用真实 CDP touch 事件（`hasTouch=true`、`page.touchscreen.tap`，未使用 `dispatchEvent`）；键盘仅使用 `Tab / Shift+Tab / Enter / Space / Esc`；弱网使用 CDP `Network.emulateNetworkConditions`（`latency=400ms`、上下行 400kbps=50KB/s、禁用缓存），并启用本地 gzip 文本压缩模拟线上 CDN。上述旧「真机与听感人工验收」段落保留原样（真机听感项仍为未做）。

### 1. 触屏三档（真实 touch 事件）

统一流程：开始旅程 → 进房「十二块石头」（如需先听则 touch 直接开始）→ 点环上石头选 7 块 → 再点已选 C 定主音 → 点「呈交」；先判错（七块为 C D E F G A B♭，主音 C）一次，再 touch「清空重选」后判对（C D E F G A B，主音 C）一次。

| 视口 | 判错结果 | 判对结果 | 命中区记录（宽×高 px） | console.error / pageerror |
|---|---|---|---|---|
| 360×640 | `checked=true`, `cleared=false`, `attempts=1`, 错误「这七块石不对。本关应当是：C D E F G A B。」 | `checked=true`, `cleared=true`, `attempts=2`, `verdictTitle=十二块石头 · C 大调` | 开始 104×44；房间行 314×44；直接开始 80.09×44；清空重选 61.69×44；呈交 44×44；环形石头可点圆 **13.99×13.99（<44）** | 0 / 0 |
| 390×844 | 同上，`cleared=false`, `attempts=1` | 同上，`cleared=true`, `verdictTitle=十二块石头 · C 大调` | 开始 114×44；房间行 344×44；直接开始 80.09×44；清空重选 61.69×44；呈交 44×44；环形石头可点圆 **18.45×18.45（<44）** | 0 / 0 |
| 412×915 | 同上，`cleared=false`, `attempts=1` | 同上，`cleared=true`, `verdictTitle=十二块石头 · C 大调` | 开始 121.33×44；房间行 366×44；直接开始 80.09×44；清空重选 61.69×44；呈交 44×44；环形石头可点圆 **18.62×18.62（<44）** | 0 / 0 |

- 所有按钮、房间行、暖场「直接开始」命中区均 ≥44px；环形石头可点圆仅 13.99–18.62px（`<44`），但 CDP 真实 touch 点击中心全部成功完成判错/判对。按本批红线未改动 P1–P4 的窄屏与环形逻辑，此命中区差距如实记录。

### 2. 键盘全流程（1920×993，仅 Tab/Shift+Tab/Enter/Space/Esc）

完成路径：开始旅程 → 地图 Tab 至「可进入十二块石头」Enter 进房 → Esc 关先听 → Tab 12 个环点按五度序选 C、D、E、F、G、A、B（DOM 顺序 0,7,2,9,4,11,6,1,8,3,10,5）→ Shift+Tab 回 C Space 定主音 → Tab 至「呈交」Enter 判对 → Tab 至「回环城」Enter → Tab 至「仅讲解 音程与三和弦」Enter → Tab 至「看完整讲解」Enter 打开 `#teachVeil` → Esc 关闭。

- 共记录 107 个检查点、90 次 Tab/Shift+Tab；`cleared=true`、`verdictTitle=十二块石头 · C 大调`、`teachOpen=true`、`teachClosed=true`；最后焦点停在「看完整讲解」（`outline: solid 2px`，可见）。
- 焦点可见性：101 个非 body 检查点中 100 个 `outline` 非 none（SVG 城区/环点 `auto 5px`，按钮/房间行 `solid 2px`，next-stop `auto 1px`）；**1 个 `.site-back` 为 `outline: none`**（现有样式只改字色/下边框）。
- 焦点落 body：共 **6 次**——`start-journey`、`enter-room`、`close-warmup`、`back-to-map`、`lecture-room-row#2`（Tab 经页脚后环绕）、`open-lecture`。其余检查点未出现 body。
- Tab 顺序：地图内为 6 城区节点 → 听常音/环境声 → 校记档案/听辨挑战 → 下一站 → 房间行；房间内为 12 环点 → 试听/清空/呈交；结局内到「回环城」；讲解页到「看完整讲解」。同视图内顺序与 DOM 一致、无隐藏元素；视图切换瞬间焦点落 body，回地图后首次 Tab 起点可能从页脚/头部重新开始（见上述 6 次记录）。
- console.error / pageerror：0 / 0。

### 3. 弱网首屏（CDP 400kbps / RTT 400ms）

| 指标 | 基线 23d2586 | 本补丁 | 结论 |
|---|---|---|---|
| 首屏请求数（未压缩静态服务） | 6 | 4 | 隐藏的 `quarry-wip.webp` 与 `vis-calm.webp` 不再首屏请求 |
| 首屏字节数（payload 总和） | 1,014,395 B | 559,105 B | -455,290 B（-44.9%） |
| gzip 服务 + 400kbps/RTT400 请求数 / 传输字节 | 6 / 676,626 B | 4 / 225,614 B | -2 请求 / -451,012 B |
| gzip 服务 DOMContentLoaded | 7,287 ms | **3,274 ms** | <6s 达标 |
| gzip 服务「开始旅程」可点 | 7,312 ms | **3,298 ms** | <6s 达标 |
| 裸服务（无 gzip）DOMContentLoaded / 可点 | 18,511 / 18,537 ms | 9,668 / 9,693 ms | 对照参考；线上需保留文本压缩 |

- 补丁后首屏 4 请求：`/`、`styles.css?v=51`、`game.js?v=51`、`assets/cast/me-N.webp?v=51`。基线多出的 2 个请求为隐藏先听浮层的 `assets/scenes/quarry-wip.webp`（289,165 B）与 `assets/cast/vis-calm.webp`（163,867 B）。
- 素材版本/懒加载浏览器实测：地图点位与身份行 `src=assets/cast/me-1-head.webp?v=51`、`naturalWidth=240`、`loading=eager`；房间场景 `assets/scenes/quarry-wip.webp?v=51`（1600×900，eager）、角色 `assets/cast/vis-calm.webp?v=51`（850×1100，eager/lazy 按位）、暖场静态场景/角色均 `?v=51` + `loading=lazy`；无 404、无 fallback 到全身图。
- console.error / pageerror：0 / 0。

### 4. 错误面

- 360×640 / 390×844 / 412×915 三档触屏主流程：`console.error=0`、`pageerror=0`。
- 1920×993 键盘全流程：`console.error=0`、`pageerror=0`。
- 弱网基线与补丁实测：`console.error=0`、`pageerror=0`。

### 5. P5 截图清单（`qa/evidence/p5/`）

- `touch-360x640-wrong.png`
- `touch-360x640-pass.png`
- `touch-390x844-wrong.png`
- `touch-390x844-pass.png`
- `touch-412x915-wrong.png`
- `touch-412x915-pass.png`
- `keyboard-1920-verdict.png`
- `keyboard-1920-teach.png`

---

## P6 统一房间 UX 验收（2026-12-24，真实 Chromium）

### 1. 验收条目（按拍定标准）

- [x] **一屏三块**：每个房间自上而下为故事带（水彩横幅 + 一句对白 + 水彩头像 IMG）→ 任务卡（常态一行，点开步骤/要点，再点收起，呈交后自动收起）→ 任务交互区（谱面 + 砖块托盘 + 一行判定批注 + 播放/呈交）；旧页边标记、装饰气泡与重复叙述不再出现在房间 DOM。
- [x] **谱面双行**：行＝计量单元；每行 16 个 tick、每 4 格拍分隔线；第一行左上角只标一次 4/4；行高 74px，砖块绝对定位百分比；拍旗实心/空心，整行站住转绿，未站住已有落音转朱红；托盘、播放、呈交各只有一套。
- [x] **单套控件**：27/27 间房（19 主线 + 8 讲解）`play-btn=1`、`submit-btn=1`、`brick-tray=1`；主线共用同一份 `renderScoreWorkbench`，讲解复用同一三块外壳。
- [x] **可点目标 ≤12（讲解房 ≤10）**：1920×993 与 390×844 下每间房实测可见可点目标均为 **4**（任务卡一行、播放、呈交、「更多」）；讲解房选择项为 `div.brick-tile` 不额外增加按钮数。
- [x] 房间页不含 `meter.md` 出处技术残留、不含「此处尚无」「还没选石头」空态占位。

### 2. 自动断言与尺寸实测

- `node tests/check.js`：**passed: 1393  failed: 0**（新增 P6：每房 play/submit/tray=1、行数=计量单元、每行 16 tick、可点预算、`placeBrick` 共用入口、无旧残留、版本 52、键盘焦点回归、静默落砖与重叠拒绝）。
- 1920×993：27/27 间房 `scrollHeight=993 / innerHeight=993`，`scrollWidth=1920`；无横向溢出。
- 390×844：27/27 间房 `scrollHeight=844 / innerHeight=844`，`scrollWidth=390`；谱面两行实测 **74px + 74px = 148px**（含 4px 间隙的 `.score-sheet` 为 152px），≤200px 达标。
- 行数：节奏/scale 2；对位 2；和声 3/2；音集 1；曲式 2/4/5；流行 3；罗盘 3/4；讲解 0；每行 tick 均 16。
- 两档全房间 `console.error / pageerror = 0 / 0`；故事头像均为水彩 `IMG` 且带 `?v=52`；素材版本 `ASSET_V='52'` 与 index `?v=52` 一致。

### 3. 真实交互证据（非合成事件）

- 真实鼠标指针：`r-c-major` 托盘拖到 row0 tick0 落块；把已放砖从 row0 tick0 跨行拖到 row1 tick4；长按 400ms 取回归 0；点击空格弹四选一（二分 8 / 四分 4 / 八分 2 / 十六分 1）并落砖。
- 键盘：Tab 到格子按 2 落四分砖；重渲染后焦点回归格子，Backspace 取回归 0；按 1 放二分砖、Enter 播放当前小节。
- 「更多」：撤销上一步 / 清空重来 / 看示范 / 回地图；看示范后两行站住、32/32 单位、呈交启用、播放钮变「▶ 听整段」；呈交后 `cleared['r-c-major']=true`，结算「十二块石头 · 站住了」，任务卡自动收起。
- 讲解房 `r-interval`：听一段 → 选一个要点 → 「记下了」出现一句确认；无谱面、任务卡展开 3 个要点、不弹首访浮层。

### 4. P6 截图清单（`qa/evidence/p6/`，均为 1920×993）

- `1920-rhythm-r-meter.png`（节奏）
- `1920-scale-r-c-major.png`（十二块石头 / 铺满类）
- `1920-counterpoint-r-cp1.png`（对位）
- `1920-harmony-r-func.png`（和声）
- `1920-compass-r-compass1.png`（调性罗盘）
- `1920-set-r-normal.png`（音集）
- `1920-form-r-theme.png`（曲式）
- `1920-pop-r-doowop.png`（流行循环）
- `1920-lecture-r-interval.png`（讲解）

---

## P6 commit 4 细节修正验收（2026-12-24，真实 Chromium）

### 1. 六处修正

- [x] **① 房间页页头校记删除**：顶层规则 `body.is-room .masthead-right .seal-count{display:none}` 在 1920 与 390 均生效；`回到环城` 仍可见。27 间房两档可见「校记」次数均为 **0**，校记仍在环城页。
- [x] **② 任务卡与重复行**：任务卡闭合只保留房间名 + 这一关教什么（一句话），如 `r-meter` 为「这一关只要把一排格子填到每小节的总时值正好对上。」；删除谱面下 `.score-title`。`r-meter` 页面可见 `节奏 · 4/4 单拍子` 次数 **0**，可见 `4/4` 仅 **1** 次（谱面左上）。
- [x] **③ 两行控件**：第一行 `.score-tray-row` 只有砖块托盘（内部 button 子元素 0）；第二行 `.score-action-row` 左侧长条播放（带 ▶）、右侧呈交，中间留白。1920 播放 150×44、呈交 100×44、间距 1616px；390 播放 126×44、呈交 88×44、间距 134px。
- [x] **④ 砖块尺寸**：`.score-tray-row .brick-tile` 均为 `min-width:64px`、`height:44px`、`font-size:13.5px`、`white-space:nowrap`，标签与数值同行。390 下五块砖跨度 **328px**、托盘宽 **348px** ≤390px，无换行溢出。
- [x] **⑤ 呈交禁用态**：禁用时背景透明、`1px solid rgba(36,31,26,.25)`、文字 `rgba(36,31,26,.4)`、opacity 1；可用时朱红实底 `rgb(163,57,42)` + 浅字 `rgb(251,247,238)`。
- [x] **⑥ 故事带**：对白条宽 60%（1920 实测 0.5994、390 实测 0.5965），背景 linear-gradient 末端 alpha 0 渐隐；头像去掉白底卡片与边框，1920 为 92px、390 为 64px 圆形（border 0、border-radius 50%、background transparent），叠在场景右下，与对白无重叠。

### 2. 两档验收汇总（27 间 = 19 主线 + 8 讲解）

- 1920×993：27/27 `scrollHeight=993`，可点目标均 **4**，每房 play/submit/tray 各 1，无横向溢出，console/pageerror 0/0。
- 390×844：27/27 `scrollHeight=844`，可点目标均 **4**，无横向溢出；两行谱面 74+74=**148px**（`.score-sheet` 152px ≤200px）。
- 真实鼠标指针：四选一弹层修复为 body 级全局样式（`position:fixed`，实测 rect 95,290–164,437），点选「四分 4」落砖；托盘拖放、跨行拖拽、长按 400ms 取回、键盘 2→Backspace→1→Enter、更多/看示范/呈交、讲解房选择→记下了 全部通过。
- 断言：`node tests/check.js` → **passed: 1401  failed: 0**。

### 3. 证据图（`qa/evidence/p6/`）

- 按要求重拍：`1920-rhythm-r-meter.png`、`1920-counterpoint-r-cp1.png`、`1920-lecture-r-interval.png`
- 新增：`390-rhythm-r-meter.png`
- 同步刷新其余 6 张 1920×993 分类图：`1920-scale-r-c-major.png`、`1920-harmony-r-func.png`、`1920-compass-r-compass1.png`、`1920-set-r-normal.png`、`1920-form-r-theme.png`、`1920-pop-r-doowop.png`

---

## P6 commit 5 谱面单位收敛验收（2026-12-24，真实 Chromium）

### 1. 实现与断点

- 引入 `--unit`：`≥1280` 为 30px（谱面 16×30=480px + 行首 68px = 548px），行高 46px、砖块高 34px；`900–1279` 为 26px（谱面 484px）；`<900` 为 20px（谱面 320px + 行首 52px = 372px），行高 40px、砖块高 28px。
- `≥1280` 两栏：左栏谱面 548px，右栏操作列 578px，两栏间距 48px；右栏内托盘、播放条、呈交竖排（实测 y=255 / 309 / 363）。
- 内容区整体居中：`#roomBody` 最大 1180px、`.paper` 最大 1200px；1920 实测内容宽 1174px、故事带 1174px、paper 1200px，左右居中偏差 0。
- `<900` 保持上下堆叠：谱面在上、托盘与播放/呈交在下；390 下 16 格 320px + 52px 行首 = 372px，无横向溢出。

### 2. 实际测量值

| 视口 | 谱面宽度 | 单格尺寸（宽×高） | 行高 | 砖块高 | 内容区宽 | 滚动 |
|---|---:|---:|---:|---:|---:|---|
| 1920×993 | 548px | 30×34px（比例 0.882；音集最宽 40×34 = 1.176） | 46px | 34px | 1174px（paper 1200px） | `scrollHeight 993/993`，`scrollWidth 1920/1920` |
| 390×844 | 372px | 20×28px（比例 0.714） | 40px | 28px | 374px（paper 384px） | `scrollHeight 844/844`，`scrollWidth 390 === innerWidth 390` |

- 断点复测：899 → unit20 / 谱面 372 / 行高 40 / flex；900 与 1279 → unit26 / 谱面 484 / 行高 46 / 单格 26×34 / flex；1280 → unit30 / 谱面 548 / 行高 46 / grid。
- 27 间两档：1920 全部 `scrollHeight=993`、390 全部 `844`；可点目标均 ≤4；`校记` 可见 0；play/submit/tray 各 1；console/pageerror 0/0。
- 真实鼠标：右栏托盘拖到左栏 row0 tick0 落砖；跨行拖到 row1 tick4；长按 400ms 取回；四选一弹层 `position:fixed`（rect 441,310–510,457），真实点选落砖。
- 断言：`node tests/check.js` → **passed: 1408  failed: 0**。
- `qa/evidence/p6/` 下 9 张 1920×993 分类图与 `390-rhythm-r-meter.png` 已按新布局重拍。

---

## P7 宽屏均衡与触控验收（2026-12-24，真实 Chromium）

### 1. ①–④ 修正与实测

- **① 宽屏垂直均衡（≥1280）**：`#roomBody` 上留白 27px、块间 gap 22px、下留白 23px，使交互区底距视口 40px；1920×993 实测故事带 y=92、任务卡 y=246、工作区 y=310–953，内容总高 861px（故事带顶→批注底），顶部留白 27px，底部留白 40px（27:40≈1:1.5）；故事带距视口顶 92px（含页头/纸张偏移 65px）；`scrollHeight 993 === 993`。
- **② 谱面放大**：≥1280 `--unit:40px`、行高 56px、砖块高 40px、行首标签 56px；1920 实测谱面宽 696px（格区 640 + 行首 56，≤700）、单格 40×40（比例 1.0）；900–1279 `--unit:32px`（实测 900/1279：谱面 576、行高 48、单格 32×34、比例 0.941）；音集 12 列同样按 `12×unit` 收口，比例 ≤1.2。
- **③ 拍号入行首标签**：`4/4` 从谱面绝对定位改为 `.score-row-label` 内第一行（`.row-meter` position static，左对齐、与行首同宽 56px / 52px），与「第1小节」上下排列；27 间两档 `score-row-label .row-meter=1`、`score-row-body .row-meter=0`。
- **④ 390 触控与底部四选一**：<900 单格高 32px（20×32，上下 4px 内缝，行间 4px），谱面宽 372px；点格子弹出 `position:fixed` 底部整行 `.cell-picker.is-sheet`（390×48，4 项各高 48px，y=796–844，谱面底 329，不遮格子），真实点选「四分 4」落 row0 tick0；拖拽/点选仍只调用同一个 `placeBrick`。

### 2. 两档汇总

| 视口 | 内容总高 | 顶部留白 | 底部留白 | 谱面宽 | 单格尺寸 |
|---|---:|---:|---:|---:|---:|
| 1920×993 | 861px | 27px（正文区顶到故事带） | 40px | 696px（格区 640+行首 56） | 40×40px |
| 390×844 | 392px | 0px（故事带顶距视口 63px） | 389px | 372px（格区 320+行首 52） | 20×32px |

- `scrollHeight === innerHeight`：1920×993 **27/27 间**；390×844 **27/27 间**；390 `scrollWidth === innerWidth` 27/27；可点目标均 ≤4、校记可见 0、console/pageerror 0/0。
- 真实鼠标：右侧操作列拖到左栏 row0 tick0；跨行到 row1 tick4；长按 400ms 取回；桌面四选一（rect 429,569）点选落砖；390 底部四选一点选落砖；错误 0。
- 断言：`node tests/check.js` → **passed: 1410  failed: 0**。

### 3. P7 证据图（`qa/evidence/p7/`）

- `1920-rhythm.png`
- `1920-counterpoint.png`
- `390-rhythm.png`
- `390-picker.png`
