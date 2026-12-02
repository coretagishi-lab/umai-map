// 型B「ほしいもの」タブ：画像グリッド＋絞り込み（ジャンル階層・ブランド・色・用途・価格帯・ステータス）＋詳細
import { escapeHtml as h, toKey } from './filters.js';
import { withAffiliate } from './affiliate.js';
import { unwrapList } from './normalize.js';
import { getDrafts, draftActionsHtml } from './drafts.js';

export const WANT_STATUSES = ['気になる', '保留', '購入済み', '見送り'];

// 価格帯（円）。priceJpy が無いもの（外貨のみなど）は「不明」
const PRICE_BANDS = [
  { id: '〜5,000円', test: (y) => y < 5000 },
  { id: '5,000〜10,000円', test: (y) => y >= 5000 && y < 10000 },
  { id: '10,000〜20,000円', test: (y) => y >= 10000 && y < 20000 },
  { id: '20,000円〜', test: (y) => y >= 20000 },
];
const priceBand = (w) => (Number.isFinite(w.priceJpy) ? PRICE_BANDS.find((b) => b.test(w.priceJpy))?.id : '価格不明');

const splitList = (v) => String(v || '').split(/[／/、,]+/).map((s) => s.trim()).filter(Boolean);

/** 1件を正式な形に（ジャンルは ["服","ジャケット"] でも "服／ジャケット" でも可） */
export function normalizeWant(o, i) {
  const genre = Array.isArray(o.genre) ? o.genre : splitList(o.genre);
  const yen = Number(o.priceJpy);
  return {
    id: String(o.id || `w${i + 1}`),
    title: String(o.title || o.name || ''),
    url: String(o.url || ''),
    sns: String(o.sns || ''),
    savedAt: String(o.savedAt || ''),
    tags: Array.isArray(o.tags) ? o.tags.map(String) : [],
    memo: String(o.memo || ''),
    status: WANT_STATUSES.includes(o.status) ? o.status : '気になる',
    draft: !!o._draft,
    image: String(o.image || ''),
    price: String(o.price || ''),
    priceJpy: o.priceJpy === null || o.priceJpy === '' || !Number.isFinite(yen) ? null : yen,
    buyUrl: String(o.buyUrl || ''),
    color: String(o.color || ''),
    use: String(o.use || ''),
    brand: String(o.brand || ''),
    major: genre[0] || 'その他',   // 大分類：物／服
    minor: genre[1] || '',         // 細分類：服ならアイテム種別、物ならジャンル名
  };
}

// 絞り込みの項目（左から表示順）
const GROUPS = [
  { key: 'major', label: '大分類', get: (w) => [w.major] },
  { key: 'minor', label: 'ジャンル・種別', get: (w) => (w.minor ? [w.minor] : []) },
  { key: 'brand', label: 'ブランド', get: (w) => (w.brand ? [w.brand] : []), collapse: 10 },
  { key: 'color', label: '色', get: (w) => splitList(w.color) },
  { key: 'use', label: '用途', get: (w) => splitList(w.use) },
  { key: 'band', label: '価格帯', get: (w) => [priceBand(w)], order: [...PRICE_BANDS.map((b) => b.id), '価格不明'] },
  { key: 'status', label: 'ステータス', get: (w) => [w.status], order: WANT_STATUSES },
];

export function mountWantView(col, root, { initialId } = {}) {
  root.innerHTML = `
    <header class="wtop">
      <div class="search">
        <svg class="search__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4a6 6 0 1 0 3.7 10.7l4.8 4.8 1.4-1.4-4.8-4.8A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg>
        <input type="search" class="wq" placeholder="${h(col.name)}をキーワードで検索" autocomplete="off" enterkeyhint="search" aria-label="検索">
        <button type="button" class="filter-toggle wtoggle" aria-expanded="false">絞り込み<span class="badge" hidden>0</span></button>
      </div>
      <div class="filters wfilters" hidden></div>
    </header>
    <p class="wcount"></p>
    <div class="grid" role="list"></div>
    <div class="wdetail" hidden role="dialog" aria-modal="true">
      <div class="wdetail__panel">
        <button type="button" class="card__close wclose" aria-label="閉じる">×</button>
        <div class="wdetail__body"></div>
      </div>
    </div>`;

  const q = root.querySelector('.wq');
  const toggle = root.querySelector('.wtoggle');
  const badge = toggle.querySelector('.badge');
  const panel = root.querySelector('.wfilters');
  const grid = root.querySelector('.grid');
  const countEl = root.querySelector('.wcount');
  const detail = root.querySelector('.wdetail');
  const detailBody = root.querySelector('.wdetail__body');

  let items = [];
  const state = Object.fromEntries(GROUPS.map((g) => [g.key, new Set()]));
  let query = '';

  const ready = (async () => {
    const parts = await Promise.all((col.files || []).map((f) => fetch(f, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`${f} を読み込めませんでした（${r.status}）`);
      return r.json();
    }).then(unwrapList)));
    const drafts = getDrafts(col.id).map((d) => ({ ...d, _draft: true }));
    items = [...parts.flat(), ...drafts].map(normalizeWant);
    items.forEach((w) => { w._key = toKey([w.title, w.brand, w.major, w.minor, w.color, w.use, w.memo, ...w.tags].join(' ')); });
    buildFilters();
    render();
    if (initialId) open(initialId);
  })().catch((e) => { countEl.textContent = e.message; console.error(e); });

  // ── 絞り込み ──
  function optionsFor(g) {
    // 大分類を選んでいれば、ほかの項目の選択肢もその中の分だけ出す（服→ブランド・種別、物→ジャンル）
    const base = g.key !== 'major' && state.major.size ? items.filter((w) => state.major.has(w.major)) : items;
    const counts = new Map();
    base.forEach((w) => g.get(w).forEach((v) => counts.set(v, (counts.get(v) || 0) + 1)));
    const list = [...counts];
    if (g.order) list.sort((a, b) => g.order.indexOf(a[0]) - g.order.indexOf(b[0]));
    else list.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    return list;
  }

  function minorLabel() {
    const m = [...state.major];
    if (m.length === 1 && m[0] === '服') return 'アイテム種別';
    if (m.length === 1 && m[0] === '物') return 'ジャンル';
    return 'ジャンル・種別';
  }

  function buildFilters() {
    panel.innerHTML = GROUPS.map((g) => {
      const opts = optionsFor(g);
      if (!opts.length || (opts.length < 2 && !state[g.key].size && g.key !== 'major')) return '';
      const label = g.key === 'minor' ? minorLabel() : g.label;
      return `<div class="filters__group"><div class="filters__label">${label}</div><div class="chips">${opts.map(([v, n]) =>
        `<button type="button" class="chip" data-g="${g.key}" data-v="${h(v)}" aria-pressed="${state[g.key].has(v)}">${h(v)}<span class="chip__n">${n}</span></button>`).join('')}</div></div>`;
    }).join('') + '<div class="filters__group"><button type="button" class="link-btn wclear">条件をクリア</button></div>';
  }

  panel.addEventListener('click', (e) => {
    if (e.target.closest('.wclear')) { GROUPS.forEach((g) => state[g.key].clear()); buildFilters(); render(); return; }
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const set = state[chip.dataset.g];
    set.has(chip.dataset.v) ? set.delete(chip.dataset.v) : set.add(chip.dataset.v);
    if (chip.dataset.g === 'major') {
      // 大分類を変えたら、合わなくなった選択は外す
      for (const g of GROUPS.slice(1)) {
        const allowed = new Set(optionsFor(g).map(([v]) => v));
        [...state[g.key]].forEach((v) => { if (!allowed.has(v)) state[g.key].delete(v); });
      }
    }
    buildFilters();
    render();
  });

  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  // パネルの外をタップしたら閉じる
  root.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !e.target.closest('.wtop')) { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
  });

  let timer;
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { query = q.value.trim(); render(); }, 150); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') q.blur(); });

  function filtered() {
    const words = toKey(query).split(/\s+/).filter(Boolean);
    return items.filter((w) => GROUPS.every((g) => !state[g.key].size || g.get(w).some((v) => state[g.key].has(v)))
      && words.every((t) => w._key.includes(t)));
  }

  function render() {
    const n = GROUPS.reduce((a, g) => a + state[g.key].size, 0);
    badge.hidden = n === 0;
    badge.textContent = String(n);
    const list = filtered();
    countEl.textContent = list.length === items.length ? `${items.length}件` : `${list.length}件／全${items.length}件`;
    grid.innerHTML = list.length ? list.map(tile).join('') : '<p class="grid__empty">条件に合うものがありません</p>';
  }

  function tile(w) {
    // iPhoneのSafariは <button> の中のレイアウトが崩れやすいので、div にしてボタンの役割を付ける
    return `<div class="tile tile--${statusClass(w.status)}${w.draft ? ' tile--draft' : ''}" data-id="${h(w.id)}" role="button" tabindex="0">
      <span class="tile__img">${w.image
        ? `<img src="${h(w.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'tile__ph',textContent:this.dataset.ph}))" data-ph="${h(initial(w))}">`
        : `<span class="tile__ph">${h(initial(w))}</span>`}
        ${w.draft ? '<span class="tile__status tile__status--draft">下書き</span>' : w.status !== '気になる' ? `<span class="tile__status">${h(w.status)}</span>` : ''}
      </span>
      <span class="tile__brand">${h(w.brand || w.minor)}</span>
      <span class="tile__title">${h(w.title)}</span>
      <span class="tile__price">${h(w.price || '価格不明')}</span>
    </div>`;
  }

  grid.addEventListener('click', (e) => {
    const t = e.target.closest('.tile');
    if (t) open(t.dataset.id);
  });
  grid.addEventListener('keydown', (e) => {
    const t = e.target.closest('.tile');
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(t.dataset.id); }
  });

  // ── 詳細 ──
  let inHistory = false;
  function open(id) {
    const w = items.find((x) => x.id === id);
    if (!w) return;
    const row = (k, v) => (v ? `<div class="info__row"><span class="info__k">${k}</span><span>${h(v)}</span></div>` : '');
    detailBody.innerHTML = `
      ${w.image ? `<div class="wdetail__img"><img src="${h(w.image)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
      <div class="card__main">
        <div class="card__tags">
          <span class="tag">${h([w.major, w.minor].filter(Boolean).join(' › '))}</span>
          <span class="tag tag--st-${statusClass(w.status)}">${h(w.status)}</span>
        </div>
        ${w.brand ? `<p class="wdetail__brand">${h(w.brand)}</p>` : ''}
        <h2 class="card__name">${h(w.title)}</h2>
        <p class="wdetail__price">${h(w.price || '価格不明')}</p>
        <div class="info">${row('色', w.color)}${row('用途', w.use)}${row('保存日', w.savedAt)}${row('出典', snsLabel(w.sns))}</div>
        ${w.memo ? `<p class="card__memo">${h(w.memo)}</p>` : ''}
        <div class="card__actions">
          ${w.buyUrl ? `<a class="btn btn--theme" href="${h(withAffiliate(w.buyUrl))}" target="_blank" rel="noopener">購入ページを開く</a>` : ''}
          ${w.url ? `<a class="btn" href="${h(w.url)}" target="_blank" rel="noopener">元の投稿を開く</a>` : ''}
        </div>
      </div>${w.draft ? draftActionsHtml(col.id, w.id) : ''}`;
    detail.hidden = false;
    if (!inHistory) { history.pushState({ want: true }, '', `#${col.id}/${encodeURIComponent(id)}`); inHistory = true; }
    else history.replaceState({ want: true }, '', `#${col.id}/${encodeURIComponent(id)}`);
  }
  function close() {
    if (inHistory) history.back(); else hideDetail();
  }
  function hideDetail() { detail.hidden = true; }
  window.addEventListener('popstate', () => { inHistory = false; hideDetail(); });
  root.querySelector('.wclose').addEventListener('click', close);
  detail.addEventListener('click', (e) => { if (e.target === detail) close(); });

  return {
    ready,
    items: () => items,
    searchRows: () => items.map((w) => ({
      id: w.id, title: w.title, sub: [w.brand, w.price].filter(Boolean).join('・'), thumb: w.image,
      text: [w.title, ...w.tags, w.memo, w.brand, w.major, w.minor].join(' '),
    })),
    open,
    show() {},
    hide() { if (!detail.hidden) hideDetail(); },
  };
}

const statusClass = (s) => ({ 気になる: 'want', 保留: 'hold', 購入済み: 'bought', 見送り: 'pass' }[s] || 'want');
const initial = (w) => (w.brand || w.title || '？').trim().slice(0, 2);
const SNS = { instagram: 'Instagram', x: 'X', youtube: 'YouTube', tiktok: 'TikTok', facebook: 'Facebook', web: 'ウェブ' };
const snsLabel = (s) => SNS[s] || s;
