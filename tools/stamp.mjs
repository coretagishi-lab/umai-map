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
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log(`版番号を付けました（JS ${jsFiles.length}ファイル＋CSS）`);
