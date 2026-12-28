# 乗降担当への受け渡し

七道・蛸地蔵の候補用。原本から一緒に出力する [station-pilot.json](../../src/world/field/station-pilot.json) が配置と障害物の正本。単位はゲーム内のメートル。町や街路、改札階での旅客経路、駅の測量座標を表すデータではない。

## 使う情報

* 既存の [platformClearance](../../src/world/platform-clearance.ts) で、駅の生成と什器取付の完了後に対象床の `obstacles(slab)` を取得する。床と同じローカルの `x0,x1,z0,z1` で来る。対象は座席・立ち客・架線柱・既存設備を含む。歩行、整列、乗降経路には `walk`、`queue`、`boardingSegment` がある。キャッシュ生成後に障害物を入れ替えない。[既存の座席配置](../../src/world/field/seating.ts)もこの占有範囲を参照するので、段の開口などと重なる座席列は設置されない。
* 新設分だけを見るにはシーンの `StationPilot_七道` または `StationPilot_蛸地蔵` から `StationFootprint_駅名` を取る。非表示でも有効。各直方体の切れ目は `geometry.userData.stationEnds`、部品名付き矩形は `userData.envelopes` にある。シーンに存在しないときは旧設備または対象外の経路。JSONだけを根拠に矩形を足すと二重計上になる。
* 原本の `obstacles` は `[種別, X中心, Z中心, 幅, 奥行]`。歩行高さの平面占有を示す。駅舎・屋根全体の外接箱を歩行障害物に使うと、ホーム全面を塞いでしまう。柱の根巻や手すり、開口縁を含めた矩形で扱う。

|駅|新設の矩形|保護する範囲|
|---|---|---|
|七道|18件。中央の支柱14、上りES、直通EV、待合、主階段が各1|島中央。ESのZ中心−6.415、EV 0、待合+2.32、主階段+6.53。床には3開口。実際の穴より大きい手すりを含む矩形を優先|
|蛸地蔵|56件。左右の柱各25、背柵各3|側柱のXは±8.313。X=±8.546の柵をZ=73.10〜76.40、86.21〜89.42で切る。順に斜路と階段の着地。ホーム外の手すりや駅舎へ乗降客を誘導しない|

## 方向と変換

`X` は東側を正、`Z` は和歌山市方を正。Blenderでの配列は `(originX + X, -Z, H)`、Hは街路からの高さ。床は軌道基準で+1.51m。駅グループは軌道基準に置き、グループ内の高さは `ground + H`。七道は `ground=-9`、蛸地蔵は `0`。原本の並列編集用のオフセット `originX` は駅グループに載せるときに差し引く。矩形には入っていない。

[読込・配置](../../src/world/field/station-pilot.ts) の `stationPilot(scene, name)` で基準 `s, lat, sign` を得る。`s` はホーム中央、`lat` は七道で島の中心、蛸地蔵で複線中央。南側の隣駅は堺・貝塚。`sign = 対象駅の添字 − 南側隣駅の添字`。列車の進行向きによる反転はこの1回。線路座標での概算は `s - sign * Z`、`lat + sign * X`。曲線やホームの原点・向き、幅の違いには実際のワールド行列を使う。

```ts
group.updateWorldMatrix(true, false);
slab.updateWorldMatrix(true, false);
const local = slab.matrixWorld.clone().invert().multiply(group.matrixWorld);
const footprint = new THREE.Box3().setFromCenterAndSize(
  new THREE.Vector3(x, PLATFORM_TOP + 1, z),
  new THREE.Vector3(width, 2, depth)
).applyMatrix4(local);
```

## 統合時の再確認

[乗降の統合候補](../platform-passenger-safety/station-integration.md)では、先端を往復する人と、その人のために通路を予約する処理を廃止した。検査用に幅方向の余裕を片側0.64mとした長さ8mの通行帯を別に確認する。乗降では `boardingSegment` で人の中心から0.43mを確保する。両画質で七道の3つの床穴、蛸地蔵の左右の出入口、駅別の18件・56件の占有範囲を照合する。足元は描画用の靴の頂点と、穴を開けた後の床の三角形を使う。

基準版の `platformClearance` は歩行者の余裕を0.64m、乗降の線分を0.34mで評価する。これらは検査した版の値。新しい乗降版の幅や姿勢に変更があれば、その版の実形状で検査を更新する。既存の待ち客の座標や開扉側、停止位置、番線を移動して干渉を解消しない。

`node tools/stations/check.mjs` は対象経路で床の支持と占有、車両・柱、既設設備との関係を確認する。上下の普通車区間で実際のドア敷居と乗降描画の位置も調べる。非公開の別候補との組合せ、全車種・全姿勢を保証するものではない。[条件と記録](qa.md) を参照。
