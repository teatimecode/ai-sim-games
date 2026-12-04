/* 最小可审计 WebGL 场景运行器。
   本机无网络、镜像内无 three.js（已全盘检索），因此按 BUILD_BRIEF 的约定
   实现一个 ~200 行的最小子集：只做平移+等比缩放的盒子/棱柱、单向平行光、
   雾、接触阴影、点精灵与屏幕空间拾取。接口按 Three.js 的语义收，
   日后放入 vendor/three.module.js 时可替换本文件而不改 shop-scene.js。 */

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) { return false; }
}

export function prefersReducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  catch (e) { return false; }
}

function mat4() { return new Float32Array(16); }
function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf;
  return out;
}
function lookAt(out, eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}
function mul(out, a, b) {
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      out[i * 4 + j] = a[0 * 4 + j] * b[i * 4 + 0] + a[1 * 4 + j] * b[i * 4 + 1] +
        a[2 * 4 + j] * b[i * 4 + 2] + a[3 * 4 + j] * b[i * 4 + 3];
    }
  }
  return out;
}

function pushQuad(v, p1, p2, p3, p4, n, c) {
  const tri = [p1, p2, p3, p1, p3, p4];
  for (let i = 0; i < 6; i += 1) {
    v.push(tri[i][0], tri[i][1], tri[i][2], n[0], n[1], n[2], c[0], c[1], c[2]);
  }
}
function boxGeometry(part) {
  const v = [];
  const [x, y, z] = part.pos, [w, h, d] = part.size;
  const X = w / 2, Y = h / 2, Z = d / 2, c = part.color;
  pushQuad(v, [x - X, y + Y, z + Z], [x + X, y + Y, z + Z], [x + X, y + Y, z - Z], [x - X, y + Y, z - Z], [0, 1, 0], c);
  pushQuad(v, [x - X, y - Y, z - Z], [x + X, y - Y, z - Z], [x + X, y - Y, z + Z], [x - X, y - Y, z + Z], [0, -1, 0], c);
  pushQuad(v, [x - X, y - Y, z + Z], [x + X, y - Y, z + Z], [x + X, y + Y, z + Z], [x - X, y + Y, z + Z], [0, 0, 1], c);
  pushQuad(v, [x + X, y - Y, z - Z], [x - X, y - Y, z - Z], [x - X, y + Y, z - Z], [x + X, y + Y, z - Z], [0, 0, -1], c);
  pushQuad(v, [x + X, y - Y, z + Z], [x + X, y - Y, z - Z], [x + X, y + Y, z - Z], [x + X, y + Y, z + Z], [1, 0, 0], c);
  pushQuad(v, [x - X, y - Y, z - Z], [x - X, y - Y, z + Z], [x - X, y + Y, z + Z], [x - X, y + Y, z - Z], [-1, 0, 0], c);
  return v;
}
function cylGeometry(part) {
  const v = [], sides = part.sides || 8, r = part.radius, len = part.length, c = part.color;
  const [x, y, z] = part.pos;
  for (let i = 0; i < sides; i += 1) {
    const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
    const y0 = y + Math.cos(a0) * r, z0 = z + Math.sin(a0) * r;
    const y1 = y + Math.cos(a1) * r, z1 = z + Math.sin(a1) * r;
    const nx = 0, ny = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2);
    pushQuad(v, [x - len / 2, y0, z0], [x + len / 2, y0, z0], [x + len / 2, y1, z1], [x - len / 2, y1, z1], [nx, ny, nz], c);
  }
  return v;
}

export function createShopScene(canvas, scene, opts) {
  const o = opts || {};
  const onPick = o.onPick || function () {};
  const onFallback = o.onFallback || function () {};
  const reduced = opts.forceReduced != null ? !!opts.forceReduced : prefersReducedMotion();
  const quality = o.quality || (window.innerWidth < 720 ? 'low' : 'high');

  // 某些软件渲染器（SwiftShader）在 antialias:true 下拿不到上下文，逐级降级重试
  let gl = null;
  const attempts = [
    { antialias: quality === 'high', alpha: false, powerPreference: 'low-power' },
    { antialias: false, alpha: false },
    {}
  ];
  for (let i = 0; i < attempts.length && !gl; i += 1) {
    try { gl = canvas.getContext('webgl', attempts[i]) || canvas.getContext('experimental-webgl', attempts[i]); }
    catch (e) { gl = null; }
  }
  if (!gl) { onFallback('no-webgl'); return null; }

  const vs = 'attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;' +
    'uniform mat4 uVP;varying vec3 vN;varying vec3 vC;varying vec3 vP;' +
    'void main(){vN=aNormal;vC=aColor;vP=aPos;gl_Position=uVP*vec4(aPos,1.0);}';
  const fs = 'precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vP;' +
    'uniform vec3 uLight;uniform vec3 uWarm;uniform float uAmb;uniform vec3 uFog;' +
    'void main(){vec3 n=normalize(vN);float d=max(dot(n,normalize(-uLight)),0.0);' +
    'float rim=pow(d,2.0)*0.14;' +
    'float ground=1.0-clamp(length(vP.xz)/9.5,0.0,0.55);' +   // 越靠边缘越暗，制造纵深
    'vec3 col=vC*(uAmb+d*0.96+rim)*uWarm*(0.78+0.22*ground);' +
    'float dist=length(vP);float f=clamp((dist-9.0)/18.0,0.0,0.5);' +
    'gl_FragColor=vec4(mix(col,uFog,f),1.0);}';

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { onFallback('shader'); return null; }
    return s;
  }
  const vsh = sh(gl.VERTEX_SHADER, vs), fsh = sh(gl.FRAGMENT_SHADER, fs);
  if (!vsh || !fsh) { onFallback('shader'); return null; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vsh); gl.attachShader(prog, fsh); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { onFallback('link'); return null; }
  gl.useProgram(prog);

  function geoOf(p) { return p.kind === 'cyl' ? cylGeometry(p) : boxGeometry(p); }
  const DYNAMIC = ['trolley', 'cable', 'cart', 'lamp'];
  const dynamicParts = scene.parts.filter(function (p) { return p.anim && DYNAMIC.indexOf(p.anim) >= 0; });
  const data = [];
  scene.parts.forEach(function (p) {
    if (p.anim && DYNAMIC.indexOf(p.anim) >= 0) return;
    const g = geoOf(p);
    for (let i = 0; i < g.length; i += 1) data.push(g[i]);
  });
  // 接触阴影：贴着地面的深色薄片
  (scene.shadows || []).forEach(function (s) {
    data.push.apply(data, boxGeometry({ pos: s.pos, size: s.size, color: [0.18, 0.18, 0.17] }));
  });
  const dynVerts = new Float32Array(dynamicParts.length * 36 * 9);
  const verts = new Float32Array(data);
  const buf = gl.createBuffer();
  const dynBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
  gl.bufferData(gl.ARRAY_BUFFER, dynVerts.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(prog, 'aPos');
  const aN = gl.getAttribLocation(prog, 'aNormal');
  const aC = gl.getAttribLocation(prog, 'aColor');
  const uVP = gl.getUniformLocation(prog, 'uVP');
  const uLight = gl.getUniformLocation(prog, 'uLight');
  const uWarm = gl.getUniformLocation(prog, 'uWarm');
  const uAmb = gl.getUniformLocation(prog, 'uAmb');
  const uFog = gl.getUniformLocation(prog, 'uFog');
  const stride = 9 * 4;

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(scene.light.fog[0], scene.light.fog[1], scene.light.fog[2], 1);
  gl.uniform3fv(uLight, new Float32Array(scene.light.dir));
  gl.uniform3fv(uWarm, new Float32Array(scene.light.warm));
  gl.uniform1f(uAmb, scene.light.ambient);
  gl.uniform3fv(uFog, new Float32Array(scene.light.fog));

  // 空气颗粒：单独的点精灵，低采样 + reduced-motion 关闭
  const pCfg = scene.particles || { count: 0 };
  const particleCount = reduced ? 0 : (quality === 'low' ? Math.round(pCfg.count * 0.4) : pCfg.count);
  const pData = new Float32Array(Math.max(1, particleCount) * 3);
  const pSeed = [];
  for (let i = 0; i < particleCount; i += 1) {
    const sp = pCfg.spread || [10, 6, 8];
    pSeed.push([Math.random() * sp[0] - sp[0] / 2, Math.random() * sp[1], Math.random() * sp[2] - sp[2] / 2, Math.random() * 0.8 + 0.4]);
  }
  const pBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
  gl.bufferData(gl.ARRAY_BUFFER, pData, gl.DYNAMIC_DRAW);
  const pvs = 'attribute vec3 aPos;uniform mat4 uVP;uniform float uSize;varying float vA;' +
    'void main(){gl_Position=uVP*vec4(aPos,1.0);gl_PointSize=uSize;vA=clamp(1.0-abs(aPos.y)/7.0,0.15,0.55);}';
  const pfs = 'precision mediump float;uniform vec3 uColor;varying float vA;' +
    'void main(){vec2 d=gl_PointCoord-vec2(0.5);if(dot(d,d)>0.25)discard;gl_FragColor=vec4(uColor,vA*0.5);}';
  const pProg = gl.createProgram();
  (function () {
    const a = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(a, pvs); gl.compileShader(a);
    const b = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(b, pfs); gl.compileShader(b);
    gl.attachShader(pProg, a); gl.attachShader(pProg, b); gl.linkProgram(pProg);
  })();
  const pPosLoc = gl.getAttribLocation(pProg, 'aPos');
  const pVPLoc = gl.getUniformLocation(pProg, 'uVP');
  const pSizeLoc = gl.getUniformLocation(pProg, 'uSize');
  const pColorLoc = gl.getUniformLocation(pProg, 'uColor');

  const proj = mat4(), view = mat4(), vp = mat4();
  let px = 0, py = 0, raf = 0, t0 = 0, running = true;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.5);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function camEye(t) {
    const c = scene.camera, px2 = reduced ? 0 : px * c.parallax, py2 = reduced ? 0 : py * c.parallax * 0.6;
    return [c.pos[0] + px2 * 3, c.pos[1] + py2 * 2, c.pos[2] - py2 * 2];
  }
  function draw(t) {
    if (!running) return;
    const time = reduced ? 0 : (t - t0) / 1000;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    perspective(proj, (scene.camera.fov * Math.PI) / 180, canvas.width / canvas.height, 0.1, 60);
    lookAt(view, camEye(time), scene.camera.target, [0, 1, 0]);
    mul(vp, proj, view);
    gl.uniformMatrix4fv(uVP, false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(aC); gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, stride, 24);
    gl.drawArrays(gl.TRIANGLES, 0, verts.length / 9);

    // 动态件：吊车小车往复、缆绳跟随、工具车微摆、警示灯呼吸
    if (dynamicParts.length) {
      const bob = Math.sin(time * 0.9);
      const swing = Math.sin(time * 1.4);
      let o = 0;
      dynamicParts.forEach(function (base) {
        const p = Object.assign({}, base);
        if (p.anim === 'trolley') { p.pos = [base.pos[0] + bob * 2.2, base.pos[1], base.pos[2]]; }
        if (p.anim === 'cable') { p.pos = [base.pos[0] + bob * 2.2, base.pos[1], base.pos[2]]; }
        if (p.anim === 'cart') { p.pos = [base.pos[0] + swing * 0.06, base.pos[1], base.pos[2]]; }
        if (p.anim === 'lamp') {
          const k = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(time * 2.2));
          p.color = [base.color[0] * k + 0.1, base.color[1] * k, base.color[2] * k];
        }
        const g = geoOf(p);
        for (let i = 0; i < g.length; i += 1) dynVerts[o + i] = g[i];
        o += g.length;
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dynVerts);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(aC); gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, stride, 24);
      gl.drawArrays(gl.TRIANGLES, 0, dynVerts.length / 9);
    }

    // 尘埃：低幅上浮 + 缓慢横移
    if (particleCount) {
      for (let i = 0; i < particleCount; i += 1) {
        const sd = pSeed[i];
        const y = (sd[1] + time * pCfg.drift * sd[3]) % 6.5;
        pData[i * 3] = sd[0] + Math.sin(time * 0.25 + i) * 0.25;
        pData[i * 3 + 1] = y + 0.3;
        pData[i * 3 + 2] = sd[2] + Math.cos(time * 0.2 + i) * 0.25;
      }
      gl.useProgram(pProg);
      gl.uniformMatrix4fv(pVPLoc, false, vp);
      gl.uniform1f(pSizeLoc, pCfg.size || 2);
      gl.uniform3fv(pColorLoc, new Float32Array(pCfg.color || [0.85, 0.82, 0.74]));
      gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pData);
      gl.enableVertexAttribArray(pPosLoc);
      gl.vertexAttribPointer(pPosLoc, 3, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, particleCount);
      gl.disable(gl.BLEND);
      gl.useProgram(prog);
    }
    raf = requestAnimationFrame(draw);
  }

  function project(p) {
    const out = [0, 0, 0, 1];
    for (let i = 0; i < 4; i += 1) {
      out[i] = vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i];
    }
    if (out[3] <= 0) return null;
    const ndcX = out[0] / out[3], ndcY = out[1] / out[3];
    return [((ndcX + 1) / 2) * canvas.clientWidth, ((1 - ndcY) / 2) * canvas.clientHeight];
  }

  const api = {
    annotations: scene.annotations,
    dynamicCount: dynamicParts.length,
    particleCount: particleCount,
    reduced: reduced,
    quality: quality,
    project: project,
    pick: function (x, y) {
      let best = null, bestD = 46;
      scene.annotations.forEach(function (a) {
        const p = project(a.anchor);
        if (!p) return;
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (d < bestD) { bestD = d; best = a; }
      });
      return best;
    },
    setParallax: function (nx, ny) { px = nx; py = ny; },
    dispose: function () {
      running = false;
      cancelAnimationFrame(raf);
      try { gl.deleteBuffer(buf); gl.deleteBuffer(dynBuf); gl.deleteBuffer(pBuf); gl.deleteProgram(prog); gl.deleteProgram(pProg); } catch (e) { /* ignore */ }
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  };

  try {
    resize();
    window.addEventListener('resize', resize);
    t0 = performance.now();
    raf = requestAnimationFrame(draw);
  } catch (e) {
    onFallback('render');
    return null;
  }
  return api;
}
