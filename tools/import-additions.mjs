// 場所の追加分の取り込み（定常運用・1日1回）
//   node tools/import-additions.mjs <ドライブの places-additions.json> [--only=店名,店名] [--dry]
// ・まだ公開データに無い店（instagram_url で判定）だけを data/places-wishlist.json の最後に足す
// ・点検で問題がある店は足さずに「保留」として理由を出す（資料ドキュメントに要確認として書く）
// ・サムネイルは data/thumbs/<投稿コード>.jpg。無ければ「画像なし」と出す
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith('--'));
if (!src) { console.error('使い方: node tools/import-additions.mjs places-additions.json [--only=店名,…] [--dry]'); process.exit(1); }
const only = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').map((s) => s.trim()).filter(Boolean);
const dry = args.includes('--dry');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const dst = 'data/places-wishlist.json';

const col = read('data/collections.json').collections.find((c) => c.type === 'place');
const urlKey = (u) => String(u || '').replace(/[?#].*$/, '').replace(/\/+$/, '').replace('/reels/', '/reel/');
// 同じ投稿で複数の店を紹介していることがあるので、「投稿URL＋店名」で同じ店かどうかを見る
const nameKey = (n) => String(n || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const placeKey = (p) => { const u = urlKey(p.instagram_url || p.instagramUrl); return u ? `${u}|${nameKey(p.name)}` : ''; };
const have = new Set(col.files.flatMap((f) => read(f)).map(placeKey).filter(Boolean));
const code = (u) => (String(u).match(/instagram\.com\/(?:reels?|p)\/([^/?#]+)/) || [])[1] || '';

const list = JSON.parse(fs.readFileSync(src, 'utf8'));
const added = [], held = [], skipped = [], noThumb = [];
for (const raw of list) {
  if (only.length && !only.includes(raw.name)) continue;
  const p = { ...raw };
  const name = p.name || '（名前なし）';
  if (have.has(placeKey(p))) { skipped.push(name); continue; }
  const why = [];
  if (!p.name) why.push('店名がない');
  if (typeof p.lat !== 'number' || typeof p.lng !== 'number' || p.lat < 20 || p.lat > 46 || p.lng < 122 || p.lng > 154) why.push('座標がない・日本の範囲外');
  if (!p.instagram_url) why.push('元の投稿URLがない');
  if (why.length) { held.push(`${name}：${why.join('、')}`); continue; }
  // 形を整える（空の項目は付けない。電話番号でない文字は入れない）
  if (!p.phone || !/^[\d+\-() ]{8,}$/.test(String(p.phone))) delete p.phone;
  if (Array.isArray(p.phone_alt)) p.phone_alt = p.phone_alt.filter((x) => /^[\d+\-() ]{8,}$/.test(String(x)));
  if (!p.phone_alt?.length) delete p.phone_alt;
  if (!p.hours || !Object.keys(p.hours).length) p.hours = {};
  if (!p.source) p.source = 'places-to-go';
  added.push(p);
  have.add(placeKey(p));
  if (!fs.existsSync(path.join(root, 'data/thumbs', `${code(p.instagram_url)}.jpg`))) noThumb.push(`${name}（${code(p.instagram_url)}.jpg）`);
}
if (added.length && !dry) {
  const cur = read(dst);
  fs.writeFileSync(path.join(root, dst), JSON.stringify([...cur, ...added], null, 1) + '\n');
}
console.log(`${dry ? '【確認だけ】' : ''}追加 ${added.length}件${added.length ? '：' + added.map((p) => p.name).join('、') : ''}`);
if (skipped.length) console.log(`公開済みのため飛ばした ${skipped.length}件：${skipped.join('、')}`);
if (held.length) console.log(`保留（要確認） ${held.length}件：\n- ${held.join('\n- ')}`);
if (noThumb.length) console.log(`画像なし ${noThumb.length}件：${noThumb.join('、')}`);
