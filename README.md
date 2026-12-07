# 脳トレPWA（確認用）

冷凍食品・チルド食品の販促用、脳トレ系PWA（Vite + React + TypeScript）。アプリの名前は仮の「タイトル」にしてある。

本当の名前と、名前に合わせた言葉は `src/brand.private.json` に書く（Gitには入れない）。`BRAND=private npm run build` でその名前になる。項目は `src/brand.json` と同じ。

アイコンは `public/icon.svg`。直したら `python3 scripts/make-icons.py` でPNGを作り直す。

## 動かす

```
npm install
npm run dev        # 開発
npm run build      # PWA版（dist/）。HTTPSで公開するとホーム画面に追加・オフラインが使える
SINGLE=1 npx vite build --outDir dist-single   # 確認用の1ファイル版（PWAの機能は入らない）
```

## 商品を差し替える

商品まわりの設定は `src/catalog/` にまとめてある。

- `sample.ts` … 仮の商品（公開版・ふつうのビルドで使う）
- `private.ts` … 本物の商品（公開しない。`.gitignore` 済み）。`BRAND=private` でビルドしたときだけ使われる。画像は `src/assets/private/`（これも `.gitignore` 済み）

どちらも同じ形（`src/data/types.ts` の `Catalog`）で書く。

1. `products` に商品を書く。
   - `id` は半角英数字。画像のファイル名にも使う。
   - `name` は正式な商品名。長いときは `shortName` に脳トレ用の短い呼び名を書く（並べ替えは6文字以下が目安）。
   - `rangeSec` はレンジの温め時間（秒）。書いた商品だけ「レンジ時間の計算」に出る。
   - `buyUrl` を書くと、商品詳細の「買えるお店を見る」がリンクになる。
   - `isNew: true` の商品は NEW の印が付き、購入スタンプが2個になる。
2. 同じファイルの残りを合わせる：`genres`（図鑑のジャンル）、`banner`（ホームのおすすめ）、`featuredByMonth`（図鑑の月替わり特集）、`bento`（お弁当の具材記憶）、`lookalike`（仲間はずれ探しの似た商品）、`shelves`（買い物リスト暗記の棚）、`valueKinds`（損得勘定）、`images`・`icons`（商品画像）。
3. 画像
   - `images`：パッケージ画像。商品詳細（図鑑で商品を開いたとき）に出る。
   - `icons`：小さく出すときの絵。脳トレ・図鑑の一覧・バナー・クーポンに出る。袋の写真は小さいと見分けにくいので、中身の写真を正方形に切り抜いたものがおすすめ。角が丸くなり、ジャンルの色の枠がつく（色は `src/data/products.ts` の `GENRE_COLOR`）。
   - どちらにも書かない場合：パッケージ画像は `src/assets/products/<id>.png`、小さい絵は `src/assets/icons/<id>.svg` に置く（png・webp も可）。どちらもなければ `src/components/PIcon.tsx` の絵（なければ絵文字）。
   - 呼び名（`shortName`）は「大袋」などをつけず、中身の名前にする。同じ呼び名の商品は、買い物リスト暗記の売り場には1つだけ出る。
4. `src/data/config.ts` の `ODDONE_LATE`：商品の絵の色を変えられないときは `'flip'` にする（仲間はずれ探しの後半が「さかさま」になる）。
5. 新しい漢字を足したら `npm run fonts` でフォントを作り直す（Python と `pip install fonttools brotli` が必要）。

各脳トレには最低限必要な商品数がある（`src/data/games.ts` の `minProducts`）。レンジで温める商品は4品以上、呼び名が6文字以下の商品は5品以上を用意する。使える商品がないクーポン（チルドの商品がないときのチルド用など）は、交換の一覧に出ない。

## 文章を直す

アプリに出てくる文章は、表にまとめて直せる。

1. `node scripts/texts.mjs extract texts.json` で、文章の一覧（場所・今の文章・前後の文・管理キー）を作る。表計算のシートにして、「直した文章」の列に書きこむ。
2. 直した行を `[{ "key": 管理キー, "before": 今の文章, "after": 直した文章 }]` の形のJSONにして、`node scripts/texts.mjs apply edits.json` でソースに書きもどす。結果（反映した行・反映できなかった行と理由）が出る。
3. ビルドして確かめる。

- 数字や名前が入るところは〔1〕〔2〕…の目印になっている。直した文章にも1回ずつ残す。
- `{ } < >` は画面の文章（JSX）には使えない。
- ジャンル名・種類・カテゴリ名など、プログラムの中で目印に使っている言葉と、読み上げ用の文章（aria-label・alt）は対象外。
- 管理キーは「ファイル#そのファイルの中で何番目の文章か」。ほかの変更で順番がずれても、同じ文章が1つだけなら見つけて直す。

## よく触るファイル

| やりたいこと | ファイル |
| --- | --- |
| 商品・バナー・特集・棚・損得勘定の商品 | `src/catalog/`（型は `src/data/types.ts`） |
| 脳トレの設定・登場商品・届く順番 | `src/data/games.ts` |
| 脳トレの難しさ（レベルごとの量・時間・選択肢）と速さの基準 | `src/data/levels.ts` |
| 報酬の数値、くじ、クーポン、交換チケットのシーズンと期限、★、点数の割合 | `src/data/config.ts` |
| 報酬のルールとデータの保存 | `src/store.ts` |
| 新しい脳トレ | `src/games/` に作り、`src/games/index.ts` と `src/data/games.ts` に登録 |

## 公開する（GitHub Pages）

1. GitHub に空のリポジトリを作り、このフォルダを `main` に push する。
2. リポジトリの Settings → Pages → Source を「GitHub Actions」にする。
3. 数分後に `https://<ユーザー名>.github.io/<リポジトリ名>/` で開ける。

GitHub Pages のサイトは誰でも開ける。無料プランではリポジトリも公開になる。確認用の間は `index.html` に検索よけ（noindex）を入れてある。
