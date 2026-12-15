#!/usr/bin/env node
// ほしいもの・作品・アイデアの取り込み（毎日の取り込みで使う）
//   node tools/import-items.mjs <ドライブから落とした wants.json> --dest=data/wants.json [画像 ...] [--dry]
//   作品：--dest=data/works.json　アイデア：--dest=data/ideas.json
//
// - ドライブ版を正として data/ のファイルを置き換える（ふわの書き足し・直しが反映される）
// - ドライブ版に無いものが公開データにあれば「既存データの削除」なので、何も書き換えずに止める（要確認）
// - id が無い・重複・題名が無い・画像ファイルが無い、も止める
// - 画像を渡すと media/<ファイルの種類>/ に幅480pxのJPEGに縮めて置く
// - --dry：書き換えずに、足される件数・直る件数だけ出す
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { wantToYen } from './yen.mjs';

const args = process.argv.slice(2);
const files = args.filter((a) => !a.startsWith('--'));
const [src, ...imgs] = files;
const destArg = args.find((a) => a.startsWith('--dest='));
const dry = args.includes('--dry');
if (!src || !destArg) { console.error('使い方: node tools/import-items.mjs wants.json --dest=data/wants.json [画像 ...] [--dry]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dst = path.join(root, destArg.slice(7));
const kind = path.basename(dst, '.json');
const label = { wants: 'ほしいもの', works: '作品', ideas: 'アイデア' }[kind] || kind;

let list;
try { list = JSON.parse(fs.readFileSync(src, 'utf8')); } catch (e) { console.error(`取り込みを止めました：${src} が読めません（${e.message}）`); process.exit(2); }
if (!Array.isArray(list)) { console.error('取り込みを止めました：中身が配列 [...] ではありません'); process.exit(2); }
// ほしいもの：外貨の価格は日本円の概算（約¥○○）に直して公開する（元の表示は memo に残す）
const yenFixed = [];
if (kind === 'wants') list = list.map((x) => { const y = x && typeof x === 'object' ? wantToYen(x) : x; if (y !== x) yenFixed.push(`${x.title}（${x.price} → ${y.price}）`); return y; });

if (!dry) for (const f of imgs) {
  const out = path.join(root, 'media', kind, path.basename(f).replace(/\.(jpe?g|png|webp)$/i, '.jpg'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
if im.width > 480: im = im.resize((480, round(im.height * 480 / im.width)), Image.LANCZOS)
im.save(sys.argv[2], quality=82, optimize=True, progressive=True)`, f, out]);
}

const errors = [];
const ids = new Set();
list.forEach((x, i) => {
  const at = `${i + 1}件目（${x?.title || x?.id || '?'}）`;
  if (!x || typeof x !== 'object') return errors.push(`${at}: 形がおかしい`);
  if (!x.id) errors.push(`${at}: id がない`);
  else if (ids.has(x.id)) errors.push(`${at}: id「${x.id}」が重複`);
  ids.add(x.id);
  if (!x.title) errors.push(`${at}: title がない`);
  const img = typeof x.image === 'string' ? x.image : '';
  if (img && !/^https?:/.test(img) && !fs.existsSync(path.join(root, img)) && !imgs.some((f) => path.join('media', kind, path.basename(f).replace(/\.(jpe?g|png|webp)$/i, '.jpg')) === img)) errors.push(`${at}: 画像 ${img} がない`);
});
if (errors.length) { console.error('取り込みを止めました:\n- ' + errors.join('\n- ')); process.exit(2); }

const before = fs.existsSync(dst) ? JSON.parse(fs.readFileSync(dst, 'utf8')) : [];
const lost = before.filter((x) => !ids.has(x.id));
if (lost.length) {
  console.error(`取り込みを止めました（要確認）：ドライブ版に無い${label}が${lost.length}件あります：${lost.map((x) => x.title).join('、')}`);
  process.exit(3);
}
const old = new Map(before.map((x) => [x.id, JSON.stringify(x)]));
const added = list.filter((x) => !old.has(x.id));
const changed = list.filter((x) => old.has(x.id) && old.get(x.id) !== JSON.stringify(x));
if (!dry) fs.writeFileSync(dst, JSON.stringify(list, null, 1) + '\n');
console.log(`${label}（${path.relative(root, dst)}）：${list.length}件${dry ? '（試しに実行・書き換えなし）' : ''}`);
console.log(`追加 ${added.length}件${added.length ? '：' + added.map((x) => x.title).join('、') : ''}`);
console.log(`直した ${changed.length}件${changed.length ? '：' + changed.map((x) => x.title).join('、') : ''}`);
const noImg = list.filter((x) => kind !== 'ideas' && !x.image).length;
if (noImg) console.log(`画像なし ${noImg}件`);
if (yenFixed.length) console.log(`外貨を円に直した ${yenFixed.length}件：${yenFixed.join('、')}`);
