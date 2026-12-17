# Static Database

静的ファイルからデータを取得し、利用者の環境でクエリを実行する仕組みを紹介するサイトです。[定義と原則](concept.md) を編集してからビルドします。

Node.js 24 と Python 3 の環境で npm ci、npm start を順に実行し、http://127.0.0.1:8786/ を開きます。npm run build で public に静的サイトが生成されます。Web Crypto を使うため、localhost または HTTPS で配信します。

デモは選んだバージョンの架空の郵便番号 JSON 全体を読み込み、SHA-256 を照合し、Web Worker 内の sql.js で検索します。画面の B は JSON 本体のバイト数です。SQL は先頭の SELECT または WITH 文を実行し、結果を500行まで表示します。

動作確認では初期クエリが 1.0.0 で3件、1.0.1 で4件、SELECT count(*) FROM postal_codes がそれぞれ4件と5件になることを確認します。検索タブで 0010001 を入力すると両方とも2件で、町名が一つ変わります。
