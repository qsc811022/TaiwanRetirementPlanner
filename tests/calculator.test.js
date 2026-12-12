import { defaultRawInputs } from '../js/presets.js';
import { validateInputs } from '../js/validation.js';
import { monthlyRate, calculateRetirement, compareScenarios, aggregateAnnual, recordsInTodayMoney } from '../js/calculator.js';
import { STORAGE_KEY, savePlan, loadSavedPlan, clearSavedPlan } from '../js/storage.js';
import { createCsv, buildInputsCsv, buildAnnualCsv, buildScenarioCsv } from '../js/export.js';

const near = (actual, expected) => {
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > Math.max(0.01, Math.abs(expected) * 1e-9)) throw new Error(`預期 ${expected}，實際 ${actual}`);
};
const assert = (condition, message = '斷言失敗') => { if (!condition) throw new Error(message); };
function raw(overrides = {}) {
  const input = defaultRawInputs();
  Object.assign(input, { currentAge: 35, retirementAge: 65, endAge: 90, currentAssets: 0, monthlySavings: 0, monthlyIncome: '', currentExpenses: '', inflationPct: 0, preReturnPct: 0, postReturnPct: 0, healthInflationPct: 0, savingsGrowthPct: 0, incomeStreams: [] }, overrides);
  input.expenseCategories = input.expenseCategories.map(c => ({ ...c, amountToday: c.key === 'food' ? 40000 : 0 }));
  return input;
}
function normalized(input) {
  const validation = validateInputs(input);
  assert(validation.ok, JSON.stringify(validation.errors));
  return validation.normalizedInputs;
}
const calc = input => calculateRetirement(normalized(input));
function expense(input, value) { input.expenseCategories[0].amountToday = value; return input; }
function income(amount, startAge, stopAge, growthPct = 0) { return { label: '測試收入', monthlyAmount: amount, startAge, stopAge, growthPct }; }
function event(age, amountToday, type) { return { label: '測試事件', age, amountToday, type }; }

export function runTests() {
  const results = [];
  const test = (id, description, fn) => {
    try { fn(); results.push({ id, description, pass: true }); }
    catch (error) { results.push({ id, description, pass: false, message: error.message }); }
  };
  test('T01', '零利率退休目標與所需儲蓄', () => { const r = calc(raw()); near(r.targetRetirementAssets, 12000000); near(r.requiredMonthlySavings, 12000000 / 360); });
  test('T02', '已有資產、月儲蓄、缺口與一次投入', () => {
    const r = calc(raw({ currentAssets: 1e6, monthlySavings: 20000 }));
    near(r.projectedRetirementAssets, 8200000); near(r.gapAtRetirement, 3800000); near(r.requiredMonthlySavings, 11000000 / 360); near(r.requiredExtraLumpSumToday, 3800000);
  });
  test('T03', '退休收入抵減支出', () => { near(calc(raw({ currentAge: 65, incomeStreams: [income(20000, 65, 90)] })).targetRetirementAssets, 6000000); });
  test('T04', '延後起領的前兩年需求', () => { near(calc(expense(raw({ currentAge: 65, incomeStreams: [income(30000, 67, 90)] }), 30000)).targetRetirementAssets, 720000); });
  test('T05', '後期一次收入不能抵銷前期缺口', () => { near(calc(expense(raw({ currentAge: 65, endAge: 67, oneTimeEvents: [event(66, 240000, 'income')] }), 10000)).targetRetirementAssets, 120000); });
  test('T06', '有效年報酬轉月複利', () => { near(calc(raw({ currentAge: 30, currentAssets: 1e6, preReturnPct: 2 })).projectedRetirementAssets, 1e6 * 1.02 ** 35); near((1 + monthlyRate(0.02)) ** 12, 1.02); });
  test('T07', '退休首月通膨', () => { near(calc(raw({ currentAge: 30, inflationPct: 2 })).firstRetirementMonthExpense, 40000 * 1.02 ** 35); });
  test('T08', '剛好花完不算不足', () => { const r = calc(expense(raw({ currentAge: 65, endAge: 66, currentAssets: 120000 }), 10000)); near(r.endingBalance, 0); near(r.totalUnfunded, 0); assert(r.firstShortfallMonth === null); });
  test('T09', '第 12 個月首次不足', () => { const r = calc(expense(raw({ currentAge: 65, endAge: 66, currentAssets: 110000 }), 10000)); assert(r.firstShortfallMonth === 11); near(r.totalUnfunded, 10000); });
  test('T10', '無累積期間不除以零', () => { const r = calc(expense(raw({ currentAge: 65, endAge: 66, currentAssets: 100000 }), 10000)); assert(r.requiredMonthlySavings === null && r.additionalMonthlySavings === null); near(r.requiredExtraLumpSumToday, 20000); });
  test('T11', '零目標的達成率為 null', () => { const r = calc(expense(raw(), 0)); near(r.targetRetirementAssets, 0); assert(r.achievementRatio === null); });
  test('T12', '期末保留資產', () => { near(calc(expense(raw({ currentAge: 65, endAge: 66, reserveToday: 100000 }), 0)).targetRetirementAssets, 100000); });
  test('T13', '負報酬', () => { near(calc(raw({ currentAge: 30, retirementAge: 31, currentAssets: 100000, preReturnPct: -10 })).projectedRetirementAssets, 90000); });
  test('T14', '停止年齡不含當年', () => {
    const r = calc(expense(raw({ currentAge: 65, endAge: 67, incomeStreams: [income(1000, 65, 66)] }), 0));
    assert(r.monthlyRecords.filter(m => m.regularIncome > 0).length === 12); near(r.monthlyRecords[12].regularIncome, 0);
  });
  test('T15', '拒絕年齡錯序、負資產、空白、非有限數及非法分類', () => {
    for (const change of [{ retirementAge: 34 }, { currentAssets: -1 }, { currentAge: '' }, { currentAssets: Infinity }, { preReturnPct: 'NaN' }, { monthlySavings: false }, { expenseCategories: [] }, { incomeStreams: [income(1, 65, 65)] }, { oneTimeEvents: [event(90, 1, 'expense')] }]) assert(!validateInputs({ ...raw(), ...change }).ok, JSON.stringify(change));
    assert(validateInputs(raw({ monthlyIncome: '', currentExpenses: '' })).ok);
  });
  test('T16', '倒推目標可逐月支應且滿足保留金', () => {
    // Includes delayed income, negative return, deflation, events, and extreme allowed rates.
    const cases = [raw(), defaultRawInputs(), raw({ inflationPct: -5, postReturnPct: -50, endAge: 120 }), raw({ postReturnPct: 30, reserveToday: 100000, oneTimeEvents: [event(70, 1e6, 'expense'), event(75, 2e6, 'income')], incomeStreams: [income(40000, 70, 85, 2)] })];
    for (const item of cases) {
      const n = normalized(item); const first = calculateRetirement(n);
      const retired = { ...n, currentAge: n.retirementAge, currentAssets: first.targetRetirementAssets, monthlySavings: 0,
        expenseCategories: n.expenseCategories.map(c => ({ ...c, amountToday: c.amountToday * (1 + (c.isHealth ? n.healthInflation : n.inflation)) ** (n.retirementAge - n.currentAge) })),
        reserveToday: n.reserveToday * (1 + n.inflation) ** (n.retirementAge - n.currentAge),
        oneTimeEvents: n.oneTimeEvents.map(e => ({ ...e, amountToday: e.amountToday * (1 + n.inflation) ** (n.retirementAge - n.currentAge) })),
      };
      const rerun = calculateRetirement(retired);
      assert(rerun.totalUnfunded < Math.max(0.01, first.targetRetirementAssets * 1e-9), '倒推目標出現不足');
      assert(rerun.endingBalance + Math.max(0.01, first.terminalReserveTarget * 1e-9) >= first.terminalReserveTarget, '未達保留金');
    }
  });
  test('T17', '儲存須主動開啟、重載驗證、清除與錯誤處理', () => {
    const memory = new Map();
    const store = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) };
    savePlan(defaultRawInputs(), false, store); assert(!memory.has(STORAGE_KEY)); assert(loadSavedPlan(store).status === 'empty');
    assert(savePlan(defaultRawInputs(), true, store).saved); assert(loadSavedPlan(store).status === 'loaded');
    clearSavedPlan(store); assert(loadSavedPlan(store).status === 'empty');
    store.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, savedAt: new Date().toISOString(), inputs: raw({ currentAssets: -1 }) })); assert(loadSavedPlan(store).status === 'invalid');
    store.setItem(STORAGE_KEY, '{'); assert(loadSavedPlan(store).status === 'error');
    const blocked = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } };
    assert(loadSavedPlan(blocked).status === 'error'); assert(!savePlan(raw(), true, blocked).ok); assert(!clearSavedPlan(blocked).ok);
  });
  test('T19', '年度對帳、原始輸入不變與情境覆蓋限制', () => {
    const n = normalized(defaultRawInputs()); const before = JSON.stringify(n); const r = calculateRetirement(n);
    for (const year of r.annualRecords) near(year.closingBalance, year.openingBalance + year.savings + year.investmentReturn + year.regularIncome + year.eventIncome - year.livingExpense - year.eventExpense + year.unfunded);
    assert(aggregateAnnual(r.monthlyRecords).length === n.endAge - n.currentAge);
    const comparisons = compareScenarios(n, n.scenarios.map(s => ({ ...s, currentAssets: 0 })));
    assert(JSON.stringify(n) === before); assert(comparisons.length === 3 && comparisons.every(s => s.inputs.currentAssets === n.currentAssets));
    for (const key of ['savings', 'livingExpense', 'regularIncome', 'unfunded']) near(r.annualRecords.reduce((sum, a) => sum + a[key], 0), r.monthlyRecords.reduce((sum, m) => sum + m[key], 0));
  });
  test('T20', 'CSV BOM、CRLF、逗號引號換行與公式注入防護', () => {
    const csv = createCsv([['中文,「名稱」', '含"引號"\n換行', '=1+1', '+SUM(A1)', '-危險', '@公式', '\t攻擊', '\r攻擊', '  =公式', -123.5]]);
    assert(csv.startsWith('\uFEFF')); assert(csv.endsWith('\r\n')); assert(csv.includes('"含""引號""\n換行"'));
    for (const name of ['=1+1', '+SUM(A1)', '-危險', '@公式', '\t攻擊', '\r攻擊', '  =公式']) assert(csv.includes(`"'${name}"`));
    assert(csv.includes(',-123.5\r\n'));
    const input = normalized(raw({ oneTimeEvents: [{ ...event(70, 100, 'expense'), label: '=HYPERLINK("bad")' }] }));
    const result = calculateRetirement(input);
    assert(buildInputsCsv(input).includes('"\'=HYPERLINK(""bad"")"'));
    assert(buildAnnualCsv(result).includes('期初資產')); assert(buildScenarioCsv(input, result, compareScenarios(input)).includes('壓力情境'));
  });
  test('E01', '醫療增長取代通膨；一次事件第一個月入帳', () => {
    const input = expense(raw({ currentAge: 64, retirementAge: 65, endAge: 66, inflationPct: 2, healthInflationPct: 3, oneTimeEvents: [event(65, 10000, 'expense')] }), 0);
    input.expenseCategories.find(c => c.key === 'health').amountToday = 1000;
    const r = calc(input); near(r.firstRetirementMonthExpense, 1030); near(r.monthlyRecords[12].eventExpense, 10200); near(r.monthlyRecords[13].eventExpense, 0);
  });
  test('E02', '退休前起領按實際起領時間成長；停止後不計', () => {
    const r = calc(expense(raw({ currentAge: 60, incomeStreams: [income(1000, 60, 66, 2)] }), 0)); near(r.monthlyRecords[60].regularIncome, 1000 * 1.02 ** 5); near(r.monthlyRecords[72].regularIncome, 0);
  });
  test('E03', '後期資產恢復不清除歷史不足', () => {
    const r = calc(expense(raw({ currentAge: 65, endAge: 67, incomeStreams: [income(30000, 66, 67)] }), 10000));
    assert(r.firstShortfallMonth === 0); near(r.totalUnfunded, 120000); near(r.endingBalance, 240000);
  });
  test('E04', '逐月折回今天購買力，期末採 t+1', () => {
    const n = normalized(defaultRawInputs()); const r = calculateRetirement(n); const real = recordsInTodayMoney(r.monthlyRecords, n.inflation);
    near(real[0].closingBalance, r.monthlyRecords[0].closingBalance / 1.02 ** (1 / 12));
    const year = aggregateAnnual(real)[35]; near(year.livingExpense, real.slice(420, 432).reduce((sum, m) => sum + m.livingExpense, 0));
    assert(r.monthlyRecords[1].closingBalance !== real[1].closingBalance);
  });
  test('E05', '同一給付月領與一次領互斥', () => {
    const input = raw({ incomeStreams: [{ ...income(20000, 65, 90), benefitSource: 'laborPension' }], oneTimeEvents: [{ ...event(65, 1e6, 'income'), benefitSource: 'laborPension' }] });
    assert(!validateInputs(input).ok);
  });
  test('E06', '成長儲蓄反推後可達退休目標', () => {
    const input = raw({ preReturnPct: 3, savingsGrowthPct: 2 }); const first = calc(input);
    const rerun = calc({ ...input, monthlySavings: first.requiredMonthlySavings }); near(rerun.projectedRetirementAssets, first.targetRetirementAssets);
  });
  return results;
}
