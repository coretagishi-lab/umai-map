// タブの並び順・表示／非表示・（無料プランで）有効にする3つ。設定はこの端末の中に持つ。
import { isPaid, FREE_TAB_LIMIT } from './plan.js';

const KEY = 'umap-tabs';

export function loadPrefs() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { order: o.order || [], hidden: o.hidden || [], active: o.active || [] };
  } catch { return { order: [], hidden: [], active: [] }; }
}
export function savePrefs(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 保存できない端末は初期のまま */ }
}

/** 設定の並び順に並べたタブ（設定に無い新しいタブは後ろに足す） */
export function arrange(cols, prefs = loadPrefs()) {
  const pos = (id) => { const i = prefs.order.indexOf(id); return i < 0 ? 1e6 : i; };
  return cols.map((c, i) => [c, i]).sort((a, b) => pos(a[0].id) - pos(b[0].id) || a[1] - b[1]).map(([c]) => c);
}

/** タブバーに出すタブ（非表示にしたものを除く。全部消えないよう最低1つは残す） */
export function visibleTabs(cols, prefs = loadPrefs()) {
  const ordered = arrange(cols, prefs);
  const vis = ordered.filter((c) => !prefs.hidden.includes(c.id));
  return vis.length ? vis : ordered.slice(0, 1);
}

/** 無料プランで開けるタブのid。選んだものが無ければ、表示中の先頭から3つ */
export function activeIds(cols, prefs = loadPrefs()) {
  const ids = new Set(cols.map((c) => c.id));
  const chosen = prefs.active.filter((id) => ids.has(id) && !prefs.hidden.includes(id)).slice(0, FREE_TAB_LIMIT);
  if (chosen.length) return chosen;
  return visibleTabs(cols, prefs).slice(0, FREE_TAB_LIMIT).map((c) => c.id);
}

/** そのタブを開けるか（有料・オーナーは全部） */
export function makeTabAllowed(cols) {
  const act = new Set(activeIds(cols));
  return (id) => isPaid() || act.has(id);
}
