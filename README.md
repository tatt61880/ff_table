# FF表

16進数の掛け算表です。選んだマスの計算を16進数と10進数で見比べたり、答えを隠して練習したりできます。

[FF表を開く](https://tatt61880.github.io/ff_table/)

## 使い方

- Aの行とBの列が交わるマスを選ぶと、16進数の `A × B = 6E` と10進数の `10 × 11 = 110` を確認できます。
- 「16進数」「10進数」で表全体の表示を切り替えられます。「0の段を表示」で0の行と列も加えられます。
- 「暗記モード」では選んだマスをもう一度押すか、「答えを見る」を押します。表の上では矢印キーで移動し、Enterまたはスペースで答えの表示を切り替えられます。別のマスに移ると答えは再び隠れます。

ブラウザの `localStorage` が使える場合は、進数、0の段の表示、暗記モードの設定を保存します。

## 開発と確認

[index.html](index.html) をブラウザで開くと、オフラインでも使えます。
表の生成、キー操作、設定の保存は [src/main.js](src/main.js)、表の見出しの固定や印刷時のレイアウトは [css/main.css](css/main.css) で扱います。

```
npm ci
npx playwright install chromium
npm run lint
npm test
```

Linuxでブラウザの動作に必要なライブラリが不足している場合は、`npx playwright install --with-deps chromium` を使用してください。

`npm run lint` は静的検査に加えて自動修正と整形も行います。`make` はこの後に `npm test` も実行するので、初回は上記の手順でChromiumをインストールしてください。
`npm run lint:check` はファイルを書き換えずに検査します。GitHub Pages には、整形チェックとブラウザーテストを含む検査に合格したコミットだけを公開します。
[Playwrightのテスト](tests/table.test.cjs) では、全マスの計算結果、暗記モードの操作、設定の復元、狭い画面や印刷時の表示などを確認します。
プルリクエスト、タグや `main` 以外のブランチへのプッシュでは検査だけを実行します。`main` へのプッシュと手動実行では、検査に合格したコミットを公開します。
依存関係は [package.json](package.json)、CIの実行環境と手順は [ワークフロー](.github/workflows/pages-hash.yml) を参照してください。

公開版のヘッダーには、配信用のHTMLを生成した日付を日本時間で表示します。日付にマウスを合わせるかタップすると、時刻も確認できます。ローカル版は `LOCAL` と表示します。

## 作者

[Tatt（たっと） @tatt61880](https://x.com/tatt61880)

## 作者欄のロゴ

[X](https://about.x.com/ja/who-we-are/brand-toolkit)、[Bluesky](https://bsky.social/about/support/icons)、[GitHub](https://brand.github.com/foundations/logo) のロゴの権利は各社に帰属します。
