// 本タブの取り込み（定常フロー）：ふわがドライブの books.json を更新 → Claude がこれで点検して data/books.json に置く
//   node tools/import-books.mjs <ドライブから落とした books.json> [表紙画像 ...]
//   受賞作品棚：node tools/import-books.mjs award-books.json 表紙… --dest=data/award-books.json
// 表紙画像は media/books/ に入れる（幅360pxのJPEGに縮める）。点検で問題があれば何も書き換えずに止まる。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [src, ...imgs] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!src) { console.error('使い方: node tools/import-books.mjs books.json [表紙.jpg ...]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const list = JSON.parse(fs.readFileSync(src, 'utf8'));
const errors = [];
if (!Array.isArray(list)) errors.push('books.json は配列 [...] にしてください');

// 表紙を先に置く（点検で画像の有無を見るため。失敗しても元の data は変えない）
for (const f of imgs) {
  const out = path.join(root, 'media/books', path.basename(f).replace(/\.(jpe?g|png|webp)$/i, '.jpg'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
if im.width > 360: im = im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS)
im.save(sys.argv[2], quality=82, optimize=True, progressive=True)`, f, out]);
}

const ids = new Set();
const STATUS = ['読みたい', '本棚', '受賞作品'];
(Array.isArray(list) ? list : []).forEach((b, i) => {
  const at = `${i + 1}件目（${b?.title || b?.id || '?'}）`;
  if (!b || typeof b !== 'object') return errors.push(`${at}: 形がおかしい`);
  if (!b.id) errors.push(`${at}: id がない`);
  else if (ids.has(b.id)) errors.push(`${at}: id「${b.id}」が重複`);
  ids.add(b.id);
  if (!b.title) errors.push(`${at}: title がない`);
  if (b.status && !STATUS.includes(b.status)) errors.push(`${at}: status は「読みたい」「本棚」「受賞作品」のどれか`);
  if (b.image && !/^https?:/.test(b.image) && !fs.existsSync(path.join(root, b.image))) errors.push(`${at}: 表紙 ${b.image} がない`);
});
if (errors.length) { console.error('取り込みを止めました:\n- ' + errors.join('\n- ')); process.exit(2); }

const destArg = process.argv.find((a) => a.startsWith('--dest='));
const dst = path.join(root, destArg ? destArg.slice(7) : 'data/books.json');
const before = fs.existsSync(dst) ? JSON.parse(fs.readFileSync(dst, 'utf8')) : [];
// 本が減る更新は「既存データの削除」なので、--allow-remove を付けない限り止める（要確認）
const lost = before.filter((b) => !ids.has(b.id));
if (lost.length && !process.argv.includes('--allow-remove')) {
  console.error(`取り込みを止めました（要確認）：ドライブ版に無い本が${lost.length}冊あります：${lost.map((b) => b.title).join('、')}`);
  process.exit(3);
}
fs.writeFileSync(dst, JSON.stringify(list, null, 1) + '\n');
const old = new Set(before.map((b) => b.id));
const added = list.filter((b) => !old.has(b.id)).map((b) => b.title);
const gone = before.filter((b) => !ids.has(b.id)).map((b) => b.title);
console.log(`${path.basename(dst)}：${list.length}冊（読みたい ${list.filter((b) => (b.status || '読みたい') === '読みたい').length}・本棚 ${list.filter((b) => b.status === '本棚').length}・受賞作品 ${list.filter((b) => b.status === '受賞作品').length}）`);
console.log(`追加 ${added.length}冊${added.length ? '：' + added.join('、') : ''}`);
if (gone.length) console.log(`※ドライブ版に無くなった本 ${gone.length}冊：${gone.join('、')}（ふわが消した扱い）`);
console.log(`表紙あり ${list.filter((b) => b.image).length}冊`);
