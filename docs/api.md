# シミュレータのAPI（仮）

ビューワーがバックエンドに求めるAPIです。**仮に決めたもの** なので、バックエンドの都合で変えてかまいません。
変えたときは `src/api/httpSimulatorApi.ts` と `src/types/` を合わせます。

- URLの先頭は `.env.api` の `VITE_API_BASE`（既定は画面と同じ場所の `./api`）。別のサーバーに置くなら、CORSの許可が要ります。
- 本文はJSON（UTF-8）。項目名はcamelCase。
- 時刻と時間は、シミュレーションの開始を0とした **秒**（小数可）。長さは **mm**。
- 認証はまだ決めていません。

| メソッドとURL | すること | 成功 |
|---|---|---|
| `POST /runs` | シミュレーションを開始する | 201 |
| `POST /runs/{runId}/cancel` | 中止する。終わっていれば何もしない | 204 |
| `GET /runs/{runId}/config` | 開始したときの設定 | 200 |
| `GET /runs/{runId}/map` | マップ | 200 |
| `GET /runs/{runId}/progress` | 進捗 | 200 |
| `GET /runs/{runId}/logs` | 今までのログ | 200 |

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
  "pointIds": ["101", "102", "201"],
  "pointDistances": [
    { "from": "101", "to": "102", "distanceMm": 4000 },
    { "from": "101", "to": "201", "distanceMm": 4000 }
  ],
  "equipments": [
    { "id": "入庫棚", "pointId": "201", "transferHeightMm": 800 },
    { "id": "装置1", "pointId": "102", "transferHeightMm": 1200 }
  ]
}
```

- `pointDistances`：隣どうしだけ。書いた組み合わせが通路になります。向きは区別しないので、片方だけで足ります。
- `transferHeightMm`：AGVが装置の上にいる位置から、受け渡し場所までの高さ。

## 進捗（`GET progress`）

```json
{ "state": "running", "elapsedSec": 1800, "durationSec": 3600 }
```

`state` は `running`（実行中）、`completed`（完了）、`cancelled`（中止）。画面は、実行中は1秒ごとに、進捗、ログの順に取りに来ます。
`running` 以外を返したあとは、ログを最後まで返せるようにしてください。画面はそのあと取り直しません。

## ログ（`GET logs`）

`endSec` までのログを、毎回 **最初からすべて** 返します。AGV 1台が 101 から 102 へ走った例です。

```json
{
  "endSec": 30,
  "goals": [{ "timeSec": 0, "agvId": "AGV1", "goalPointId": "102" }],
  "moves": [
    { "timeSec": 0, "agvId": "AGV1", "pointId": "101" },
    { "timeSec": 12, "agvId": "AGV1", "pointId": "102" }
  ],
  "rotations": [{ "timeSec": 4, "agvId": "AGV1" }],
  "statuses": [
    { "timeSec": 0, "agvId": "AGV1", "status": "moving" },
    { "timeSec": 12, "agvId": "AGV1", "status": "stopped" },
    { "timeSec": 15, "agvId": "AGV1", "status": "transferring" },
    { "timeSec": 28, "agvId": "AGV1", "status": "stopped" }
  ],
  "equipmentEvents": [
    { "timeSec": 0, "equipmentId": "装置1", "type": "unloadReady" },
    { "timeSec": 28, "equipmentId": "装置1", "type": "workHandedOver" }
  ]
}
```

| 種類 | いつ出すか |
|---|---|
| `goals` | 目的地が変わったとき。`null` は目的地なし |
| `moves` | 移動して、ポイントに着いたとき（通過も含む）。`pointId` は着いたポイント。**開始時の位置も、`timeSec` 0 で出す** |
| `rotations` | その場での回転が **終わった** とき |
| `statuses` | 状態が変わったとき。`moving`（動作中。回転も含む）、`stopped`（停止中）、`charging`（充電中）、`transferring`（受け渡し中） |
| `equipmentEvents` | 装置から知らせが出たとき（下の表） |

`equipmentEvents` の `type`。向きは装置から見たものです。

| `type` | いつ出すか | 画面での使い道 |
|---|---|---|
| `receiveReady` | 次のワークを投入できるようになった | 受け取り待ちの始まり |
| `unloadReady` | 加工が終わり、ワークを取り出せるようになった | 払い出し待ちの始まり |
| `workReceived` | AGVからワークを受け取った | AGVを「ワークなし」にする |
| `workHandedOver` | AGVへワークを渡した | AGVを「ワークあり」にする |

守ってほしいこと（崩れると、集計を誤ります）：

- 通ったポイントの `moves` を抜かさない。抜けると、隣り合わない移動として警告になり、通路の集計に入りません。
- どのAGVも、ワークを持たずに始まる。
- 受け渡しができたら、`workReceived` か `workHandedOver` を、AGVが `transferring` に **なったあと、終わるまで** の時刻で出す（終わりと同じ時刻でもよい）。棚も同じです。この知らせがないまま `transferring` が終わると、失敗とみなして警告し、受け渡しの回数と搬送件数に入れません。
- 渋滞で待つときは、目的地を残したまま `stopped` にする。目的地が `null` の停止は「待機」と数えます。
