#!/usr/bin/env node
// データの点検。店を足したあとに実行すると、件数と気になる点を一覧にする。
// 使い方: node tools/check.mjs [dataフォルダ]   （終了コード 1 = 直したほうがいい問題あり）
import { readFile, access } from 'node:fs/promises';
import { normalizePlace, normalizeLayerItem, unwrapList } from '../js/normalize.js';

const dir = process.argv[2] || 'data';
let problems = 0;
const warn = (msg) => { problems++; console.log('  ⚠ ' + msg); };
const inJapan = (x) => x.lat > 20 && x.lat < 46 && x.lng > 122 && x.lng < 154;
const readJson = async (f) => JSON.parse(await readFile(f, 'utf8'));

let sameId = 0;
function checkList(list, fn) {
  const ids = new Map();
  const items = [];
  list.forEach((r, i) => {
    const x = fn(r, i);
    if (!x) return warn(`${i + 1}件目：名前か緯度経度が読めません → ${JSON.stringify(r).slice(0, 80)}`);
    // 緯度と経度の入れ違いだけを指摘（海外の場所はそのまま通す）
    if (!x.noCoords && (Math.abs(x.lat) > 90 || (x.lng > 20 && x.lng < 46 && x.lat > 122 && x.lat < 154))) warn(`${x.name}：緯度と経度が逆かもしれません`);
    // 同じ投稿で複数の場所を紹介しているとIDが重なる。画面では -2, -3 を付けて区別するので数えるだけ
    if (ids.has(x.id)) sameId++;
    ids.set(x.id, x.name);
    items.push(x);
  });
  return items;
}

// 店
// 場所タブのファイル一覧は collections.json から（無ければ places.json だけ）
let placeFiles = ['data/places.json'];
try {
  const conf = await readJson(`${dir}/collections.json`);
  placeFiles = conf.collections.filter((c) => c.type === 'place').flatMap((c) => c.files);
} catch {}
let placesRaw = [];
for (const f of placeFiles) {
  const list = unwrapList(await readJson(f.replace(/^data\//, `${dir}/`)));
  console.log(`  ${f}: ${list.length}件`);
  placesRaw = placesRaw.concat(list);
}
console.log(`\n■ 場所（${placeFiles.length}ファイル）: ${placesRaw.length}件`);
const places = checkList(placesRaw, normalizePlace);
const food = places.filter((p) => p.category === 'food').length;
const wish = places.filter((p) => p.wishlist).length;
console.log(`  飲食店 ${food}／その他 ${places.length - food}（うち行きたい場所リスト ${wish}）`);
if (sameId) console.log(`  同じ投稿で複数の場所 ${sameId}件（画面では自動で区別）`);
sameId = 0;
const noCoords = places.filter((p) => p.noCoords);
if (noCoords.length) console.log(`  位置未登録（ピンなし・一覧と検索には出る）${noCoords.length}件：${noCoords.map((p) => p.name).join('、')}`);
const approx = places.filter((p) => p.approx);
if (approx.length) console.log(`  位置がおおよその店 ${approx.length}件：${approx.map((p) => p.name).join('、')}`);

let noThumb = 0;
for (const p of places) {
  if (!p.thumb) { noThumb++; continue; }
  if (/^(https?:)?\/\//.test(p.thumb) || p.thumb.startsWith('data/')) continue;
  try { await access(`${dir}/thumbs/${p.thumb}`); } catch { warn(`${p.name}：サムネイル ${p.thumb} が thumbs/ にありません`); }
}
if (noThumb) console.log(`  サムネイルなし ${noThumb}件（表示はされます）`);

// 追加レイヤー（パック）
let packs = [];
try { packs = (await readJson(`${dir}/layers.json`)).packs || []; } catch { console.log('\n（layers.json なし）'); }
for (const pack of packs) {
  const files = pack.parts ? pack.parts.map((p) => p.file) : [pack.file];
  let all = [];
  for (const f of files) {
    try { all = all.concat(unwrapList(await readJson(f.startsWith(dir + "/") ? f : f.replace(/^data\//, `${dir}/`)))); }
    catch { warn(`パック「${pack.name}」のファイル ${f} が読めません`); }
  }
  console.log(`\n■ レイヤー「${pack.name}」（${files.length > 3 ? `${files.length}ファイル` : files.join(', ')}）: ${all.length}件`);
  const items = checkList(all, (r, i) => normalizeLayerItem(r, i, pack.id));
  const byType = {};
  items.forEach((x) => { byType[x.type] = (byType[x.type] || 0) + 1; });
  for (const [t, n] of Object.entries(byType)) {
    const label = pack.types?.[t]?.label;
    if (!label) warn(`種類「${t}」が layers.json の types にありません（${n}件）`);
    console.log(`  ${label || t} ${n}`);
  }
}

// ほしいもの（型B）
try {
  const { normalizeWant, WANT_STATUSES } = await import('../js/want-view.js').catch(() => ({}));
  const raw = await readJson(`${dir}/wants.json`);
  console.log(`\n■ ほしいもの（wants.json）: ${raw.length}件`);
  const ids = new Set();
  raw.forEach((o, i) => {
    if (!o.title) warn(`${i + 1}件目：title がありません`);
    if (!o.id) warn(`${o.title}：id がありません`);
    else if (ids.has(o.id)) warn(`${o.title}：id「${o.id}」が重複`); else ids.add(o.id);
    const g = Array.isArray(o.genre) ? o.genre : String(o.genre || '').split(/[／/]/);
    if (!['物', '服'].includes(g[0])) warn(`${o.title}：genre の1つ目は「物」か「服」にしてください（今：${g[0] || 'なし'}）`);
    if (o.status && !['気になる', '保留', '購入済み', '見送り'].includes(o.status)) warn(`${o.title}：status「${o.status}」は使えません`);
  });
  const noImg = raw.filter((o) => !o.image).length;
  if (noImg) console.log(`  画像なし ${noImg}件（頭文字の仮表示になります）`);
} catch (e) { if (e.code !== 'ENOENT') warn(`wants.json が読めません：${e.message}`); }

console.log(problems ? `\n気になる点が ${problems}件 あります。` : '\n問題なし。');
process.exit(problems ? 1 : 0);
