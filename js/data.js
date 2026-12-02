// 店データの読み込み（起動時）。追加レイヤーの読み込みは layers.js。
import { DATA } from './config.js';
import { normalizePlace, unwrapList, flattenFeature } from './normalize.js';

const useSample = new URLSearchParams(location.search).has('sample');
const paths = useSample ? { ...DATA, ...DATA.sample } : DATA;

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-cache' }); // 更新したらすぐ反映させたいので毎回確認
  if (!res.ok) throw new Error(`${url} を読み込めませんでした（${res.status}）`);
  return res.json();
}

function normalizeAll(list, fn) {
  const out = [];
  const seen = new Set();
  list.map(flattenFeature).forEach((raw, i) => {
    const item = fn(raw, i);
    if (!item) return;
    // IDが重複していたら番号を足して区別する（データを消さない）
    let id = item.id, n = 2;
    while (seen.has(id)) id = `${item.id}-${n++}`;
    item.id = id;
    seen.add(id);
    out.push(item);
  });
  return out;
}

/** 場所データを読む。files を渡せば複数ファイルを順に読んでつなげる（例：行きたい場所リスト用の別ファイル） */
export async function loadPlaces(files) {
  const list = useSample || !files?.length ? [paths.places] : files;
  const parts = await Promise.all(list.map((f) => fetchJson(f).then(unwrapList)));
  return normalizeAll(parts.flat(), normalizePlace);
}

export const sampleMode = useSample;

export const layersIndexUrl = paths.layers;

/** サムネイルのURL（http から始まればそのまま、ファイル名なら thumbs/ から） */
export function thumbUrl(thumb) {
  if (!thumb) return '';
  if (/^(https?:)?\/\//.test(thumb) || thumb.startsWith('data/')) return thumb;
  return DATA.thumbsDir + thumb;
}
