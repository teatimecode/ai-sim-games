# 素材清单（具象化改造 · 第一刀）

风格：水彩南欧石作小镇（风格 B）。色板：赭黄 `#C89A5B`、土红 `#A9503C`、砂岩白 `#EADFC8`、灰绿 `#7C8A6E`、墨 `#2E2A26`。

落盘目录：`app/assets/scenes/` 与 `app/assets/cast/`。全部转为 WebP，尺寸与体积均为落盘后实测值。

## 场景（1600×900，单张 ≤300KB）

| 文件 | 用途 | 尺寸 | 体积 | 降级策略 |
|---|---|---|---|---|
| `app/assets/scenes/quarry-wip.webp` | 采石场 · 未完工，采石场 5 间房共用背景 | 1600×900 | 288994 B | 加载失败时隐藏图片，回落纸底提示条，场景锚点同步隐藏，作业层照常使用 |
| `app/assets/scenes/quarry-done.webp` | 采石场 · 完工，采石场房间通关后背景 | 1600×900 | 241768 B | 同上 |
| `app/assets/scenes/masonry-wip.webp` | 石作 · 未完工，石作 4 间房共用背景 | 1600×900 | 239836 B | 同场景降级 |
| `app/assets/scenes/masonry-done.webp` | 石作 · 完工，石作房间通关后背景 | 1600×900 | 204102 B | 同上 |
| `app/assets/scenes/hall-wip.webp` | 议事厅 · 未完工，后续房间备选场景 | 1600×900 | 248830 B | 同上 |
| `app/assets/scenes/works-wip.webp` | 营造司 · 未完工，后续房间备选场景 | 1600×900 | 241752 B | 同上 |
| `app/assets/scenes/frontier-wip.webp` | 边区 · 未完工，后续房间备选场景 | 1600×900 | 209604 B | 同上 |
| `app/assets/scenes/market-wip.webp` | 市集 · 未完工，后续房间备选场景 | 1600×900 | 294014 B | 同上 |
| `app/assets/scenes/hall-done.webp` | 议事厅 · 完工（第 2/3 批使用） | 1600×900 | 207884 B | 同场景降级：加载失败回落纸底提示条 |
| `app/assets/scenes/works-done.webp` | 营造司 · 完工（第 2/3 批使用） | 1600×900 | 198592 B | 同场景降级：加载失败回落纸底提示条 |
| `app/assets/scenes/frontier-done.webp` | 边区 · 完工（第 3/3 批使用） | 1600×900 | 197408 B | 同场景降级：加载失败回落纸底提示条 |
| `app/assets/scenes/market-done.webp` | 市集 · 完工（第 3/3 批使用） | 1600×900 | 241712 B | 同场景降级：加载失败回落纸底提示条 |

## 角色（850×1100，单张 ≤200KB）

每人三态：`-calm` 平静、`-frown` 皱眉（不服／听出错）、`-nod` 点头（认可）。

| 文件 | 用途 | 尺寸 | 体积 | 降级策略 |
|---|---|---|---|---|
| `app/assets/cast/vis-calm.webp` | 维斯（20 岁 · 石作学徒）平静 | 850×1100 | 163696 B | 头像加载失败时隐藏图片，显示角色姓氏首字与姓名，不阻塞对白 |
| `app/assets/cast/vis-frown.webp` | 维斯 · 皱眉，呈交反馈与对白「疑」 | 850×1100 | 156978 B | 同上 |
| `app/assets/cast/vis-nod.webp` | 维斯 · 点头，对白「认」与通关反馈 | 850×1100 | 163752 B | 同上 |
| `app/assets/cast/lotte-calm.webp` | 洛特（23 岁 · 账房书记）平静 | 850×1100 | 150692 B | 同上，后续房间接入时使用 |
| `app/assets/cast/lotte-frown.webp` | 洛特 · 皱眉 | 850×1100 | 150986 B | 同上 |
| `app/assets/cast/lotte-nod.webp` | 洛特 · 点头 | 850×1100 | 151736 B | 同上 |
| `app/assets/cast/elaine-calm.webp` | 伊莲（21 岁 · 营造师）平静 | 850×1100 | 121504 B | 同上，后续房间接入时使用 |
| `app/assets/cast/elaine-frown.webp` | 伊莲 · 皱眉 | 850×1100 | 118462 B | 同上 |
| `app/assets/cast/elaine-nod.webp` | 伊莲 · 点头 | 850×1100 | 121410 B | 同上 |
| `app/assets/cast/noor-calm.webp` | 努尔（22 岁 · 测音师）平静 | 850×1100 | 137480 B | 同上，后续房间接入时使用 |
| `app/assets/cast/noor-frown.webp` | 努尔 · 皱眉 | 850×1100 | 136948 B | 同上 |
| `app/assets/cast/noor-nod.webp` | 努尔 · 点头 | 850×1100 | 139466 B | 同上 |
| `app/assets/cast/aji-calm.webp` | 阿吉（19 岁 · 街头乐手）平静 | 850×1100 | 193280 B | 同上，后续房间接入时使用 |
| `app/assets/cast/aji-frown.webp` | 阿吉 · 皱眉 | 850×1100 | 192614 B | 同上 |
| `app/assets/cast/aji-nod.webp` | 阿吉 · 点头 | 850×1100 | 192834 B | 同上 |

## 化身（全身 720×1080 ≤140KB / 头部特写 240×240 ≤45KB）

透明底水彩立绘：全身原图 1254×1881（2:3），头部特写原图 320×320（1:1），落盘转 WebP 保留 alpha。小尺寸（≤48）用 `me-N-head.webp` 并加 `.avatar-head`（`object-fit:cover;border-radius:50%`），大尺寸（≥56）用 `me-N.webp` 全身 2:3。降级链：head 缺失 → 全身 `me-N.webp` → `avatarFallbackSVG` 原 SVG 线稿。

| 文件 | 用途 | 尺寸 | 体积 | 降级策略 |
|---|---|---|---|---|
| `app/assets/cast/me-1.webp` | 形象 1 · 赭衫学徒 全身 | 720×1080 | 99532 B | 加载失败时替换回 `avatarFallbackSVG` 原 SVG 线稿，不出现破图 |
| `app/assets/cast/me-2.webp` | 形象 2 · 靛裙学徒 全身 | 720×1080 | 101640 B | 同上 |
| `app/assets/cast/me-3.webp` | 形象 3 · 砖袖墨手 全身 | 720×1080 | 95962 B | 同上 |
| `app/assets/cast/me-4.webp` | 形象 4 · 土黄斗篷 全身 | 720×1080 | 97920 B | 同上 |
| `app/assets/cast/me-1-head.webp` | 形象 1 · 赭衫学徒 头部特写（地图点位/身份行等小尺寸） | 240×240 | 14896 B | 缺失时先回退 `me-1.webp`，再失败回退 `avatarFallbackSVG` |
| `app/assets/cast/me-2-head.webp` | 形象 2 · 靛裙学徒 头部特写 | 240×240 | 21980 B | 缺失时先回退 `me-2.webp`，再失败回退 `avatarFallbackSVG` |
| `app/assets/cast/me-3-head.webp` | 形象 3 · 砖袖墨手 头部特写 | 240×240 | 15318 B | 缺失时先回退 `me-3.webp`，再失败回退 `avatarFallbackSVG` |
| `app/assets/cast/me-4-head.webp` | 形象 4 · 土黄斗篷 头部特写 | 240×240 | 16968 B | 缺失时先回退 `me-4.webp`，再失败回退 `avatarFallbackSVG` |

## 加载与降级

- 进入任意具象壳房间时，按 `district` 用 `new Image()` 预加载当前场景（`{district}-wip.webp` 或已通关的 `{district}-done.webp`）与角色平静头像；切到通关后加载对应 `-done.webp`。
- 场景图触发 `error` 时给 `.scene-layer` 加 `is-fallback`，隐藏图片、锚点、题签，显示纸底说明条；对白与作业层继续运行。
- 头像触发 `error` 时给 `.cast-frame` 加 `is-fallback`，显示角色首字占位；对白文本与操作按钮继续可用。
- 所有素材无外链依赖，全部从 `app/assets/` 相对路径加载，缺少文件时不会抛出未捕获错误。
