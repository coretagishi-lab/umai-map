// アプリ内追加フォームの「下書き」。この端末のブラウザの中（localStorage）だけに保存する。
// 正式なデータにするには、下書きのJSONをコピー／共有してふわに渡し、データファイルに取り込んでもらう。
import { escapeHtml as h } from './filters.js';

const KEY = (colId) => `umap-drafts:${colId}`;

export function getDrafts(colId) {
  try { return JSON.parse(localStorage.getItem(KEY(colId)) || '[]'); } catch { return []; }
}
function setDrafts(colId, list) {
  try { localStorage.setItem(KEY(colId), JSON.stringify(list)); return true; } catch { return false; }
}
export function addDraft(colId, obj) {
  const list = getDrafts(colId);
  list.push(obj);
  return setDrafts(colId, list);
}
export function removeDraft(colId, id) {
  setDrafts(colId, getDrafts(colId).filter((d) => d.id !== id));
}
export function findDraft(colId, id) {
  return getDrafts(colId).find((d) => d.id === id);
}

/** ふわに渡すための文字（データファイルにそのまま足せる形） */
export function draftJson(obj) {
  return JSON.stringify(obj, null, 1);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  // 古い端末向け
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  ta.remove();
  return ok;
}

export async function shareText(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return true; } catch { return false; }
  }
  return copyText(text);
}

/** 詳細画面に付ける「下書き」用のボタン（押したときの動きは app.js がまとめて受ける） */
export function draftActionsHtml(colId, id) {
  const a = `data-col="${h(colId)}" data-id="${h(id)}"`;
  return `<div class="draft-box">
      <p class="draft-box__note">この端末だけに保存されている下書きです。JSONをふわに渡すと正式なデータになります。</p>
      <div class="card__actions">
        <button type="button" class="btn btn--theme" data-draft="copy" ${a}>JSONをコピー</button>
        <button type="button" class="btn" data-draft="share" ${a}>共有する</button>
        <button type="button" class="btn btn--danger" data-draft="delete" ${a}>この下書きを消す</button>
      </div>
    </div>`;
}
