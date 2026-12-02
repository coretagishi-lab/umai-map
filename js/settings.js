// 下のタブバーの「＋」で開くメニュー。
//   タブの追加・並べ替え／全部のタブから検索／（下の方に）ログイン・アカウント、設定
// 「タブの追加」は、非表示にしているタブを表示に戻すこと（新しい種類のタブはデータ側で足す）。
import { escapeHtml as h } from './filters.js';
import { PLANS, getPlan, setPlan, FREE_TAB_LIMIT } from './plan.js';
import { loadPrefs, savePrefs, arrange, activeIds } from './tab-prefs.js';

export function openMenu(cols, { openSearch } = {}) {
  const box = document.getElementById('settings');
  const hiddenCount = loadPrefs().hidden.filter((id) => cols.some((c) => c.id === id)).length;
  box.innerHTML = `
    <div class="addform__panel settings__panel">
      <div class="addform__head">
        <h2>メニュー</h2>
        <button type="button" class="card__close addform__x" data-m="close" aria-label="閉じる">×</button>
      </div>
      <div class="menu">
        <button type="button" class="menu__item" data-m="tabs"><span aria-hidden="true">🗂</span><b>タブの追加・並べ替え</b><small>${hiddenCount ? `非表示のタブ ${hiddenCount}つ` : '並び順・表示するタブ'}</small></button>
        <button type="button" class="menu__item" data-m="search"><span aria-hidden="true">🔍</span><b>全部のタブから検索</b><small>店名・料理・ブランド・メモなど</small></button>
        <div class="menu__gap"></div>
        <button type="button" class="menu__item menu__item--sub" data-m="account"><span aria-hidden="true">👤</span><b>ログイン・アカウント</b><small>準備中</small></button>
        <button type="button" class="menu__item menu__item--sub" data-m="app"><span aria-hidden="true">⚙</span><b>設定</b><small>プラン（表示確認用）</small></button>
      </div>
    </div>`;
  box.hidden = false;
  box.onchange = null;
  box.onclick = (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (e.target === box || m === 'close') { box.hidden = true; box.innerHTML = ''; return; }
    if (m === 'tabs') openSettings(cols);
    if (m === 'search') { box.hidden = true; box.innerHTML = ''; openSearch?.(); }
    if (m === 'account') openAccount(cols);
    if (m === 'app') openAppSettings(cols);
  };
}

function subHead(title) {
  return `<div class="addform__head">
      <button type="button" class="link-btn" data-act="back">‹ メニュー</button>
      <h2>${title}</h2>
      <button type="button" class="card__close addform__x" data-act="close" aria-label="閉じる">×</button>
    </div>`;
}

// ログイン・アカウント（ログインの仕組みはまだ無いので、置き場だけ）
function openAccount(cols) {
  const box = document.getElementById('settings');
  box.innerHTML = `<div class="addform__panel settings__panel">${subHead('ログイン・アカウント')}
    <div class="form">
      <p class="form__note">ログインとアカウントは準備中です。今はこの端末の中だけにデータ（下書き・設定）を保存しています。</p>
      <div class="card__actions"><button type="button" class="btn" disabled>ログイン（準備中）</button></div>
    </div></div>`;
  box.onchange = null;
  box.onclick = (e) => backOrClose(e, cols);
}

// 設定（今はプランの切替だけ）
function openAppSettings(cols) {
  const box = document.getElementById('settings');
  let plan = getPlan();
  box.innerHTML = `<div class="addform__panel settings__panel">${subHead('設定')}
    <div class="form">
      <h3 class="settings__h">プラン（表示確認用）</h3>
      <label class="form__row"><select data-act="plan">${Object.entries(PLANS).map(([k, l]) => `<option value="${k}" ${k === plan ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="card__actions"><button type="button" class="btn btn--theme" data-act="save">保存して閉じる</button></div>
    </div></div>`;
  box.onchange = (e) => { if (e.target.dataset.act === 'plan') plan = e.target.value; };
  box.onclick = (e) => {
    if (e.target.closest('[data-act="save"]')) { setPlan(plan); location.reload(); return; }
    backOrClose(e, cols);
  };
}

function backOrClose(e, cols) {
  const box = document.getElementById('settings');
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (e.target === box || act === 'close') { box.hidden = true; box.innerHTML = ''; }
  if (act === 'back') openMenu(cols, menuOpts);
}
let menuOpts = {};
export function setMenuOptions(o) { menuOpts = o; }

export function openSettings(cols) {
  const box = document.getElementById('settings');
  const prefs = loadPrefs();
  let order = arrange(cols, prefs).map((c) => c.id);
  const hidden = new Set(prefs.hidden);
  const active = new Set(activeIds(cols, prefs));
  const plan = getPlan();
  const byId = Object.fromEntries(cols.map((c) => [c.id, c]));

  const render = () => {
    const free = plan === 'free';
    box.innerHTML = `
      <div class="addform__panel settings__panel">
        ${subHead('タブの追加・並べ替え')}
        <div class="form">
          <p class="form__note">「表示」にチェックを入れるとタブバーに追加されます。外すとタブバーから消えます（データは消えません）。▲▼で並び順を変えられます。${free ? `<br>無料プランでは<b>使うタブを${FREE_TAB_LIMIT}つ</b>選べます。選ばなかったタブは🔒付きで残ります。` : ''}</p>
          <ul class="settings__tabs">
            ${order.map((id, i) => {
              const c = byId[id];
              const on = active.has(id);
              const full = (active.size >= FREE_TAB_LIMIT && !on) || hidden.has(id); // 非表示のタブは「使う」に選べない
              return `<li class="settings__tab${hidden.has(id) ? ' is-hidden' : ''}">
                <span class="settings__move">
                  <button type="button" data-act="up" data-id="${h(id)}" ${i === 0 ? 'disabled' : ''} aria-label="上へ">▲</button>
                  <button type="button" data-act="down" data-id="${h(id)}" ${i === order.length - 1 ? 'disabled' : ''} aria-label="下へ">▼</button>
                </span>
                <span class="settings__name">${h(c.icon || '')} ${h(c.name)}</span>
                ${free ? `<label class="settings__chk"><input type="checkbox" data-act="active" data-id="${h(id)}" ${on ? 'checked' : ''} ${full ? 'disabled' : ''}>使う</label>` : ''}
                <label class="settings__chk"><input type="checkbox" data-act="show" data-id="${h(id)}" ${hidden.has(id) ? '' : 'checked'}>表示</label>
              </li>`;
            }).join('')}
          </ul>
          ${free ? `<p class="form__quota">使うタブ：${active.size}／${FREE_TAB_LIMIT}</p>` : ''}
          <div class="card__actions"><button type="button" class="btn btn--theme" data-act="save">保存して閉じる</button></div>
        </div>
      </div>`;
  };

  const onClick = (e) => {
    const el = e.target.closest('[data-act]');
    if (e.target === box) return close();
    if (!el) return;
    const { act, id } = el.dataset;
    const i = order.indexOf(id);
    if (act === 'close') return close();
    if (act === 'back') return openMenu(cols, menuOpts);
    if (act === 'up' && i > 0) [order[i - 1], order[i]] = [order[i], order[i - 1]];
    else if (act === 'down' && i < order.length - 1) [order[i + 1], order[i]] = [order[i], order[i + 1]];
    else if (act === 'save') {
      if (hidden.size >= order.length) hidden.delete(order[0]); // 全部非表示にはしない
      savePrefs({ order, hidden: [...hidden], active: [...active] });
      location.reload();
      return;
    } else return;
    render();
  };
  const onChange = (e) => {
    const { act, id } = e.target.dataset;
    if (act === 'show') {
      if (e.target.checked) hidden.delete(id);
      else { hidden.add(id); active.delete(id); } // 非表示にしたら「使う」も外して枠を空ける
    }
    if (act === 'active') {
      if (e.target.checked && active.size < FREE_TAB_LIMIT && !hidden.has(id)) active.add(id);
      else active.delete(id);
    }
    render();
  };
  function close() {
    box.hidden = true;
    box.innerHTML = '';
  }
  box.onclick = onClick;
  box.onchange = onChange;
  render();
  box.hidden = false;
}

