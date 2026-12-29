# シミュレータのAPI（仮）

ビューワーがバックエンドに求めるAPIです。**仮に決めたもの** なので、バックエンドの都合で変えてかまいません。
変えたときは `src/api/httpSimulatorApi.ts` と `src/types/` を合わせます。

- URLの先頭は `.env.api` の `VITE_API_BASE`（既定は画面と同じ場所の `./api`）。別のサーバーに置くなら、CORSの許可が要ります。
- 本文はJSON（UTF-8）。項目名はcamelCase。ログだけはテキストです。
- 時刻と時間は、シミュレーションの開始を0とした **秒**（小数可）。長さは **mm**。
- 認証はまだ決めていません。

| メソッドとURL | すること | 成功 |
|---|---|---|
| `POST /runs` | シミュレーションを開始する | 201 |
| `POST /runs/{runId}/cancel` | 中止する。終わっていれば何もしない | 204 |
| `GET /runs/{runId}/config` | 開始したときの設定 | 200 |
| `GET /runs/{runId}/map` | マップ | 200 |
| `GET /runs/{runId}/progress` | 進捗 | 200 |
| `GET /runs/{runId}/logs` | 今までのログ（`.log` の中身） | 200 |

失敗したときは、4xxか5xxと次の本文を返します。`message` は画面にそのまま出ます（開始と中止の失敗だけは、画面の決まった文を出します）。

```json
{ "message": "この実行は見つかりません。" }
```

- 400：設定の値が正しくない
- 404：その `runId` がない

結果の画面は、終わったあとも同じ `runId` で開き直します。終わった実行も、しばらく残してください。

## 設定（`POST /runs` の本文、`GET config` の応答）

```json
{
  "agvCount": 5,
  "equipmentCount": 6,
  "durationMin": 60,
  "agvSpeedMmPerSec": 500,
  "hoistSpeedMmPerSec": 200,
  "transferFixedSec": 6
}
```

速度と `transferFixedSec`（受け渡しの固定時間）は、画面が標準時間を計算するのにも使います。
`POST /runs` の応答は `{ "runId": "run-1" }` です。

## マップ（`GET map`）

```json
{
  "points": [
    { "id": 101, "panelType": "normal" },
    { "id": 102, "panelType": "transfer" },
    { "id": 201, "panelType": "transfer" }
  ],
  "edges": [
    { "pointA": 101, "pointB": 102, "angleDeg": 270, "distanceMm": 4000, "direction": "aToB" },
    { "pointA": 101, "pointB": 201, "angleDeg": 0, "distanceMm": 4000, "direction": "both" }
  ],
  "loadPorts": [
    { "id": "入庫棚", "equipmentId": "入庫棚", "type": "unload", "pointId": 201, "transferHeightMm": 800 },
    { "id": "装置1", "equipmentId": "装置1", "type": "both", "pointId": 102, "transferHeightMm": 1200 }
  ]
}
```

**`points`**：ポイント。`id` は整数です。`panelType` はパネルの種類で、床の描き方が変わります。

| `panelType` | 種類 | 描き方 |
|---|---|---|
| `normal` | 通常 | 十字のライン |
| `transfer` | 受け渡し | 四角い穴 |
| `standby` | 待機 | 停止ライン |
| `specialTransfer` | 特殊消耗品の受け渡し | 丸い穴 |

**`edges`**：隣り合う2つのポイントを結ぶ通路。1本を1回だけ書きます。

- `angleDeg`：**ポイントBから見た、ポイントAの角度**（度）。マップの上（北）が0で、時計回り。Aが右なら90、下なら180、左なら270。
- `direction`：進める方向。`aToB`（AからBへの一方通行）、`bToA`（BからAへの一方通行）、`both`（双方向）。

地図のポイントの位置は、角度と距離から計算します。一周して位置が合わないなどの矛盾は、画面に警告を出します。

**`loadPorts`**：装置がワークを受け渡す場所。1つの装置に複数あることもあります。

- `equipmentId`：このロードポートを持つ装置。
- `type`：向き。装置から見たものです。`both`（ロードとアンロードの両方）、`load`（装置へ入れる専用）、`unload`（装置から取り出す専用）。ふつうは `both` が1つで、まれに `load` と `unload` が1対になります。
- `transferHeightMm`：AGVがその上にいる位置から、受け渡し場所までの高さ。

## 進捗（`GET progress`）

```json
{ "state": "running", "elapsedSec": 1800, "durationSec": 3600 }
```

`state` は `running`（実行中）、`completed`（完了）、`cancelled`（中止）。画面は、実行中は1秒ごとに、進捗、ログの順に取りに来ます。
`running` 以外を返したあとは、ログを最後まで返せるようにしてください。画面はそのあと取り直しません。

## ログ（`GET logs`）

`.log` ファイルの中身を、テキスト（`text/plain`、UTF-8）で返します。毎回 **最初の行からすべて** 返します。
**行の書式は仮のもの** です。変えたら `src/log/readers/simulatorReader.ts` を合わせます。書式の違うログ（運用のログなど）は、読み取り役を足せば解析できます（README の「ログの書式を足すとき」）。

1行に1件、「日時 種類 ID 値」を空白で区切って、時刻の順に書きます。最初に開始のログ、最後に終了のログを書きます。AGV 1台が 101 から 102 へ走った例です。

```
2026-12-28 09:00:00.000 START
2026-12-28 09:00:00.000 MOVE AGV1 101
2026-12-28 09:00:00.000 GOAL AGV1 102
2026-12-28 09:00:00.000 STATUS AGV1 moving
2026-12-28 09:00:00.000 EQUIPMENT 装置1 unloadReady
2026-12-28 09:00:04.000 ROTATE AGV1
2026-12-28 09:00:12.000 MOVE AGV1 102
2026-12-28 09:00:12.000 STATUS AGV1 stopped
2026-12-28 09:00:15.000 STATUS AGV1 transferring
2026-12-28 09:00:28.000 EQUIPMENT 装置1 workHandedOver
2026-12-28 09:00:28.000 STATUS AGV1 stopped
2026-12-28 09:01:00.000 END
```

- **開始のログ**：`日時 START`。IDと値はありません。**この行の日時を開始（0秒）とし**、そこからの差を経過時間にします。これより前の行は使いません。2つ以上あれば、最初のものを使います。なければ、最初の行を開始とみなして警告します。
- **日時**：シミュレーションの中の時刻。ミリ秒は省けます。
- **ID**：空白を入れられません。ポイントは整数です。
- 読めない行は飛ばし、その数を結果の画面で警告します。
- 同じ時刻の行は、書いた順に起きたものとして扱います。
- **終了のログ**：`日時 END`。シミュレーションが終わったとき（完了でも中止でも）、最後に書きます。**この行の日時を終わりの時刻とし**、これより後ろの行は使いません。実行中のログにはまだないので、そのときは、進捗の `elapsedSec` と最後の行のうち遅いほうを終わりとします。

| 種類 | 値 | いつ出すか |
|---|---|---|
| `GOAL` | 目的地のポイント。なければ `-` | 目的地が変わったとき |
| `MOVE` | 着いたポイント | 移動して、ポイントに着いたとき（通過も含む）。**開始時の位置も、開始の時刻で出す** |
| `ROTATE` | なし | その場での回転が **終わった** とき |
| `STATUS` | `moving`（動作中。回転も含む）、`stopped`（停止中）、`charging`（充電中）、`transferring`（受け渡し中） | 状態が変わったとき |
| `EQUIPMENT` | 下の表 | 装置から知らせが出たとき。IDは装置のID（`loadPorts` の `equipmentId`） |

`EQUIPMENT` の値。向きは装置から見たものです。 どのロードポートのことかは、値で決めます。入れる側（`receiveReady`・`workReceived`）は `load` か `both` のロードポート、取り出す側（`unloadReady`・`workHandedOver`）は `unload` か `both` のロードポートです。同じ向きのロードポートが複数ある装置は、ログからは見分けられません。

| 値 | いつ出すか | 画面での使い道 |
|---|---|---|
| `receiveReady` | 次のワークを投入できるようになった | 受け取り待ちの始まり |
| `unloadReady` | 加工が終わり、ワークを取り出せるようになった | 払い出し待ちの始まり |
| `workReceived` | AGVからワークを受け取った | AGVを「ワークなし」にする |
| `workHandedOver` | AGVへワークを渡した | AGVを「ワークあり」にする |

守ってほしいこと（崩れると、集計を誤ります）：

- 通ったポイントの `MOVE` を抜かさない。抜けると、隣り合わない移動として警告になり、通路の集計に入りません。
- どのAGVも、ワークを持たずに始まる。
- 受け渡しができたら、`workReceived` か `workHandedOver` を、AGVが `transferring` に **なったあと、終わるまで** の時刻で出す（終わりと同じ時刻でもよい）。棚も同じです。この知らせがないまま `transferring` が終わると、失敗とみなして警告し、受け渡しの回数と搬送件数に入れません。
- 渋滞で待つときは、目的地を残したまま `stopped` にする。目的地のない停止は「待機」と数えます。
