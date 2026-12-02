// 型C「本」・型D「アイデア」・型E「作品」のタブ。
// 画面の部品（検索・絞り込み・一覧・詳細）は共通で、型ごとの違いは下の TYPES に書く。
// 新しい型を足すときは TYPES に1つ足し、app.js の VIEW_TYPES に1行足す。
import { escapeHtml as h, toKey } from './filters.js';
import { withAffiliate } from './affiliate.js';
import { unwrapList } from './normalize.js';
import { getDrafts, draftActionsHtml } from './drafts.js';

const arr = (v) => (Array.isArray(v) ? v.map(String) : String(v || '').split(/[、,／/]+/)).map((s) => s.trim()).filter(Boolean);
const num = (v) => (v === null || v === '' || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
const common = (o, i, prefix) => ({
  id: String(o.id || `${prefix}${i + 1}`),
  title: String(o.title || ''),
  url: String(o.url || ''),
  sns: String(o.sns || ''),
  savedAt: String(o.savedAt || ''),
  tags: arr(o.tags),
  memo: String(o.memo || ''),
  draft: !!o._draft,
});
const row = (k, v) => (v || v === 0 ? `<div class="info__row"><span class="info__k">${k}</span><span>${h(v)}</span></div>` : '');
const initial = (t) => String(t || '？').trim().slice(0, 2);
const linkBtn = (url, label, cls = 'btn') => (url ? `<a class="${cls}" href="${h(withAffiliate(url))}" target="_blank" rel="noopener">${label}</a>` : '');
const draftTag = (x) => (x.draft ? '<span class="tag tag--draft">下書き</span>' : '');

// ── 型C：本 ──
const BOOK_STATUSES = ['読みたい', '本棚'];
const book = {
  prefix: 'b',
  layout: 'grid', canToggle: true, cover: 'book',
  normalize: (o, i) => ({
    ...common(o, i, 'b'),
    author: String(o.author || ''),
    image: String(o.image || ''),
    price: String(o.price || ''),
    priceKindle: String(o.priceKindle || ''),
    rating: num(o.rating),
    ratingCount: num(o.ratingCount),
    genre: arr(o.genre),
    priority: num(o.priority),
    buyUrl: String(o.buyUrl || ''),
    status: BOOK_STATUSES.includes(o.status) ? o.status : '読みたい',
  }),
  // 読みたい順（priority が小さい順、未設定は最後）
  sort: (a, b) => (a.priority ?? Infinity) - (b.priority ?? Infinity),
  // 「読みたい棚／本棚」の切替
  segment: { key: 'status', options: [['読みたい', '読みたい棚'], ['本棚', '本棚']] },
  filters: [{ key: 'genre', label: 'ジャンル', get: (x) => x.genre }],
  text: (x) => [x.title, x.author, ...x.tags, x.memo, ...x.genre],
  sub: (x) => [x.author, x.price].filter(Boolean).join('・'),
  tile: (x) => `
    <span class="tile__img tile__img--book">${coverImg(x)}</span>
    <span class="tile__brand">${h(x.author)}</span>
    <span class="tile__title">${h(x.title)}</span>
    <span class="tile__price">${x.rating ? `★${x.rating}` : ''}${x.ratingCount ? `<small>（${x.ratingCount.toLocaleString()}）</small>` : ''}</span>`,
  row: (x) => `
    <span class="lrow__thumb lrow__thumb--book">${coverImg(x)}</span>
    <span class="lrow__text"><span class="lrow__title">${draftTag(x)}${h(x.title)}</span>
    <span class="lrow__sub">${h([x.author, x.genre.join('・')].filter(Boolean).join(' ／ '))}</span>
    <span class="lrow__sub">${x.rating ? `★${x.rating}` : ''}${x.priority != null ? `　読みたい順 ${x.priority}` : ''}</span></span>`,
  detail: (x) => `
    ${x.image ? `<div class="wdetail__img"><img src="${h(x.image)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
    <div class="card__main">
      <div class="card__tags">${draftTag(x)}<span class="tag">${h(x.status === '本棚' ? '本棚（読了）' : '読みたい')}</span>${x.genre.map((g) => `<span class="tag">${h(g)}</span>`).join('')}</div>
      ${x.author ? `<p class="wdetail__brand">${h(x.author)}</p>` : ''}
      <h2 class="card__name">${h(x.title)}</h2>
      <div class="info">${row('紙の本', x.price)}${row('Kindle', x.priceKindle)}${row('Amazon評価', x.rating ? `★${x.rating}${x.ratingCount ? `（${x.ratingCount.toLocaleString()}件）` : ''}` : '')}${row('読みたい順', x.priority)}${row('保存日', x.savedAt)}</div>
      ${x.memo ? `<p class="card__memo">${h(x.memo)}</p>` : ''}
      <div class="card__actions">${linkBtn(x.buyUrl, '購入ページを開く', 'btn btn--theme')}${linkBtn(x.url, '元の投稿を開く')}</div>
    </div>`,
};
function coverImg(x) {
  return x.image
    ? `<img src="${h(x.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'tile__ph',textContent:this.dataset.ph}))" data-ph="${h(initial(x.title))}">`
    : `<span class="tile__ph">${h(initial(x.title))}</span>`;
}

// ── 型D：アイデア ──
const AXES = ['痛み止め', 'ご褒美', '空白'];
const IDEA_STATUSES = ['寝かせ中', '検討中', '着手', '終了'];
const idea = {
  prefix: 'i',
  layout: 'cards',
  normalize: (o, i) => ({
    ...common(o, i, 'i'),
    summary: String(o.summary || ''),
    axis: AXES.includes(o.axis) ? o.axis : '',
    stockNo: num(o.stockNo),
    status: IDEA_STATUSES.includes(o.status) ? o.status : '寝かせ中',
  }),
  sort: (a, b) => (a.stockNo ?? Infinity) - (b.stockNo ?? Infinity),
  filters: [
    // 軸が空のものは「未分類」。各軸を選んだときには入らない
    { key: 'axis', label: '軸', get: (x) => [x.axis || '未分類'], order: [...AXES, '未分類'] },
    { key: 'status', label: 'ステータス', get: (x) => [x.status], order: IDEA_STATUSES },
  ],
  text: (x) => [x.title, x.summary, ...x.tags, x.memo],
  sub: (x) => [x.stockNo != null ? `#${x.stockNo}` : '', x.axis || '未分類', x.status].filter(Boolean).join('・'),
  card: (x) => `
    <span class="icard__head">${x.stockNo != null ? `<span class="icard__no">#${x.stockNo}</span>` : ''}${draftTag(x)}<span class="tag tag--axis-${axisClass(x.axis)}">${h(x.axis || '未分類')}</span><span class="tag tag--st">${h(x.status)}</span></span>
    <span class="icard__title">${h(x.title)}</span>
    <span class="icard__sum">${h(x.summary)}</span>`,
  detail: (x) => `
    <div class="card__main">
      <div class="card__tags">${draftTag(x)}<span class="tag tag--axis-${axisClass(x.axis)}">${h(x.axis || '未分類')}</span><span class="tag tag--st">${h(x.status)}</span>${x.stockNo != null ? `<span class="tag">ストック #${x.stockNo}</span>` : ''}</div>
      <h2 class="card__name">${h(x.title)}</h2>
      <p class="card__memo">${h(x.summary)}</p>
      ${x.memo ? `<p class="card__memo">${h(x.memo)}</p>` : ''}
      <div class="info">${row('保存日', x.savedAt)}${row('タグ', x.tags.join('、'))}</div>
      <div class="card__actions">${linkBtn(x.url, '元の投稿を開く')}</div>
    </div>`,
};
const axisClass = (a) => ({ 痛み止め: 'pain', ご褒美: 'treat', 空白: 'gap' }[a] || 'none');

// ── 型E：見たい作品 ──
const SERVICES = [['dmm', 'DMM TV'], ['prime', 'Prime Video'], ['netflix', 'Netflix']];
const WORK_STATUSES = ['見たい', '視聴済み'];
const work = {
  prefix: 'w',
  layout: 'cards', poster: true,
  normalize: (o, i) => ({
    ...common(o, i, 'w'),
    originalTitle: String(o.originalTitle || ''),
    year: num(o.year),
    image: String(o.image || ''),
    services: Object.fromEntries(SERVICES.map(([k]) => [k, String(o.services?.[k] || '')])),
    searchTerm: String(o.searchTerm || ''),
    status: WORK_STATUSES.includes(o.status) ? o.status : '見たい',
  }),
  sort: null,
  filters: [
    { key: 'svc', label: '見放題で見られる', get: (x) => SERVICES.filter(([k]) => x.services[k] === '見放題').map(([, n]) => n), order: SERVICES.map(([, n]) => n) },
    { key: 'status', label: 'ステータス', get: (x) => [x.status], order: WORK_STATUSES },
  ],
  text: (x) => [x.title, x.originalTitle, x.searchTerm, ...x.tags, x.memo],
  sub: (x) => [x.originalTitle, x.year].filter(Boolean).join('・'),
  card: (x) => `
    <span class="wkcard">
      <span class="wkcard__poster">${coverImg(x)}</span>
      <span class="wkcard__body">
        <span class="icard__head">${draftTag(x)}${x.status === '視聴済み' ? '<span class="tag tag--st">視聴済み</span>' : ''}${x.year ? `<span class="icard__no">${x.year}</span>` : ''}</span>
        <span class="icard__title">${h(x.title)}</span>
        ${x.originalTitle && x.originalTitle !== x.title ? `<span class="icard__sum">${h(x.originalTitle)}</span>` : ''}
        <span class="svc">${svcBadges(x)}</span>
      </span>
    </span>`,
  detail: (x) => `
    <div class="card__main">
      <div class="card__tags">${draftTag(x)}<span class="tag tag--st">${h(x.status)}</span>${x.year ? `<span class="tag">${x.year}年</span>` : ''}</div>
      <h2 class="card__name">${h(x.title)}</h2>
      ${x.originalTitle ? `<p class="wdetail__brand">${h(x.originalTitle)}</p>` : ''}
      <div class="svc svc--detail">${SERVICES.map(([k, n]) => `<span class="svc__b svc__b--${x.services[k] === '見放題' ? 'on' : 'off'}">${n}：${h(x.services[k] || '不明')}</span>`).join('')}</div>
      ${x.memo ? `<p class="card__memo">${h(x.memo)}</p>` : ''}
      <div class="info">${row('検索語', x.searchTerm)}${row('保存日', x.savedAt)}</div>
      <div class="card__actions">
        ${x.searchTerm ? `<a class="btn" href="https://www.google.com/search?q=${encodeURIComponent(`${x.searchTerm} 配信`)}" target="_blank" rel="noopener">配信状況を検索</a>` : ''}
        ${linkBtn(x.url, '元の投稿を開く')}
      </div>
    </div>`,
};
// 見放題のサービスだけバッジで目立たせる
const svcBadges = (x) => SERVICES.filter(([k]) => x.services[k] === '見放題').map(([, n]) => `<span class="svc__b svc__b--on">${n} 見放題</span>`).join('')
  || '<span class="svc__none">見放題なし</span>';

export const TYPES = { book, idea, work };

export function mountListView(col, root, { initialId } = {}) {
  const T = TYPES[col.type];
  root.innerHTML = `
    <header class="wtop">
      <div class="search">
        <svg class="search__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4a6 6 0 1 0 3.7 10.7l4.8 4.8 1.4-1.4-4.8-4.8A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg>
        <input type="search" class="wq" placeholder="${h(col.name)}をキーワードで検索" autocomplete="off" enterkeyhint="search" aria-label="検索">
        <button type="button" class="filter-toggle wtoggle" aria-expanded="false">絞り込み<span class="badge" hidden>0</span></button>
      </div>
      ${T.segment ? `<div class="seg" role="tablist">${T.segment.options.map(([v, l], i) => `<button type="button" role="tab" data-seg="${h(v)}" aria-selected="${i === 0}">${h(l)}</button>`).join('')}</div>` : ''}
      <div class="filters wfilters" hidden></div>
    </header>
    <div class="wbar"><p class="wcount"></p>${T.canToggle ? '<button type="button" class="link-btn wlayout">リスト表示</button>' : ''}</div>
    <div class="${T.layout === 'grid' ? 'grid' : 'cards'}"></div>
    <div class="wdetail" hidden role="dialog" aria-modal="true">
      <div class="wdetail__panel">
        <button type="button" class="card__close wclose" aria-label="閉じる">×</button>
        <div class="wdetail__body"></div>
      </div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const q = $('.wq'), toggle = $('.wtoggle'), badge = toggle.querySelector('.badge'), panel = $('.wfilters');
  const listEl = root.querySelector('.grid, .cards'), countEl = $('.wcount');
  const detail = $('.wdetail'), detailBody = $('.wdetail__body');
  let layout = T.layout;
  let items = [];
  let query = '';
  let seg = T.segment ? T.segment.options[0][0] : null;
  const state = Object.fromEntries(T.filters.map((f) => [f.key, new Set()]));

  const ready = (async () => {
    const parts = await Promise.all((col.files || []).map((f) => fetch(f, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`${f} を読み込めませんでした（${r.status}）`);
      return r.json();
    }).then(unwrapList)));
    const drafts = getDrafts(col.id).map((d) => ({ ...d, _draft: true }));
    items = [...parts.flat(), ...drafts].map(T.normalize);
    items.forEach((x) => { x._key = toKey(T.text(x).join(' ')); });
    buildFilters();
    render();
    if (initialId) open(initialId);
  })().catch((e) => { countEl.textContent = e.message; console.error(e); });

  // ── 絞り込み ──
  function inSegment(x) { return !T.segment || x[T.segment.key] === seg; }
  function optionsFor(f) {
    const counts = new Map();
    items.filter(inSegment).forEach((x) => f.get(x).forEach((v) => counts.set(v, (counts.get(v) || 0) + 1)));
    const list = [...counts];
    if (f.order) list.sort((a, b) => f.order.indexOf(a[0]) - f.order.indexOf(b[0]));
    else list.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    return list;
  }
  function buildFilters() {
    const groups = T.filters.map((f) => {
      const opts = optionsFor(f);
      if (!opts.length) return '';
      return `<div class="filters__group"><div class="filters__label">${f.label}</div><div class="chips">${opts.map(([v, n]) =>
        `<button type="button" class="chip" data-g="${f.key}" data-v="${h(v)}" aria-pressed="${state[f.key].has(v)}">${h(v)}<span class="chip__n">${n}</span></button>`).join('')}</div></div>`;
    }).join('');
    panel.innerHTML = groups
      ? `${groups}<div class="filters__group"><button type="button" class="link-btn wclear">条件をクリア</button></div>`
      : '<p class="muted">まだ絞り込める項目がありません</p>';
  }
  panel.addEventListener('click', (e) => {
    if (e.target.closest('.wclear')) { T.filters.forEach((f) => state[f.key].clear()); buildFilters(); render(); return; }
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const set = state[chip.dataset.g];
    set.has(chip.dataset.v) ? set.delete(chip.dataset.v) : set.add(chip.dataset.v);
    buildFilters();
    render();
  });
  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  root.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !e.target.closest('.wtop')) { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
  });
  root.querySelectorAll('[data-seg]').forEach((b) => b.addEventListener('click', () => {
    seg = b.dataset.seg;
    root.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    buildFilters();
    render();
  }));
  $('.wlayout')?.addEventListener('click', (e) => {
    layout = layout === 'grid' ? 'list' : 'grid';
    e.target.textContent = layout === 'grid' ? 'リスト表示' : '表紙表示';
    listEl.className = layout === 'grid' ? 'grid' : 'lrows';
    render();
  });
  let timer;
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { query = q.value.trim(); render(); }, 150); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') q.blur(); });

  function filtered() {
    const words = toKey(query).split(/\s+/).filter(Boolean);
    const list = items.filter((x) => inSegment(x)
      && T.filters.every((f) => !state[f.key].size || f.get(x).some((v) => state[f.key].has(v)))
      && words.every((w) => x._key.includes(w)));
    return T.sort ? list.sort(T.sort) : list;
  }

  function render() {
    const n = T.filters.reduce((a, f) => a + state[f.key].size, 0);
    badge.hidden = n === 0;
    badge.textContent = String(n);
    const list = filtered();
    const base = items.filter(inSegment).length;
    countEl.textContent = list.length === base ? `${base}件` : `${list.length}件／${base}件`;
    if (!list.length) {
      listEl.innerHTML = `<p class="grid__empty">${items.length ? '条件に合うものがありません' : `まだ${h(col.name)}はありません。左下の「＋」から追加できます`}</p>`;
      return;
    }
    listEl.innerHTML = list.map((x) => {
      const inner = layout === 'grid' ? T.tile(x) : layout === 'list' ? T.row(x) : T.card(x);
      const cls = layout === 'grid' ? 'tile' : layout === 'list' ? 'lrow' : 'icard';
      return `<div class="${cls}${x.draft ? ` ${cls}--draft` : ''}" data-id="${h(x.id)}" role="button" tabindex="0">${inner}</div>`;
    }).join('');
  }
  listEl.addEventListener('click', (e) => { const t = e.target.closest('[data-id]'); if (t) open(t.dataset.id); });
  listEl.addEventListener('keydown', (e) => {
    const t = e.target.closest('[data-id]');
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(t.dataset.id); }
  });

  // ── 詳細 ──
  let inHistory = false;
  function open(id) {
    const x = items.find((i) => i.id === id);
    if (!x) return;
    detailBody.innerHTML = T.detail(x) + (x.draft ? draftActionsHtml(col.id, x.id) : '');
    detail.hidden = false;
    const url = `#${col.id}/${encodeURIComponent(id)}`;
    if (!inHistory) { history.pushState({ list: true }, '', url); inHistory = true; } else history.replaceState({ list: true }, '', url);
  }
  function hideDetail() { detail.hidden = true; }
  window.addEventListener('popstate', () => { inHistory = false; hideDetail(); });
  $('.wclose').addEventListener('click', () => (inHistory ? history.back() : hideDetail()));
  detail.addEventListener('click', (e) => { if (e.target === detail) (inHistory ? history.back() : hideDetail()); });

  return {
    ready,
    items: () => items,
    searchRows: () => items.map((x) => ({ id: x.id, title: x.title, sub: T.sub(x), text: T.text(x).join(' ') })),
    open,
    show() {},
    hide() { if (!detail.hidden) hideDetail(); },
  };
}
