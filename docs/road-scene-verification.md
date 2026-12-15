# Road scene verification

Run `npm run verify:road-scene -- --fixtures` for the road audit fixtures. Use
`npm run verify:road-scene -- kishiwada-up` to report the road audit for a
representative route; use `--list` for route IDs or omit IDs to process all routes.
`--strict` treats any reported hole or blocked sample as failure. Use the report
first when checking older routes: samples identify locations to inspect, not a
count of distinct houses or defects. The same blockage can hit several probes.

This runs the scenery builders in Node, as used by the browser, with stationary
town, coastal and station landmark batches. It interrogates the real road
triangles (including major grade-separated decks) and the transforms of
solid boxes/cylinders in these batches. It checks vehicle clearance in height,
not just in plan, and only checks the transient crossing surface, not moving
vehicles or closing gates. The coverage scan follows reserved centerlines of
major roads and track crossings' linked streets, beyond the former 13 m check.
The rendered-road sample pass also scans ordinary road strips.

Coverage limits: direct crossing street links are identified by their endpoints;
`linkedApproachSides` should be compared with twice `crossings` before claiming
all linked streets were covered. The audit detects gaps along known paths but
cannot infer whether an omitted road was intended. The mesh scan understands
the known road surface colors and the box/cylinder part types, not arbitrary
external models, vertical solid triangle meshes, shadows or vegetation. The
smaller road/lane boundaries and intentional median placements should be
checked visually where warned. This is not a GPU test or a substitute for
checking the same area from the cab and from above, or testing on Android.

## 全コースへの景観展開

- 忠岡は試作で使った道路と街区を、忠岡・春木を通る上りと下りに共通適用する。
- それ以外の地図ベースのコースは、道路のつながりを先に決めてから、建物・塀・植栽を置く。
  地図由来の道でも、つながりがなく役割のない短い断片は省く。鉄道・駅・専用ランドマークは既存モデルを使う。
- 高野線の集落は斜面に沿う道路と段状の宅地を使い、さくらが丘の生活道路も地形に沿わせる。
- `npm run verify:tadaoka-diorama -- kishiwada-up` / `-- kishiwada` は忠岡の実際の路面を検査する。
  `npm run benchmark:roads -- --mobile` は全コースの景観生成を確認する。実機のフレームレートではない。
