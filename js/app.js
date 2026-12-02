// 起動：コレクション定義（data/collections.json）を読み、型ごとのタブを組み立てる。
// タブを足すとき：collections.json に1項目足す。新しい「型」を足すときは下の VIEW_TYPES に1行足す。
import { mountPlaceView, toast } from './place-view.js';
import { mountWantView } from './want-view.js';
import { mountListView } from './list-view.js';
import { openAddForm } from './add-form.js';
import { findDraft, removeDraft, draftJson, copyText, shareText } from './drafts.js';
import { setAffiliateRules } from './affiliate.js';
import { PLANS, getPlan, setPlan, canOpenTab, canAdd, showUpsell, FREE_TAB_LIMIT, FREE_DAILY_ADDS } from './plan.js';
import { escapeHtml as h, toKey } from './filters.js';

// 型 → 画面の作り方
const VIEW_TYPES = {
  place: (col, el, opts) => mountPlaceView(col, opts), // 場所タブは index.html の地図部品を使う
  want: (col, el, opts) => mountWantView(col, el, opts),
  book: (col, el, opts) => mountListView(col, el, opts),
  idea: (col, el, opts) => mountListView(col, el, opts),
  work: (col, el, opts) => mountListView(col, el, opts),
};

const $ = (id) => document.getElementById(id);
const views = new Map(); // id -> { col, el, api }
let current = null;

(async function start() {
  let conf;
  try {
    const res = await fetch('data/collections.json', { cache: 'no-cache' });
    conf = await res.json();
  } catch {
    // 定義ファイルが無くても、従来の場所タブだけで動かす
    conf = { collections: [{ id: 'places', type: 'place', name: '場所', icon: '📍', color: '#e5484d', files: ['data/places.json'] }] };
  }
  setAffiliateRules(conf.affiliate?.rules);
  const cols = (conf.collections || []).filter((c) => VIEW_TYPES[c.type]);

  // URL：#タブID/項目ID。旧形式の #項目ID は場所タブとして扱う
  const [hashTab, hashId] = parseHash(cols);

  buildTabbar(cols);
  for (const col of cols) {
    const el = col.type === 'place' ? $('view-places') : makeViewEl(col);
    el.hidden = true;
    const api = VIEW_TYPES[col.type](col, el, { initialId: col.id === hashTab ? hashId : undefined });
    views.set(col.id, { col, el, api });
  }
  // 無料プランでロック中のタブがURLで指定されていたら、先頭のタブを開いて案内を出す
  if (hashTab && !tabAllowed(hashTab)) { select(cols[0]?.id); showUpsell(lockReason()); }
  else select(hashTab || cols[0]?.id);
})();

let tabOrder = [];
const tabAllowed = (id) => canOpenTab(tabOrder.indexOf(id));
const lockReason = () => `無料プランで使えるタブは${FREE_TAB_LIMIT}つまでです。データはそのまま残っています`;

function parseHash(cols) {
  const raw = decodeURIComponent(location.hash.slice(1));
  if (!raw) return [null, null];
  const i = raw.indexOf('/');
  if (i > 0 && cols.some((c) => c.id === raw.slice(0, i))) return [raw.slice(0, i), raw.slice(i + 1)];
  if (cols.some((c) => c.id === raw)) return [raw, null];
  const placeCol = cols.find((c) => c.type === 'place');
  return [placeCol?.id || null, raw];
}

function makeViewEl(col) {
  const el = document.createElement('section');
  el.className = `view view--${col.type}`;
  el.id = `view-${col.id}`;
  el.setAttribute('aria-label', col.name);
  document.body.insertBefore(el, $('tabbar'));
  return el;
}

// ── 下のタブバー ──
function buildTabbar(cols) {
  const bar = $('tabbar');
  tabOrder = cols.map((c) => c.id);
  bar.innerHTML = cols.map((c, i) => `
    <button type="button" class="tab${canOpenTab(i) ? '' : ' tab--locked'}" data-tab="${h(c.id)}" style="--tc:${h(c.color || '#1c2024')}">
      <span class="tab__icon" aria-hidden="true">${h(c.icon || '•')}</span><span class="tab__name">${canOpenTab(i) ? '' : '🔒'}${h(c.name)}</span>
    </button>`).join('') + `
    <button type="button" class="tab" data-tab="__search" style="--tc:#1c2024">
      <span class="tab__icon" aria-hidden="true">🔍</span><span class="tab__name">さがす</span>
    </button>`;
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('.tab');
    if (!b) return;
    if (b.dataset.tab === '__search') openSearch();
    else if (!tabAllowed(b.dataset.tab)) showUpsell(lockReason());
    else select(b.dataset.tab);
  });
  // タブバーの高さを画面全体に伝える（地図のボタンや一覧シートの位置に使う）
  const sync = () => document.documentElement.style.setProperty('--tabbar', `${bar.offsetHeight}px`);
  sync();
  window.addEventListener('resize', sync);
}

function select(id) {
  const v = views.get(id);
  if (!v || current === id) return;
  if (current) { views.get(current).api.hide?.(); views.get(current).el.hidden = true; }
  current = id;
  v.el.hidden = false;
  document.documentElement.style.setProperty('--theme', v.col.color || '#1c2024');
  document.body.dataset.tabType = v.col.type;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#ffffff');
  $('tabbar').querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-current', String(t.dataset.tab === id)));
  requestAnimationFrame(() => v.api.show?.());
}

// ── 横断検索（全タブのタイトル・タグ・メモ） ──
const box = $('xsearch');
const input = $('xq');
const out = $('xresults');

function openSearch() {
  box.hidden = false;
  input.focus();
  run();
}
function closeSearch() { box.hidden = true; }
$('xclose').addEventListener('click', closeSearch);

// ── プラン切替（表示確認用。「さがす」画面のいちばん下） ──
const planSel = $('plan-select');
planSel.innerHTML = Object.entries(PLANS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
planSel.value = getPlan();
planSel.addEventListener('change', () => { setPlan(planSel.value); location.reload(); });
let t;
input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 150); });

function run() {
  const words = toKey(input.value.trim()).split(/\s+/).filter(Boolean);
  if (!words.length) { out.innerHTML = '<p class="xsearch__hint">店名・料理・ブランド・メモなどで、全部のタブをまとめて探せます</p>'; return; }
  let html = '';
  for (const { col, api } of views.values()) {
    const rows = (api.searchRows?.() || []).filter((r) => {
      const k = r._k ??= toKey(r.text);
      return words.every((w) => k.includes(w));
    });
    if (!rows.length) continue;
    html += `<section class="xsearch__group"><h3 style="--tc:${h(col.color)}">${h(col.icon || '')} ${tabAllowed(col.id) ? '' : '🔒'}${h(col.name)}<span>${rows.length}件</span></h3><ul>${
      rows.slice(0, 50).map((r) => `<li><button type="button" data-tab="${h(col.id)}" data-id="${h(r.id)}"><span class="xsearch__title">${h(r.title)}</span><span class="xsearch__sub">${h(r.sub || '')}</span></button></li>`).join('')
    }</ul></section>`;
  }
  out.innerHTML = html || '<p class="xsearch__hint">見つかりませんでした</p>';
}

out.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  if (!tabAllowed(b.dataset.tab)) { showUpsell(lockReason()); return; }
  closeSearch();
  select(b.dataset.tab);
  requestAnimationFrame(() => views.get(b.dataset.tab).api.open(b.dataset.id));
});

// 指定の画面で読み直す（location.hash を直接変えると「戻る」の処理が走ってハッシュが消えるため）
function reloadAt(hash) {
  history.replaceState(null, '', location.pathname + location.search + hash);
  location.reload();
}

// ── 追加フォーム（左下の「＋」） ──
$('add-btn').addEventListener('click', () => {
  const v = views.get(current);
  if (!v) return;
  if (!canAdd()) { showUpsell(`無料プランの登録は1日${FREE_DAILY_ADDS}件までです。今日の分は使い切りました（明日また登録できます）`); return; }
  openAddForm(v.col, {
    // 保存したら、その下書きを開いた状態で読み直す
    onSaved: (obj) => reloadAt(`#${v.col.id}/${encodeURIComponent(obj.id)}`),
  });
});

// ── 下書きのボタン（詳細画面の「JSONをコピー」「共有」「消す」） ──
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-draft]');
  if (!b) return;
  const { col, id } = b.dataset;
  const d = findDraft(col, id);
  if (!d) return;
  if (b.dataset.draft === 'copy') b.textContent = (await copyText(draftJson(d))) ? 'コピーしました' : 'コピーできませんでした';
  if (b.dataset.draft === 'share') await shareText(`下書き：${d.title || d.name}`, draftJson(d));
  if (b.dataset.draft === 'delete' && confirm('この下書きを消しますか？（この端末の中だけのデータです）')) {
    removeDraft(col, id);
    reloadAt(`#${col}`);
  }
});

window.addEventListener('unhandledrejection', (e) => { if (e.reason?.message) toast(e.reason.message); });
