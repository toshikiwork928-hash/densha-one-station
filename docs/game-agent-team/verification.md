# ゲーム開発チームの導入記録

対象は [densha-one-station の基準版](https://github.com/toshikiwork928-hash/densha-one-station/commit/4d907e0d573c175961d5ee50768c42bfe056be7e) から分けた `docs/game-agent-team`。変更範囲は8役の定義、対応するスキル、[起動と引き継ぎ](README.md)、この検査と [AGENTS.md](../../AGENTS.md) の案内1行。ゲームの仕様、コード、素材、依存関係、Pages設定は維持する。

## 設計判断

| 判断点 | 採用案 | 実際に比較した他案 | 採用理由・取捨選択 | 根拠・不確かさ |
|---|---|---|---|---|
| 呼び出し方 | プロジェクトのTOMLと役割別スキルを対応付ける | 手順書だけを新規チャットに渡す | 対応CLIで役割を名前で選べる。ファイル指定でも同じ手順を読める | [公式の役割仕様](https://learn.chatgpt.com/docs/agent-configuration/subagents)。クライアントと信頼状態に依存する |
| 共通手順 | 既存の設計・回帰表と train-sim-look を参照する | 各役のTOMLに全手順を複製する | 正本を一か所に保ち、必要な担当の手順だけを開く | [開発資料](../engineering/README.md) と[既存スキル](../../.agents/skills/train-sim-look/SKILL.md) |
| 造形の分担 | 景観と車両を分け、描画担当に実行時の契約を渡す | 両方を同じGLB読込手順で扱う | 景観は浜寺の通常・軽量GLBを共用できる。車両は編成ごとに扉や行先が動く | [浜寺の読込](../../src/world/field/hamadera.ts)と[車両の生成](../../src/world/train-models.ts)を確認 |
| UIと運行 | 操作・表示と運行の状態決定を分ける | 表示側でも時刻や判定を計算する | イベントの正本を共有し、操作経路による食い違いを避ける | [既存の通知型](../../src/core/events.ts)と[運行ループ](../../src/game/loop.ts) |
| 検収と公開 | 別セッションでQAを行い、親が指名した一人だけが許可された版を公開する | 同じ実装会話で検収から公開まで続ける | 実装者の自己判定を避け、検収した版と配信した版を照合できる | [Pagesの設定](../../.github/workflows/pages.yml)と[既存の照合記録](../senshu/release/README.md)。役割定義自体に権限を強制する機能はない |
| モデルの指定 | 定義は3つの必須項目に絞り、モデルと推論量を固定しない | 8ファイルで個別に固定する | 親の選択を生かし、環境ごとの提供差に対応する | [モデル選択と継承](https://learn.chatgpt.com/docs/agent-configuration/subagents)。別セッションの選択は利用環境で確認する |

## 再検査

Python 3.11以上でリポジトリのルートから実行する。外部パッケージは不要。

```sh
python3 docs/game-agent-team/check.py
python3 docs/game-agent-team/check.py --cli
```

最初の検査はTOML、スキルの名前と説明、手順への参照、資料内の相対リンクとnpmスクリプト名を調べる。`--cli` は追加で、ローカルの `codex --sandbox read-only debug prompt-input` が返した `spawn_agent` の役割名・説明と、初期一覧のスキルパスを照合する。信頼設定を変更したり、モデルに依頼を送ったりしない。

役割が一覧にないときは、開いた作業コピー、プロジェクトの信頼状態、サブエージェントの有効性、CLIの版を確認する。初期一覧は設定や文字数の上限でも変わる。対応を確認できないときは、[通常セッション用の例](README.md#通常のセッションに役割を渡す)で該当ファイルを明示する。

### 既定の設定先が読み取り専用の場合

今回のクラウド環境では、既定の `CODEX_HOME` に書き込めず、CLIの起動診断が失敗した。この環境の新規チャットでは、たとえば「`AGENTS.md` と `.agents/skills/densha-qa/SKILL.md` を読み、独立QAを担当してください」と依頼できる。チャット全体へのネイティブ登録は確認していない。

次はこのリポジトリの設定内容を確認済みのときに限り、信頼済みプロジェクトでの読込を再現する検査例。ルートから実行する。一時設定は検査終了時に消え、普段の設定やログイン状態を変更しない。

```sh
python3 - <<'PY'
import json, os, subprocess, sys, tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as home:
    root = json.dumps(str(Path.cwd()), ensure_ascii=False)
    config = f'[projects.{root}]\ntrust_level = "trusted"\n'
    (Path(home) / "config.toml").write_text(config, encoding="utf-8")
    subprocess.run([sys.executable, "docs/game-agent-team/check.py", "--cli"],
                   env={**os.environ, "CODEX_HOME": home}, check=True)
PY
```

## 導入時の確認結果

2026年12月28日、Codex CLI `0.172.0-alpha.2`、Python `3.12.14` で確認した。検査用の `CODEX_HOME` を分離し、ユーザー設定は変更していない。

| 確認したこと | 結果 |
|---|---|
| `check.py` の両モードと `codex app-server --strict-config --print-startup-config` | 一時設定で成功。信頼済みの作業コピーで8役の名前と説明が `spawn_agent` の `agent_type` に現れた |
| 信頼設定のない別の検査環境 | 役割一覧に8役は現れず、`--cli` は失敗を返した。スキル名とAGENTS.mdの案内は読めた |
| App Server の `skills/list` を再読込 | リポジトリ内の8スキルと既存の train-sim-look の計9件が有効。読込エラー0件 |
| 役割名での委任 | 8役を個別に指定し、子セッションの入力に該当TOMLの指示全文が入り、他の7役の指示が混ざらないことと、親の読取専用設定の継承を8件とも確認 |
| CLIでのスキル指定 | `$densha-ui` などを一つずつ指定。対応する手順の本文だけが追加されたことを8件とも確認 |
| 別セッションでの独立QAの机上確認 | F08で候補SHAが未確定、ビルド成功と幅393pxの開発用定点だけが申告された例は「保留」。候補だけで幅320pxの操作欄が停車案内を隠すと仮定した別の例では「否決」とし、実装担当へ差し戻した。いずれも架空の入力で、実際のゲームの不具合報告には含めない |

役割名とスキル指定の試験には `codex exec --ephemeral --sandbox read-only` とローカルの模擬応答を使った。CLIが実際に組み立てる入力を検査したもので、8役の実装能力を測ったものではない。この2試験とApp Serverの照会、QAの机上確認は上記の再検査コマンドには含まれない。

この変更ではゲーム本体のビルド・試走・実機検証、main更新、Pages公開は実施していない。クラウドの各画面での自動登録や特定モデルの利用可否も未確認。
