/* prologue-shop：总装车间场景描述（纯数据，不依赖渲染实现）
   坐标：X 向右，Y 向上，Z 向观察者。单位约等于米。 */
export const SHOP_SCENE = {
  id: 'prologue-shop',
  title: '总装车间 · 01 工位',
  camera: { pos: [8.6, 6.2, 11.4], target: [0, 2.3, 0], fov: 34, parallax: 0.035 },
  light: { dir: [-0.45, -0.82, -0.35], warm: [1.0, 0.96, 0.90], ambient: 0.26, fog: [0.92, 0.90, 0.84] },

  parts: [
    // 地面与安全线
    { id: 'floor', kind: 'box', pos: [0, -0.05, 0], size: [17, 0.1, 11], color: [0.62, 0.60, 0.55] },
    { id: 'rail-a', kind: 'box', pos: [0, 0.02, 2.6], size: [12, 0.04, 0.12], color: [0.35, 0.35, 0.34] },
    { id: 'rail-b', kind: 'box', pos: [0, 0.02, 3.4], size: [12, 0.04, 0.12], color: [0.35, 0.35, 0.34] },
    { id: 'safe-1', kind: 'box', pos: [0, 0.03, 1.9], size: [11, 0.02, 0.10], color: [0.80, 0.63, 0.16] },
    { id: 'safe-2', kind: 'box', pos: [0, 0.03, -3.2], size: [11, 0.02, 0.10], color: [0.80, 0.63, 0.16] },

    // 机身筒段（八棱柱近似）
    { id: 'barrel', kind: 'cyl', pos: [0, 2.55, 0], radius: 1.35, length: 6.6, sides: 10, color: [0.78, 0.77, 0.72], tag: 'barrel' },

    // 装配型架
    { id: 'jig-a', kind: 'box', pos: [-3.2, 1.7, 1.6], size: [0.22, 3.4, 0.22], color: [0.42, 0.44, 0.46], tag: 'jig' },
    { id: 'jig-b', kind: 'box', pos: [3.2, 1.7, 1.6], size: [0.22, 3.4, 0.22], color: [0.42, 0.44, 0.46], tag: 'jig' },
    { id: 'jig-c', kind: 'box', pos: [-3.2, 1.7, -1.6], size: [0.22, 3.4, 0.22], color: [0.42, 0.44, 0.46], tag: 'jig' },
    { id: 'jig-d', kind: 'box', pos: [3.2, 1.7, -1.6], size: [0.22, 3.4, 0.22], color: [0.42, 0.44, 0.46], tag: 'jig' },
    { id: 'jig-beam', kind: 'box', pos: [0, 3.45, 1.6], size: [6.4, 0.20, 0.20], color: [0.45, 0.47, 0.49], tag: 'jig' },

    // 厂房结构
    { id: 'col-a', kind: 'box', pos: [-6.2, 3.9, -3.0], size: [0.26, 7.8, 0.26], color: [0.52, 0.52, 0.50] },
    { id: 'col-b', kind: 'box', pos: [6.2, 3.9, -3.0], size: [0.26, 7.8, 0.26], color: [0.52, 0.52, 0.50] },
    { id: 'truss', kind: 'box', pos: [0, 7.5, -3.0], size: [13, 0.28, 0.28], color: [0.50, 0.50, 0.48] },

    // 吊车梁与小车（小车做缓慢往复）
    { id: 'crane-rail', kind: 'box', pos: [0, 6.6, 0.8], size: [13, 0.16, 0.16], color: [0.55, 0.55, 0.52] },
    { id: 'crane-trolley', kind: 'box', pos: [1.4, 6.32, 0.8], size: [0.8, 0.44, 0.56], color: [0.82, 0.66, 0.20], anim: 'trolley' },
    { id: 'cable', kind: 'box', pos: [1.4, 4.9, 0.8], size: [0.05, 2.9, 0.05], color: [0.25, 0.25, 0.25], anim: 'cable' },

    // 工具车
    { id: 'cart', kind: 'box', pos: [3.6, 0.55, 2.2], size: [1.2, 0.9, 0.7], color: [0.35, 0.48, 0.52], anim: 'cart' },
    { id: 'cart-top', kind: 'box', pos: [3.6, 1.02, 2.2], size: [1.16, 0.04, 0.66], color: [0.60, 0.62, 0.60], anim: 'cart' },

    // 工作台与图纸
    { id: 'desk', kind: 'box', pos: [-3.6, 0.78, 2.6], size: [2.0, 0.08, 0.9], color: [0.55, 0.42, 0.30] },
    { id: 'desk-leg1', kind: 'box', pos: [-4.5, 0.38, 2.6], size: [0.08, 0.76, 0.08], color: [0.42, 0.42, 0.40] },
    { id: 'desk-leg2', kind: 'box', pos: [-2.7, 0.38, 2.6], size: [0.08, 0.76, 0.08], color: [0.42, 0.42, 0.40] },
    { id: 'drawing', kind: 'box', pos: [-3.6, 0.83, 2.55], size: [1.1, 0.01, 0.6], color: [0.96, 0.95, 0.90], tag: 'drawing' },
    { id: 'drawing-line1', kind: 'box', pos: [-3.6, 0.842, 2.45], size: [0.9, 0.005, 0.02], color: [0.30, 0.34, 0.38] },
    { id: 'drawing-line2', kind: 'box', pos: [-3.6, 0.842, 2.62], size: [0.7, 0.005, 0.02], color: [0.30, 0.34, 0.38] },

    // 警示灯
    { id: 'warn-lamp', kind: 'box', pos: [3.2, 3.62, 1.6], size: [0.26, 0.26, 0.26], color: [0.85, 0.45, 0.15], anim: 'lamp' }
  ],

  shadows: [
    { pos: [0, 0.021, 0], size: [7.8, 0.02, 3.0], alpha: 0.24 },
    { pos: [3.6, 0.021, 2.2], size: [1.5, 0.02, 1.0], alpha: 0.20 },
    { pos: [-3.6, 0.021, 2.6], size: [2.2, 0.02, 1.1], alpha: 0.18 }
  ],

  particles: { count: 46, spread: [13, 6.5, 9], size: 2.2, drift: 0.16, color: [0.86, 0.83, 0.74] },

  annotations: [
    { tag: 'barrel', anchor: [0, 2.05, 0], title: '机身筒段',
      text: '蒙皮 + 长桁 + 框。段与段对接要控制在半毫米级，否则后面装舱门、装系统全要返工。' },
    { tag: 'jig', anchor: [-2.4, 2.2, 1.5], title: '装配型架',
      text: '型架决定对接精度，也决定产能：一套型架一次只架一段，想提产能就得再做一套，而做一套要几个月。' },
    { tag: 'drawing', anchor: [-3.6, 0.9, 2.55], title: '工程图纸',
      text: '设计冻结前的图纸只是草案。CDR 之前改一处，工装就要重做一遍——这是老周笔记本上那句话的由来。' }
  ]
};
