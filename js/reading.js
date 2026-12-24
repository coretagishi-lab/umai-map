// 本の「読み始めた／読み終わった」の記録（この端末の localStorage に持つ）。
// 詳細の「読み始めた」「読み終わった」ボタンで付き、本棚・図書館カードにそのまま出る。
// 形：{ "book-31": { "purchased": "2026-12-20", "readStart": "2026-12-24", "readEnd": "2026-12-30" }, … }
// 流れ：読みたい棚 →「購入済み」で本棚へ（未読）→「読み始めた」で読書中（📖）→「読み終わった」で読了
// ふわに送る（JSONをコピー）と、books.json の purchased／readStart／readEnd に反映されて正式になる。
const KEY = 'umap-reading:books';

export function getReading() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}

/** 1冊分を書きかえる。値に null を渡すとその日付を消す（両方消えたら記録ごと消す） */
export function setReading(id, patch) {
  const all = getReading();
  const r = { ...(all[id] || {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) r[k] = null; // 「取り消した」ことも覚えておく（books.json の日付より優先する）
    else r[k] = v;
  }
  all[id] = r;
  try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
}

/** 今日の日付（この端末の時刻で YYYY-MM-DD） */
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * 本1冊に端末の記録を重ねる。
 * - 購入日・読み始めた日・読み終わった日のどれかがあれば「本棚」に入る（受賞作品棚の本はそのまま）
 * - 読み始めた日だけ（読み終わっていない）なら「読書中」＝ reading: true
 */
export function applyReading(x, rec = getReading()[x.id]) {
  if (x._baseStatus === undefined) { x._baseStatus = x.status; x._json = { purchased: x.purchased || '', readStart: x.readStart || '', readEnd: x.readEnd || '' }; }
  Object.assign(x, x._json);
  if (rec) {
    for (const k of ['purchased', 'readStart', 'readEnd']) if (k in rec) x[k] = rec[k] || '';
  }
  x.readLocal = !!rec;
  const has = !!(x.purchased || x.readStart || x.readEnd);
  x.status = has && x._baseStatus !== '受賞作品' ? '本棚' : x._baseStatus;
  x.reading = x.status === '本棚' && !!x.readStart && !x.readEnd;
  // 本棚の中の状態：読了／読書中／未読（購入済み）。books.json で本棚に入っている本は日付が無くても読了扱い
  x.shelfState = x.status !== '本棚' ? '' : x.readEnd ? '読了' : x.reading ? '読書中' : x.purchased ? '未読' : '読了';
  return x;
}

// 本棚の並び（上ほど新しい。アプリの本棚と図書館カードの No. で同じものを使う）：
// ①読書中・未読（買ったばかり）→ ②読み終わった日があって番号がまだ無い本（最近読んだ本）
// → ③読んだ順の番号（readNo）が大きい順 → ④それ以外（登録の新しい順）
const dnum = (d) => Number(String(d || '').replace(/-/g, '')) || 0;
const idNum = (x) => parseInt((String(x.id).match(/\d+/) || ['0'])[0], 10);
const hasNo = (x) => x.readNo !== null && x.readNo !== undefined && x.readNo !== '';
const shelfRank = (x) => (x.shelfState === '読書中' || x.shelfState === '未読' ? 0 : !hasNo(x) && x.readEnd ? 1 : hasNo(x) ? 2 : 3);
const shelfVal = (x) => { const r = shelfRank(x); return r === 0 ? dnum(x.readStart || x.purchased) : r === 1 ? dnum(x.readEnd) : r === 2 ? Number(x.readNo) : 0; };
export const shelfCompare = (a, b) => shelfRank(a) - shelfRank(b) || shelfVal(b) - shelfVal(a) || idNum(b) - idNum(a);
