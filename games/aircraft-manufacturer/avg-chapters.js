/* 剧情模式 AVG 章节数据（14 章）与章节事件牌 */
export const AVG_CHAPTERS = [
  {
    id: 'c1', num: 1, title: '第三十七年的图纸', shot: 'notebook', band: false,
    goal: '点开蓝图4处热区，认全4个责任方',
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
    goal: '四季不见底，季末现金≥0.10亿且产能≥0.20',
    dialogue: [
      '账上 1.10 亿，可只要厂子开着，每季固定开支先扣 0.20 亿。',
      '签预售能先回款；备料、招人、扩产要花钱换产能。',
      '把四张牌放进季度格，每格放一件，但别让任何一季见底。',
      '光省钱不行，产能也要跟上；扩产放错季会烧穿现金。',
      '拖卡片到季度格，或者点卡片再点季度格。'
    ],
    interaction: {
      type: 'budget', nextLabel: '继续', prompt: '把预算牌排进四个季度格',
      startCash: 1.10, fixed: 0.20,
      quarters: ['q1', 'q2', 'q3', 'q4'],
      cards: [
        { id: 'presale', label: '签预售合同', desc: '先收钱，不增产能', cash: 0.45, cap: 0, chips: [{ text: '+0.45 亿', tone: 'good' }, { text: '产能 +0', tone: 'neutral' }] },
        { id: 'material', label: '备料', desc: '花现金换基础产能', cash: -0.20, cap: 0.08, chips: [{ text: '−0.20 亿', tone: 'bad' }, { text: '产能 +0.08', tone: 'good' }] },
        { id: 'hire', label: '招人', desc: '补人手，产能更稳', cash: -0.30, cap: 0.12, chips: [{ text: '−0.30 亿', tone: 'bad' }, { text: '产能 +0.12', tone: 'good' }] },
        { id: 'expand', label: '扩产', desc: '产能高，但很吃现金', cash: -0.42, cap: 0.14, chips: [{ text: '−0.42 亿', tone: 'bad' }, { text: '产能 +0.14', tone: 'good' }] }
      ]
    },
    concept: { title: '每季固定开支 0.20 亿，等待也有代价', text: '初始现金 1.10 亿，每季固定开支 0.20 亿；交付 1 架净得 0.21 亿。经典模式里，这就是融资与预算要算的第一笔账。' }
  },
  {
    id: 'c3', num: 3, title: '在制是什么', shot: 'yard', band: true,
    goal: '装3个部件并推下线1次，在制归零',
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
    goal: '在90/120/150座中选1个并核对收入与目标',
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
    goal: '把5张卡按顺序拖进5个槽，先冻结再取证',
    dialogue: [
      '第一架要交付了，可交付不是把飞机推出去这么简单。',
      '设计冻结、工艺准备、总装、试飞、取证，五步有先后。',
      '把卡片拖进槽里；放错会弹回来，并告诉你为什么不能跳。',
      '点卡片再点槽位也能放，放错了还可以撤销一步。',
      '先把顺序排对，我们再谈交付。'
    ],
    interaction: {
      type: 'order', nextLabel: '继续', prompt: '把5张卡拖进5个槽',
      order: ['design', 'prep', 'assembly', 'flight', 'cert'],
      cards: [
        { id: 'design', label: '设计冻结', desc: '先把图纸定死' },
        { id: 'prep', label: '工艺准备', desc: '工装与工艺就位' },
        { id: 'assembly', label: '总装', desc: '把飞机装出来' },
        { id: 'flight', label: '试飞', desc: '飞完拿到数据' },
        { id: 'cert', label: '取证', desc: '用数据换证' }
      ],
      reasons: {
        cert: '取证不能跳到总装前面，证是拿飞完的数据换的。下一步：先按顺序完成前面的步骤。',
        flight: '飞机还没装出来，试飞员没东西可飞。下一步：先完成总装。',
        assembly: '工艺没准备完就总装，工位上会缺工装。下一步：先完成工艺准备。',
        prep: '图纸没冻结，工艺改了也白改。下一步：先完成设计冻结。'
      }
    },
    concept: { title: '阶段有顺序，跳过的一步后面要付两倍代价', text: '经典模式的六步流程同样有前置关系：前一步没完成，后一步的提交就不会放行。' }
  },
  {
    id: 'c6', num: 6, title: '首飞失败', shot: 'runway', band: true,
    goal: '凑齐2条首飞证据，1条不算，2条才成',
    dialogue: [
      '首飞落地，试飞员报告了三件事。',
      '液压压力偏低、起落架收放迟滞、配平异常——别急着单选。',
      '把相关证据拖进结论区，至少凑齐两条能互相印证的。',
      '地面压力数据正常，不能直接当首飞结论；按飞行证据链来。',
      '凑齐两条正确证据，我们才能重新排故。'
    ],
    interaction: {
      type: 'evidence', nextLabel: '重新排故再飞', prompt: '把相关证据拖进结论区，可多选',
      correct: ['gear', 'trim'],
      cards: [
        { id: 'hydraulic', label: '液压压力偏低', desc: '地面压力测试记录' },
        { id: 'gear', label: '起落架收放迟滞', desc: '首飞观察到的现象' },
        { id: 'trim', label: '配平异常', desc: '首飞员报告的现象' }
      ]
    },
    concept: { title: '首飞不是终点，排故要按证据走，不按谁嗓门大', text: '首飞证据要互相印证：起落架收放迟滞和配平异常同时出现；经典模式里，质量与遗留问题也要回到证据和工序上处理。' }
  },
  {
    id: 'c7', num: 7, title: '供应商断供', shot: 'yard', band: false,
    goal: '处理1张事件牌并选定1个应对方式',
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
    goal: '从3条路里选1条并确认代价',
    dialogue: [
      '董事会给了你三个选择，也把代价写在桌面上。',
      '注资、清算、转型维修，没有哪一条是免费午餐。',
      '选一条你愿意承担的路。',
      '选完先记住代价，后面还有六道关要过。'
    ],
    interaction: {
      type: 'board', nextLabel: '继续', prompt: '选择董事会的方案',
      choices: [
        { id: 'inject', label: '注资', cost: '代价：声望 −1，董事会收紧预算', ending: '结局文案：公司继续运转，但你的椅子不再稳固。' },
        { id: 'liquidate', label: '清算', cost: '代价：项目终止，团队解散', ending: '结局文案：厂区的灯一盏盏熄灭，你带着图纸离开。' },
        { id: 'pivot', label: '转型维修', cost: '代价：放弃整机竞赛，转向维修与改装', ending: '结局文案：维修业务养活工厂，你换了一条跑道。' }
      ]
    },
    concept: { title: '结局不是唯一答案，选择会留下代价', text: '经典模式里，每个季度也有取舍；只是这一次，你先学会了怎么看懂代价。' }
  },
  {
    id: 'c9', num: 9, title: '节拍与工位', shot: 'yard', band: true,
    goal: '把5道工序分到3个工位，每格最多2道',
    dialogue: [
      '五道工序要分到三个工位，每个工位最多放两道。',
      '放多了，那个工位就成了瓶颈，整条线的节拍都会被它拖住。',
      '看每个工位的负载条，把五道工序分匀。',
      '瓶颈工位不超过 2 道，总节拍才不会超过 3 个工位。'
    ],
    interaction: {
      type: 'stations', nextLabel: '继续', prompt: '把5道工序分到3个工位',
      capacity: 2,
      stations: [
        { id: 'st1', label: '工位 1' },
        { id: 'st2', label: '工位 2' },
        { id: 'st3', label: '工位 3' }
      ],
      items: [
        { id: 'frame', label: '框段对接' },
        { id: 'system', label: '系统安装' },
        { id: 'harness', label: '线束' },
        { id: 'interior', label: '内饰' },
        { id: 'test', label: '测试' }
      ]
    },
    concept: { title: '瓶颈工位决定总节拍', text: '经典模式的排期也怕某个工位堆活；每格最多 2 道，瓶颈不超过 2 道，节拍才稳。' }
  },
  {
    id: 'c10', num: 10, title: '长周期件', shot: 'yard', band: false,
    goal: '把3件长周期件放在各自提前量之前',
    dialogue: [
      '锻件要提前 6 个月下单，航电 4 个月，座椅 2 个月。',
      '下单点只有 T−6、T−4、T−2 三个，放晚就来不及。',
      '放晚了线要等，交付节点也会跟着往后拖。',
      '把三件都放到各自提前量之前。'
    ],
    interaction: {
      type: 'longlead', nextLabel: '继续', prompt: '把3件长周期件放到下单点',
      slots: [
        { id: 't6', label: 'T−6', lead: 6 },
        { id: 't4', label: 'T−4', lead: 4 },
        { id: 't2', label: 'T−2', lead: 2 }
      ],
      items: [
        { id: 'forge', label: '锻件', lead: 6, desc: '提前 6 个月' },
        { id: 'avionics', label: '航电', lead: 4, desc: '提前 4 个月' },
        { id: 'seat', label: '座椅', lead: 2, desc: '提前 2 个月' }
      ]
    },
    concept: { title: '长周期件晚下单，整条线都要等', text: '经典模式里，长周期件必须按提前量下单；晚一步，后面的机位和交付都要排队。' }
  },
  {
    id: 'c11', num: 11, title: '客户改配置', shot: 'board', band: false,
    goal: '二选1并核对钱、交期、声望3项变化',
    dialogue: [
      '客户临时要加一个后货舱门，问你接不接。',
      '接受：返工 +0.18 亿，交期 −1 季。',
      '拒绝：声望 −1，收 0.05 亿违约补偿。',
      '不管选哪条，都要把三项代价看清楚。'
    ],
    interaction: {
      type: 'config', nextLabel: '继续', prompt: '选择接受或拒绝，并核对代价',
      choices: [
        { id: 'accept', label: '接受', cost: '返工 +0.18 亿，交期 −1 季', fx: { cash: -0.18, delivery: -1, rep: 0 }, feedback: '接受：返工 +0.18 亿，交期 −1 季，声望不变。下一步：确认工装与排期。' },
        { id: 'reject', label: '拒绝', cost: '声望 −1，收 0.05 亿违约补偿', fx: { cash: 0.05, delivery: 0, rep: -1 }, feedback: '拒绝：收 0.05 亿补偿，声望 −1，交期不变。下一步：通知客户并留档。' }
      ]
    },
    concept: { title: '改配置不是嘴上答应，是钱、交期、声望一起变', text: '经典模式里，客户变更也会同时改现金、排期和声誉；先把三项代价摆上桌再决定。' }
  },
  {
    id: 'c12', num: 12, title: '质检不合格', shot: 'board', band: false,
    goal: '把3张缺陷卡分对3栏，错放要付代价',
    dialogue: [
      '质检发现三张缺陷卡，处置栏只有返工、让步接收、报废。',
      '蒙皮划伤未穿透、卡箍间距超差、液压管接头渗油。',
      '放错一栏就是代价：报废钱和工期都赔，让步没批准取证会被翻出来。',
      '把三张缺陷卡拖进正确处置栏。'
    ],
    interaction: {
      type: 'triage', nextLabel: '继续', prompt: '把3张缺陷卡拖进正确处置栏',
      bins: [
        { id: 'rework', label: '返工' },
        { id: 'concession', label: '让步接收' },
        { id: 'scrap', label: '报废' }
      ],
      items: [
        { id: 'scratch', label: '蒙皮划伤 2 cm 未穿透', correct: 'concession' },
        { id: 'clamp', label: '线束卡箍间距超差 40 mm', correct: 'rework' },
        { id: 'leak', label: '液压管接头渗油', correct: 'rework' }
      ]
    },
    concept: { title: '质检分诊：返工、让步、报废各有代价', text: '经典模式里，质量问题也要分诊：能返工的不报废，能让步的要有批准，错一步钱和工期一起赔。' }
  },
  {
    id: 'c13', num: 13, title: '现金见底', shot: 'board', band: false,
    goal: '选1–2张牌凑出≥0.25亿且风险≤2',
    dialogue: [
      '现金快见底了，桌上有三张救命牌。',
      '银行贷款来钱快，但每季固定开支会抬高，风险也高。',
      '裁外包省钱却掉产能；延期交付回款但声望受损。',
      '最多组合两张，凑出至少 0.25 亿现金，风险不能超过 2。'
    ],
    interaction: {
      type: 'cash', nextLabel: '继续', prompt: '选1–2张救命牌，凑够现金并压住风险',
      targetCash: 0.25, maxRisk: 2, maxPick: 2,
      cards: [
        { id: 'bank', label: '银行贷款', desc: '现金 +0.30 亿，每季固定 +0.04 亿', cash: 0.30, fixed: 0.04, risk: 3, chips: [{ text: '+0.30 亿', tone: 'good' }, { text: '固定 +0.04/季', tone: 'bad' }, { text: '风险 +3', tone: 'bad' }] },
        { id: 'outsource', label: '裁掉外包', desc: '现金 −0.10 亿，产能 −0.10', cash: -0.10, cap: -0.10, risk: 0, chips: [{ text: '−0.10 亿', tone: 'bad' }, { text: '产能 −0.10', tone: 'bad' }] },
        { id: 'delay', label: '延期交付', desc: '现金 +0.20 亿，声望 −1', cash: 0.20, rep: -1, risk: -1, chips: [{ text: '+0.20 亿', tone: 'good' }, { text: '声望 −1', tone: 'bad' }, { text: '风险 −1', tone: 'good' }] }
      ]
    },
    concept: { title: '救命牌也有代价：现金与风险一起算', text: '经典模式里，融资、裁外包、延期交付都会同时改现金与风险；只看进账不看代价，会把自己逼到更窄的路上。' }
  },
  {
    id: 'c14', num: 14, title: '三张证', shot: 'gate', band: false,
    goal: '把TC/PC/AC3张证挂到3个正确节点',
    dialogue: [
      '最后一步：三张证，各有各的节点。',
      'TC 是型号合格证，PC 是生产许可证，AC 是单机适航证。',
      '设计冻结后、批产前、每架交付前，三个节点不能挂错。',
      '把三张证全挂对，经典模式就会为你打开。'
    ],
    interaction: {
      type: 'certs', nextLabel: '完成剧情', prompt: '把三张证挂到正确节点',
      slots: [
        { id: 'design', label: '设计冻结后' },
        { id: 'batch', label: '批产前' },
        { id: 'delivery', label: '每架交付前' }
      ],
      items: [
        { id: 'tc', label: 'TC 型号合格证', correct: 'design' },
        { id: 'pc', label: 'PC 生产许可证', correct: 'batch' },
        { id: 'ac', label: 'AC 单机适航证', correct: 'delivery' }
      ]
    },
    concept: { title: '三张证各管一段：型号、产线、单机', text: 'TC 管型号、PC 管产线、AC 管单机；经典模式里，TC、PC 与首架交付的先后关系就是现金压力的来源。' }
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
