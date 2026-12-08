# 面試講解重點

## 1. 一句話介紹
用 React + Three.js（react-three-fiber）做的 PCBA 3D 檢視編輯器：載入 GLB、依 node 名稱分層檢視，並在零件表面新增 2D/3D 參數化形狀，形狀只以 JSON 參數存到 Supabase，載入時重建。

## 2. 架構（可畫在白板）
```
React UI (TopBar / LeftPanel / Inspector / Toolbar)
        │ 讀寫
   Zustand store ── shapes[] + history(undo/redo) + UI 狀態
        │ 訂閱
   R3F Viewport：GLB Model + ShapeMesh[] + Orbit/TransformControls
        │ fetch
   Vercel Function /api/shapes ── Supabase(Postgres jsonb)
```
- **單一資料來源**：形狀資料只存在 store；Viewer 與屬性面板都是它的「檢視」，所以雙向同步是自然結果，不需要手動同步。
- **參數化**：資料只存 `type + params + position + rotation`，Geometry 由 `geometry.ts` 即時生成，因此後端不用存 GLB，資料量小且可版本化。

## 3. 重點設計決策（面試官常問）
| 問題 | 我的做法與理由 |
|---|---|
| 為什麼不存 mesh？ | 存參數，可編輯、可 diff、體積小；Geometry 由純函式生成，可測試。 |
| 形狀座標系 | 局部 +Y 為法線/高度，原點在底面，因此 position 就是「接觸點」。點擊表面時用 `setFromUnitVectors(Y, 法線)` 求旋轉，形狀自動貼合斜面。 |
| 2D 貼片 | 本質是厚度很小的 3D（預設 0.1 mm）＋ `polygonOffset` 避免 z-fighting。 |
| 自訂多邊形 | `THREE.Shape` + `ExtrudeGeometry`，頂點在局部 XZ 平面，可在表格增刪改。 |
| Undo/Redo | 不可變資料 + 快照堆疊（上限 100）。連續輸入以 `shapeId:欄位` 為 key，700 ms 內合併成一筆；拖曳操控軸只在 mouseUp 時提交一筆。 |
| 髒狀態 | 記住「最後儲存的 shapes 參照」，undo 回到該參照就顯示已同步。 |
| 圖層 | traverse GLB，以 `uuid` 當 id、依 node 名稱建樹；無名稱者補 `Unnamed_n`。可見性存在 `layerVisible` map。 |
| 線框 | 遍歷所有 material 設定 `wireframe`，形狀也同步。 |
| 快照 | `preserveDrawingBuffer` + `toDataURL('image/png')`。 |
| 點擊放置 | R3F 事件的 raycast；放置模式下選取形狀的 `raycast` 設為 null，讓射線穿透自己。以 `e.delta > 4` 區分「點擊」與「拖曳旋轉視角」。 |
| i18n | react-i18next，語系存 localStorage。 |
| 單位 | 全站 mm，GLB 1 unit = 1 mm（範例 GLB 由腳本產生）。 |

## 4. 後端與部署
- Vercel Serverless Function + Supabase，**service_role key 只存在 Vercel 環境變數**，前端不直連資料庫，並開啟 RLS 作為保險。
- API：`GET /api/shapes?modelId=`、`PUT /api/shapes`（upsert，以 `model_id` 為主鍵）。
- 本機開發用 Vite plugin 模擬 API（存 JSON 檔）；無後端時退回 localStorage，方便離線 demo。

## 5. Demo 流程（約 3 分鐘）
1. 開頁面 → 旋轉/縮放，展示坐標軸與圖層樹；隱藏 `Capacitors`，開線框。
2. 切到「形狀」→ 新增圓柱 → 拖曳操控軸 → 在右側改 X/半徑，示範雙向同步。
3. 開「點擊表面放置」→ 點 IC 頂面與基板，形狀貼合。
4. 新增 3D 多邊形，編輯頂點與高度。
5. Ctrl+Z / Ctrl+Y → 儲存 → 重新整理，形狀依參數還原 → 展示 Supabase 資料表的 JSON。
6. 切英文、截圖。

## 6. 已知限制與下一步（主動說更加分）
- 目前沒有登入/多使用者；資料以 `modelId` 為 key，無版本歷史。下一步：Supabase Auth + RLS、儲存版本。
- 沒有碰撞檢測；形狀可穿入零件。下一步：BVH 碰撞/吸附。
- 縮放僅透過屬性欄位，尚無 scale gizmo；多邊形頂點尚不能在 3D 中直接拖曳。
- 大型 GLB：可加 Draco/meshopt 壓縮、InstancedMesh、依需求渲染（`frameloop="demand"`）。
- 自動化測試：`geometry.ts` 與 store（undo/redo 合併邏輯）是純邏輯，適合補 Vitest。
- 單檔 bundle 約 1.2 MB，可用 `manualChunks` 拆 three。

## 7. 可能被問的 Q&A
- **為什麼用 Zustand 不用 Redux/Context？** 三維場景頻繁更新，Zustand 以 selector 精準訂閱，避免整棵樹重渲染，樣板也少。
- **FPS 怎麼維持？** 形狀 Geometry 以 `useMemo` 依參數快取並 dispose；FPS 計數每 500 ms 才寫入 store。
- **為什麼 DB 用 jsonb？** 形狀 schema 會演進，整包文件讀寫即可；若要查詢單一形狀再正規化成資料表。
- **安全性？** service key 不進前端；後端驗證 payload 格式；後續可加 Auth 與 RLS 政策。
