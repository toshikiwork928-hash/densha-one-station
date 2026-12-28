# 開発作業の入口

- このリポジトリの実装・リファクタリング・検証を始める前に、[開発資料の索引](docs/engineering/README.md) から対象機能の仕様・設計・回帰表を確認する。
- 現行の動作と変更案を区別し、変える条件と維持する条件を記録する。変更を取り込むときは、該当する仕様・設計・回帰表も同じ差分で更新する。更新方法は [回帰確認と更新手順](docs/engineering/regression.md) を参照。
- [設計・意匠の判断記録](docs/engineering/regression.md#設計と意匠の判断記録) を作業中から更新し、最後にユーザーへ示す。
- ゲーム開発を分担するときは、[担当の選び方と引き継ぎ](docs/game-agent-team/README.md) に従い、実装後の検収は別セッションの独立QAに渡す。
- この案内は上位の作業ルール・公開承認を変更しない。

## 景観作業
[train-sim-look](.agents/skills/train-sim-look/SKILL.md) と [浜寺の制作手順](.agents/skills/train-sim-look/references/blender-corridor.md) を先に読む。近景の主役には浜寺の実生成資産と生成工程を再利用する。別方式や平板の追加だけで完了にしない。公開前に元 .blend・再生成コード・実ゲームで読み込んだ両品質の GLB、浜寺との同条件比較、構造物同士の貫通検査を揃える。

植生は [高野線から共用した生成・検査手順](.agents/skills/train-sim-look/references/blender-corridor.md#共通植生) を利用する。空地を自動的に林と見なさず、特に空港島・連絡橋は一律の植栽から除外する。
