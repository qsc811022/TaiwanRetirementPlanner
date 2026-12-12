Taiwan Retirement Planner｜台灣退休財務規劃模擬器
- 文件版本：1.0.0
- 日期：2026-12-12
- 專案類型：純前端單頁 Web Application
- 技術：HTML5 / CSS3 / Vanilla JavaScript (ES Modules)
- 部署：GitHub Pages
- 語言：繁體中文（zh-TW）
- 貨幣：新台幣（TWD）
1. 專案目的
建立免費、無須登入、可在瀏覽器本機運算的退休規劃模擬器。使用者可以比較不同退休年齡、生活費、儲蓄、通膨與資產報酬假設，理解退休資金需求及可能的現金流缺口。結果僅為教育與情境試算，不代表政府核定金額、投資建議或未來收益保證。
1.1 核心問題
1. 以今天的物價來看，每月退休生活費需要多少？
2. 到預計退休時，等值生活費會變成多少？
3. 退休當下所需的可動用金融資產是多少？
4. 目前的資產與每月儲蓄是否足以達成目標？
5. 從現在起每月需投入多少，以及一次投入多少才可能達成？
6. 退休後何時出現資金不足？不同情境的結果如何？
1.2 範圍
MVP：輸入、生活費分類、勞保/勞退手動填入、逐月模擬、反推資產及儲蓄、三情境比較、圖表、年度明細、CSV 匯出、本機儲存、GitHub Pages。

非 MVP：登入、雲端同步、銀行券商串接、真實交易、政府給付資格自動判定、即時行情、Monte Carlo、夫妻不同退休年齡的完整雙人模型。不得宣稱可算出真實退休成功機率。
2. 使用者流程
1. 填寫年齡與退休規劃期間。
2. 填寫目前可動用資產、每月實際可儲蓄金額，選填月收入與目前支出。
3. 選擇退休生活費範例，或自行調整各分類金額。
4. 設定退休收入、通膨、資產報酬、一次性支出及期末保留金額。
5. 按「開始試算」，即時顯示結果與圖表。
6. 切換不同情境、調整參數、查看年度明細及下載 CSV。
3. 技術與架構
項目	規格
HTML	"HTML5 semantic elements、表單 label、lang=""zh-TW"""
CSS	CSS variables、Grid、Flexbox、RWD、深淺色主題（選配）
JavaScript	原生 ES2020+ ES Modules，無框架、無需建置
圖表	原生 SVG，含文字摘要與資料表替代；不依賴外部 CDN
儲存	localStorage，預設不儲存，使用者主動開啟
測試	瀏覽器原生 JS 測試頁，無套件依賴
部署	GitHub Pages，main branch / root
後端/DB	不需要


3.1 檔案結構
taiwan-retirement-planner/
├── index.html
├── .nojekyll
├── README.md
├── spec.md
├── css/
│   └── style.css
├── js/
│   ├── app.js          # UI controller
│   ├── calculator.js   # 純函數：計算引擎
│   ├── validation.js   # 欄位驗證及標準化
│   ├── charts.js       # SVG 圖表
│   ├── storage.js      # 本機儲存
│   ├── export.js       # CSV 匯出
│   └── presets.js      # 預設值與來源說明
├── tests/
│   ├── index.html
│   └── calculator.test.js
└── assets/
    └── favicon.svg
所有靜態資源使用相對路徑（如 ./css/style.css、./js/app.js），不得假設網站位於網域根目錄。以 <script type="module" src="./js/app.js"></script> 載入程式。
4. 功能與輸入規格
4.1 個人資料與資產
欄位 / key	預設（示範）	驗證
目前年齡 currentAge	30	整數，18–119
預計退休年齡 retirementAge	65	整數，目前年齡–119
規劃終止年齡 endAge	90	整數，退休年齡+1–120
目前可動用退休資產 currentAssets	500,000	0–10,000,000,000
每月實際儲蓄 monthlySavings	15,000	0–10,000,000
每月稅後收入 monthlyIncome	60,000	選填，0–10,000,000
每月目前支出 currentExpenses	35,000	選填，0–10,000,000
年儲蓄成長率 savingsGrowthPct	0%	-20%–20%
退休期末保留資產 reserveToday	0	0–10,000,000,000；今天幣值


年齡只是模擬對象的欄位，不代表使用者真實年齡。所有預設僅為示例。房屋自住價值不得直接算為可用退休資產；未確認可領取之勞退專戶餘額亦不得列入 currentAssets。儲蓄輸入為主；收入減支出只做現金流合理性提醒，不再重複加到資產中。若每月儲蓄超過收入減支出，顯示提醒但允許另有收入來源的情況。
4.2 台灣退休生活費
生活費均以「今天每月新台幣」填入，可選單人或家庭規劃口徑；同一計畫所有資產、支出、收入須採同一口徑。家庭模式暫以同一退休起點及規劃期間計算，不自動乘以家庭人數。
每月項目	基本型範例	一般型範例	寬裕型範例
飲食	8,000	10,000	15,000
住宅租金/房貸/維護	5,000	10,000	18,000
水電瓦斯通訊	2,000	2,500	3,000
交通	1,500	2,500	5,000
醫療及保險	3,000	4,000	6,000
娛樂旅遊	2,000	5,000	10,000
日用品及其他	3,500	6,000	8,000
合計	25,000	40,000	65,000


以上是人工設計的假設案例，非官方平均、最低生活費或保證足夠的金額。預設採一般型。支出可全部修改；每欄 0–10,000,000 整數。顯示加總及分類占比。

地區選單：臺北市、新北市、桃園市、臺中市、臺南市、高雄市、其他縣市。地區只作計畫標籤，不使用未經查證的縣市物價係數。住宅狀況：自有無貸款、自有有貸款、租屋、與家人同住；選擇後提示調整住宅費，不強制修改數字。可用進階一次性支出模擬修繕等費用；房貸結束後支出改變可於後續版本加入分段生活費。
4.3 退休收入
支援多筆定期收入，每筆包含：名稱、每月金額（開始領取時的名目金額）、開始年齡、停止年齡（不含，預設 endAge）、年調整率。退休後才納入本模型；若退休前已開始領取，依起領時間調整後納入，退休前部分不計，並提示使用者可自行反映至儲蓄。
項目	預設每月	說明
勞保老年年金	0	使用者查詢官方試算後填寫
勞工退休金（月領）	0	與勞保分開填寫，可設定停止年齡
國民年金 / 其他退休給付	0	依實際符合資格及預估金額填入
租金 / 其他收入	0	填寫扣除必要費用與稅後的金額


- 金額非負；年齡 18–120；停止年齡必須大於開始年齡。
- 年調整率預設 0%，允許 -20%–20%，不預設政府給付會自動按通膨調整。
- 每筆收入均以起領年齡當年的名目金額為基準，介面須解釋，並提供「換算今天購買力」提示。
- 勞退一次領：以一次性收入登錄，和同一專戶月領互斥；不得與目前資產重複計算。勞保一次給付同理。
- 介面提供勞保局官方試算連結，不自行保證法定資格、金額、起領年齡或給付持續期間。
4.4 經濟假設
欄位	預設示例	範圍
inflationPct 通膨率	2%	-5%–20%
preReturnPct 退休前名目年報酬率	3%	-50%–30%
postReturnPct 退休後名目年報酬率	2%	-50%–30%
healthInflationPct 醫療支出年增率	3%	-5%–30%


百分比 UI 採百分數（2 表示 2%），內部統一除以 100。報酬率定義為使用者假設的扣除費用與稅後名目報酬，不綁定特定金融商品。不得將示例當作建議配置或預測。醫療類支出用醫療增長率取代一般通膨，不可兩者相加。長照支出如未另列，需提醒不一定已涵蓋。
4.5 一次性現金流
允許新增多筆事件：{ label, age, amountToday, type }，type 為 expense 或 income。年齡介於 retirementAge 與 endAge-1；金額 0–10,000,000,000；以今日幣值輸入，按一般通膨換算事件時的名目金額。醫療長照事件也採一般通膨，UI 須說明。事件於對應年齡的第一個月月末入帳。若官方給付為未來名目金額，須先使用對應通膨折算成今日幣值後輸入，或提供轉換按鈕。
5. 計算引擎（規範性）
5.1 單位與時間軸
- 金額以元計算（Number），僅顯示時四捨五入；禁止每月四捨五入。
- 年齡為整歲假設，t=0 代表目前年齡生日的模型起點，不使用實際生日。
- N = 12 * (retirementAge - currentAge)：累積月份。
- M = 12 * (endAge - retirementAge)：退休月份。
- 月份 t=0..N+M-1；月初資產為 A[t]，先計算一個月報酬，再計入月末現金流。
- 退休在 t=N 月初開始，規劃至 endAge 生日月初，不包含 endAge 當年支出。
- 年有效利率轉換月利率：monthlyRate(r) = Math.pow(1+r, 1/12)-1。
5.2 退休前資產累積
const qPre = Math.pow(1 + preReturn, 1 / 12);
const qSave = Math.pow(1 + savingsGrowth, 1 / 12);
A[0] = currentAssets;
for (let t = 0; t < N; t++) {
  A[t+1] = A[t] * qPre + monthlySavings * qSave ** t;
}
const projectedRetirementAssets = A[N];
退休前不另外扣除生活費，因 monthlySavings 已是淨儲蓄。退休後停止工作期儲蓄。
5.3 退休生活費與收入
令 generalToday 為退休生活費扣除醫療類的合計，healthToday 為醫療類合計，i 為通膨，h 為醫療增長率。
expense(t) = generalToday * (1+i)**(t/12)
           + healthToday * (1+h)**(t/12);
第 t 月退休收入：遍歷定期收入，startMonth = 12*(startAge-currentAge)、endMonth = 12*(stopAge-currentAge)。僅在 startMonth <= t < endMonth 且 t >= N 時納入：amountAtStart * (1+growth)**((t-startMonth)/12)。

eventExpense(t)、eventIncome(t) 僅在事件發生月份存在，金額為 amountToday * (1+i)**(t/12)。

netNeed(t) = expense(t) + eventExpense(t) - income(t) - eventIncome(t)。允許 netNeed 為負值（代表當月現金流盈餘）。
5.4 反推退休目標資產（避免中途資金短缺）
退休目標為退休當下可動用資產需求，必須涵蓋每月現金流與期末保留金額，而非單純套用 4% 法則。令 qPost=(1+postReturn)**(1/12)。
let required = reserveToday * (1+i)**((N+M)/12);
for (let t=N+M-1; t>=N; t--) {
  required = Math.max(0, (required + netNeed(t)) / qPost);
}
const targetRetirementAssets = required;
此倒推每月最低期初資產，避免後期高額收入掩蓋前期不足。目標不小於零；不另設未輸入的安全緩衝。期末保留金為今日幣值，按一般通膨成長至 endAge。
5.5 退休前缺口、每月儲蓄與今日一次性資金
const gapAtRetirement = Math.max(0, targetRetirementAssets - projectedRetirementAssets);
const surplusAtRetirement = Math.max(0, projectedRetirementAssets - targetRetirementAssets);
const growthOfCurrentAssets = currentAssets * qPre**N;
let factor = 0;
for (let t=0; t<N; t++) factor = factor*qPre + qSave**t;
const requiredMonthlySavings = N > 0
  ? Math.max(0, (targetRetirementAssets-growthOfCurrentAssets)/factor)
  : null;
const additionalMonthlySavings = N > 0
  ? Math.max(0, requiredMonthlySavings-monthlySavings)
  : null;
const requiredExtraLumpSumToday = gapAtRetirement / qPre**N;
若 N=0，顯示「已到預計退休年齡，無累積期間」及當前一次性缺口，不顯示 NaN 或 Infinity。退休目標若為 0，達成率顯示「無需額外目標資產（依本情境）」；不除以 0。其餘達成率 = projected / target * 100，可超過 100%，但進度條視覺限制 100%。
5.6 退休後逐月資產與不足額
let balance = projectedRetirementAssets;
let totalUnfunded = 0;
let firstShortfallMonth = null;
for (let t=N; t<N+M; t++) {
  const raw = balance*qPost - netNeed(t);
  const unfunded = Math.max(0, -raw);
  if (unfunded > 1e-7 && firstShortfallMonth === null) firstShortfallMonth = t;
  totalUnfunded += unfunded;
  balance = Math.max(0, raw);
  // 記錄每月期初/期末餘額、報酬、收入、支出、不足額
}
不假設自動借款；不足額為未能支付的支出，後續收入不視為自動償還歷史缺口。資產可在之後重新累積，但第一次不足紀錄不得消失。若期末餘額低於期末保留目標，也要顯示差額。首次不足年齡 = currentAge + floor(t/12)，並顯示月偏移；剛好花到 0 但未欠支出不算不足。所有金額非有限數須中止並提示，不得渲染錯誤結果。
5.7 名目與實質金額
所有主試算使用未來名目金額。提供顯示切換：每個月份 t 的金額折回今天購買力為 nominal/(1+i)**(t/12)；期末餘額使用 t+1。切換只改顯示，不重新計算現金流。跨期累計若以今日幣值顯示，應逐期折算後再加總。
6. 情境比較
情境	通膨率	退休前報酬	退休後報酬	醫療年增率
壓力情境	4%	0%	-1%	5%
基準情境（示例）	2%	3%	2%	3%
較低通膨情境	1%	4%	3%	2%


均為人工假設、可編輯。預設只變更四項經濟假設；其他輸入保持一致。獨立執行相同計算引擎，對照退休資產目標、預估資產、每月所需儲蓄、首次不足時間與期末餘額。不得將三組結果解讀為機率或最好/最壞的真實邊界。另提供退休年齡對照（原年齡、延後或提前 5 年），無效年齡顯示不適用；不自動移動固定起領年齡。
7. UI / UX 規格
7.1 版面
+---------------------------------------------------------+
| 台灣退休財務規劃模擬器               說明 / 清除 / 匯出 |
+----------------------+----------------------------------+
| 1. 基本資料          | 退休目標資產  | 預估退休資產    |
| 2. 退休生活費        | 資產缺口      | 每月所需儲蓄    |
| 3. 退休收入          | 今日額外一次性投入 / 首次不足  |
| 4. 經濟假設          | 達成率與期末保留資產            |
| 5. 進階設定          |----------------------------------|
|                      | 資產走勢圖                       |
| [開始試算]           | 收入支出圖 / 支出分類圖           |
| [載入示範]           | 情境比較 / 年度試算明細           |
+----------------------+----------------------------------+
| 資料來源 / 假設限制 / 隱私說明                          |
+---------------------------------------------------------+
7.2 視覺設計
- 專業金融 Dashboard，背景 #F8FAFC，主文字 #0F172A，主色 #2563EB。
- 成功/提醒/不足使用可區別的文字與圖示，顏色不作唯一訊息來源。
- 使用系統繁中文字型（例如 Noto Sans TC 已存在時、Microsoft JhengHei、sans-serif）；不強制下載外部字型。
- 1024px 以上雙欄；768–1023px 可採雙欄或單欄；767px 以下單欄。
- 手機寬度 360px 時主內容不得水平溢位；大型資料表允許在獨立容器橫向捲動。
- 表單需鍵盤操作、可見 focus、正確 label、錯誤提示；結果區使用 aria-live polite；一般文字對比至少 4.5:1。
- 金額顯示 Intl.NumberFormat('zh-TW')，例如 NT$ 10,000,000（1,000 萬元）；不可將萬元和元混用。
7.3 結果卡片
1. 今天的每月生活費。
2. 退休第一個月生活費（名目）。
3. 退休目標資產（退休當下名目）。
4. 依目前計畫預估的退休資產。
5. 退休資金缺口或盈餘及達成率。
6. 從今天起所需每月儲蓄及相對現有儲蓄增加額。
7. 若維持目前儲蓄，今日需額外一次投入金額。
8. 首次未能支付支出的年齡與規劃終止時剩餘資產。
9. 累計未支付支出及期末保留目標缺口。
7.4 圖表
- 資產折線圖：X 軸年齡、Y 軸資產金額；標記退休時點、退休目標及首次不足；不可把未支付支出視為負資產。
- 收支圖：退休後每年收入（含一次性）、支出（含一次性）與未支付支出。
- 生活費分類環形圖或水平長條圖：各類別今日每月金額與占比；總額為零時顯示空狀態。
- 情境比較：三組目標資產與預估退休資產並列；文字摘要與表格同步。
- 每張圖表可使用 SVG viewBox 自適應，提供 accessible title/description 及表格替代。
7.5 年度明細
每年一列，欄位：年齡、階段、期初資產、儲蓄、資產報酬、定期收入、一次性收入、生活支出、一次性支出、未支付支出、期末資產。退休前年收入與生活支出標示不適用（只模擬淨儲蓄）；年底按 12 個月加總，期末資產取第 12 個月結餘。每列應符合：期末 = 期初 + 儲蓄 + 報酬 + 收入 - 支出 + 未支付支出。保留退休時點獨立摘要。
8. 資料與隱私
- 使用純前端運算，不傳輸使用者的收入、資產、年齡、生活費至伺服器。
- 禁止 analytics、追蹤像素、第三方外部運算服務、API key、表單傳送。
- GitHub Pages 主機可能具有一般網站存取紀錄；不得聲稱完全匿名。
- localStorage key：tw-retirement-planner:v1，內容含 schemaVersion、inputs、savedAt；只在使用者明確選擇儲存時寫入。提供清除本機資料功能，錯誤需友善提示。
- 不把個人資料加入 URL、Git repository 或 console logs。
- JSON 儲存資料讀取後必須重新驗證；無效資料忽略並告知。
- 使用 textContent 渲染使用者文字，禁止將輸入直接拼入 innerHTML。
- CSV 匯出年度明細、情境摘要及輸入假設（可分檔）；UTF-8 BOM、CRLF、RFC 4180 escaping；自由文字欄位以安全方式處理公式注入（含 =、+、-、@、tab、CR 等危險前綴），數值欄位保持數值。
9. JavaScript 介面契約
// calculator.js：純函數，不直接操作 DOM / localStorage
export function monthlyRate(annualRateDecimal) {}
export function calculateRetirement(normalizedInputs) {}
export function compareScenarios(normalizedInputs, scenarioOverrides) {}
export function aggregateAnnual(monthlyRecords) {}
// validation.js：回傳 { ok, errors, normalizedInputs }
export function validateInputs(rawInputs) {}
calculateRetirement() 回傳至少包含：
{
  monthsToRetirement: 0,
  monthsInRetirement: 0,
  monthlyExpenseToday: 0,
  firstRetirementMonthExpense: 0,
  targetRetirementAssets: 0,
  projectedRetirementAssets: 0,
  gapAtRetirement: 0,
  surplusAtRetirement: 0,
  requiredMonthlySavings: null,
  additionalMonthlySavings: null,
  requiredExtraLumpSumToday: 0,
  achievementRatio: null,
  firstShortfallMonth: null,
  totalUnfunded: 0,
  terminalReserveTarget: 0,
  terminalReserveGap: 0,
  endingBalance: 0,
  monthlyRecords: [],
  annualRecords: []
}
所有輸入和輸出欄位用明確單位註解。原始 UI 百分比與標準化小數不可混用。資料模型須包含 expenseCategories、incomeStreams、oneTimeEvents、planScope、region、housingStatus 與第 4 節所有欄位。空字串不等於 0（選填欄位除外）；拒絕 NaN、Infinity、超出範圍及錯誤年齡順序。輸入變更後標示「結果尚未更新」，直到下一次成功試算。
10. 驗收測試
使用 tests/index.html 執行自動測試，結果顯示 pass/fail。數值比較容許 max(0.01, abs(expected)*1e-9) 元誤差。以下均以無其他收入、支出事件或期末保留金為預設，除非個別指定；其他未指定成長率設為零。
ID	測試條件	預期結果
T01	35 歲→65 歲→90 歲；退休費 40,000/月；所有報酬與通膨 0；資產 0	退休目標 12,000,000；月儲蓄 33,333.333…
T02	T01，已有資產 1,000,000；每月儲蓄 20,000	預估 8,200,000；缺口 3,800,000；月需 30,555.555…；今日額外一次性 3,800,000
T03	65→90；生活費 40,000/月；同期間退休收入 20,000/月；零利率	退休目標 6,000,000
T04	65→90；生活費 30,000/月；67 歲開始領 30,000/月至90；零利率	退休目標 720,000
T05	65→67；生活費 10,000/月；66 歲一次收入 240,000；零利率	退休目標 120,000（不可被後期盈餘抵銷前期需求）
T06	30→65，當前 1,000,000；零儲蓄；年報酬 2%	退休資產 1,000,000 × 1.02^35
T07	30→65；一般生活費 40,000；通膨 2%	退休首月生活費 40,000 × 1.02^35
T08	65→66；資產 120,000；費用 10,000/月；零利率	期末 0，無未支付支出
T09	T08，資產 110,000	第 12 個月首次不足（65 歲 11 個月）；累計不足 10,000
T10	當前即退休，退休目標 120,000，資產 100,000，零利率	所需月儲蓄 null；今日一次性缺口 20,000
T11	所有生活費 0、收入 0、保留金 0	目標 0；達成率 null；無除零
T12	65→66；生活費0；期末保留 100,000；零利率	退休目標 100,000
T13	30→31；退休前報酬 -10%；初始資產 100,000；無儲蓄	退休資產 90,000
T14	65→66；收入起領 65、停止 66	恰好 12 筆收入；下一年不再計入
T15	退休年齡小於目前年齡、負資產、空白必填或 Infinity	阻止計算並標記欄位
T16	退休目標資產作為退休當下期初資產，任一有效情境	逐月重跑應無不足，期末達保留目標（容許浮點誤差）
T17	重新載入、本機儲存關閉	不應留下使用者財務輸入
T18	專案子路徑、手機 360px、鍵盤操作	JS/CSS 正常載入，無主頁水平溢位，表單可操作
T19	任意有效情境	年度明細與逐月記錄對帳一致；三情境不修改基準輸入
T20	CSV 使用含逗號、引號、換行及公式前綴的事件名稱	正確跳脫、Excel 可辨識中文，不執行公式


11. 官方資料參考與更新策略
下列連結於 2026-12-12 查詢，網站須顯示來源與資料年度（實際採用時）。MVP 不抓取即時政府資料；所有預設生活費、報酬及通膨都是情境假設。
- 行政院主計總處，家庭收支調查（2025 年經濟戶長年齡分類）：https://data.gov.tw/dataset/108265 。注意「每戶」與「每人」及支出定義不可混用；戶長年齡不等同全戶皆退休。
- 行政院主計總處，2026 年 9 月 CPI 公告（歷史參考，不宣稱為最新）：https://www.stat.gov.tw/News_Content.aspx?n=2668&s=236759 。單月年增率不可直接當未來長期通膨預測。
- 勞保局，勞保老年年金官方試算：https://www.bli.gov.tw/0100398.html
- 勞保局，勞保老年給付與勞退整合試算：https://www.bli.gov.tw/0109187.html
- 勞保局，勞退月退休金試算：https://www.bli.gov.tw/0104047.html
未來可新增版本化資料檔 data/taiwan-costs.json，每筆須包含 sourceUrl, sourceYear, retrievedDate, geography, unit, definition。未查證數據不得用官方平均名義呈現。
12. 本機開發與部署
12.1 本機測試
因 ES Modules，使用 HTTP server 而非直接雙擊 file://。
python -m http.server 8000
瀏覽 http://localhost:8000/ 及 http://localhost:8000/tests/。Python 只作本機開發工具，不是執行期後端；亦可用其他靜態伺服器。
12.2 GitHub Pages
1. 在 GitHub 建立 public repository，建議名稱 taiwan-retirement-planner。
2. 將所有專案檔案加入 main branch；index.html 位於 repository root。
3. 在本機已初始化並完成 GitHub 認證的 repository 執行：
git add .
git commit -m "feat: Taiwan retirement planner"
git push -u origin main
4. 開啟 GitHub Repository → Settings → Pages。
5. Build and deployment → Source → Deploy from a branch。
6. Branch 選擇 main，目錄選擇 /(root)，儲存。
7. 部署成功後開啟 https://<username>.github.io/taiwan-retirement-planner/（替換成實際帳號及 repository 名稱）。
8. 確認 HTTPS、行動版、JS/CSS、試算及 CSV 功能；檢查 browser console 無錯誤。
參考：https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
13. 開發優先順序與 Definition of Done
Phase 1 — 計算核心
- [ ] 建立 input schema、validation、純函數 calculator。
- [ ] 實作逐月現金流及倒推資產目標。
- [ ] 通過數值、零利率、負報酬及邊界測試。
Phase 2 — 網站介面
- [ ] 完成繁體中文表單、生活費範例與退休收入設定。
- [ ] 完成結果卡片、資產走勢、收支及支出分類。
- [ ] 完成情境比較、年度表格、名目/今日幣值切換。
Phase 3 — 品質與部署
- [ ] 完成選擇性本機儲存、清除資料、CSV 匯出。
- [ ] 完成 RWD、鍵盤操作、資料驗證、資安與隱私檢查。
- [ ] 所有驗收測試通過；README 說明執行、公式與限制。
- [ ] GitHub Pages 正常呈現，無後端依賴、無外部執行期套件。
Phase 4 — 選配（不阻塞 MVP）
分段生活費、不同成員退休年齡、照護期間支出情境、年度報酬率序列與資產報酬順序風險、多計畫比較、列印版報告。若未經證實的金融或政府給付模型，不得以精確預測名義上線。
14. 給 AI Coding Agent 的執行指令
請依照本 spec.md 完成可直接部署於 GitHub Pages 的專案。優先建立並測試純函數計算引擎，再開發 UI。只使用 HTML/CSS/Vanilla JavaScript，禁止引入 React、Vue、Node.js 後端、資料庫或需要 API 金鑰的服務。請建立實際完整檔案，不使用 TODO 取代 MVP 功能；所有示範值、公式、金額口徑與假設須如實標記。完成後提供檔案清單、本機測試結果、限制及部署操作步驟；若未實際部署，明確說明尚未部署，勿捏造網址或成功狀態。