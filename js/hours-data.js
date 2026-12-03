// 営業時間データの読み替え（画面とツールの両方から使う。画面の部品は hours.js）
export const DAYS = ['日', '月', '火', '水', '木', '金', '土'];
const EN = { sun: '日', mon: '月', tue: '火', wed: '水', thu: '木', fri: '金', sat: '土', holiday: '祝', note: '備考', source: '出典', checked: '確認日' };
export const ORDER = ['月', '火', '水', '木', '金', '土', '日', '祝'];

/** 英語キーを日本語キーにそろえる */
export function normalizeHours(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const key = EN[k.toLowerCase?.()] || k;
    if (v !== null && v !== undefined && String(v).trim() !== '') out[key] = String(v).trim();
  }
  // 「毎日」は7曜日すべてに（個別に書いた曜日が優先）
  if (out['毎日']) { for (const d of DAYS) if (!out[d]) out[d] = out['毎日']; delete out['毎日']; }
  if (ORDER.some((d) => out[d])) return out;
  // 曜日ごとでない書き方（「営業時間」など）は、文章のまま表示する
  const known = new Set([...ORDER, '備考', '出典', '確認日']);
  const text = Object.entries(out).filter(([k]) => !known.has(k)).map(([, v]) => v).join('／');
  return text ? { text, ...(out['備考'] ? { 備考: out['備考'] } : {}), ...(out['出典'] ? { 出典: out['出典'] } : {}), ...(out['確認日'] ? { 確認日: out['確認日'] } : {}) } : null;
}

