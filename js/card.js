// 下部の詳細カード（店／銭湯）
import { thumbUrl } from './data.js';
import { kindLabel } from './labels.js';
import { hoursHtml } from './hours.js';
import { withAffiliate } from './affiliate.js';
import { escapeHtml as h } from './filters.js';
import { isPaid } from './plan.js';

const LOCK = '<span class="lock" aria-hidden="true">🔒</span>';
/** 有料機能の外部リンク：無料プランではボタンを見せたままロック（押すと有料案内） */
function paidLink(cls, url, label, reason) {
  return isPaid()
    ? `<a class="${cls}" href="${h(withAffiliate(url))}" target="_blank" rel="noopener">${label}</a>`
    : `<button type="button" class="${cls} btn--locked" data-upsell="${h(reason)}">${LOCK}${label}</button>`;
}
function phoneHtml(phone, alt = []) {
  if (!phone) return '';
  const main = isPaid()
    ? `<a href="tel:${h(phone.replace(/[^\d+]/g, ''))}">${h(phone)}</a>`
    : `${h(phone)} <button type="button" class="lock-chip" data-upsell="電話番号をタップして発信できるのは有料プランです">${LOCK}発信</button>`;
  // 2つ目以降の番号は小さく併記（リンクにはしない）
  return main + (alt.length ? `<small class="info__alt">${alt.map(h).join('／')}</small>` : '');
}

/** 「項目名：値」の行（値が空なら出さない）。html=true の値はそのまま入れる */
function infoRows(rows) {
  const out = rows.filter(([, v]) => v).map(([k, v, html]) => `<div class="info__row"><span class="info__k">${k}</span><span>${html ? v : h(v)}</span></div>`);
  return out.length ? `<div class="info">${out.join('')}</div>` : '';
}

const mapsUrl = (x) => `https://www.google.com/maps/search/?api=1&query=${x.noCoords ? encodeURIComponent(x.address || x.name) : `${x.lat},${x.lng}`}`;

export function createCard(el, body, { onClose } = {}) {
  document.getElementById('card-close').addEventListener('click', () => onClose?.());

  // 下にスワイプで閉じる
  let y0 = null;
  el.addEventListener('touchstart', (e) => { if (el.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy > 0) el.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (y0 === null) return;
    const dy = e.changedTouches[0].clientY - y0;
    y0 = null;
    el.style.transform = '';
    if (dy > 80) onClose?.();
  });

  function showPlace(p) {
    const img = thumbUrl(p.thumb);
    // サムネイルはスマホ縦長の画像なので、縦長の枠で全体を見せる（左に画像、右に情報）
    body.innerHTML = `
      <div class="card__main">
        <div class="card__top">
          ${img ? `<div class="card__img"><img src="${h(img)}" alt="" decoding="async" onerror="this.parentNode.remove()"></div>` : ''}
          <div class="card__info">
            <div class="card__tags">
              <span class="tag tag--${p.category}">${h(kindLabel(p))}</span>
              ${p.area ? `<span class="tag">${h(p.area)}</span>` : ''}
              ${p.wishlist ? '<span class="tag tag--wish">行きたい場所リスト</span>' : ''}
              ${p.status === '訪問済み' ? '<span class="tag tag--done">訪問済み</span>' : ''}
            </div>
            <h2 class="card__name">${h(p.name)}</h2>
            ${p.address ? `<p class="card__addr">${h(p.address)}${p.noCoords ? '<span class="approx">（位置未登録・地図にピンなし）</span>' : p.approx ? '<span class="approx">（位置はおおよそ）</span>' : ''}</p>` : ''}
          </div>
        </div>
        ${hoursHtml(p.hours)}
        ${infoRows([['定休日', p.closedDays], ['料金目安', p.priceRange], ['電話', phoneHtml(p.phone, p.phoneAlt), true]])}
        ${p.memo ? `<p class="card__memo">${h(p.memo)}</p>` : ''}
        <div class="card__actions">
          ${p.officialUrl ? paidLink('btn', p.officialUrl, '公式サイト', '公式サイトへの直通リンクは有料プランです') : ''}
          ${p.tabelogUrl ? paidLink('btn btn--primary', p.tabelogUrl, '食べログを開く（電話・予約）', '食べログへの直通リンクは有料プランです') : ''}
          ${p.instagramUrl ? `<a class="btn" href="${h(p.instagramUrl)}" target="_blank" rel="noopener">Instagramの元投稿</a>` : ''}
          <a class="btn" href="${mapsUrl(p)}" target="_blank" rel="noopener">Googleマップで開く</a>
        </div>
        ${p.author ? `<p class="card__credit">紹介：@${h(p.author)}</p>` : ''}
      </div>`;
    open();
  }

  /** 追加レイヤー（銭湯など）の1件 */
  function showLayerItem(x) {
    const label = x.pack.types?.[x.type]?.label || x.pack.name;
    const color = x.pack.types?.[x.type]?.color || '';
    body.innerHTML = `
      <div class="card__main">
        <div class="card__tags">
          <span class="tag tag--layer" style="--c:${h(color)}">${h(label)}</span>
          ${x.area ? `<span class="tag">${h(x.area)}</span>` : ''}
        </div>
        <h2 class="card__name">${h(x.name)}</h2>
        ${x.address ? `<p class="card__addr">${h(x.address)}</p>` : ''}
        <div class="card__actions">
          <a class="btn" href="${mapsUrl(x)}" target="_blank" rel="noopener">Googleマップで開く</a>
          ${x.url ? `<a class="btn" href="${h(x.url)}" target="_blank" rel="noopener">情報元のページ</a>` : ''}
        </div>
        ${x.pack.credit ? `<p class="card__credit">出典：${h(x.pack.credit)}</p>` : ''}
      </div>`;
    open();
  }

  function open() { el.hidden = false; el.scrollTop = 0; requestAnimationFrame(() => el.classList.add('card--open')); }
  function close() { el.classList.remove('card--open'); el.hidden = true; }
  const height = () => (el.hidden ? 0 : el.getBoundingClientRect().height);

  return { showPlace, showLayerItem, close, height, isOpen: () => !el.hidden };
}
