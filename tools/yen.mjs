// ほしいもの（wants）の外貨価格を日本円の概算に直す
//   ・price の中の外貨の金額を「約¥○○」に置き換える（円の金額はそのまま）
//   ・元の外貨の表示は memo の最後に「元の表示価格：…」として残す
//   ・priceJpy が空なら、換算した最初の金額を入れる（価格帯の絞り込み用）
//   ・通貨がわからないもの・「未確認」だけのものは触らない
// レートは概算（2026-12-15 時点、1米ドル≒162円。他の通貨はフランス銀行 2026-12-07 の対ユーロ相場から米ドル基準でそろえた）
// 直すときは RATES と RATE_DATE だけ変えればよい
export const RATE_DATE = '2026-12-15';
export const RATES = {
  USD: 162, HKD: 20.7, TWD: 5.2, SGD: 125, MYR: 39, AUD: 107, NZD: 87.5,
  CAD: 114, EUR: 176, GBP: 210, KRW: 0.123, CNY: 24.3, IRT: 0.00069, // IRT＝イランのトマン（実勢の概算）
};

// 前に付く通貨記号（長いものから順に見る）
const PREFIX = [
  ['US$', 'USD'], ['USD', 'USD'], ['HK$', 'HKD'], ['HKD', 'HKD'], ['NT$', 'TWD'], ['TWD', 'TWD'],
  ['S$', 'SGD'], ['SGD', 'SGD'], ['RM', 'MYR'], ['MYR', 'MYR'], ['AU$', 'AUD'], ['A$', 'AUD'], ['AUD', 'AUD'],
  ['NZ$', 'NZD'], ['NZD', 'NZD'], ['CA$', 'CAD'], ['C$', 'CAD'], ['CAD', 'CAD'], ['€', 'EUR'], ['EUR', 'EUR'],
  ['£', 'GBP'], ['GBP', 'GBP'], ['₩', 'KRW'], ['KRW', 'KRW'], ['CN¥', 'CNY'], ['RMB', 'CNY'], ['CNY', 'CNY'], ['$', 'USD'],
];
// 後ろに付く通貨名
const SUFFIX = [['米ドル', 'USD'], ['ドル', 'USD'], ['USD', 'USD'], ['ユーロ', 'EUR'], ['EUR', 'EUR'], ['ポンド', 'GBP'],
  ['ウォン', 'KRW'], ['元', 'CNY'], ['リンギット', 'MYR'], ['トマン', 'IRT']];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
const PRE_RE = new RegExp(`(?<![A-Za-z])(${PREFIX.map(([s]) => esc(s)).join('|')})\\s?${NUM}`, 'g');
// 「2,900,000〜5,700,000トマン」のような範囲は後ろの通貨名を両方に効かせる
const SUF_RE = new RegExp(`${NUM}(?:\\s?[〜~\\-–]\\s?${NUM})?\\s?(${SUFFIX.map(([s]) => esc(s)).join('|')})`, 'g');

// 読みやすく丸める：1万円未満は100円単位、10万円未満は1,000円単位、それ以上は1万円単位
export const roundYen = (y) => {
  const step = y < 10000 ? 100 : y < 100000 ? 1000 : 10000;
  return Math.max(step === 100 ? 100 : step, Math.round(y / step) * step);
};
const fmt = (y) => `¥${roundYen(y).toLocaleString('en-US')}`;
const num = (s) => Number(s.replace(/,/g, ''));

// 価格の文字列を円に直す。{ text, yen: [換算した金額…], changed }
export function priceToYen(price) {
  const yen = [];
  let text = String(price || '');
  text = text.replace(PRE_RE, (m, sym, n) => {
    const code = PREFIX.find(([s]) => s === sym)[1];
    const y = num(n) * RATES[code]; yen.push(roundYen(y)); return `約${fmt(y)}`;
  });
  text = text.replace(SUF_RE, (m, a, b, unit) => {
    const code = SUFFIX.find(([s]) => s === unit)[1];
    const ya = num(a) * RATES[code]; yen.push(roundYen(ya));
    if (!b) return `約${fmt(ya)}`;
    const yb = num(b) * RATES[code]; return `約${fmt(ya)}〜${fmt(yb)}`;
  });
  // 「約約¥」「〜約¥」を読みやすく
  text = text.replace(/約約/g, '約').replace(/([〜~])\s?約¥/g, '$1¥');
  // 円の後ろに外貨の換算が併記されていた「¥3,100（約¥3,100）」のような重複は外す
  text = text.replace(/(約?¥[\d,]+)（約?¥[\d,]+）/g, '$1');
  return { text, yen, changed: text !== String(price || '') };
}

// ほしいもの1件を直す（元のオブジェクトは変えない）
export function wantToYen(w) {
  const r = priceToYen(w.price);
  if (!r.changed) return w;
  const out = { ...w, price: r.text };
  const note = `元の表示価格：${w.price}（${RATE_DATE}時点の概算レートで円に換算）`;
  if (!String(w.memo || '').includes(`元の表示価格：${w.price}`)) out.memo = [w.memo, note].filter(Boolean).join('／');
  // 「未確認」で始まる価格は価格帯に入れない（priceJpy は空のまま）
  const blank = w.priceJpy === null || w.priceJpy === undefined || w.priceJpy === '' || !Number.isFinite(Number(w.priceJpy));
  if (blank && !/^\s*未確[認定]/.test(r.text)) out.priceJpy = r.yen[0] ?? null;
  return out;
}
