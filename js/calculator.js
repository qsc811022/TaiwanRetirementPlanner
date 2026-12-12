// Pure monthly model. All amounts are nominal TWD unless explicitly named Today.
// Rates are effective annual decimals (0.02 = 2%). No rounding in calculations.
import { RATE_FIELDS } from './validation.js';

const EPSILON = 1e-7;
function finite(value) {
  if (!Number.isFinite(value)) throw new RangeError('試算金額超出可計算範圍，請調整金額、期間或成長率。');
  return value;
}
export function monthlyRate(annualRateDecimal) {
  if (!Number.isFinite(annualRateDecimal) || annualRateDecimal <= -1) throw new RangeError('年利率須為大於 -100% 的有限數字。');
  return Math.pow(1 + annualRateDecimal, 1 / 12) - 1;
}

/** Monthly rows use month t for cash flow and month t+1 for closing assets. */
export function calculateRetirement(input) {
  const N = 12 * (input.retirementAge - input.currentAge);
  const M = 12 * (input.endAge - input.retirementAge);
  if (!Number.isInteger(N) || !Number.isInteger(M) || N < 0 || M < 12 || N + M > 1224) throw new RangeError('模擬期間無效，請先驗證輸入。');
  const qPre = 1 + monthlyRate(input.preReturn);
  const qPost = 1 + monthlyRate(input.postReturn);
  const qSave = 1 + monthlyRate(input.savingsGrowth);
  const inflationFactor = t => Math.pow(1 + input.inflation, t / 12);
  const generalToday = input.expenseCategories.filter(c => !c.isHealth).reduce((sum, c) => sum + c.amountToday, 0);
  const healthToday = input.expenseCategories.filter(c => c.isHealth).reduce((sum, c) => sum + c.amountToday, 0);
  const monthlyRecords = [];
  const retirementCash = [];
  for (let t = N; t < N + M; t++) {
    const livingExpense = finite(generalToday * inflationFactor(t) + healthToday * Math.pow(1 + input.healthInflation, t / 12));
    let regularIncome = 0;
    let eventIncome = 0;
    let eventExpense = 0;
    for (const stream of input.incomeStreams) {
      const start = 12 * (stream.startAge - input.currentAge);
      const stop = 12 * (stream.stopAge - input.currentAge);
      if (start <= t && t < stop) regularIncome += stream.monthlyAmount * Math.pow(1 + stream.growth, (t - start) / 12);
    }
    for (const event of input.oneTimeEvents) {
      if (t === 12 * (event.age - input.currentAge)) {
        const amount = finite(event.amountToday * inflationFactor(t));
        if (event.type === 'income') eventIncome += amount;
        else eventExpense += amount;
      }
    }
    const netNeed = finite(livingExpense + eventExpense - regularIncome - eventIncome);
    retirementCash.push({ livingExpense, regularIncome: finite(regularIncome), eventIncome: finite(eventIncome), eventExpense: finite(eventExpense), netNeed });
  }
  const terminalReserveTarget = finite(input.reserveToday * inflationFactor(N + M));
  let targetRetirementAssets = terminalReserveTarget;
  for (let k = M - 1; k >= 0; k--) targetRetirementAssets = finite(Math.max(0, (targetRetirementAssets + retirementCash[k].netNeed) / qPost));

  let balance = input.currentAssets;
  let savingsFactor = 0;
  for (let t = 0; t < N; t++) {
    const openingBalance = balance;
    const investmentReturn = balance * (qPre - 1);
    const savings = input.monthlySavings * qSave ** t;
    balance = finite(balance * qPre + savings);
    savingsFactor = finite(savingsFactor * qPre + qSave ** t);
    monthlyRecords.push({ t, age: input.currentAge + Math.floor(t / 12), phase: 'accumulation', openingBalance, savings, investmentReturn, regularIncome: 0, eventIncome: 0, livingExpense: 0, eventExpense: 0, unfunded: 0, closingBalance: balance });
  }
  const projectedRetirementAssets = finite(balance);
  const gapAtRetirement = Math.max(0, targetRetirementAssets - balance);
  const surplusAtRetirement = Math.max(0, balance - targetRetirementAssets);
  const requiredMonthlySavings = N > 0 ? finite(Math.max(0, (targetRetirementAssets - input.currentAssets * qPre ** N) / savingsFactor)) : null;
  const additionalMonthlySavings = N > 0 ? Math.max(0, requiredMonthlySavings - input.monthlySavings) : null;
  let firstShortfallMonth = null;
  let totalUnfunded = 0;
  for (let t = N; t < N + M; t++) {
    const cash = retirementCash[t - N];
    const openingBalance = balance;
    const investmentReturn = finite(balance * (qPost - 1));
    const raw = finite(balance * qPost - cash.netNeed);
    const unfunded = Math.max(0, -raw);
    if (unfunded > EPSILON && firstShortfallMonth === null) firstShortfallMonth = t;
    totalUnfunded = finite(totalUnfunded + unfunded);
    balance = Math.max(0, raw);
    monthlyRecords.push({ t, age: input.currentAge + Math.floor(t / 12), phase: 'retirement', openingBalance, savings: 0, investmentReturn, ...cash, unfunded, closingBalance: balance });
  }
  const output = {
    monthsToRetirement: N, monthsInRetirement: M,
    monthlyExpenseToday: finite(generalToday + healthToday),
    firstRetirementMonthExpense: retirementCash[0].livingExpense,
    targetRetirementAssets, projectedRetirementAssets, gapAtRetirement, surplusAtRetirement,
    requiredMonthlySavings, additionalMonthlySavings,
    requiredExtraLumpSumToday: finite(gapAtRetirement / qPre ** N),
    achievementRatio: targetRetirementAssets > 0 ? finite(projectedRetirementAssets / targetRetirementAssets * 100) : null,
    firstShortfallMonth, totalUnfunded, terminalReserveTarget,
    terminalReserveGap: Math.max(0, terminalReserveTarget - balance),
    endingBalance: finite(balance), monthlyRecords,
    annualRecords: aggregateAnnual(monthlyRecords),
  };
  assertFinite(output);
  return output;
}

/** Only the four explicitly permitted raw percentage overrides are accepted. */
export function compareScenarios(normalizedInputs, scenarioOverrides = normalizedInputs.scenarios) {
  return scenarioOverrides.map((scenario, index) => {
    const overrides = {};
    for (const [field, spec] of Object.entries(RATE_FIELDS)) {
      const value = scenario[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < spec.min || value > spec.max) throw new RangeError(`情境 ${index + 1} 的${spec.label}無效。`);
      overrides[spec.key] = value / 100;
    }
    const inputs = { ...normalizedInputs, ...overrides };
    return { id: scenario.id, label: scenario.label, inputs, result: calculateRetirement(inputs) };
  });
}

export function aggregateAnnual(monthlyRecords) {
  const years = [];
  for (let index = 0; index < monthlyRecords.length; index += 12) {
    const months = monthlyRecords.slice(index, index + 12);
    const first = months[0];
    const row = { age: first.age, phase: first.phase, startMonth: first.t, endMonth: months.at(-1).t + 1, openingBalance: first.openingBalance, closingBalance: months.at(-1).closingBalance };
    for (const key of ['savings', 'investmentReturn', 'regularIncome', 'eventIncome', 'livingExpense', 'eventExpense', 'unfunded']) row[key] = finite(months.reduce((sum, m) => sum + m[key], 0));
    years.push(row);
  }
  return years;
}

/** Display-only conversion. Closing assets use t+1; flows use their own t. */
export function recordsInTodayMoney(monthlyRecords, inflation) {
  return monthlyRecords.map(row => {
    const copy = { ...row };
    for (const key of ['openingBalance', 'savings', 'investmentReturn', 'regularIncome', 'eventIncome', 'livingExpense', 'eventExpense', 'unfunded']) copy[key] /= (1 + inflation) ** (row.t / 12);
    copy.closingBalance /= (1 + inflation) ** ((row.t + 1) / 12);
    return copy;
  });
}

function assertFinite(value) {
  if (typeof value === 'number') finite(value);
  else if (value && typeof value === 'object') Object.values(value).forEach(assertFinite);
}
