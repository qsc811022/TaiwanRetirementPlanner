// presets.js：預設值、範例與來源說明。
// 所有金額單位：新台幣元（TWD）。所有百分比欄位（*Pct）為 UI 百分數（2 表示 2%）。
// 以下數字皆為人工設計的情境假設，不是官方平均、最低生活費或投資建議。

/** 生活費分類定義。isHealth=true 的分類以醫療支出年增率成長，取代一般通膨。 */
export const EXPENSE_CATEGORIES = Object.freeze([
  { key: 'food', label: '飲食', isHealth: false },
  { key: 'housing', label: '住宅租金/房貸/維護', isHealth: false },
  { key: 'utilities', label: '水電瓦斯通訊', isHealth: false },
  { key: 'transport', label: '交通', isHealth: false },
  { key: 'health', label: '醫療及保險', isHealth: true },
  { key: 'leisure', label: '娛樂旅遊', isHealth: false },
  { key: 'other', label: '日用品及其他', isHealth: false },
]);

/** 生活費範例（今天每月新台幣元）。人工假設案例。 */
export const EXPENSE_TIERS = Object.freeze({
  basic: {
    label: '基本型範例',
    amounts: { food: 8000, housing: 5000, utilities: 2000, transport: 1500, health: 3000, leisure: 2000, other: 3500 },
  },
  standard: {
    label: '一般型範例',
    amounts: { food: 10000, housing: 10000, utilities: 2500, transport: 2500, health: 4000, leisure: 5000, other: 6000 },
  },
  comfortable: {
    label: '寬裕型範例',
    amounts: { food: 15000, housing: 18000, utilities: 3000, transport: 5000, health: 6000, leisure: 10000, other: 8000 },
  },
});

export const DEFAULT_TIER = 'standard';

export const REGIONS = Object.freeze(['臺北市', '新北市', '桃園市', '臺中市', '臺南市', '高雄市', '其他縣市']);

export const HOUSING_STATUSES = Object.freeze([
  { value: 'own-no-mortgage', label: '自有無貸款', hint: '自有無貸款：住宅費可只估管理費、修繕與房屋稅等持有成本；大型修繕可用「一次性支出」模擬。' },
  { value: 'own-mortgage', label: '自有有貸款', hint: '自有有貸款：若房貸在退休期間結束，本版本尚不支援分段生活費，可視需要以平均值估算。' },
  { value: 'rent', label: '租屋', hint: '租屋：退休後仍需長期支付租金，請確認住宅費足以涵蓋租金與可能的漲幅。' },
  { value: 'with-family', label: '與家人同住', hint: '與家人同住：請依實際分攤的家用、水電與修繕費用估算住宅費。' },
]);

export const PLAN_SCOPES = Object.freeze([
  { value: 'single', label: '單人' },
  { value: 'family', label: '家庭' },
]);

/** 預設定期退休收入（金額皆為 0，由使用者查詢官方試算後填寫）。 */
export function defaultIncomeStreams() {
  return [
    { label: '勞保老年年金', monthlyAmount: 0, startAge: 65, stopAge: '', growthPct: 0, benefitSource: 'laborInsurance' },
    { label: '勞工退休金（月領）', monthlyAmount: 0, startAge: 65, stopAge: '', growthPct: 0, benefitSource: 'laborPension' },
    { label: '國民年金 / 其他退休給付', monthlyAmount: 0, startAge: 65, stopAge: '', growthPct: 0 },
    { label: '租金 / 其他收入', monthlyAmount: 0, startAge: 65, stopAge: '', growthPct: 0 },
  ];
}

/** 原始（UI）輸入的預設示範值。百分比欄位為百分數。 */
export function defaultRawInputs() {
  const tier = EXPENSE_TIERS[DEFAULT_TIER].amounts;
  return {
    currentAge: 30, // 歲
    retirementAge: 65, // 歲
    endAge: 90, // 歲
    currentAssets: 500000, // 元
    monthlySavings: 15000, // 元/月
    monthlyIncome: 60000, // 元/月，選填
    currentExpenses: 35000, // 元/月，選填
    savingsGrowthPct: 0, // %/年
    reserveToday: 0, // 元，今天幣值
    planScope: 'single',
    region: '其他縣市',
    housingStatus: 'own-no-mortgage',
    expenseTier: DEFAULT_TIER,
    expenseCategories: EXPENSE_CATEGORIES.map((c) => ({ key: c.key, amountToday: tier[c.key] })),
    incomeStreams: defaultIncomeStreams(),
    oneTimeEvents: [],
    inflationPct: 2,
    preReturnPct: 3,
    postReturnPct: 2,
    healthInflationPct: 3,
    scenarios: defaultScenarios(),
  };
}

/** 三情境：只改四項經濟假設（百分數）。人工假設、可編輯，不代表機率或真實邊界。 */
export function defaultScenarios() {
  return [
    { id: 'stress', label: '壓力情境', inflationPct: 4, preReturnPct: 0, postReturnPct: -1, healthInflationPct: 5 },
    { id: 'base', label: '基準情境（示例）', inflationPct: 2, preReturnPct: 3, postReturnPct: 2, healthInflationPct: 3 },
    { id: 'lowInflation', label: '較低通膨情境', inflationPct: 1, preReturnPct: 4, postReturnPct: 3, healthInflationPct: 2 },
  ];
}

/** 官方資料參考（2026-12-12 查詢）。MVP 不抓取即時資料。 */
export const SOURCES = Object.freeze([
  {
    label: '行政院主計總處，家庭收支調查（2025 年經濟戶長年齡分類）',
    url: 'https://data.gov.tw/dataset/108265',
    note: '「每戶」與「每人」及支出定義不可混用；戶長年齡不等同全戶皆退休。本工具未直接採用其數值。',
  },
  {
    label: '行政院主計總處，2026 年 9 月 CPI 公告（歷史參考）',
    url: 'https://www.stat.gov.tw/News_Content.aspx?n=2668&s=236759',
    note: '單月年增率不可直接當作未來長期通膨預測。',
  },
  { label: '勞保局，勞保老年年金官方試算', url: 'https://www.bli.gov.tw/0100398.html', note: '' },
  { label: '勞保局，勞保老年給付與勞退整合試算', url: 'https://www.bli.gov.tw/0109187.html', note: '' },
  { label: '勞保局，勞退月退休金試算', url: 'https://www.bli.gov.tw/0104047.html', note: '' },
]);

export const SOURCES_RETRIEVED_DATE = '2026-12-12';
