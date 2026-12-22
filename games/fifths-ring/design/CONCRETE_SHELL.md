# 通用具象壳配置（CONCRETE_SHELL）

## 配置格式

每个房间在 `app/game.js` 的 `CONCRETE_ROOMS`（19 间主线）或 `CONCRETE_LECTURES`（8 间仅讲解）中有一条配置，壳只读取配置与判定结果，不参与判分：

```js
{
  district: 'quarry',      // 场景前缀 assets/scenes/{district}-wip.webp / {district}-done.webp
  cast: 'vis',             // 角色头像 assets/cast/{name}-calm|frown|nod.webp
  mission: {
    summary: '一行摘要',    // 桌面任务条收起时显示
    detail: '展开后的完整说明' // 任务展开浮层显示
  },
  dialogue: [
    { beat: '起', mood: 'calm',  text: '进房 1/4，具体活儿或场景细节' },
    { beat: '疑', mood: 'frown', text: '呈交失败 2/4，点出最常见错法' },
    { beat: '解', mood: 'calm',  text: '通关 3/4，可操作的方法' },
    { beat: '认', mood: 'nod',   text: '通关 4/4，角色口吻确认' }
  ]
}
```

8 间仅讲解房使用 `CONCRETE_LECTURES`：`{ district, cast }`，不参与 mastery 与判定。桌面 ≥1200px 版式：顶部 26vh（最小 240px）通栏场景横幅（`object-fit: cover`、压暗渐变、左下角房间标题与「只读 · 城区」）；下方 68% / 32% 两栏——左栏讲解正文（最大行宽 ≤78 个中文字符、段落间距 16px、三张并排「要点」小卡、「教材原文」左竖线斜体引文块、小字出处），右栏角色卡（头像 ≥120px、姓名/年龄/角色一句话标签）+「回环城 / 看完整讲解」按钮贴底 +「这一章读完了 / 未开放」状态；正文区 `overflow-y: auto` 内部滚动，页面不滚动。

壳固定行为：
- 进房：场景 `-wip` + 对白 1/4「起」+ 平静头像。
- 呈交失败：对白 2/4「疑」+ 皱眉头像。
- 通关：对白 3/4「解」→ 4/4「认」+ 点头头像，场景切 `-done`。
- 仅讲解房：只呈现讲解页，不设判定。

## 完整映射表（19 间主线 + 8 间仅讲解 = 27 间）

| 房间 | 标题 | 类型 | 城区 | 角色 | 场景文件 | 对白/讲解是否齐 |
|---|---|---|---|---|---|---|
| `r-c-major` | 十二块石头 | scale | quarry | vis（维斯） | assets/scenes/quarry-wip.webp / assets/scenes/quarry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-meter` | 把桥板铺满 | rhythm | quarry | vis（维斯） | assets/scenes/quarry-wip.webp / assets/scenes/quarry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-g-major` | 升号从哪来 | scale | quarry | vis（维斯） | assets/scenes/quarry-wip.webp / assets/scenes/quarry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-interval` | 音程与三和弦 | locked | quarry | vis（维斯） | assets/scenes/quarry-wip.webp | 讲解齐（正文、原文引用、出处） |
| `r-meter2` | 复拍子的桥 | rhythm | quarry | vis（维斯） | assets/scenes/quarry-wip.webp / assets/scenes/quarry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-d-dorian` | 同一组石头，两种城 | scale | quarry | vis（维斯） | assets/scenes/quarry-wip.webp / assets/scenes/quarry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-cp1` | 一对一开始 | counterpoint | masonry | elaine（伊莲） | assets/scenes/masonry-wip.webp / assets/scenes/masonry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-cp2` | 小调与导音 | counterpoint | masonry | vis（维斯） | assets/scenes/masonry-wip.webp / assets/scenes/masonry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-cp3` | 写在下方 | counterpoint | masonry | elaine（伊莲） | assets/scenes/masonry-wip.webp / assets/scenes/masonry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-cp4` | 二对一 | counterpoint | masonry | vis（维斯） | assets/scenes/masonry-wip.webp / assets/scenes/masonry-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-species34` | 三对一与留音 | locked | masonry | vis（维斯） | assets/scenes/masonry-wip.webp | 讲解齐（正文、原文引用、出处） |
| `r-thoroughbass` | 数字低音四声部 | locked | masonry | vis（维斯） | assets/scenes/masonry-wip.webp | 讲解齐（正文、原文引用、出处） |
| `r-func` | 功能的方向 | harmony | hall | lotte（洛特） | assets/scenes/hall-wip.webp / assets/scenes/hall-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-debt` | 欠账必还 | harmony | hall | lotte（洛特） | assets/scenes/hall-wip.webp / assets/scenes/hall-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-cadence` | 终止式与延长 | locked | hall | lotte（洛特） | assets/scenes/hall-wip.webp | 讲解齐（正文、原文引用、出处） |
| `r-applied` | 副属、交替与转调 | locked | hall | lotte（洛特） | assets/scenes/hall-wip.webp | 讲解齐（正文、原文引用、出处） |
| `r-compass1` | 最短的路 | compass | hall | lotte（洛特） | assets/scenes/hall-wip.webp / assets/scenes/hall-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-compass2` | 绕道关系调 | compass | hall | lotte（洛特） | assets/scenes/hall-wip.webp / assets/scenes/hall-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-theme` | 主题的两半 | form | works | elaine（伊莲） | assets/scenes/works-wip.webp / assets/scenes/works-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-sonata` | 呈示部的两个调 | form | works | elaine（伊莲） | assets/scenes/works-wip.webp / assets/scenes/works-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-rondo` | 叠句回来了几次 | form | works | elaine（伊莲） | assets/scenes/works-wip.webp / assets/scenes/works-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-schema` | 加兰特图式 | locked | works | elaine（伊莲） | assets/scenes/works-wip.webp | 讲解齐（正文、原文引用、出处） |
| `r-normal` | 最紧排列 | set | frontier | noor（努尔） | assets/scenes/frontier-wip.webp / assets/scenes/frontier-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-common` | 共同音 | set | frontier | noor（努尔） | assets/scenes/frontier-wip.webp / assets/scenes/frontier-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-twelve` | 十二音 | locked | frontier | noor（努尔） | assets/scenes/frontier-wip.webp | 讲解齐（正文、原文引用、出处） |
| `r-doowop` | 循环续写 | pop | market | aji（阿吉） | assets/scenes/market-wip.webp / assets/scenes/market-done.webp | 对白齐（4 句 起疑解认），任务说明齐 |
| `r-containers` | 街声的容器 | locked | market | aji（阿吉） | assets/scenes/market-wip.webp | 讲解齐（正文、原文引用、出处） |
