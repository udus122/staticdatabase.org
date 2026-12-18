## 実装例

### ガイドの見出しと本文を検索する

サイトのビルド時に検索用のデータを作り、ページと一緒に配布すれば、専用の検索サーバーを運用せずに済みます。このデモでは、ブラウザが見出しと本文を一度読み込み、部分一致で検索します。検索語を変えても、検索 API への問い合わせは発生しません。

1. **FDL** 見出しと本文を表にまとめて公開
2. **静的サイト** ページと検索用のファイルを配信
3. **ブラウザ** FDL.js で表を読み込み、端末内で検索

```js
import { httpStore, open, readTable } from '@queria-io/fdl'

const store = httpStore(new URL('/data/ja/', location.origin).href)
const snapshot = await open(store, 'SNAPSHOT_ID')
const rows = await readTable(store, snapshot, 'main.sections')
const term = 'parquet'
console.table(rows.filter(row =>
  row.title.toLowerCase().includes(term) || row.body.toLowerCase().includes(term)
))
```

[FDL.js](https://www.npmjs.com/package/@queria-io/fdl) — このサイトと同じ配信元で、@queria-io/fdl を使える環境で実行します。

### 専用 API なしでデータカタログにプレビューを付ける

ブラウザが配布中の表を直接読むので、プレビュー用の API を運用したり、見本の CSV を更新したりする手間が省けます。利用者は取り込み前に、商品 ID の先頭にゼロが付くかなど、列名だけでは分からない値の形式を確認できます。

1. **Apache Iceberg** 配布する表のスナップショットを作成
2. **オブジェクトストレージ** メタデータと Parquet を配信
3. **Icebird** 表の一部を読み、列名と値を表示

```js
import { icebergRead } from 'icebird'

const rows = await icebergRead({
  tableUrl: 'https://data.example.com/iceberg/products',
  rowStart: 0,
  rowEnd: 10
})
console.table(rows)
```

[Icebird](https://www.npmjs.com/package/icebird) — URL は自分の Iceberg テーブルのルートに置き換えてください。

### ブラウザでログを直接分析する

Web アプリでエラー率の推移を見ながら、気になる時間帯を選んで API 別に掘り下げられます。条件を変えるたびにブラウザが同じログを再集計するので、グラフごとに集計用の API を作る必要がありません。

1. **Frozen DuckLake** ログを読み取り専用の表にまとめる
2. **HTTPS 配信** カタログと Parquet を配信
3. **DuckDB-Wasm** 選択した条件で再集計し、グラフを更新

```sql
ATTACH 'ducklake:https://data.example.com/logs.ducklake'
  AS logs (READ_ONLY);

WITH rates AS (
  SELECT endpoint,
    avg((status BETWEEN 500 AND 599)::INT)
      FILTER (WHERE phase = 'before') AS prior_rate,
    avg((status BETWEEN 500 AND 599)::INT)
      FILTER (WHERE phase = 'after') AS new_rate
  FROM logs.main.requests
  GROUP BY endpoint
)
SELECT endpoint, prior_rate, new_rate,
       100 * (new_rate - prior_rate) AS increase_pp
FROM rates
WHERE new_rate > prior_rate
ORDER BY increase_pp DESC;
```

リリース前後のエラー率を比較する例です。 [Frozen DuckLake](https://ducklake.select/2025/10/24/frozen-ducklake/) · [DuckDB-Wasm](https://perspective-dev.github.io/guide/use_cases/ducklake.html) — カタログの URL と表名を置き換えてください。データファイルは絶対 URL で参照する想定です。

### データベースを共有し、複数のアプリで再利用する

**構想中**　商品カタログを FDL でデータベースとして公開し、Queria に名前と配布先を登録します。EC サイトは商品検索に、分析チームは売上明細との結合に、同じ商品マスタを使えます。公開者はアプリごとにデータを書き出す必要がありません。

1. **FDL** 表を版ごとに自分のストレージで公開
2. **Queria** 名前から表の配布先と版を探す
3. **FDL.js** 各アプリで同じ版の表を読み込む
