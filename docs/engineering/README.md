# 南海電車運転ゲーム 開発資料
基準: 公開リポジトリの main `fc34ff7a04b305ef4909c49c2b79007a8cfdb6fa`。本資料はこの公開版に対する冷房・ワイパー・側面方向幕・浜寺公園の開扉側・停止HUDの修正を取り込んだ未公開開発候補を対象にする。公開状態はPagesの配信確認で更新する。
1. [機能仕様書](functional-spec.md)：プレーヤーに何が起きるか。
2. [ソフトウェア設計書](software-design.md)：どこが決めて、どこで表示・再生するか。
3. [回帰確認と更新手順](regression.md)：変更ごとに守る条件、確認手順。
既存の詳細資料: [ホーム乗車](../platform-boarding.md)、[待避・終着放送](../waiting-announcements.md)、[音源・ライセンス](../mei-announcements.md)、[車両](../playable-trains-reference.md)、[道路の検証](../road-scene-verification.md)、[旧引継ぎ](../handover.md)。旧引継ぎの構成や対象リポジトリは当時の記録。現行の動作は基準コミットで判断する。

## F01 区間選択の開発候補

`724547d38c18170d6b04e480b77f6e4cfb17b338` を基準にした `feature/section-picker`。本線・空港線の選び方、北側の通し運転、旧設定移行が対象。公開状態は変更していない。F01 の追加仕様・設計・確認項目を各資料の末尾に記載する。
