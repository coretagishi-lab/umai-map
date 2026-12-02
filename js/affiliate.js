// アフィリエイトIDの差し込み。設定は data/collections.json の affiliate.rules の1か所だけ。
// value が空のあいだは、リンクを一切変えない（本番IDはまだ設定しない）。
let rules = [];

export function setAffiliateRules(r) { rules = Array.isArray(r) ? r : []; }

export function withAffiliate(url) {
  if (!url) return url;
  let u;
  try { u = new URL(url); } catch { return url; }
  const rule = rules.find((r) => r.host && (u.hostname === r.host || u.hostname.endsWith(`.${r.host}`)));
  if (!rule || !rule.param || !rule.value) return url;
  u.searchParams.set(rule.param, rule.value);
  return u.toString();
}
