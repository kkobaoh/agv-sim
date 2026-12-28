# AGVシミュレータ ビューワー

React / TypeScript / Vite / Tailwind CSS。フロントのみで、配車とシミュレーションはバックエンドが受け持ちます。
バックエンドができるまでは、モックで動かします。

```
npm install
npm run dev              # 開発用サーバ（ブラウザの中のモックで動く）
npm run dev:api          # 開発用サーバ（HTTPのAPIにつなぐ。仮サーバーが /api で答える）
npm test                 # 単体テスト
npm run storybook        # 部品の一覧（http://localhost:6006）
npm run build            # dist/ に出力。中身をIISに置けば動く（モック）
npm run build:api        # dist/ に出力（HTTPのAPIにつなぐ。つなぎ先は .env.api）
```

## 結果ファイル

結果画面の「結果をダウンロード」で、設定・マップ・進捗・`.log` の中身を1つのJSONファイルに保存する。「結果ファイルを開く」で選ぶと、APIなしで同じ結果画面を出す。解析の結果は入れず、開くたびにログから計算し直す。

## 構成

- `src/log/` `.log` ファイルの読み取り。日時を、開始からの経過時間に直す。書式は仮のもの
- `src/analysis/` ログの解析。Reactに依存しない純粋関数
- `src/map/` ヒートマップ。`buildFloor.ts` が床の形、`heatPlaces.ts` が色と値を計算し、`layers/` は描くだけ。色と比率は FlowHub のマップに合わせる
- `src/resultFile/` 結果ファイルの書き出しと読み取り。外から来たファイルは形を確かめてから使う
- `src/api/` `SimulatorApi` がAPIの取り決め。`VITE_API_BASE` があればHTTP、なければモックを使う
- `dev/stubApi.ts` HTTPのAPIの仮サーバー。通信の仕様は [docs/api.md](docs/api.md)
- `src/pages/` 画面。HTMLごとに1つ（画面の切り替えはWebサーバに任せる）

## 解析の流れ

```
.log → ログ（parseLogFile）→ タイムライン（buildTimeline）→ 集計（〜Stats）→ 全体のまとめ（summarize）
```

- タイムラインは、ログから読み取った「起きたこと」（区間、通過、受け渡し、目的地の変更、装置の呼び出しなど）
- 集計（AGV・通路・ポイント・装置）は、タイムラインとマップだけを読む。元のログは読まない
- 警告は `warnings.ts` がタイムラインから作る
- 画面は計算をせず、`analyzeLogs` の結果を表示するだけ

## 解析のルール

- 停止中 + 目的地なし = 待機
- 停止中 + 目的地に未到着 = 渋滞（次に着いたポイントまでの通路に集計。着かないままなら、止まっているポイントに集計）
- 停止中 + 目的地に到着済み = 装置の許可待ち
- ポイントに到達してから「回転した」までの動作中 = 旋回
- ワークの有無は、受け渡し中に装置が出した「渡した」「受け取った」で決める（最初は「なし」）。どちらもないまま終わったら失敗とみなし、有無を変えず、回数にも入れずに警告する
- 遅れ = 移動の実績（旋回を除く） − 距離 ÷ 走行速度
- 受け渡しの標準時間 = 高さ × 2 ÷ 昇降速度 + 固定時間

## 実際のマップに替えるとき

1. [docs/api.md](docs/api.md) のAPIをバックエンドに作り、`.env.api` の `VITE_API_BASE` をそのURLにする
2. マップの角度と距離に矛盾がないか、結果画面の地図の警告で確かめる
3. 台数の上限（`src/pages/setup/validateConfig.ts`）を見直す
