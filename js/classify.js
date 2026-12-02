// 貼り付けたリンク（や文章）から、どのタブに入れるかを決めて、分かる項目を埋める。
// ネット越しにページの中身は読めない（サーバーが無いため）ので、URLの形だけで判断する。

const URL_RE = /https?:\/\/[^\s"'<>]+/i;

// [型, ホスト名や道筋の条件]
const RULES = [
  ['place', /(^|\.)tabelog\.com$/],
  ['place', /^maps\.app\.goo\.gl$/],
  ['place', /(^|\.)(retty\.me|hotpepper\.jp|gnavi\.co\.jp|ikyu\.com|jalan\.net)$/],
  ['place', (u) => /(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname.startsWith('/maps')],
  ['place', (u) => u.hostname === 'goo.gl' && u.pathname.startsWith('/maps')],
  ['place', /^(map\.yahoo\.co\.jp|maps\.apple\.com)$/],
  ['work', /(^|\.)(netflix\.com|primevideo\.com|unext\.jp|hulu\.jp|disneyplus\.com|abema\.tv|filmarks\.com|eiga\.com|lemino\.docomo\.ne\.jp)$/],
  ['work', /^tv\.dmm\.com$/],
  ['work', (u) => /(^|\.)amazon\.co\.jp$/.test(u.hostname) && u.pathname.includes('/gp/video')],
  ['book', /(^|\.)(books\.rakuten\.co\.jp|honto\.jp|bookwalker\.jp|booklive\.jp|cmoa\.jp|kinokuniya\.co\.jp|hanmoto\.com|bookmeter\.com)$/],
  // Amazon の商品番号が数字10桁（＝ISBN）なら本、それ以外はほしいもの
  ['book', (u) => /(^|\.)amazon\.co\.jp$/.test(u.hostname) && /\/(dp|gp\/product)\/\d{9}[\dX]/.test(u.pathname)],
  ['want', /(^|\.)(amazon\.co\.jp|amzn\.asia|amzn\.to|rakuten\.co\.jp|zozo\.jp|mercari\.com|shopping\.yahoo\.co\.jp|paypaymall\.yahoo\.co\.jp|uniqlo\.com|muji\.com|apple\.com|yodobashi\.com|biccamera\.com|shein\.com|qoo10\.jp|base\.shop|stores\.jp)$/],
];
// どのジャンルにもなり得るSNS → 今開いているタブに入れる
const SNS = /(^|\.)(instagram\.com|tiktok\.com|x\.com|twitter\.com|threads\.net|youtube\.com|youtu\.be|facebook\.com|lemon8-app\.com|note\.com)$/;

function test(rule, u) { return typeof rule === 'function' ? rule(u) : rule.test(u.hostname); }

/** URL の中にある名前らしきもの（Amazon の商品名、Googleマップの場所名） */
function nameFromUrl(u) {
  try {
    if (/amazon\.co\.jp$/.test(u.hostname)) {
      const m = u.pathname.match(/^\/([^/]+)\/(dp|gp)\//);
      if (m && !/^(dp|gp|-)$/.test(m[1])) return decodeURIComponent(m[1]).replace(/-/g, ' ').trim();
    }
    if (u.pathname.startsWith('/maps/place/')) return decodeURIComponent(u.pathname.split('/')[3] || '').replace(/\+/g, ' ').trim();
  } catch { /* 読めなければ空 */ }
  return '';
}

/**
 * @param {string} text 貼り付けた文字
 * @param {string} fallbackType 判断がつかないとき（SNSなど）に使う型＝今開いているタブの型
 * @returns {{ type: string, url: string, prefill: object, reason: string } | null}
 */
export function classify(text, fallbackType) {
  const s = (text || '').trim();
  if (!s) return null;
  const m = s.match(URL_RE);
  if (!m) {
    // リンクではない文章 → アイデア（1行目を名前、全体を概要に）
    const first = s.split(/\n/)[0].slice(0, 40);
    return { type: 'idea', url: '', prefill: { title: first, summary: s }, reason: '文章なので「{tab}」に入れました' };
  }
  const url = m[0].replace(/[)）、。,.]+$/, '');
  let u;
  try { u = new URL(url); } catch { return null; }
  let type = null;
  for (const [t, rule] of RULES) if (test(rule, u)) { type = t; break; }
  const sns = SNS.test(u.hostname);
  const reason = type ? 'リンクの種類から「{tab}」に振り分けました' : sns ? 'SNSの投稿は種類が分からないので、今のタブ「{tab}」に入れました（下で変えられます）' : 'リンクの種類が分からないので、今のタブ「{tab}」に入れました（下で変えられます）';
  type ||= fallbackType;
  return { type, url, prefill: prefillFor(type, url, u), reason };
}

/** 型ごとに、リンクをどの項目に入れるか */
export function prefillFor(type, url, u = new URL(url)) {
  const name = nameFromUrl(u);
  const shop = !SNS.test(u.hostname);
  switch (type) {
    case 'place': return { name, ...(/tabelog\.com$/.test(u.hostname) ? { tabelogUrl: url } : { instagram_url: url }) };
    case 'want': return { title: name, ...(shop ? { buyUrl: url } : { url }) };
    case 'book': return { title: name, ...(shop ? { buyUrl: url } : { url }) };
    case 'work': return { title: name, url };
    default: return { title: name, url };
  }
}
