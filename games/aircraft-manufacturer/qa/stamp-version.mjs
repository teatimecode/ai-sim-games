/* 构建辅助：按当前构建哈希前 8 位刷新 index.html 里所有 ?v= 缓存参数。
   用法：node qa/stamp-version.mjs（修改任意前端文件后、构建前运行）。
   哈希计算时把 index.html 的 ?v= 归一化，避免版本号反过来改变哈希。 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = ['index.html', 'engine.js', 'gantt-links.js', 'lin.js', 'assets/lin-avatar.js', 'ui.js', 'lineart.js', 'a11y.js', 'game.css', 'codex.js', 'scene/geometry.js', 'scene/shop-scene.js', 'scene/scene-runtime.js', 'scene/prologue-shots.js', 'story.js', 'avg-chapters.js', 'avg.js'];

function buildHash() {
  const h = createHash('sha256');
  for (const f of FILES) {
    if (f === 'index.html') {
      const html = readFileSync(resolve(ROOT, f), 'utf8').replace(/\?v=[0-9A-Za-z_-]+/g, '?v=__V__');
      h.update(Buffer.from(html, 'utf8'));
    } else {
      h.update(readFileSync(resolve(ROOT, f)));
    }
  }
  return h.digest('hex').slice(0, 16);
}

const hash = buildHash();
const version = hash.slice(0, 8);
const indexPath = resolve(ROOT, 'index.html');
const before = readFileSync(indexPath, 'utf8');
const after = before.replace(/\?v=[0-9A-Za-z_-]+/g, '?v=' + version);
writeFileSync(indexPath, after);
const count = (after.match(/\?v=/g) || []).length;
console.log('build', hash, 'version', version, 'updated', count, 'refs');
