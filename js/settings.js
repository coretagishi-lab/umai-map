// 設定画面：タブの並び替え・表示／非表示・（無料プランで）有効にするタブ、プラン切替（表示確認用）
import { escapeHtml as h } from './filters.js';
import { PLANS, getPlan, setPlan, FREE_TAB_LIMIT } from './plan.js';
import { loadPrefs, savePrefs, arrange, activeIds } from './tab-prefs.js';

export function openSettings(cols) {
  const box = document.getElementById('settings');
  const prefs = loadPrefs();
  let order = arrange(cols, prefs).map((c) => c.id);
  const hidden = new Set(prefs.hidden);
  const active = new Set(activeIds(cols, prefs));
  let plan = getPlan();
  const byId = Object.fromEntries(cols.map((c) => [c.id, c]));

  const render = () => {
    const free = plan === 'free';
    box.innerHTML = `
      <div class="addform__panel settings__panel">
        <div class="addform__head">
          <h2>⚙ 設定</h2>
          <button type="button" class="card__close addform__x" data-act="close" aria-label="閉じる">×</button>
        </div>
        <div class="form">
          <h3 class="settings__h">タブ</h3>
          <p class="form__note">▲▼で並び順を変えられます。「表示」を外したタブは下のタブバーから消えます（データは消えません）。${free ? `<br>無料プランでは<b>使うタブを${FREE_TAB_LIMIT}つ</b>選べます。選ばなかったタブは🔒付きで残ります。` : ''}</p>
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
          <h3 class="settings__h">プラン（表示確認用）</h3>
          <label class="form__row"><select data-act="plan">${Object.entries(PLANS).map(([k, l]) => `<option value="${k}" ${k === plan ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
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
    if (act === 'up' && i > 0) [order[i - 1], order[i]] = [order[i], order[i - 1]];
    else if (act === 'down' && i < order.length - 1) [order[i + 1], order[i]] = [order[i], order[i + 1]];
    else if (act === 'save') {
      if (hidden.size >= order.length) hidden.delete(order[0]); // 全部非表示にはしない
      savePrefs({ order, hidden: [...hidden], active: [...active] });
      setPlan(plan);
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
    if (act === 'plan') plan = e.target.value;
    render();
  };
  function close() {
    box.hidden = true;
    box.innerHTML = '';
    box.removeEventListener('click', onClick);
    box.removeEventListener('change', onChange);
  }
  box.addEventListener('click', onClick);
  box.addEventListener('change', onChange);
  render();
  box.hidden = false;
}

