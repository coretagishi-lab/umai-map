// 公開前に実行：プログラムと見た目のファイルに「版番号（中身から作る）」を付けて、
// スマホに残った古いファイルが使われないようにする（GitHub Pages は最大10分ほど古いファイルを使い回すため）。
//   node tools/stamp.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ver = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 8);
// 図書館カードの画面（library-card.html）へのリンクにも版番号を付ける（直したらスマホでもすぐ新しい画面が開く）
{
  const lv = path.join(root, 'js/list-view.js');
  const src = fs.readFileSync(lv, 'utf8');
  const next = src.replace(/library-card\.html\?v=[0-9a-f]{8}/g, `library-card.html?v=${ver('library-card.html')}`);
  if (next !== src) fs.writeFileSync(lv, next);
}
const jsFiles = fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`);
// モジュールの読み込み先を版番号つきに置き換える表（import map）
const map = { imports: Object.fromEntries(jsFiles.map((f) => [`./${f}`, `./${f}?v=${ver(f)}`])) };
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '');
html = html.replace(/<script type="module" src="js\/app\.js[^"]*"><\/script>/,
  `<script type="importmap">${JSON.stringify(map)}</script>\n  <script type="module" src="js/app.js?v=${ver('js/app.js')}"></script>`);
html = html.replace(/href="css\/app\.css[^"]*"/, `href="css/app.css?v=${ver('css/app.css')}"`);
// スマホは入口のページ（index.html）を最大10分ほど手元に残して使い回すので、古い入口のまま古い画面が開いてしまう。
// そこで「いまの版」を version.json に書き、ページを開いたときに確かめて、古ければ最新の版に開き直す（index.html と library-card.html の頭の小さな仕掛け）
const appVer = crypto.createHash('sha1').update(JSON.stringify(map) + ver('css/app.css')).digest('hex').slice(0, 8);
const check = `<script id="umap-ver">/* 開いたページが古い版なら最新に開き直す（tools/stamp.mjs が書く） */(function(){var V='${appVer}';fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j||!j.app||j.app===V)return;var q=new URLSearchParams(location.search);if(q.get('v')===j.app)return;q.set('v',j.app);location.replace(location.pathname+'?'+q+location.hash)}).catch(function(){})})();</script>`;
html = html.replace(/\s*<script id="umap-ver">[\s\S]*?<\/script>/, '');
html = html.replace(/(<meta charset="utf-8">)/, `$1\n  ${check}`);
fs.writeFileSync(path.join(root, 'index.html'), html);
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({ app: appVer, card: ver('library-card.html') }) + '\n');
console.log(`版番号を付けました（JS ${jsFiles.length}ファイル＋CSS）：アプリ ${appVer}・図書館カード ${ver('library-card.html')}`);
