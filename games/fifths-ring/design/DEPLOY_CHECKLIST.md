# 合并前部署核对清单（DEPLOY_CHECKLIST）

用途：PR #25 合并前与最后部署时逐项核对。当前分支 `feat/watercolor-avatar`，资源版本 `?v=49`。

## 27 间映射

- [x] 19 间主线房全部在 `CONCRETE_ROOMS`：quarry 5 + masonry 4 + hall 4 + works 3 + frontier 2 + market 1。
- [x] 8 间仅讲解房全部在 `CONCRETE_LECTURES`：r-interval、r-species34、r-thoroughbass、r-cadence、r-applied、r-schema、r-twelve、r-containers。
- [x] 全部 27 间都有 `district` 与 `cast`；每间都有一张存在的场景文件（`assets/scenes/{district}-wip.webp`）与一个存在的头像文件（`assets/cast/{cast}-calm.webp`）。
- [x] `design/CONCRETE_SHELL.md` 映射表覆盖 19 间主线（district/cast/场景 wip+done/对白四句+任务说明）与 8 间讲解（district/cast/场景 wip/讲解正文+原文引用+出处）。
- [x] 8 间讲解房与合并前文本比对：原有 title/line/teach.title/teach.body/quote/cite/why 逐条均存在，缺失 0；未新增音乐结论。截图见 `qa/evidence/batch3/lecture-*.png`。

## 素材体积

- [x] 场景 12 张 WebP：全部 `1600×900`，实测最大 `294014 B` ≤300KB（quarry/masonry/hall/works/frontier/market 的 wip+done 均存在）。
- [x] 角色 15 张 WebP：全部 `850×1100`，实测最大 `193280 B` ≤200KB（维斯/洛特/伊莲/努尔/阿吉 各 calm/frown/nod）。
- [x] `design/ASSETS.md` 已列出全部场景/头像的尺寸、体积、用途与缺图降级说明。
- [x] 新增 4 张完工场景落地：hall-done 207884 B、works-done 198592 B、frontier-done 197408 B、market-done 241712 B。
- [x] 化身 4 张水彩立绘 `me-1..4.webp`：720×1080 保留 alpha，实测 99532 / 101640 / 95962 / 97920 B（均 ≤140KB）；小尺寸 34/44 头部圆形裁切，缺图 `onerror` 降级回 `avatarFallbackSVG` 线稿。

## 断言

- [x] `node tests/check.js`：**passed: 1410  failed: 0**（exit 0）。
- [x] P6 统一房间 UX：27 间两档（1920×993 / 390×844）scrollHeight=视口高，每房 play/submit/tray 各 1、常态可点 4；390 两行 74+74=148px（谱面区 152px）；真实指针跨行拖拽/长按/点击四选一/键盘放取/呈交通过。
- [x] 覆盖 27 间配置完整性：19 主线 `district/cast/4 句 15–40 字/beat/mood/mission summary+detail`；8 讲解 `district/cast/teach 原文完整`；全部 27 间场景与头像文件存在。
- [x] 既有 907 / 916 / 1055 / 1161 各轮断言全部继续通过，无失败。
- [x] 判定引擎 `judge*` / `scaleSubmit` / `passRoom` / `mastery` 未改；仅修改 `games/fifths-ring/**`。

## 三档视口（1920×993 / 1440×900 / 1366×768）

- [x] 19 间主线房全部 `scrollHeight <= innerHeight`，环/答题控件与呈交（有独立呈交的房）均在视口内，左右栏最大空白带 ≤100px。
  - 第 1/3 批 9 间：`qa/evidence/batch1-acceptance.json`
  - 第 2/3 批 7 间：`qa/evidence/batch2-acceptance.json`
  - 第 3/3 批 3 间：`qa/evidence/batch3-acceptance.json`
  - 第 3 批实测：r-normal 993/993, 53.8/70.1 → 900/900, 28/51.3 → 768/768, 24/29.3；r-common 993/993, 53.8/73.7 → 900/900, 28/51.3 → 768/768, 24/29.3；r-doowop 993/993, 53.8/70.1 → 900/900, 28/51.3 → 768/768, 24/29。
- [x] 8 间讲解页新版式三档均 `scrollHeight <= innerHeight`（993/993、900/900、768/768）；顶部通栏场景高 258.2 / 240 / 240px；两栏 68% / 32%；右侧头像宽 178.7 / 162 / 138.2px（≥120px）；纵向最大连续空白带 85 / 67.3 / 33.5px（≤100px）；左栏正文区 `overflow-y:auto`（1366 下部分房间 content 328/336，内部滚动，页面不滚）。
- [x] 3 间主线真实指针点击通关（等级 A）：r-normal / r-common / r-doowop 均加载 `frontier-wip` / `market-wip` 1600×900 与努尔/阿吉 `-calm` 850×1100，通关后切 `frontier-done` / `market-done` 1600×900（naturalWidth=1600）与 `-nod` 850×1100，cleared=true，对白 `解 3/4 → 认 4/4`。
- [x] 8 间讲解房逐间真实点击打开并截图（等级 A，新版式已重新截图）：`qa/evidence/batch3/lecture-r-interval.png`、`lecture-r-species34.png`、`lecture-r-thoroughbass.png`、`lecture-r-cadence.png`、`lecture-r-applied.png`、`lecture-r-schema.png`、`lecture-r-twelve.png`、`lecture-r-containers.png`；「回环城」均可返回地图。
- [x] 讲解页原文一字未删：8 间 title/line/teach.title/teach.body/quote/cite/why 逐条比对缺失 0，仅做版面重排（要点卡/引文块/角色卡），未新增音乐结论。

## 缺图降级

- [x] 场景/头像加载失败走 `onerror` 回退：具象壳场景回落纸底提示条并保留作业层；讲解页场景回落纸底说明条、头像回落首字占位。
- [x] 讲解页缺图实测：拦截 `/assets/` 返回 404 后 `lecture-scene-wrap.is-fallback` 与 `lecture-cast-wrap.is-fallback` 均生效，`回环城` 按钮仍在，`scrollHeight=900 / innerHeight=900`，无未捕获页面错误。
- [x] 具象壳缺图降级（历史首轮已验证：r-c-major 场景与头像 404 拦截后作业层仍可操作）。

## 部署当天（人工确认）

- [ ] 确认 PR #25 合并进 `main`，未携带旧分支冲突。
- [ ] 部署后抽查 27 间入口：19 间主线可进入并至少完成 1 间通关，8 间讲解可打开并返回环城。
- [ ] 抽查三档视口 1920×993 / 1440×900 / 1366×768 页面无纵向滚动，截图路径 `qa/evidence/batch3/` 对照。
- [ ] 抽查真机触屏与慢网络下的场景/头像降级表现；确认无 CDN/外链请求。
- [ ] 记录最终线上版本号与部署时间；不合并、不发布前保持本清单状态。
- [x] P6 commit 4 修正：房间页页头校记可见 0 次；任务卡闭合只留房间名+教学一句并移除 `.score-title`；托盘/操作拆两行；砖块 64px/13.5px/44px/nowrap（390 五块跨度 328px）；禁用呈交透明描边；故事带对白 60% 渐隐 + 圆形无边框右下头像；四选一弹层/拖拽 ghost 全局样式修复。
- [x] P6 commit 5：谱面 `--unit` 三档 30/26/20；1920 谱面 548px（≤640）、单格 30×34、行高 46、砖高 34、内容区 1174px（≤1200），两栏 548px+48px+578px；390 谱面 372px、单格 20×28、行高 40、scrollWidth=innerWidth=390；27 间 1920/390 一屏、断言 1408。
- [x] P7：1920 顶留白 27 / 块距 22 / 底留白 40 / 内容总高 861，谱面 696（≤700）、单格 40×40、行高 56、砖高 40；390 谱面 372、单格 20×32、底部 48px 四选一、`scrollWidth=innerWidth=390`；27 间两档 `scrollHeight===innerHeight` 27/27；断言 1410。
