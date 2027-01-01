# PCBA Viewer & Editor

> 本專案為 AI 協同開發，個人 Side Project／展示 Demo。

React + Three.js（@react-three/fiber）的 3D 零件 / PCBA 檢視編輯器。單位 mm，僅桌機版。

- **線上展示（Live Demo）**：https://pcba-viewer.vercel.app/

![PCBA Viewer & Editor](docs/screenshot.jpg)

## 功能

- **檢視**：縮放 / 平移 / 旋轉、重設視角、圖層顯示隱藏（依 GLB node/mesh 名稱）、線框、坐標軸（左下角方位 Gizmo + 場景軸）、格線、PNG 快照
- **編輯**：2D 貼片（圓、正方形、長方形、多邊形）與 3D 實體（球、圓柱、正方體、長方體、多邊形擠出）
  - Viewer 內：操控軸拖曳 / 旋轉、「點擊表面放置」（沿表面法線貼合）
  - 右側屬性面板：尺寸、位置 XYZ、旋轉 XYZ、顏色、不透明度、多邊形頂點表，與 Viewer 雙向同步
  - 多筆形狀、複製 / 刪除、Undo / Redo（Ctrl+Z / Ctrl+Y）、Ctrl+S 儲存
- **儲存**：只存形狀參數 JSON，下次載入時依參數重建（不匯出 GLB）
- **i18n**：繁體中文 / English 即時切換

## 本機執行

```bash
npm install
npm run dev        # http://localhost:5173 ；本機 /api/shapes 會寫入 data/shapes.json
npm run gen:glb    # 重新產生範例 PCBA GLB（public/models/pcba-demo.glb）
```

沒有後端時（例如純靜態預覽）會自動退回 localStorage。

## 資料格式（PUT /api/shapes）

```json
{
  "modelId": "pcba-demo",
  "unit": "mm",
  "shapes": [
    {
      "id": "…",
      "name": "Cylinder_1",
      "kind": "3d",
      "type": "cylinder",
      "params": { "radius": 3, "height": 6 },
      "position": [10, 1.6, -4],
      "rotation": [0, 0, 0],
      "color": "#ff7a1a",
      "opacity": 0.85,
      "visible": true
    }
  ]
}
```

形狀局部座標：+Y 為法線 / 高度方向，原點在形狀底面（球為底部接觸點）。2D 形狀的 `params.height` 即厚度。多邊形頂點為局部 XZ 平面座標。

## 部署：Vercel + Supabase

### 1. 建立 Supabase 專案

1. 到 https://supabase.com → **Start your project** → 用 GitHub 或 Email 註冊。
2. **New project**：填 Name（如 `pcba-viewer`）、**Database Password**（自訂並記住）、Region 選 `Northeast Asia (Tokyo)` 或 Singapore，Plan 選 **Free** → Create。等 1~2 分鐘。
3. 左側 **SQL Editor** → New query → 貼上 [`supabase/schema.sql`](supabase/schema.sql) → **Run**。左側 _Table Editor_ 應看到 `shape_sets`。
4. 左側 **Project Settings → API**（或 _Data API_），記下：
   - **Project URL** → `SUPABASE_URL`
   - **service_role key**（Secret，按 Reveal）→ `SUPABASE_SERVICE_KEY`
     > service_role key 權限極高，只能放在 Vercel 環境變數，不要放進前端、不要 commit。

### 2. 推到 GitHub

```bash
git init && git add . && git commit -m "init"
# 在 GitHub 建立 repo 後
git remote add origin <your-repo-url> && git push -u origin main
```

### 3. 部署到 Vercel

1. https://vercel.com 用 GitHub 登入 → **Add New → Project** → 匯入該 repo。
2. Framework 自動偵測為 **Vite**（Build: `npm run build`，Output: `dist`）。
3. **Environment Variables** 新增：`SUPABASE_URL`、`SUPABASE_SERVICE_KEY` → **Deploy**。
4. 開啟網址，新增形狀 → 儲存 → 重新整理確認形狀還在；Supabase _Table Editor_ 可看到資料列。

> `api/shapes.ts` 會被 Vercel 自動當成 Serverless Function（`/api/shapes`）。

## 專案結構

```
api/shapes.ts          Vercel Function（Supabase 存取）
supabase/schema.sql    資料表
scripts/generate-pcba.mjs  產生範例 GLB
src/store.ts           Zustand：模型/形狀/歷史(undo,redo)/UI 狀態
src/geometry.ts        形狀參數 → three.js Geometry
src/components/        Viewport、LeftPanel(圖層/形狀)、Inspector、TopBar、Toolbar
src/i18n.ts            中英字典
```
