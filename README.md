# 台灣退休財務規劃模擬器

依照 [spec.md](./spec.md) 1.0.0 實作的純前端退休規劃工具。使用 HTML、CSS 與原生 JavaScript ES Modules；無需安裝執行期套件、建置或後端，可部署於 GitHub Pages。

所有預設均為人工示例。結果僅供教育及情境比較，不代表政府核定金額、投資建議、未來收益保證或退休成功機率。

## 本機執行

在專案目錄啟動靜態伺服器：

```sh
python -m http.server 8000 --bind 127.0.0.1
```

開啟 [退休規劃頁面](http://127.0.0.1:8000/) 與 [瀏覽器驗收測試](http://127.0.0.1:8000/tests/)。因為使用 ES Modules，請透過 HTTP 執行，不要直接雙擊 `index.html`。

Python 僅為開發用靜態伺服器，網站執行不需要 Python 或 Node.js。亦可使用其他靜態伺服器。

## 使用方式

1. 確認目前年齡、退休年齡與規劃終止年齡。
2. 填寫可動用金融資產與每月實際淨儲蓄。選填收入減支出只作合理性提醒，不重複加入資產。
3. 選擇生活費範例，或修改七項「今天每月新台幣」支出。家庭模式輸入整個家庭金額，不自動乘人數。
4. 分開登錄退休定期收入、經濟假設、一次性事件與期末保留金。定期收入以起領時名目元填寫；事件與保留金以今天幣值填寫。
5. 按「開始試算」，查看資產目標、缺口、所需儲蓄、首次不足、SVG 圖表與年度明細。輸入修改後，結果會標示「結果尚未更新」，並停用匯出，直到成功重算。
6. 可切換「未來名目金額／今天購買力」，編輯三組情境，或比較提前、延後 5 年退休。固定收入起領年齡與事件年齡不自動移動；無效的退休年齡方案顯示不適用。
7. 頁首提供年度明細、情境摘要、完整輸入假設三個 CSV 下載選項。CSV 固定使用名目元，內含單位說明。

同一筆勞保給付或勞退專戶的月領與一次領互斥；請在「給付來源」選擇對應項目。工具會阻擋同一來源的重複登錄。也請自行確認未將未來給付重複填入目前資產。

## 已實作範圍

- 完整欄位驗證、錯誤摘要、個別欄位訊息與鍵盤聚焦。
- 七項退休生活費、三種假設範例、單人／家庭口徑、地區與住宅提醒。
- 多筆定期收入、起領／停止年齡、年調整率與今天購買力提示。
- 多筆一次性收入／支出，含未來名目元轉今天幣值工具。
- 逐月累積與退休現金流、每月倒推資產目標、反推月儲蓄與今日額外一次性投入。
- 首次未支付月份、累計未支付支出、期末保留目標及其缺口。
- 三情境比較、退休年齡對照、資產／收支 SVG、生活費占比表、年度資料表。
- 各月折算今天購買力，期末餘額按月末時點折算；跨期合計逐期折算後加總。
- 主動開啟才寫入的 localStorage、載入時重新驗證、取消儲存與清除本機資料。
- UTF-8 BOM、CRLF、RFC 4180 escaping 與公式注入防護的 CSV。
- 360px 單欄版面、桌面雙欄、表格獨立捲動、原生 JS 測試頁與相對路徑資源。

## 檔案清單

```text
index.html                 繁體中文介面、無追蹤 CSP 與說明
.nojekyll                  GitHub Pages 靜態部署
README.md / spec.md        操作文件與原始規格
package.json               選配的開發測試命令，沒有套件依賴
assets/favicon.svg         本機向量圖示
css/style.css              響應式儀表板、表單、圖表與列印樣式
js/presets.js              範例、分類及官方來源
js/validation.js           原始輸入驗證與百分比標準化
js/calculator.js           純函數逐月計算、情境與年度彙總
js/charts.js               原生 SVG 與生活費資料表
js/format.js               新台幣、占比及年齡格式
js/app.js                  介面控制、結果、互動與錯誤處理
js/storage.js              選擇性本機儲存與讀取驗證
js/export.js               安全 CSV 產生及下載
tests/index.html           可直接開啟的瀏覽器測試頁
tests/calculator.test.js   計算、驗證、儲存與 CSV 測試
tests/browser.test.js      360px 介面整合測試
tests/runner.js            瀏覽器執行器與獨立記憶體儲存測試框
tests/run-tests.js         選配的 Node.js 計算測試執行器
```

## 計算公式與金額口徑

年齡以整歲生日為模型起點；不使用真實生日。目前至退休累積 `N = 12 × (retirementAge − currentAge)` 個月，退休至規劃終點共 `M = 12 × (endAge − retirementAge)` 個月。終止年齡生日當月不再支出。

年有效利率轉月利率為 `(1 + r)^(1/12) − 1`。每月先計算報酬，再於月末加入淨儲蓄或扣除退休現金需求。月儲蓄依儲蓄年成長率成長，退休後停止。計算過程不四捨五入。

退休生活費 = 一般支出 × `(1 + 通膨)^(t/12)` + 醫療支出 × `(1 + 醫療年增率)^(t/12)`。醫療年增率取代一般通膨，不相加。定期收入依起領時間成長，僅計入退休後且尚未停止的月份。一次性事件以一般通膨調整，在對應年齡第一個月月末入帳。

以終點保留資產為起點，逐月倒推 `required = max(0, (required + 當月淨需求) / 月報酬因子)`，得到退休當下所需資產。每月使用 `max(0, …)`，因此後期大額收入不能掩蓋前期缺口；不加上未輸入的安全緩衝。

退休前反推所需首月儲蓄；若維持目前儲蓄，則將退休缺口折回退休前報酬率，得出今日額外一次投入。這是兩種替代方案。當前即退休時，月儲蓄需求為 `null`，介面顯示無累積期間；零資產目標的達成率為 `null`，不除以零。

退休資產低於 0 時，只記錄無法支付的支出，實際資產維持 0，不假設自動借款。之後收入可重新累積資產，但不償還歷史不足，也不取消第一次不足紀錄。剛好支付完、餘額為 0，不算不足。

名目年度明細遵守：

```text
期末資產 = 期初資產 + 儲蓄 + 資產報酬 + 定期收入 + 一次性收入
           − 生活支出 − 一次性支出 + 未支付支出
```

顯示今天購買力時，現金流按 `t`、期末資產按 `t+1` 折算；年度現金流先逐月折算再加總。因期初、現金流與期末的時點不同，實質年度表另列「購買力調整」以便對帳。顯示切換不重新計算或改動原始名目現金流。首月儲蓄與今日一次投入本來就是今天的金額，不再折算。

### JavaScript 契約

`validateInputs(raw)` 回傳 `{ ok, errors, warnings, normalizedInputs }`；`errors` 為以欄位路徑為 key 的物件。驗證失敗時 `normalizedInputs` 為 `null`。空白必填欄位、非有限數、超界、年齡錯序及給付衝突會被攔截；選填收入與目前支出的空白標準化為 `null`。

原始 UI 的 `inflationPct`、`preReturnPct`、`postReturnPct`、`healthInflationPct`、`savingsGrowthPct` 與定期收入 `growthPct` 均採百分數（`2` 代表 `2%`）。驗證後對應 `inflation`、`preReturn`、`postReturn`、`healthInflation`、`savingsGrowth`、`growth` 採小數（`0.02`）。比較情境參數保留原始 `*Pct`，僅由 `compareScenarios` 按四個允許欄位轉換，不接受其他覆蓋。

`calculateRetirement(normalizedInputs)`、`compareScenarios(...)`、`aggregateAnnual(monthlyRecords)` 不操作 DOM 或儲存。金額皆為新台幣元，`*Today` 為今天幣值；結果中的退休目標與預估資產為退休時名目元，期末資產為終止年齡生日名目元，`totalUnfunded` 為各期名目元合計；`achievementRatio` 為百分比。`firstShortfallMonth` 為從目前年齡起算的 0-based 月索引。每月記錄包含 `t`、`age`、`phase`、期初／期末資產、儲蓄、報酬、各項收支與未支付額。

## 測試

必備：啟動 HTTP server，開啟 [tests/index.html](./tests/index.html)，頁面顯示逐項 PASS／FAIL。

選配：若已安裝支援 ES Modules 的 Node.js，可執行下列任一命令；無需 `npm install`：

```sh
node tests/run-tests.js
npm test
```

計算測試涵蓋規格 T01–T17、T19–T20，以及醫療增長、退休前起領、資產恢復、逐期實質折算、同專戶互斥與儲蓄成長。T18 與 B01–B05 在真實 iframe 中檢查 360px 版面、CSS／ES Modules、標籤、SVG 替代、變更提示、欄位錯誤、今天購買力、事件及選擇性儲存。整合測試在 app 載入前替換為獨立記憶體 localStorage，不讀寫你的真實本機計畫。

開發驗證日期：2026-12-12。計算測試 **25/25 通過**；瀏覽器測試（含計算與整合）在網站根目錄與模擬 `/taiwan-retirement-planner/` 子路徑均為 **31/31 通過**。另已實際操作確認桌面雙欄、360px 主頁無水平溢位、Tab 移至下一表單欄位、儲存／關閉後重載、下載 CSV、月領／一次領互斥及事件換算。子路徑可正確載入 JS、CSS 與結果；主頁與測試頁未出現 console error/warning。

## 本機資料與安全

`localStorage` key 為 `tw-retirement-planner:v1`，儲存 `{ schemaVersion: 1, inputs, savedAt }`。預設關閉。只有主動勾選與成功試算時寫入；取消勾選立即移除，頁首清除按鈕也會關閉儲存。讀取 JSON 後重新驗證，無效資料忽略並告知；瀏覽器禁止儲存或額度不足時顯示友善提醒。

載入示範只替換畫面，不會刪除或覆寫原本保存的計畫；若儲存開啟，下一次按「開始試算」才會保存示範或修改後的輸入。

使用 `textContent` 或 `value` 渲染輸入文字，不拼入 HTML。CSV 自由文字的公式危險前綴會加上單引號，數值欄位仍維持數值。主頁 CSP 限制資源為本站、禁止外部網路連線與表單傳送。不使用 analytics、外部 CDN、追蹤像素、外部運算或 API key；不把輸入放進 URL、console 或 repository。GitHub Pages 仍可能保有一般網站存取紀錄，不能宣稱完全匿名。

## 官方來源與限制

以下於 2026-12-12 查閱；工具未直接採用統計數值，也不抓取即時資料：

- [主計總處家庭收支調查：依經濟戶長年齡與所得分組（2025 年）](https://data.gov.tw/dataset/108265)。「每戶」不可混同「每人」；戶長年齡不代表全戶皆退休。
- [主計總處 2026 年 9 月 CPI 公告](https://www.stat.gov.tw/News_Content.aspx?n=2668&s=236759)。歷史參考，單月年增率不作為未來長期預測。
- [勞保老年年金官方試算](https://www.bli.gov.tw/0100398.html)。
- [勞保老年給付及勞退整合試算](https://www.bli.gov.tw/0109187.html)。
- [勞退月退休金試算](https://www.bli.gov.tw/0104047.html)。

尚未包含分段生活費、夫妻不同退休年齡、隨機報酬、Monte Carlo、政府資格自動核定、真實行情或金融帳戶串接。長照未必已包含在醫療支出；名目報酬為固定假設，不反映報酬順序風險。上述屬規格非 MVP 範圍。

## GitHub Pages 部署

目前**尚未部署**，沒有公開網址。此工作區也尚未設定遠端 repository。

1. 建立 GitHub repository，例如 `taiwan-retirement-planner`，設定遠端。
2. 將專案檔案提交並推送到 `main`；`index.html` 位於 repository 根目錄。
3. Repository → **Settings → Pages**。
4. **Build and deployment → Source → Deploy from a branch**。
5. 選擇 **main / (root)** 並儲存。網站無需建置命令。
6. 等待 GitHub 顯示實際部署網址，再檢查 HTTPS、主頁、`tests/`、JS/CSS、手機版與 CSV。

```sh
git add .
git commit -m "feat: Taiwan retirement planner"
git branch -M main
git remote add origin <你的 repository HTTPS 或 SSH URL>
git push -u origin main
```

資源均使用相對路徑，支援 repository 子路徑。操作依據：[GitHub Pages 官方部署來源文件](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。本次未執行 commit、push、建立公開 repository 或變更 Pages 設定。
