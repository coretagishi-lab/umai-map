// プランの出し分け（無料／有料／オーナー）。
// 今はログインが無いので、プランはこの端末の中（localStorage）に持つ。初期値は owner。
// 公開フェーズでアカウント・決済とつなぐときは getPlan() の中身だけ差し替える。
import { escapeHtml as h } from './filters.js';

export const PLANS = { owner: 'オーナー', paid: '有料', free: '無料' };
const PLAN_KEY = 'umap-plan';

// 無料プランの上限（ここを変えれば全体に効く）
export const FREE_TAB_LIMIT = 3; // 開けるタブ数（「さがす」は数えない）
export const FREE_DAILY_ADDS = 5; // 追加フォームからの1日の登録数

export function getPlan() {
  try { const p = localStorage.getItem(PLAN_KEY); return PLANS[p] ? p : 'owner'; } catch { return 'owner'; }
}
export function setPlan(p) {
  try { if (PLANS[p]) localStorage.setItem(PLAN_KEY, p); } catch { /* 保存できない端末はオーナーのまま */ }
}
export const isPaid = () => getPlan() !== 'free';

// タブを開けるかどうかは tab-prefs.js（設定で選んだ「使うタブ」と連動）

// 有料案内の使い方動画（data/collections.json の upsell.video。空なら文字の案内だけ）
let upsellVideo = { video: '', poster: '' };
export function setUpsellVideo(o) { upsellVideo = { video: o?.video || '', poster: o?.poster || '' }; }

// ── 1日の登録数 ──
// 今は「その日の件数を数えるだけ」。将来の繰り越しバンク制はこの3つの関数を差し替えて実現する。
const COUNT_KEY = 'umap-adds';
export function todayKey(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
}
function readCount() {
  try {
    const o = JSON.parse(localStorage.getItem(COUNT_KEY) || '{}');
    return o.date === todayKey() ? Number(o.n) || 0 : 0; // 日付が変わったら0から
  } catch { return 0; }
}
/** 今日あと何件登録できるか（有料・オーナーは Infinity） */
export function remainingAdds() {
  return isPaid() ? Infinity : Math.max(0, FREE_DAILY_ADDS - readCount());
}
export const canAdd = () => remainingAdds() > 0;
/** 登録が1件できたら呼ぶ */
export function countAdd() {
  try { localStorage.setItem(COUNT_KEY, JSON.stringify({ date: todayKey(), n: readCount() + 1 })); } catch { /* 数えられない端末は制限なし */ }
}

// ── 有料案内（ロックされた所を押したときの共通の1枚） ──
const BENEFITS = [
  ['🗂', 'タブを無制限に使える', `無料は${FREE_TAB_LIMIT}つまで`],
  ['📞', '電話番号をタップして予約の電話', '無料は番号の表示だけ'],
  ['🔗', '食べログ・公式サイトへ直接ジャンプ', '無料はボタンがロック'],
  ['➕', '登録が無制限', `無料は1日${FREE_DAILY_ADDS}件まで`],
];
export function showUpsell(reason = '') {
  let box = document.getElementById('upsell');
  if (!box) {
    box = document.createElement('div');
    box.id = 'upsell';
    box.className = 'upsell';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    document.body.appendChild(box);
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('[data-upsell-close]')) box.hidden = true; });
  }
  box.innerHTML = `
    <div class="upsell__panel">
      <div class="upsell__lock" aria-hidden="true">🔒</div>
      <h2>有料プランで解放されます</h2>
      ${upsellVideo.video ? `<video class="upsell__video" src="${h(upsellVideo.video)}"${upsellVideo.poster ? ` poster="${h(upsellVideo.poster)}"` : ''} autoplay muted loop playsinline controls preload="metadata"></video>` : ''}
      ${reason ? `<p class="upsell__reason">${h(reason)}</p>` : ''}
      <ul class="upsell__list">${BENEFITS.map(([i, t, s]) => `<li><span aria-hidden="true">${i}</span><b>${h(t)}</b><small>${h(s)}</small></li>`).join('')}</ul>
      <p class="upsell__soon">有料プランは近日公開です</p>
      <button type="button" class="btn" data-upsell-close>閉じる</button>
    </div>`;
  // 動画が読めなかったら消して、文字の案内だけにする
  box.querySelector('video')?.addEventListener('error', (e) => e.target.remove());
  box.hidden = false;
}

// data-upsell の付いた要素（ロック表示のボタン）は、どこにあっても押すと案内を出す
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-upsell]');
  if (!el) return;
  e.preventDefault();
  e.stopPropagation();
  showUpsell(el.dataset.upsell);
}, true);
