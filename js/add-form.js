// アプリ内追加フォーム。型ごとの入力項目は FIELDS に書く。
// 保存先はこの端末の中（下書き）だけ。保存後にJSONをコピー／共有して、ふわに渡すと正式なデータになる。
import { escapeHtml as h } from './filters.js';
import { addDraft, draftJson, copyText, shareText } from './drafts.js';
import { snsOf } from './normalize.js';
import { canAdd, countAdd, remainingAdds, showUpsell, FREE_DAILY_ADDS } from './plan.js';
import { classify, prefillFor } from './classify.js';

// [項目名, ラベル, 入力の種類, 選択肢など]
//   text / url / number / textarea / select / tags（読点区切り→配列） / genre2（大分類＋細分類）
const COMMON_TAIL = [
  ['url', '元の投稿のURL', 'url'],
  ['tags', 'タグ（、で区切る）', 'tags'],
  ['memo', 'メモ', 'textarea'],
];
export const FIELDS = {
  place: [
    ['name', '店名・場所の名前', 'text', { required: true }],
    ['address', '住所', 'text'],
    ['category', '種類', 'select', { options: [['food', '飲食店'], ['other', 'その他']] }],
    ['area', 'エリア', 'text'],
    ['status', 'ステータス', 'select', { options: ['未訪問', '訪問済み'] }],
    ['lat', '緯度（分かれば）', 'number', { step: 'any' }],
    ['lng', '経度（分かれば）', 'number', { step: 'any' }],
    ['instagram_url', '元の投稿のURL（Instagramなど）', 'url'],
    ['tabelogUrl', '食べログのURL', 'url'],
    ['tags', 'タグ・料理名（、で区切る）', 'tags'],
    ['memo', 'メモ', 'textarea'],
  ],
  want: [
    ['title', '名前', 'text', { required: true }],
    ['genre', '大分類・細分類', 'genre2'],
    ['brand', 'ブランド', 'text'],
    ['price', '価格（表示どおり）', 'text', { placeholder: '¥16,500' }],
    ['priceJpy', '価格（円の数字）', 'number'],
    ['color', '色', 'text'],
    ['use', '用途', 'text'],
    ['buyUrl', '購入リンク', 'url'],
    ['image', '画像のURL', 'url'],
    ['status', 'ステータス', 'select', { options: ['気になる', '保留', '購入済み', '見送り'] }],
    ...COMMON_TAIL,
  ],
  book: [
    ['title', '書名', 'text', { required: true }],
    ['author', '著者', 'text'],
    ['status', '棚', 'select', { options: [['読みたい', '読みたい棚'], ['本棚', '本棚（読了）']] }],
    ['genre', 'ジャンル（、で区切る）', 'tags'],
    ['priority', '読みたい順（小さいほど先）', 'number'],
    ['price', '紙の価格', 'text'],
    ['priceKindle', 'Kindle価格', 'text'],
    ['rating', 'Amazon評価（例 4.3）', 'number', { step: '0.1' }],
    ['ratingCount', 'レビュー件数', 'number'],
    ['buyUrl', '購入リンク', 'url'],
    ['image', '表紙画像のURL', 'url'],
    ...COMMON_TAIL,
  ],
  idea: [
    ['title', 'アイデア名', 'text', { required: true }],
    ['summary', '概要', 'textarea'],
    ['axis', '軸', 'select', { options: [['', '未分類'], '痛み止め', 'ご褒美', '空白'] }],
    ['status', 'ステータス', 'select', { options: ['寝かせ中', '検討中', '着手', '終了'] }],
    ['stockNo', 'ストック番号', 'number'],
    ...COMMON_TAIL,
  ],
  work: [
    ['title', '作品名', 'text', { required: true }],
    ['originalTitle', '原題', 'text'],
    ['year', '公開年', 'number'],
    ['searchTerm', '日本語の検索語', 'text'],
    ['services.dmm', 'DMM TV', 'select', { options: [['', '—'], '見放題', 'レンタル', 'なし', '不明'] }],
    ['services.prime', 'Prime Video', 'select', { options: [['', '—'], '見放題', 'レンタル', 'なし', '不明'] }],
    ['services.netflix', 'Netflix', 'select', { options: [['', '—'], '見放題', 'レンタル', 'なし', '不明'] }],
    ['status', 'ステータス', 'select', { options: ['見たい', '視聴済み'] }],
    ['image', 'ポスター画像のURL', 'url'],
    ...COMMON_TAIL,
  ],
};

const opt = (o) => (Array.isArray(o) ? o : [o, o]);

function fieldHtml([key, label, kind, o = {}]) {
  const id = `f-${key.replace('.', '-')}`;
  const req = o.required ? ' required' : '';
  let input;
  if (kind === 'textarea') input = `<textarea id="${id}" name="${key}" rows="3"></textarea>`;
  else if (kind === 'select') input = `<select id="${id}" name="${key}">${o.options.map((x) => { const [v, l] = opt(x); return `<option value="${h(v)}">${h(l)}</option>`; }).join('')}</select>`;
  else if (kind === 'genre2') input = `<span class="form__pair"><select name="genre.0" aria-label="大分類"><option>物</option><option>服</option></select><input name="genre.1" placeholder="例：ガジェット／ジャケット" aria-label="細分類"></span>`;
  else input = `<input id="${id}" name="${key}" type="${kind === 'number' ? 'number' : kind === 'url' ? 'url' : 'text'}"${o.step ? ` step="${o.step}"` : ''}${o.placeholder ? ` placeholder="${h(o.placeholder)}"` : ''}${kind === 'number' ? ' inputmode="decimal"' : ''}${req}>`;
  return `<label class="form__row" for="${id}"><span class="form__label">${h(label)}${o.required ? '<b>必須</b>' : ''}</span>${input}</label>`;
}

/** フォームの中身を、データファイルにそのまま足せる形のオブジェクトにする */
function collect(form, type) {
  const out = { id: `draft-${Date.now().toString(36)}` };
  for (const [key, , kind] of FIELDS[type]) {
    if (kind === 'genre2') {
      const a = form.elements['genre.0'].value.trim();
      const b = form.elements['genre.1'].value.trim();
      out.genre = [a, b].filter(Boolean);
      continue;
    }
    const v = form.elements[key]?.value?.trim() ?? '';
    let val = v;
    if (kind === 'number') val = v === '' ? null : Number(v);
    if (kind === 'tags') val = v ? v.split(/[、,，]+/).map((s) => s.trim()).filter(Boolean) : [];
    if (key.includes('.')) {
      const [a, b] = key.split('.');
      out[a] = out[a] || {};
      out[a][b] = val;
    } else out[key] = val;
  }
  const link = out.url || out.instagram_url || '';
  out.sns = snsOf(link);
  out.savedAt = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
  if (type === 'place' && out.instagram_url === '') delete out.instagram_url;
  if (type === 'place' && out.tabelogUrl === '') delete out.tabelogUrl;
  if (type === 'place') { out.source = 'アプリで追加'; }
  return out;
}

/**
 * 追加フォームを開く。
 * opts.pasted：貼り付けた文字（あれば一番上の欄に入り、そこから振り分ける）
 * opts.cols：振り分け先の候補（全タブ）。opts.canUse(id)：そのタブに入れてよいか（無料プラン）
 */
export function openAddForm(col, opts = {}) {
  const { onSaved, cols = [col], pasted = '', reason = '', prefill = {}, canUse = () => true } = opts;
  const fields = FIELDS[col.type];
  if (!fields) return;
  const box = document.getElementById('addform');
  const targets = cols.filter((c) => FIELDS[c.type]);
  box.style.setProperty('--theme-local', col.color);
  box.innerHTML = `
    <div class="addform__panel" style="--theme:${h(col.color)}">
      <div class="addform__head">
        <h2>${h(col.icon || '')} ${h(col.name)}に追加</h2>
        <button type="button" class="card__close addform__x" aria-label="閉じる">×</button>
      </div>
      <form class="form" novalidate>
        <div class="paste">
          <textarea class="paste__in" rows="2" placeholder="リンクや文章をここに貼り付けると、自動でタブを振り分けます">${h(pasted)}</textarea>
          ${reason ? `<p class="paste__why">${h(reason.replace('{tab}', col.name))}</p>` : ''}
        </div>
        <div class="paste__to" role="radiogroup" aria-label="入れるタブ">
          ${targets.map((c) => `<button type="button" class="chip${c.id === col.id ? ' is-on' : ''}" data-to="${h(c.id)}" aria-checked="${c.id === col.id}" role="radio">${h(c.icon || '')}${h(c.name)}${canUse(c.id) ? '' : '🔒'}</button>`).join('')}
        </div>
        ${Number.isFinite(remainingAdds()) ? `<p class="form__quota">無料プラン：今日あと${remainingAdds()}件登録できます（1日${FREE_DAILY_ADDS}件まで）</p>` : ''}
        ${fields.map(fieldHtml).join('')}
        <p class="form__note">この端末の中に「下書き」として保存します。保存後に出るJSONをふわに渡すと、正式なデータになります。</p>
        <div class="card__actions"><button type="submit" class="btn btn--theme">下書きに保存</button></div>
      </form>
    </div>`;
  box.hidden = false;
  const form = box.querySelector('form');
  const close = () => { box.hidden = true; box.innerHTML = ''; };
  box.querySelector('.addform__x').addEventListener('click', close);
  box.onclick = (e) => { if (e.target === box) close(); };

  // 分かった項目を埋める
  for (const [k, v] of Object.entries(prefill)) {
    const el = form.elements[k];
    if (el && v != null && v !== '') el.value = v;
  }

  // 入れるタブを手で変える
  const reopen = (to, text, why) => {
    const c = targets.find((x) => x.id === to);
    if (!c) return;
    const r = text.trim() ? classify(text, c.type) : null;
    let pre = {};
    if (r?.url) { try { pre = prefillFor(c.type, r.url); } catch { /* 形がおかしいURLは入れない */ } }
    else if (r) pre = r.prefill;
    openAddForm(c, { ...opts, pasted: text, reason: why, prefill: pre });
  };
  form.querySelector('.paste__to').addEventListener('click', (e) => {
    const b = e.target.closest('[data-to]');
    if (b && b.dataset.to !== col.id) reopen(b.dataset.to, form.querySelector('.paste__in').value, '');
  });
  // 貼り付け欄が変わったら振り分け直す
  const pasteIn = form.querySelector('.paste__in');
  let pt;
  pasteIn.addEventListener('input', () => {
    clearTimeout(pt);
    pt = setTimeout(() => {
      const text = pasteIn.value;
      const r = classify(text, col.type);
      if (!r) return;
      const to = targets.find((c) => c.type === r.type) || col;
      openAddForm(to, { ...opts, pasted: text, reason: r.reason, prefill: r.prefill });
      document.querySelector('#addform .paste__in')?.focus();
    }, 500);
  });
  if (!pasted) pasteIn.focus();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const firstReq = form.querySelector('[required]');
    if (firstReq && !firstReq.value.trim()) { firstReq.focus(); firstReq.classList.add('is-error'); return; }
    if (!canAdd()) { showUpsell(`無料プランの登録は1日${FREE_DAILY_ADDS}件までです。今日の分は使い切りました（明日また登録できます）`); return; }
    if (!canUse(col.id)) { showUpsell(`無料プランでは「${col.name}」タブは使えません（設定で使うタブを選べます）`); return; }
    const obj = collect(form, col.type);
    if (!addDraft(col.id, obj)) { alert('この端末に保存できませんでした（プライベートブラウズなどでは保存できません）'); return; }
    countAdd();
    const json = draftJson(obj);
    form.innerHTML = `
      <p class="form__done">下書きに保存しました。</p>
      <p class="form__note">下のJSONをふわに渡すと、正式なデータに取り込まれます。</p>
      <pre class="form__json">${h(json)}</pre>
      <div class="card__actions">
        <button type="button" class="btn btn--theme" data-act="copy">JSONをコピー</button>
        <button type="button" class="btn" data-act="share">共有する</button>
        <button type="button" class="btn" data-act="view">一覧で見る</button>
      </div>`;
    form.addEventListener('click', async (ev) => {
      const act = ev.target.closest('[data-act]')?.dataset.act;
      if (act === 'copy') ev.target.textContent = (await copyText(json)) ? 'コピーしました' : 'コピーできませんでした';
      if (act === 'share') await shareText(`${col.name}の追加：${obj.title || obj.name}`, json);
      if (act === 'view') { close(); onSaved?.(obj, col); }
    });
  });
}
