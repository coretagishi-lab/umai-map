# データの形（ふわが更新するときはここを見る）

うまっぷは「タブ（コレクション）」ごとにデータファイルが分かれています。
**1件足すときは、そのタブのファイルの配列の最後に1件足すだけ**。コードは触りません。
足したあと `node tools/check.mjs` で点検できます。

## タブの定義（data/collections.json）

```json
{
  "collections": [
    { "id": "places", "type": "place", "name": "場所", "icon": "📍", "color": "#e5484d", "files": ["data/places.json"] },
    { "id": "wants",  "type": "want",  "name": "ほしいもの", "icon": "🛍", "color": "#3e63dd", "files": ["data/wants.json"] }
  ],
  "affiliate": { "rules": [ { "host": "amazon.co.jp", "param": "tag", "value": "" } ] }
}
```

| 項目 | 説明 |
|---|---|
| id | タブの英字名。URLにも使う（例：`#wants/商品id` でその商品を開く） |
| type | 型。今は `place`（場所）と `want`（ほしいもの）。型C〜E は Phase 2 で足す |
| name / icon / color | 下のタブバーの名前・絵文字・テーマ色 |
| files | データファイル。**複数書くと順に読んでつなげる**（例：行きたい場所リスト216件を `data/places-wishlist.json` に分けて置き、ここに足すだけで場所タブに出る） |
| affiliate.rules | 購入リンク・食べログ等に付けるアフィリエイトID。`value` を入れたときだけリンクに `?param=value` が付く（空のあいだは何もしない） |

## 全タブ共通の項目

| 項目 | 説明 |
|---|---|
| id | その項目の英数字名（タブ内で重複しない） |
| タイトル | 場所は `name`、ほしいものは `title` |
| url（元リンク） | SNSの元投稿。場所は従来どおり `instagram_url` でも可 |
| sns | 出典SNS：`instagram`／`x`／`youtube`／`tiktok`／`facebook`／`web`（省略時は元リンクから自動判定） |
| savedAt | 保存日 `YYYY-MM-DD` |
| tags | タグの配列（料理名など）。検索と「さがす」でヒットする |
| memo | メモ |
| status | ステータス（型ごとに決まった値） |

## 型B：ほしいもの（data/wants.json）

```json
{
  "id": "casio-san-100h-1b",
  "title": "CASIO サ時計 SAN-100H-1BJR",
  "url": "",
  "sns": "instagram",
  "savedAt": "",
  "tags": [],
  "memo": "",
  "status": "気になる",
  "image": "https://…（商品画像のURL。空なら頭文字の仮表示）",
  "price": "¥16,500",
  "priceJpy": 16500,
  "buyUrl": "https://…",
  "color": "ブラック",
  "use": "",
  "brand": "CASIO",
  "genre": ["物", "サウナ用品"]
}
```

| 項目 | 説明 |
|---|---|
| status | `気になる`／`保留`／`購入済み`／`見送り` |
| price | 画面に出す価格の文字（外貨もそのまま書ける：`HK$149（約¥3,100）`） |
| priceJpy | 価格帯の絞り込み用の円の数字。分からなければ `null`（「価格不明」に入る） |
| genre | **[大分類, 細分類]**。大分類は `物` か `服`。服の細分類はアイテム種別（パンツ／ジャケット／シャツ／靴／バッグ／小物）、物の細分類はジャンル名（ガジェット、サウナ用品 など） |
| brand | ブランド（服はブランドと種別の両方で絞れる） |
| color / use | 色・用途。複数は `／` で区切る（例：`ブラック／ホワイト`） |
| buyUrl | 購入リンク（アフィリエイトIDは設定から自動で付く） |

---

# 型A：場所（data/places.json）


店を増やすときは **`data/places.json` の配列の最後に1件足すだけ**。コードは触らない。
足したら `node tools/check.mjs` で点検する（件数・重複・緯度経度の逆転・サムネイルの有無）。

## 店（data/places.json）

```json
{
  "id": "C1a2B3c4D5e",
  "name": "店名",
  "lat": 35.6581,
  "lng": 139.7017,
  "category": "food",
  "kind": "飲食",
  "area": "渋谷",
  "address": "東京都渋谷区…",
  "memo": "つけ麺が本命",
  "source": "Instagram",
  "instagramUrl": "https://www.instagram.com/p/C1a2B3c4D5e/",
  "tabelogUrl": "https://tabelog.com/tokyo/…",
  "thumb": "C1a2B3c4D5e.jpg",
  "wishlist": false
}
```

| 項目 | 必須 | 説明 |
|---|---|---|
| name | ○ | 店名 |
| lat / lng | ○ | 緯度・経度（数値） |
| id | | 省略可。Instagram投稿のショートコードを推奨。URLの `#id` で直接その店を開ける |
| category | | `food`（飲食店・赤ピン）か `other`（それ以外・青ピン）。省略時は food |
| kind | | サブタイプ（飲食／スイーツ／施設／宿泊／ショップ／サウナ・スパ など）。一覧とカードに表示。絞り込みの「種類」は category の2分類 |
| area | | 絞り込みの「エリア」に出る |
| address / memo | | 詳細カードに表示 |
| source | | 絞り込みの「出典」に出る。省略時は Instagram（旧データの places-to-go は「行きたい場所リスト」と表示） |
| instagramUrl | | 「Instagramの元投稿」ボタン |
| tabelogUrl | | あるときだけ「食べログを開く（電話・予約）」ボタン |
| thumb | | `data/thumbs/` 内のファイル名（幅240pxのJPEG推奨）か画像のURL。省略時は「Instagramのショートコード.jpg」 |
| wishlist | | `true` で金色リング（行きたい場所リスト枠） |

### 場所の共通項目・追加項目

| 項目 | 説明 |
|---|---|
| status | `未訪問`（省略時）／`訪問済み`。訪問済みはカードに印、絞り込みに「ステータス」が出る |
| closedDays | 定休日（例：`日曜・祝日`） |
| priceRange | 料金目安（例：`昼¥1,000〜／夜¥5,000〜`） |
| phone | 電話（カードでタップすると発信） |
| officialUrl | 公式サイト |

### 料理タグ（tags）

動画・投稿に出てくる料理など（ふわが付ける）。検索窓で打つと、店名・住所・エリアと同じようにタグでもヒットする。画面には表示しない。

```json
"tags": ["焼肉", "ユッケ"]
```

### 営業時間（hours）

カードに「本日（金）17:30〜23:00 LO.22:30」のように**開いた日の曜日の分**が出て、タップで全曜日が開く。
曜日ごとに1行の文字で書く。書いてない曜日は「記載なし」、ない店はカードに「営業時間：未登録」と出る。

```json
"hours": {
  "月": "11:30〜14:00 / 17:30〜23:00 LO.22:30",
  "火": "定休日",
  "水": "11:30〜14:00 / 17:30〜23:00 LO.22:30",
  "木": "11:30〜14:00 / 17:30〜23:00 LO.22:30",
  "金": "17:30〜翌1:00 LO.0:30",
  "土": "12:00〜23:00 LO.22:30",
  "日": "12:00〜21:00 LO.20:30",
  "祝": "12:00〜21:00",
  "備考": "不定休あり",
  "出典": "食べログ",
  "確認日": "2026-11-20"
}
```

- 時間帯が2つ以上あるときは「 / 」で区切る。ラストオーダーは「LO.22:30」
- 休みの曜日は「定休日」（この文字が入っていると赤字で表示）
- 「祝」「備考」「出典」「確認日」は省略してよい

旧データの別名（`instagram_url`、`tabelog_url`、`subtype`、`latitude` など）も読めるが、新しく足す分は上の名前で書く。\n上の表にない項目（`author`、`geocode_confidence`、`caption_date` など）は消さずにそのまま持っておいてよい。`author` はカードに「紹介：@…」、`geocode_confidence: "low"` は「位置はおおよそ」と出る。

## 追加レイヤー＝パック（data/layers.json）

銭湯のように「ON/OFFで重ねて表示する」レイヤーは、**パック単位**で足す。コードは触らない。
今あるのは「お風呂」パック（銭湯・スーパー銭湯）の1つ。

```json
{
  "packs": [
    {
      "id": "bath",
      "name": "お風呂",
      "icon": "♨",
      "file": "data/layers/bath.json",
      "credit": "東京都浴場組合・スーパー銭湯全国検索",
      "types": {
        "sento": { "label": "銭湯", "color": "#4cc3e8" },
        "super": { "label": "スーパー銭湯", "color": "#12a594" }
      },
      "cluster": { "radius": 60, "disableAtZoom": 16 }
    }
  ]
}
```

| 項目 | 説明 |
|---|---|
| id | 英数字の短い名前（パックの識別用） |
| name / icon | 絞り込みパネルのスイッチに出る名前と絵文字 |
| file | データファイル（1ファイルで足りる規模のとき） |
| parts | 全国規模のとき。`[{ "file": "data/layers/bookstore/13.json", "bbox": [南, 西, 北, 東] }, …]` のように地域ごとに分けると、**画面にかかる地域の分だけ**読み込む |
| credit | 詳細カードの下に出す出典 |
| types | データの `type` ごとの表示名と色。クラスタ（まとまり）は最初の種類の色 |
| cluster | まとまりの細かさ（省略可） |

パックのデータ1件の形：

```json
{ "name": "○○湯", "lat": 35.71, "lng": 139.79, "type": "sento", "area": "台東区", "address": "…", "url": "情報元のURL" }
```

パックはスイッチを**初めてONにしたときに読み込む**（起動時は一覧の layers.json だけ）。

## 件数

画面の件数表示はすべてデータから自動で数える。手で書く場所はない。

---

## 型C「本」（type: book／data/books.json）

| 項目 | 内容 |
|---|---|
| id | 一意の文字列（必須） |
| title | 書名（必須） |
| author | 著者 |
| status | `読みたい`（読みたい棚）／`本棚`（読了） |
| genre | ジャンルの配列 |
| priority | 読みたい順（数字が小さいほど先） |
| price / priceKindle | 紙／Kindleの価格（表示どおりの文字） |
| rating / ratingCount | Amazon評価・レビュー件数 |
| buyUrl | 購入リンク（Amazonならアソシエイトの値を collections.json の affiliate.rules で付与。値が空なら付けない） |
| image | 表紙画像（URL または thumbs/ のファイル名）。自動取得はしない |
| url / sns / savedAt / tags / memo | 共通項目 |

## 型D「アイデア」（type: idea／data/ideas.json）

| 項目 | 内容 |
|---|---|
| id / title | 必須 |
| summary | 概要 |
| axis | `痛み止め`／`ご褒美`／`空白`（空欄は「未分類」） |
| status | `寝かせ中`／`検討中`／`着手`／`終了` |
| stockNo | ストック番号（並び順に使う） |
| url / sns / savedAt / tags / memo | 共通項目 |

## 型E「作品」（type: work／data/works.json）

| 項目 | 内容 |
|---|---|
| id / title | 必須 |
| originalTitle / year | 原題・公開年 |
| services | `{ "dmm": "見放題", "prime": "レンタル", "netflix": "なし" }` のように配信ごとの状況（`見放題`／`レンタル`／`なし`／`不明`） |
| searchTerm | 日本語の検索語（詳細の「検索する」に使う） |
| status | `見たい`／`視聴済み` |
| image | ポスター画像。自動取得はしない（有料APIのため要確認） |
| url / sns / savedAt / tags / memo | 共通項目 |

## 下書き（アプリ内の「＋」から追加したもの）

- 保存先は**その端末のブラウザの中だけ**（localStorage のキー `umap-drafts:<タブのid>`）。GitHub や Drive には書き込まない。
- id は `draft-` で始まる。一覧では「下書き」の印つきで表示され、横断検索にも出る。
- 詳細画面の「JSONをコピー」「共有する」で取り出し、ふわがデータファイルに足すと正式なデータになる（そのとき id は正式なものに付け直してよい）。取り込み後は端末側の下書きを「この下書きを消す」で消す。

---

## プランの出し分け（無料／有料／オーナー）

ログインが無いあいだは、プランは端末の中（localStorage のキー `umap-plan`）に持つ。値は `owner`（初期値）／`paid`／`free`。
「さがす」画面のいちばん下の「プラン（表示確認用）」で切り替えられる。仕組みは `js/plan.js` の1か所にまとめてあり、公開フェーズでアカウントとつなぐときは `getPlan()` の中身を差し替える。

| 機能 | 無料（free） | 有料（paid）・オーナー（owner） |
|---|---|---|
| タブ | 並び順で先頭3つまで（`FREE_TAB_LIMIT`）。4つ目以降は隠さず🔒表示、押すと有料案内。データはそのまま残り、「さがす」の結果にも🔒付きで出る | 無制限 |
| 電話番号 | 番号は文字で表示。横の「🔒発信」を押すと有料案内 | `tel:` リンクでタップ発信 |
| 食べログ・公式サイト | ボタンは見せたまま🔒、押すと有料案内 | そのまま外部リンク（`affiliate.rules` を通す。食べログのルールは追加済み・値は空） |
| 追加フォームの登録 | 1日5件まで（`FREE_DAILY_ADDS`）。日本時間の日付で数え、日付が変わると0に戻る（キー `umap-adds`）。使い切ると「＋」とフォーム送信で有料案内 | 無制限 |

- 有料案内は共通の1枚（`showUpsell()`）。決済ボタン・料金は出さず「近日公開」とだけ表示する。
- 登録数の数え方は `remainingAdds()`／`canAdd()`／`countAdd()` の3つに分けてある。将来の繰り越しバンク制はこの3つを差し替えて作る（今は未実装）。
- 要素に `data-upsell="理由"` を付けると、押したときに有料案内が出る。
