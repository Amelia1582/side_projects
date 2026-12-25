# Side Projects

個人作品入口網站。訪客可以看，只有擁有者登入後可以修改，修改會即時同步到其他人的畫面。

- **首頁**：每個作品是晶圓上的一格，圖示可以用內建圖案、文字、emoji 或自己上傳的圖
- **連結收藏**：自訂分類標題、連結名稱、網址，可搜尋、排序、批次貼上
- **工作日誌與 KPI**：每天寫文字，用 Skill 整理成給主管看的成果，可手動或請 AI 修改

## 使用的工具（都有免費方案）

| 層 | 工具 | 說明 |
| --- | --- | --- |
| 前端 | React、Vite、React Router | 開源 |
| 資料庫與登入 | Supabase（PostgreSQL） | 開源，也可以自己架設 |
| 後端函式 | Supabase Edge Function（Deno） | 開源，只用在呼叫 AI |
| AI | OpenAI 相容的 API，預設 `openai/gpt-oss-120b` | 開源權重模型，可以換 |
| 部署 | GitHub Actions、GitHub Pages | 免費服務，公開 repo 才能用 |

## 在自己的電腦執行

```bash
npm install
npm run dev
```

打開 http://localhost:5173 。這會連到**正式資料庫**。
只想看範例資料，把 `src/config.js` 的兩個值清空，就會進入示範模式。

## 修改後怎麼上線

```bash
git add .
git commit -m "feat: 說明你改了什麼"
git push
```

推送後 GitHub Actions 會自動檢查、建置、部署，約一到兩分鐘完成。進度在 repo 的 **Actions** 分頁。

## 程式碼在哪裡

```
src/
  config.js              Supabase 連線設定
  App.jsx                網址對應到哪個頁面
  SiteContext.jsx        登入狀態、讀取資料、即時同步
  styles.css             所有樣式，顏色在最上面的 :root
  store/                 存取資料（supabaseStore 正式、demoStore 示範）
  lib/organize.js        給 AI 的提示詞
  lib/icons.js           內建圖示清單
  pages/Home.jsx         首頁
  pages/LinksPage.jsx    連結收藏
  pages/journal/         工作日誌、成果、KPI、Skill
supabase/
  migrations/            資料表與權限規則
  functions/organize/    AI 整理函式
tests/                   自動測試
```

## 新增作品

不用寫程式：登入後在首頁按「新增作品」，選外部網站、介紹頁或連結收藏。

要寫全新的功能頁：

1. 在 `src/pages/` 寫一個新元件
2. 在 `src/pages/ProjectPage.jsx` 的 `PAGES` 加一行
3. 在 Supabase 的 SQL Editor 更新 `projects.kind` 允許的值，並新增一筆 `projects` 資料

## 權限

規則寫在資料庫（Row Level Security），不是只把按鈕藏起來：

- 訪客只能讀標示為公開的資料
- 只有 `site_owner` 登記的帳號能新增、修改、刪除
- 工作日誌、KPI、成果預設不公開；Skill 只有擁有者看得到

`src/config.js` 的 publishable key 可以公開。**secret key 絕對不可以放進這個 repo。**

更換擁有者：在 Supabase 的 Authentication > Users 建立帳號，再到 SQL Editor 執行

```sql
select private.set_owner('新的email');
```

## 設定 AI

在 Supabase 的 Edge Functions > Secrets 設定：

| 名稱 | 必填 | 說明 |
| --- | --- | --- |
| `AI_API_KEY` | 是 | AI 服務的金鑰 |
| `AI_BASE_URL` | 否 | 預設 `https://api.groq.com/openai/v1` |
| `AI_MODEL` | 否 | 預設 `openai/gpt-oss-120b` |

沒有設定時，「基本整理」和「複製提示詞」仍然可以使用。

## 維護注意事項

- **休眠**：Supabase 免費專案一週沒有使用會暫停，到後台按 Restore 就能恢復。
- **備份**：免費方案沒有自動備份。登入後到首頁的「網站設定與備份」下載 JSON。
- **從零重建**：建立新的 Supabase 專案，在 SQL Editor 執行 `supabase/migrations/0001_init.sql`，部署 `organize` 函式，再更新 `src/config.js`。

## 測試

```bash
npm run test:lib    # 日期、網址、提示詞的邏輯
npm test            # 另外測試資料庫權限，需要本機 PostgreSQL 16 以上
```

權限測試的準備：建立一個測試資料庫，依序執行 `tests/local-supabase.sql` 和 `supabase/migrations/0001_init.sql`，再依你的環境調整 `tests/local-server.js` 的連線設定。
