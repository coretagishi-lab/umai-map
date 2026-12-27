// 型C「本」・型D「アイデア」・型E「作品」のタブ。
// 画面の部品（検索・絞り込み・一覧・詳細）は共通で、型ごとの違いは下の TYPES に書く。
// 新しい型を足すときは TYPES に1つ足し、app.js の VIEW_TYPES に1行足す。
import { escapeHtml as h, toKey } from './filters.js';
import { withAffiliate } from './affiliate.js';
import { unwrapList } from './normalize.js';
import { copyText, shareText } from './drafts.js';
import { getDrafts, draftActionsHtml } from './drafts.js';
import { getReading, setReading, applyReading, today, shelfCompare } from './reading.js';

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
const BOOK_STATUSES = ['読みたい', '本棚', '受賞作品'];
const AWARD = '受賞作品';
const idNum = (x) => parseInt((String(x.id).match(/\d+/) || ['0'])[0], 10);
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
    year: num(o.year),
    awards: arr(o.awards),
    summary: String(o.summary || ''),
    readNo: num(o.readNo), // 本棚の読んだ順（1＝いちばん古い）。ふわが並べ替えのJSONから書く
    // 購入日・読み始めた日・読み終わった日（YYYY-MM-DD）。詳細のボタンでこの端末に記録し、ふわが books.json に反映する
    purchased: String(o.purchased || ''),
    readStart: String(o.readStart || ''),
    readEnd: String(o.readEnd || ''),
    // 文庫が出ているか（true の本は表紙に細い青フレーム。未記入は false 扱い）
    hasBunko: o.hasBunko === true,
  }),
  // 読みたい順（priority が小さい順、未設定は最後）
  sort: (a, b) => (a.priority ?? Infinity) - (b.priority ?? Infinity),
  // 「読みたい棚／本棚」の切替
  segment: { key: 'status', options: [['読みたい', '読みたい棚'], ['本棚', '本棚'], [AWARD, '受賞作品棚']] },
  // 受賞作品棚：年の見出しごとに、表紙だけを5列で1ページに全部並べる
  shelf: { seg: AWARD, key: 'year', cols: 5, label: (y) => (y ? `${y}年` : '年不明') },
  // 読みたい棚・本棚も、表紙だけを5列で並べる（「リスト表示」で文字つきの一覧に切替）
  coverCols: 5,
  // 読みたい棚・本棚は指でドラッグして並べ替えられる（並びはこの端末に保存し、JSONでふわに送り返す）
  // 本棚は「読んだ順」：上（左上）がいちばん新しく、下（右下）がいちばん古い＝No. 1
  reorder: ['読みたい', '本棚'],
  // 棚ごとの最初の並び。本棚は readNo（読んだ順の番号）の大きい順、無ければ登録の新しい順
  sortFor: { 本棚: shelfCompare },
  filters: [{ key: 'genre', label: 'ジャンル', get: (x) => x.genre }],
  // ジャンルは data/book-genres.json（id ごとの [大分類, 細分類]）があればそちらを使う（ドライブ版は毎日置き換わるため）
  genreFile: 'data/book-genres.json',
  // 「文庫のみ」ボタン：押すと文庫が出ている本だけにする（3つの棚すべてで効く）
  quick: { label: '文庫のみ', test: (x) => x.hasBunko },
  // 表紙につける印（文庫あり＝青フレーム、読書中＝左上に📖、購入済みで未読＝左上に「未読」）
  coverCls: (x) => (x.hasBunko ? ' cover--bunko' : '') + (x.shelfState === '読書中' ? ' cover--reading' : x.shelfState === '未読' ? ' cover--unread' : ''),
  // 端末に記録した「購入済み／読み始めた／読み終わった」を重ねる（棚の移動もここで決まる）
  overlay: (x) => applyReading(x),
  text: (x) => [x.title, x.author, ...x.tags, x.memo, ...x.genre, ...x.awards, x.summary],
  sub: (x) => [x.author, x.price].filter(Boolean).join('・'),
  tile: (x) => `
    <span class="tile__img tile__img--book${book.coverCls(x)}">${coverImg(x)}</span>
    <span class="tile__brand">${h(x.author)}</span>
    <span class="tile__title">${h(x.title)}</span>
    <span class="tile__price">${x.rating ? `★${x.rating}` : ''}${x.ratingCount ? `<small>（${x.ratingCount.toLocaleString()}）</small>` : ''}</span>`,
  row: (x) => `
    <span class="lrow__thumb lrow__thumb--book${book.coverCls(x)}">${coverImg(x)}</span>
    <span class="lrow__text"><span class="lrow__title">${draftTag(x)}${h(x.title)}</span>
    <span class="lrow__sub">${h([x.author, x.genre.join('・')].filter(Boolean).join(' ／ '))}</span>
    <span class="lrow__sub">${x.rating ? `★${x.rating}` : ''}${x.status === '本棚' ? (x._readNo ? `　読んだ順 No. ${x._readNo}` : '') : x.status !== '読みたい' ? '' : x._rank ? `　読みたい順 ${x._rank}` : x.priority != null ? `　読みたい順 ${x.priority}` : ''}</span></span>`,
  detail: (x) => `
    ${x.image ? `<div class="wdetail__img"><img src="${h(x.image)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
    <div class="card__main">
      <div class="card__tags">${draftTag(x)}<span class="tag${x.shelfState === '読書中' ? ' tag--reading' : ''}">${h(x.status === '本棚' ? `本棚（${x.shelfState === '読書中' ? '📖 読書中' : x.shelfState === '未読' ? '購入済み・未読' : '読了'}）` : x.status === AWARD ? '受賞作品' : '読みたい')}</span>${x.hasBunko ? '<span class="tag tag--bunko">文庫あり</span>' : ''}${x.genre.map((g) => `<span class="tag">${h(g)}</span>`).join('')}</div>
      ${x.author ? `<p class="wdetail__brand">${h(x.author)}</p>` : ''}
      <h2 class="card__name">${h(x.title)}</h2>
      ${x.awards.length ? `<ul class="awards">${x.awards.map((a) => `<li>🏆 ${h(a)}</li>`).join('')}</ul>` : ''}
      ${x.summary ? `<div class="synopsis"><h3>あらすじ</h3><p>${h(x.summary)}</p></div>` : ''}
      <div class="info">${row('紙の本', x.price)}${row('Kindle', x.priceKindle)}${row('Amazon評価', x.rating ? `★${x.rating}${x.ratingCount ? `（${x.ratingCount.toLocaleString()}件）` : ''}` : '')}${x.status === '読みたい' ? row('読みたい順', x._rank || x.priority) : ''}${x.status === '本棚' && x._readNo ? row('読んだ順', `No. ${x._readNo}`) : ''}${row('保存日', x.savedAt)}</div>
      ${x.memo ? `<p class="card__memo">${h(x.memo)}</p>` : ''}
      ${readLogHtml(x)}
      <div class="card__actions">${x.status === '本棚' && !x.draft ? `<a class="btn btn--libcard" href="library-card.html?v=e65cc46a&id=${encodeURIComponent(x.id)}">📇 図書館カード（印刷）</a>` : ''}${linkBtn(x.buyUrl, '購入ページを開く', 'btn btn--theme')}${linkBtn(x.url, '元の投稿を開く')}</div>
    </div>`,
};
// 詳細の「読書の記録」：購入済み → 読み始めた → 読み終わった。日付はタップで直せる
function readLogHtml(x) {
  if (x.status !== '読みたい' && x.status !== '本棚') return '';
  const dateRow = (k, label) => (x[k] ? `<div class="readlog__row"><span class="readlog__k">${label}</span><input type="date" class="readlog__date" data-read-date="${k}" value="${h(x[k])}" aria-label="${label}の日付"><button type="button" class="link-btn readlog__x" data-read-clear="${k}" aria-label="${label}を取り消す">取り消す</button></div>` : '');
  const btn = (k, label, cls = 'btn') => `<button type="button" class="${cls}" data-read="${k}">${label}</button>`;
  const btns = [];
  if (x.status === '読みたい') btns.push(btn('purchased', '🛒 購入済みにする（本棚へ）', 'btn btn--theme'), btn('readStart', '📖 読み始めた'));
  else if (x.shelfState === '未読') btns.push(btn('readStart', '📖 読み始めた', 'btn btn--theme'));
  else if (x.shelfState === '読書中') btns.push(btn('readEnd', '✅ 読み終わった', 'btn btn--theme'));
  // 本棚の読了本で日付が無いもの（前から本棚にある本）は、あとから日付を入れられる
  const fill = x.shelfState === '読了' ? ['readStart', 'readEnd'].filter((k) => !x[k]).map((k) => `<div class="readlog__row"><span class="readlog__k">${k === 'readStart' ? '読み始め' : '読み終わり'}</span><input type="date" class="readlog__date" data-read-date="${k}" value="" aria-label="日付を入れる"><span class="readlog__hint">日付を入れる</span></div>`).join('') : '';
  return `<div class="readlog">
    <h3>読書の記録</h3>
    ${dateRow('purchased', '購入')}${dateRow('readStart', '読み始め')}${dateRow('readEnd', '読み終わり')}${fill}
    ${btns.length ? `<div class="readlog__btns">${btns.join('')}</div>` : ''}
    ${x.readLocal ? '<p class="readlog__note">この端末に記録しています。<button type="button" class="link-btn" data-read-copy>ふわに送るJSONをコピー</button></p>' : ''}
  </div>`;
}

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
    <div class="wbar"><p class="wcount"></p><span class="wbar__btns">${T.quick ? `<button type="button" class="link-btn wquick" aria-pressed="false">${h(T.quick.label)}</button>` : ''}${T.reorder ? '<button type="button" class="link-btn wreorder">↕ 並べ替え</button>' : ''}${T.canToggle ? '<button type="button" class="link-btn wlayout">リスト表示</button>' : ''}</span></div>
    ${T.reorder ? '<div class="rbar" hidden></div>' : ''}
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
  let quickOn = false;

  const ready = (async () => {
    const parts = await Promise.all((col.files || []).map((f) => fetch(f, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`${f} を読み込めませんでした（${r.status}）`);
      return r.json();
    }).then(unwrapList)));
    const drafts = getDrafts(col.id).map((d) => ({ ...d, _draft: true }));
    const genreOf = T.genreFile ? await fetch(T.genreFile, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})) : {};
    items = [...parts.flat(), ...drafts].map((o) => (Array.isArray(genreOf[o.id]) ? { ...o, genre: genreOf[o.id] } : o)).map(T.normalize);
    if (T.overlay) items.forEach(T.overlay);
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
    if (reordering && seg !== sortSeg) { reordering = false; listEl.className = layout === 'grid' ? 'grid' : 'lrows'; showRbar(); }
    root.querySelectorAll('[data-seg]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    buildFilters();
    render();
  }));
  $('.wquick')?.addEventListener('click', (e) => {
    quickOn = !quickOn;
    e.currentTarget.setAttribute('aria-pressed', String(quickOn));
    render();
  });
  $('.wlayout')?.addEventListener('click', (e) => {
    layout = layout === 'grid' ? 'list' : 'grid';
    e.target.textContent = layout === 'grid' ? 'リスト表示' : '表紙表示';
    if (reordering) return;
    listEl.className = layout === 'grid' ? 'grid' : 'lrows';
    render();
  });
  let timer;
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { query = q.value.trim(); render(); }, 150); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') q.blur(); });

  function filtered() {
    const words = toKey(query).split(/\s+/).filter(Boolean);
    const list = items.filter((x) => inSegment(x)
      && (!quickOn || T.quick.test(x))
      && T.filters.every((f) => !state[f.key].size || f.get(x).some((v) => state[f.key].has(v)))
      && words.every((w) => x._key.includes(w)));
    list.sort(sortOf(seg));
    return canSort(seg) ? applyOrder(list, seg) : list;
  }

  // ── 並べ替え（読みたい棚・本棚） ──
  // T.reorder は並べ替えられる棚の値の配列（古い形の文字列1つでも動く）
  const SORT_SEGS = T.reorder ? [].concat(T.reorder) : [];
  const canSort = (s) => SORT_SEGS.includes(s);
  let sortSeg = SORT_SEGS[0]; // 今並べ替えている棚
  const sortOf = (s) => (T.sortFor && T.sortFor[s]) || T.sort || (() => 0);
  // 端末に保存するキー：最初の棚（読みたい棚）は前からのキーのまま、ほかの棚は後ろに棚の名前を付ける
  const orderKey = (s) => (s === SORT_SEGS[0] ? `umap-order:${col.id}` : `umap-order:${col.id}:${s}`);
  const loadOrder = (s) => { try { return JSON.parse(localStorage.getItem(orderKey(s)) || 'null')?.ids || []; } catch { return []; } };
  const saveOrder = (ids, s) => { try { localStorage.setItem(orderKey(s), JSON.stringify({ ids, updatedAt: new Date().toISOString() })); return true; } catch { return false; } };
  /** 保存した並びがあればその順に（並びに無い新しい本は、元の並びのまま前＝新しい側へ。読みたい棚は後ろへ） */
  function applyOrder(list, s) {
    const ids = loadOrder(s);
    if (ids.length) {
      const pos = new Map(ids.map((id, i) => [id, i]));
      const unknown = s === SORT_SEGS[0] ? 1e6 : -1e6; // 本棚に新しく入った本は「いちばん新しい」側（上）に出す
      list = list.map((x, i) => [x, i]).sort((a, b) => (pos.get(a[0].id) ?? unknown + a[1]) - (pos.get(b[0].id) ?? unknown + b[1])).map(([x]) => x);
    }
    return list;
  }
  /** 棚の全冊を今の並びで（絞り込み・検索は無視） */
  function shelf(s = sortSeg) { return applyOrder(items.filter((x) => x[T.segment.key] === s).sort(sortOf(s)), s); }
  // 読みたい棚：上から 1,2,3…（読みたい順）。本棚：下（いちばん古い）が No. 1
  function rankAll() {
    items.forEach((x) => { x._rank = 0; x._readNo = 0; });
    SORT_SEGS.forEach((s, k) => {
      const l = shelf(s);
      l.forEach((x, i) => { if (k === 0) x._rank = i + 1; else x._readNo = l.length - i; });
    });
  }
  /** ふわに送る形：読みたい棚は [{id, priority}]、本棚は [{id, readNo}]（1＝いちばん古い） */
  const orderJson = () => {
    const l = shelf().filter((x) => !x.draft);
    return JSON.stringify(sortSeg === SORT_SEGS[0] ? l.map((x, i) => ({ id: x.id, priority: i + 1 })) : l.map((x, i) => ({ id: x.id, readNo: l.length - i })), null, 1);
  };
  const shelfName = (s) => (T.segment.options.find(([v]) => v === s) || [, s])[1];

  let reordering = false;
  let changed = false;
  const rbar = $('.rbar');
  function showRbar() {
    if (!rbar) return;
    if (reordering) {
      rbar.hidden = false;
      rbar.innerHTML = `<p>≡ を押さえたまま上下に動かして並べ替えます（この端末に保存）${sortSeg === SORT_SEGS[0] ? '' : '。上がいちばん新しく、いちばん下が No. 1（いちばん古い）'}</p>
        <span class="rbar__btns"><button type="button" class="link-btn" data-r="reset">元の順に戻す</button><button type="button" class="btn btn--theme" data-r="done">完了</button></span>`;
    } else if (changed) {
      rbar.hidden = false;
      rbar.innerHTML = `<p>並び順を変えました。ふわに送ると正式な順番になります</p>
        <span class="rbar__btns"><button type="button" class="btn btn--theme" data-r="copy">JSONをコピー</button><button type="button" class="btn" data-r="share">共有する</button><button type="button" class="link-btn" data-r="x" aria-label="閉じる">×</button></span>`;
    } else rbar.hidden = true;
  }
  rbar?.addEventListener('click', async (e) => {
    const r = e.target.closest('[data-r]')?.dataset.r;
    if (r === 'done') { reordering = false; listEl.className = layout === 'grid' ? 'grid' : 'lrows'; render(); showRbar(); }
    if (r === 'reset') { try { localStorage.removeItem(orderKey(sortSeg)); } catch { /* なし */ } changed = true; render(); }
    if (r === 'copy') e.target.textContent = (await copyText(orderJson())) ? 'コピーしました' : 'コピーできませんでした';
    if (r === 'share') await shareText(`${col.name}：${sortSeg === SORT_SEGS[0] ? '読みたい順' : '読んだ順'}`, orderJson());
    if (r === 'x') { changed = false; showRbar(); }
  });
  $('.wreorder')?.addEventListener('click', () => {
    sortSeg = canSort(seg) ? seg : SORT_SEGS[0];
    if (seg !== sortSeg) { root.querySelector(`[data-seg="${sortSeg}"]`)?.click(); }
    reordering = !reordering;
    listEl.className = reordering ? 'lrows lrows--sort' : layout === 'grid' ? 'grid' : 'lrows';
    render();
    showRbar();
  });

  // 指ドラッグ：≡ を押さえて動かすと、その行が指について動き、他の行がよける
  listEl.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.lrow__grip');
    if (!reordering || !handle) return;
    e.preventDefault();
    const row = handle.closest('.lrow');
    const rows = [...listEl.querySelectorAll('.lrow')];
    const from = rows.indexOf(row);
    const rects = rows.map((r) => r.getBoundingClientRect());
    const step = rects.length > 1 ? rects[1].top - rects[0].top : rects[0].height + 8;
    const scroller = root;
    const startY = e.clientY;
    const startScroll = scroller.scrollTop;
    let to = from;
    let lastY = e.clientY;
    let raf = 0;
    row.classList.add('is-dragging');
    rows.forEach((r) => { if (r !== row) r.classList.add('is-shifting'); });
    handle.setPointerCapture(e.pointerId);
    try { navigator.vibrate?.(10); } catch { /* 振動なし */ }

    const update = () => {
      const dy = lastY - startY + (scroller.scrollTop - startScroll);
      row.style.transform = `translateY(${dy}px)`;
      to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / step)));
      rows.forEach((r, i) => {
        if (r === row) return;
        let shift = 0;
        if (from < to && i > from && i <= to) shift = -step;
        if (from > to && i < from && i >= to) shift = step;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    // 画面の端に近づいたら自動でスクロール
    const autoScroll = () => {
      const box = scroller.getBoundingClientRect();
      const edge = 70;
      let v = 0;
      if (lastY < box.top + edge + 60) v = -Math.ceil((box.top + edge + 60 - lastY) / 6);
      if (lastY > box.bottom - edge) v = Math.ceil((lastY - (box.bottom - edge)) / 6);
      if (v) { scroller.scrollTop += v; update(); }
      raf = requestAnimationFrame(autoScroll);
    };
    raf = requestAnimationFrame(autoScroll);
    const move = (ev) => { lastY = ev.clientY; update(); };
    const end = () => {
      cancelAnimationFrame(raf);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      rows.forEach((r) => { r.classList.remove('is-dragging', 'is-shifting'); r.style.transform = ''; });
      if (to !== from) {
        const ids = shelf().map((x) => x.id);
        const [m] = ids.splice(from, 1);
        ids.splice(to, 0, m);
        saveOrder(ids, sortSeg);
        changed = true;
      }
      render();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });

  function render() {
    if (T.reorder) rankAll();
    if (reordering) {
      const list = shelf();
      countEl.textContent = `${list.length}件`;
      listEl.innerHTML = list.map((x) => `<div class="lrow${x.draft ? ' lrow--draft' : ''}" data-sort-id="${h(x.id)}">${T.row(x)}<span class="lrow__grip" aria-label="${h(x.title)}を動かす" role="button">≡</span></div>`).join('');
      return;
    }
    const n = T.filters.reduce((a, f) => a + state[f.key].size, 0);
    const rb = $('.wreorder'); if (rb) rb.hidden = !canSort(seg) || shelf(seg).length < 2;
    const lb = $('.wlayout'); if (lb) lb.hidden = !!(T.shelf && seg === T.shelf.seg);
    badge.hidden = n === 0;
    badge.textContent = String(n);
    const list = filtered();
    const base = items.filter(inSegment).length;
    countEl.textContent = list.length === base ? `${base}件` : `${list.length}件／${base}件`;
    if (!list.length) {
      listEl.innerHTML = `<p class="grid__empty">${base ? '条件に合うものがありません' : items.length && T.segment ? 'この棚にはまだありません' : `まだ${h(col.name)}はありません。左下の「＋」から追加できます`}</p>`;
      return;
    }
    if (T.shelf && seg === T.shelf.seg) {
      listEl.className = 'yshelf';
      // 新しい年が上。同じ年の中はデータの順
      const groups = new Map();
      [...list].sort((a, b) => (b[T.shelf.key] ?? -1) - (a[T.shelf.key] ?? -1)).forEach((x) => {
        const k = x[T.shelf.key] ?? null;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(x);
      });
      listEl.innerHTML = [...groups].map(([k, xs]) => `
        <section class="ygroup">
          <h3 class="ygroup__h">${h(T.shelf.label(k))}<small>${xs.length}冊</small></h3>
          <div class="ygrid" style="--cols:${T.shelf.cols}">${xs.map((x) => `<div class="ytile${T.coverCls ? T.coverCls(x) : ''}" data-id="${h(x.id)}" role="button" tabindex="0" aria-label="${h(x.title)}">${coverImg(x)}</div>`).join('')}</div>
        </section>`).join('');
      return;
    }
    if (listEl.className === 'yshelf') listEl.className = layout === 'grid' ? 'grid' : 'lrows';
    if (T.coverCols && layout === 'grid') {
      listEl.className = 'ygrid ygrid--page';
      listEl.style.setProperty('--cols', T.coverCols);
      listEl.innerHTML = list.map((x) => `<div class="ytile${x.draft ? ' ytile--draft' : ''}${T.coverCls ? T.coverCls(x) : ''}" data-id="${h(x.id)}" role="button" tabindex="0" aria-label="${h(x.title)}">${coverImg(x)}</div>`).join('');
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
    openId = id;
    detailBody.innerHTML = T.detail(x) + (x.draft ? draftActionsHtml(col.id, x.id) : '');
    detail.hidden = false;
    const url = `#${col.id}/${encodeURIComponent(id)}`;
    if (!inHistory) { history.pushState({ list: true }, '', url); inHistory = true; } else history.replaceState({ list: true }, '', url);
  }
  function hideDetail() { detail.hidden = true; }

  // 読書の記録のボタン・日付（本のタブだけ）
  let openId = null;
  function refreshDetail() {
    const x = items.find((i) => i.id === openId);
    if (!x) return;
    T.overlay?.(x);
    if (T.reorder) rankAll();
    const top = detail.querySelector('.wdetail__panel')?.scrollTop || 0;
    detailBody.innerHTML = T.detail(x) + (x.draft ? draftActionsHtml(col.id, x.id) : '');
    const pnl = detail.querySelector('.wdetail__panel'); if (pnl) pnl.scrollTop = top;
    buildFilters();
    render();
  }
  const readingJson = () => {
    const all = getReading();
    return JSON.stringify(Object.entries(all).map(([id, r]) => {
      const x = items.find((i) => i.id === id);
      const o = { id, title: x?.title || '' };
      for (const k of ['purchased', 'readStart', 'readEnd']) if (k in r) o[k] = r[k] || null;
      if (x) o.status = x.status;
      return o;
    }), null, 1);
  };
  detailBody.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-read],[data-read-clear],[data-read-copy]');
    if (!b || !openId) return;
    if (b.dataset.read) setReading(openId, { [b.dataset.read]: today() });
    else if (b.dataset.readClear) setReading(openId, { [b.dataset.readClear]: null });
    else if (b.hasAttribute('data-read-copy')) { b.textContent = (await copyText(readingJson())) ? 'コピーしました' : 'コピーできませんでした'; return; }
    refreshDetail();
  });
  detailBody.addEventListener('change', (e) => {
    const inp = e.target.closest('[data-read-date]');
    if (!inp || !openId) return;
    setReading(openId, { [inp.dataset.readDate]: inp.value || null });
    refreshDetail();
  });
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
