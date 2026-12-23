/* 剧情模式 AVG 章节数据（8 章）与章节事件牌 */
export const AVG_CHAPTERS = [
  {
    id: 'c1', num: 1, title: '第三十七年的图纸', shot: 'notebook', band: false,
    dialogue: [
      '你来得正好。三十七年的老厂，图纸摊开只有这一张。',
      '别急着动笔。先看看，这张纸上有多少双手在等着。',
      '机翼、短舱、起落架、客舱门——四个地方，四拨人。',
      '经典模式里，这一步叫设计冻结。图纸定下来，工装才能开工。',
      '把四处都点一遍，我们再谈下一步。'
    ],
    interaction: {
      type: 'hotspots', minUnlock: 4, nextLabel: '图纸看完了', prompt: '点开蓝图上的四处热区',
      zones: [
        { id: 'wing', label: '机翼', owner: '设计所' },
        { id: 'nacelle', label: '短舱', owner: '工艺科' },
        { id: 'gear', label: '起落架', owner: '试飞站' },
        { id: 'door', label: '客舱门', owner: '适航当局' }
      ]
    },
    concept: { title: '一张图纸上有四只手', text: '机翼归设计所，短舱归工艺科，起落架归试飞站，客舱门归适航当局。经典模式第一步「设计冻结」前，先认清它们。' }
  },
  {
    id: 'c2', num: 2, title: '钱是怎么烧的', shot: 'notebook', band: false,
    dialogue: [
      '账上不是还有钱吗？这是新手最容易犯的错。',
      '厂子只要开着，每季固定开支就先扣掉 0.20 亿。',
      '你不交付，收入是 0；可等待本身也要付钱。',
      '把滑块从 0 拖到 5，看看现金怎么变少。',
      '拖到第 3 季，你就明白为什么要抢节拍。'
    ],
    interaction: {
      type: 'slider', min: 0, max: 5, minUnlock: 3, nextLabel: '继续', prompt: '拖动现金流滑块，看看等待 0–5 季的代价'
    },
    concept: { title: '每季固定开支 0.20 亿，等待也有代价', text: '初始现金 1.10 亿，每季固定开支 0.20 亿；交付 1 架净得 0.21 亿。经典模式里，这就是融资与预算要算的第一笔账。' }
  },
  {
    id: 'c3', num: 3, title: '在制是什么', shot: 'yard', band: true,
    dialogue: [
      '车间里这些装了一半的机身，就是「在制」。',
      '每装一个部件，在制当量 +0.22。',
      '三个部件凑齐 0.66，正好推下线，交付 +1、在制 −0.66。',
      '在制不是存货，是压在厂房里的现金。',
      '推一次下线，我们再往下走。'
    ],
    interaction: {
      type: 'assembly', partsTarget: 3, partValue: 0.22, pushValue: 0.66, nextLabel: '继续', prompt: '装 3 个部件，然后推下线'
    },
    eventAtEnd: 'caa',
    concept: { title: '在制是压在厂房里的现金', text: '在制当量每季积累，凑成整架才转为交付；经典模式里，它对应排产与机位上的在制品。' }
  },
  {
    id: 'c4', num: 4, title: '报哪个座级', shot: 'board', band: false,
    dialogue: [
      '市场部想知道，我们到底报哪个座级。',
      '90 座好卖，120 座均衡，150 座单价高但也更吃材料。',
      '先选一个。',
      '选完你会看到单架收入、材料、净额和目标架数。',
      '记住，经典模式里的报价窗口，就从这里开始。'
    ],
    interaction: {
      type: 'seats', nextLabel: '继续', prompt: '选择一个座级', seats: [90, 120, 150]
    },
    eventAtEnd: 'supply',
    concept: { title: '座级决定单价、材料与目标', text: '单架收入 0.67 亿、材料 0.46 亿、净额 0.21 亿，目标 25 架；经典模式里，这些会体现在报价与交付目标上。' }
  },
  {
    id: 'c5', num: 5, title: '第一次交付', shot: 'runway', band: false,
    dialogue: [
      '第一架要交付了，可交付不是把飞机推出去这么简单。',
      '设计冻结、工艺准备、总装、试飞、取证，五步有先后。',
      '点错一步，我会告诉你为什么不能跳。',
      '先把顺序排对，我们再谈交付。'
    ],
    interaction: {
      type: 'order', nextLabel: '继续', prompt: '按顺序完成五步',
      steps: ['设计冻结', '工艺准备', '总装', '试飞', '取证'],
      display: ['取证', '总装', '设计冻结', '试飞', '工艺准备']
    },
    concept: { title: '阶段有顺序，跳过的一步后面要付两倍代价', text: '经典模式的六步流程同样有前置关系：前一步没完成，后一步的提交就不会放行。' }
  },
  {
    id: 'c6', num: 6, title: '首飞失败', shot: 'runway', band: true,
    dialogue: [
      '首飞落地，试飞员报告了三件事。',
      '液压压力偏低；起落架收放迟滞；试飞员说配平异常。',
      '别听谁嗓门大，按证据链找真因。',
      '选错了可以重选，但别跳过证据。',
      '找到真因，重新排故再飞。'
    ],
    interaction: {
      type: 'clues', nextLabel: '重新排故再飞', prompt: '选择真因', correct: 'hydraulic',
      clues: [
        { id: 'hydraulic', text: '液压压力偏低' },
        { id: 'gear', text: '起落架收放迟滞' },
        { id: 'trim', text: '试飞员报告配平异常' }
      ]
    },
    concept: { title: '首飞不是终点，排故要按证据走，不按谁嗓门大', text: '证据链指向液压压力偏低；经典模式里，质量与遗留问题也要回到证据和工序上处理。' }
  },
  {
    id: 'c7', num: 7, title: '供应商断供', shot: 'yard', band: false,
    dialogue: [
      '供应商突然来电话：关键件断供，下一批要等。',
      '这不是你的错，行业里发生的事，你只能选怎么应对。',
      '拿起这张事件牌，选一个应对方式。',
      '外部事件改写的是你这一季的参数，不是故事。'
    ],
    interaction: {
      type: 'event', eventId: 'supply', nextLabel: '继续', prompt: '处理供应商断供事件牌'
    },
    concept: { title: '外部事件改写的是你这一季的参数，不是故事', text: '经典模式里，每季开工前也会先处理一张事件牌；现金、固定成本、产能和风险会落到当季。' }
  },
  {
    id: 'c8', num: 8, title: '董事会的椅子', shot: 'board', band: false,
    dialogue: [
      '董事会给了你三个选择，也把代价写在桌面上。',
      '注资、清算、转型维修，没有哪一条是免费午餐。',
      '选一条你愿意承担的路。',
      '走完这一步，经典模式就会为你打开。'
    ],
    interaction: {
      type: 'board', nextLabel: '完成剧情', prompt: '选择董事会的方案',
      choices: [
        { id: 'inject', label: '注资', cost: '代价：声望 −1，董事会收紧预算', ending: '结局文案：公司继续运转，但你的椅子不再稳固。' },
        { id: 'liquidate', label: '清算', cost: '代价：项目终止，团队解散', ending: '结局文案：厂区的灯一盏盏熄灭，你带着图纸离开。' },
        { id: 'pivot', label: '转型维修', cost: '代价：放弃整机竞赛，转向维修与改装', ending: '结局文案：维修业务养活工厂，你换了一条跑道。' }
      ]
    },
    concept: { title: '结局不是唯一答案，选择会留下代价', text: '经典模式里，每个季度也有取舍；只是这一次，你先学会了怎么看懂代价。' }
  }
];

export const AVG_EVENTS = {
  caa: {
    id: 'caa', title: '适航当局来查', type: 'event', rarity: 'uncommon',
    text: '审查组在交付前突然进场，资料室里的灯亮了一夜。',
    options: [
      { text: '全查', desc: '把底牌摊开，换信誉。', fx: { cash: -0.12, rep: 1 }, lin: '把底牌全摊开，信誉最稳。' },
      { text: '只交必需', desc: '少交材料，先把交付顶过去。', fx: { cash: 0.10, fixedAdd: -0.02, risk: 1 }, lin: '藏起来的问题，以后会自己跳出来。' },
      { text: '请顾问', desc: '花顾问费，把风险压下去。', fx: { cash: -0.22, risk: -1 }, lin: '顾问贵，但能把漏洞先补齐。' }
    ]
  },
  supply: {
    id: 'supply', title: '供应商断供', type: 'event', rarity: 'uncommon',
    text: '关键件供应商突然通知：原材料断供，下一批要等。',
    options: [
      { text: '加急采购', desc: '加钱插队，至少维持节拍。', fx: { cash: -0.24, risk: -1 }, lin: '加钱插队，至少不断线。' },
      { text: '停线等货', desc: '等供应商，省现金但抬固定开支。', fx: { cash: 0.05, fixedAdd: 0.03, risk: 1 }, lin: '干等两天，现场开始拆东墙补西墙。' },
      { text: '换供应商', desc: '换便宜件，客户会记住这次变更。', fx: { cash: -0.08, rep: -1, fixedAdd: 0.02 }, lin: '便宜件能用，但客户会记住这次变更。' }
    ]
  }
};
