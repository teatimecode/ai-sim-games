/* 程序化几何生成器（纯函数，不依赖 DOM / WebGL / 引擎）
   每个顶点 12 个 float：pos3 normal3 color3 spec1 shine1 emissive1。
   所有面按法线朝外写，运行器关闭背面剔除，只靠法线做明暗。 */

const FLOATS = 12;

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

export function materialOf(part, materials) {
  const m = (materials && materials[part.mat]) || {};
  return {
    color: part.color || m.color || [0.7, 0.7, 0.7],
    spec: part.spec != null ? part.spec : (m.spec != null ? m.spec : 0.2),
    shine: part.shine != null ? part.shine : (m.shine != null ? m.shine : 16),
    emissive: part.emissive != null ? part.emissive : (m.emissive != null ? m.emissive : 0)
  };
}

function vertex(out, off, p, n, mat) {
  out[off] = p[0]; out[off + 1] = p[1]; out[off + 2] = p[2];
  out[off + 3] = n[0]; out[off + 4] = n[1]; out[off + 5] = n[2];
  out[off + 6] = mat.color[0]; out[off + 7] = mat.color[1]; out[off + 8] = mat.color[2];
  out[off + 9] = mat.spec; out[off + 10] = mat.shine; out[off + 11] = mat.emissive;
  return off + FLOATS;
}

function tri(out, off, a, b, c, n, mat) {
  off = vertex(out, off, a, n, mat);
  off = vertex(out, off, b, n, mat);
  return vertex(out, off, c, n, mat);
}

function quad(out, off, a, b, c, d, ref, mat, desired) {
  let n = cross(sub(b, a), sub(d, a));
  if (Math.hypot(n[0], n[1], n[2]) < 1e-8) n = cross(sub(c, a), sub(d, a));
  n = norm3(n);
  if (desired) {
    if (n[0] * desired[0] + n[1] * desired[1] + n[2] * desired[2] < 0) n = [-n[0], -n[1], -n[2]];
  } else if (ref) {
    const ctr = [
      (a[0] + b[0] + c[0] + d[0]) / 4,
      (a[1] + b[1] + c[1] + d[1]) / 4,
      (a[2] + b[2] + c[2] + d[2]) / 4
    ];
    const v = sub(ctr, ref);
    if (n[0] * v[0] + n[1] * v[1] + n[2] * v[2] < 0) n = [-n[0], -n[1], -n[2]];
  }
  off = tri(out, off, a, b, c, n, mat);
  return tri(out, off, a, c, d, n, mat);
}

function rotatePoint(p, center, rot) {
  if (!rot) return p;
  const x = p[0] - center[0], y = p[1] - center[1], z = p[2] - center[2];
  const rx = (rot[0] || 0) * Math.PI / 180;
  const ry = (rot[1] || 0) * Math.PI / 180;
  const rz = (rot[2] || 0) * Math.PI / 180;
  const y1 = y * Math.cos(rx) - z * Math.sin(rx);
  const z1 = y * Math.sin(rx) + z * Math.cos(rx);
  const x2 = x * Math.cos(ry) + z1 * Math.sin(ry);
  const z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);
  const x3 = x2 * Math.cos(rz) - y1 * Math.sin(rz);
  const y3 = x2 * Math.sin(rz) + y1 * Math.cos(rz);
  return [center[0] + x3, center[1] + y3, center[2] + z2];
}

function boxGeom(out, off, part, mat) {
  const [cx, cy, cz] = part.pos;
  const X = part.size[0] / 2, Y = part.size[1] / 2, Z = part.size[2] / 2;
  const local = [
    [-X, -Y, -Z], [X, -Y, -Z], [X, Y, -Z], [-X, Y, -Z],
    [-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]
  ];
  const P = local.map((v) => rotatePoint([cx + v[0], cy + v[1], cz + v[2]], part.pos, part.rot));
  const faces = [
    [1, 2, 6, 5], [0, 4, 7, 3], [3, 7, 6, 2],
    [0, 1, 5, 4], [4, 5, 6, 7], [0, 3, 2, 1]
  ];
  for (let i = 0; i < faces.length; i += 1) {
    const f = faces[i];
    off = quad(out, off, P[f[0]], P[f[1]], P[f[2]], P[f[3]], part.pos, mat);
  }
  return off;
}

function beamGeom(out, off, part, mat) {
  const a = part.a, b = part.b;
  const dir = norm3(sub(b, a));
  const refUp = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm3(cross(dir, refUp));
  const v = norm3(cross(dir, u));
  const hw = (part.w != null ? part.w : 0.12) / 2;
  const hh = (part.h != null ? part.h : (part.w != null ? part.w : 0.12)) / 2;
  function corner(base, su, sv) {
    return [
      base[0] + u[0] * su * hw + v[0] * sv * hh,
      base[1] + u[1] * su * hw + v[1] * sv * hh,
      base[2] + u[2] * su * hw + v[2] * sv * hh
    ];
  }
  const A = [corner(a, -1, -1), corner(a, 1, -1), corner(a, 1, 1), corner(a, -1, 1)];
  const B = [corner(b, -1, -1), corner(b, 1, -1), corner(b, 1, 1), corner(b, -1, 1)];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    off = quad(out, off, A[i], B[i], B[j], A[j], mid, mat);
  }
  off = quad(out, off, A[3], A[2], A[1], A[0], mid, mat);
  return quad(out, off, B[0], B[1], B[2], B[3], mid, mat);
}

function cylGeom(out, off, part, mat) {
  const n = part.sides || 12;
  const r0 = part.radius;
  const r1 = part.radius2 != null ? part.radius2 : r0;
  const len = part.length;
  const axis = part.axis || 'x';
  let u, v, a;
  if (axis === 'x') { u = [0, 1, 0]; v = [0, 0, 1]; a = [1, 0, 0]; }
  else if (axis === 'y') { u = [1, 0, 0]; v = [0, 0, 1]; a = [0, 1, 0]; }
  else { u = [0, 1, 0]; v = [1, 0, 0]; a = [0, 0, 1]; }
  const center = part.pos;
  function ring(s, r) {
    const pts = [];
    for (let i = 0; i < n; i += 1) {
      const t = (i / n) * Math.PI * 2;
      const cs = Math.cos(t) * r, sn = Math.sin(t) * r;
      const p = [
        center[0] + u[0] * cs + v[0] * sn + a[0] * s * len / 2,
        center[1] + u[1] * cs + v[1] * sn + a[1] * s * len / 2,
        center[2] + u[2] * cs + v[2] * sn + a[2] * s * len / 2
      ];
      pts.push(part.rot ? rotatePoint(p, center, part.rot) : p);
    }
    return pts;
  }
  const r0pts = ring(-1, r0), r1pts = ring(1, r1);
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    off = quad(out, off, r0pts[i], r0pts[j], r1pts[j], r1pts[i], center, mat);
  }
  if (part.capped !== false) {
    const nNeg = [-a[0], -a[1], -a[2]];
    const c0 = [center[0] - a[0] * len / 2, center[1] - a[1] * len / 2, center[2] - a[2] * len / 2];
    const c1 = [center[0] + a[0] * len / 2, center[1] + a[1] * len / 2, center[2] + a[2] * len / 2];
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      off = tri(out, off, c0, r0pts[i], r0pts[j], nNeg, mat);
      off = tri(out, off, c1, r1pts[i], r1pts[j], a, mat);
    }
  }
  return off;
}

function loftGeom(out, off, part, mat) {
  const n = part.sides || 16;
  const secs = part.sections.map((s) => ({
    x: s.x,
    y: s.y != null ? s.y : part.pos[1],
    z: s.z != null ? s.z : part.pos[2],
    r: s.r,
    sy: s.sy != null ? s.sy : 1,
    sz: s.sz != null ? s.sz : 1
  }));
  const rings = secs.map((sec) => {
    const pts = [];
    for (let i = 0; i < n; i += 1) {
      const t = (i / n) * Math.PI * 2;
      pts.push([
        sec.x,
        sec.y + Math.cos(t) * sec.r * sec.sy,
        sec.z + Math.sin(t) * sec.r * sec.sz
      ]);
    }
    return pts;
  });
  for (let k = 0; k < secs.length - 1; k += 1) {
    const A = rings[k], B = rings[k + 1];
    const mid = [(secs[k].x + secs[k + 1].x) / 2, (secs[k].y + secs[k + 1].y) / 2, (secs[k].z + secs[k + 1].z) / 2];
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      off = quad(out, off, A[i], A[j], B[j], B[i], mid, mat);
    }
  }
  function cap(sec, pts, normal) {
    const c = [sec.x, sec.y, sec.z];
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      off = tri(out, off, c, pts[i], pts[j], normal, mat);
    }
  }
  cap(secs[0], rings[0], [-1, 0, 0]);
  cap(secs[secs.length - 1], rings[rings.length - 1], [1, 0, 0]);
  return off;
}

function slabGeom(out, off, part, mat) {
  const c = part.corners;
  const d = norm3(part.dir || [0, 1, 0]);
  const t = part.thick != null ? part.thick : 0.15;
  const top = c.map((p) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]);
  const baseCtr = [
    (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4,
    (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4,
    (c[0][2] + c[1][2] + c[2][2] + c[3][2]) / 4
  ];
  const shapeCtr = [baseCtr[0] + d[0] * t / 2, baseCtr[1] + d[1] * t / 2, baseCtr[2] + d[2] * t / 2];
  off = quad(out, off, c[0], c[1], c[2], c[3], null, mat, [-d[0], -d[1], -d[2]]);
  off = quad(out, off, top[0], top[1], top[2], top[3], null, mat, d);
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    off = quad(out, off, c[i], c[j], top[j], top[i], shapeCtr, mat);
  }
  return off;
}

export function partTriangles(part) {
  if (part.kind === 'cyl') return (part.sides || 12) * 4;
  if (part.kind === 'loft') {
    const n = part.sides || 16;
    const seg = Math.max(0, part.sections.length - 1);
    return seg * n * 2 + 2 * n;
  }
  return 12;
}

export function emitPart(out, off, part, materials) {
  const mat = materialOf(part, materials);
  const start = off;
  if (part.kind === 'beam') off = beamGeom(out, off, part, mat);
  else if (part.kind === 'cyl') off = cylGeom(out, off, part, mat);
  else if (part.kind === 'loft') off = loftGeom(out, off, part, mat);
  else if (part.kind === 'slab') off = slabGeom(out, off, part, mat);
  else off = boxGeom(out, off, part, mat);
  if (part.xf) {
    // 统一变换顺序：先缩放 -> 再绕 pivot（默认原点）旋转 -> 最后平移
    const xf = part.xf, s = xf.scale != null ? xf.scale : 1;
    const t = xf.pos || [0, 0, 0];
    const pv = xf.pivot || [0, 0, 0];
    const ps = [pv[0] * s, pv[1] * s, pv[2] * s];
    for (let i = start; i < off; i += FLOATS) {
      const q = [out[i] * s - ps[0], out[i + 1] * s - ps[1], out[i + 2] * s - ps[2]];
      const p = rotatePoint(q, [0, 0, 0], xf.rot);
      out[i] = p[0] + ps[0] + t[0];
      out[i + 1] = p[1] + ps[1] + t[1];
      out[i + 2] = p[2] + ps[2] + t[2];
      if (xf.pivot || xf.rot) {
        const n = rotatePoint([out[i + 3], out[i + 4], out[i + 5]], [0, 0, 0], xf.rot);
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        out[i + 3] = n[0] / l; out[i + 4] = n[1] / l; out[i + 5] = n[2] / l;
      }
    }
  }
  return off;
}

export function partFloats(part) { return partTriangles(part) * 3 * FLOATS; }
export const VERTEX_FLOATS = FLOATS;

export function sceneStats(scene) {
  let triangles = 0;
  const used = new Set();
  for (const p of scene.parts) {
    triangles += partTriangles(p);
    used.add(p.mat || 'default');
  }
  const lights = ['key', 'fill', 'rim', 'hemi'].filter((k) => scene.lights && scene.lights[k]).length;
  return {
    triangles,
    parts: scene.parts.length,
    materials: used.size,
    materialGroups: Object.keys(scene.materials || {}).length,
    lights
  };
}
