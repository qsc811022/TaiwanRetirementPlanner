// Raw *Pct fields use percentage points; normalized rates use annual decimals.
import { EXPENSE_CATEGORIES, REGIONS, HOUSING_STATUSES } from './presets.js';

export const RATE_FIELDS = Object.freeze({
  inflationPct: { key: 'inflation', min: -5, max: 20, label: '通膨率' },
  preReturnPct: { key: 'preReturn', min: -50, max: 30, label: '退休前報酬率' },
  postReturnPct: { key: 'postReturn', min: -50, max: 30, label: '退休後報酬率' },
  healthInflationPct: { key: 'healthInflation', min: -5, max: 30, label: '醫療年增率' },
});
export const BENEFIT_SOURCES = Object.freeze([
  { value: 'none', label: '其他／無指定專戶' },
  { value: 'laborInsurance', label: '同一筆勞保老年給付' },
  { value: 'laborPension', label: '同一筆勞退專戶' },
]);

/** Validate all untrusted UI / persisted data. Amounts: TWD; ages: whole years. */
export function validateInputs(rawInputs) {
  const errors = {};
  const warnings = [];
  const raw = rawInputs && typeof rawInputs === 'object' && !Array.isArray(rawInputs) ? rawInputs : {};
  const number = (value, path, label, min, max, integer = false, optional = false) => {
    const blank = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
    if (blank && optional) return null;
    const validType = typeof value === 'number' || typeof value === 'string';
    const parsed = validType && !blank ? Number(value) : NaN;
    if (!Number.isFinite(parsed) || parsed < min || parsed > max || (integer && !Number.isInteger(parsed))) {
      errors[path] = `${label}須為 ${min.toLocaleString('zh-TW')}–${max.toLocaleString('zh-TW')} 的${integer ? '整數' : '有限數字'}。`;
      return 0;
    }
    return parsed;
  };
  const text = (value, path, label) => {
    if (typeof value !== 'string' || !value.trim() || value.length > 120) {
      errors[path] = `${label}須填寫 1–120 個字。`;
      return '';
    }
    return value.trim();
  };
  const choice = (value, options, path, label) => {
    if (!options.includes(value)) errors[path] = `請選擇有效的${label}。`;
    return value;
  };
  const list = (value, path) => {
    if (!Array.isArray(value) || value.length > 100 || value.some(v => !v || typeof v !== 'object' || Array.isArray(v))) {
      errors[path] = '資料格式錯誤，每類最多可設定 100 筆。';
      return [];
    }
    return value;
  };
  const out = {
    currentAge: number(raw.currentAge, 'currentAge', '目前年齡', 18, 119, true),
    retirementAge: number(raw.retirementAge, 'retirementAge', '退休年齡', 18, 119, true),
    endAge: number(raw.endAge, 'endAge', '規劃終止年齡', 19, 120, true),
    currentAssets: number(raw.currentAssets, 'currentAssets', '目前可動用資產', 0, 1e10),
    monthlySavings: number(raw.monthlySavings, 'monthlySavings', '每月實際儲蓄', 0, 1e7),
    monthlyIncome: number(raw.monthlyIncome, 'monthlyIncome', '每月稅後收入', 0, 1e7, false, true),
    currentExpenses: number(raw.currentExpenses, 'currentExpenses', '每月目前支出', 0, 1e7, false, true),
    reserveToday: number(raw.reserveToday, 'reserveToday', '期末保留資產', 0, 1e10),
    savingsGrowth: number(raw.savingsGrowthPct, 'savingsGrowthPct', '年儲蓄成長率', -20, 20) / 100,
    planScope: choice(raw.planScope, ['single', 'family'], 'planScope', '規劃口徑'),
    region: choice(raw.region, REGIONS, 'region', '地區'),
    housingStatus: choice(raw.housingStatus, HOUSING_STATUSES.map(s => s.value), 'housingStatus', '住宅狀況'),
  };
  if (out.retirementAge < out.currentAge) errors.retirementAge = '退休年齡不得小於目前年齡。';
  if (out.endAge <= out.retirementAge) errors.endAge = '規劃終止年齡須至少比退休年齡大 1 歲。';
  for (const [field, spec] of Object.entries(RATE_FIELDS)) out[spec.key] = number(raw[field], field, spec.label, spec.min, spec.max) / 100;

  const categories = list(raw.expenseCategories, 'expenseCategories');
  if (categories.length !== EXPENSE_CATEGORIES.length || new Set(categories.map(c => c.key)).size !== EXPENSE_CATEGORIES.length ||
      categories.some(c => !EXPENSE_CATEGORIES.some(def => def.key === c.key))) errors.expenseCategories = '生活費須包含完整且不重複的七個分類。';
  out.expenseCategories = categories.map((c, index) => ({
    key: c.key,
    isHealth: EXPENSE_CATEGORIES.find(def => def.key === c.key)?.isHealth ?? false,
    amountToday: number(c.amountToday, `expenseCategories.${index}.amountToday`, '每月分類生活費', 0, 1e7, true),
  }));
  const benefitSource = (value, path) => choice(value ?? 'none', BENEFIT_SOURCES.map(s => s.value), path, '給付來源');
  out.incomeStreams = list(raw.incomeStreams, 'incomeStreams').map((s, index) => {
    const path = `incomeStreams.${index}`;
    const income = {
      label: text(s.label, `${path}.label`, '收入名稱'),
      monthlyAmount: number(s.monthlyAmount, `${path}.monthlyAmount`, '每月收入', 0, 1e7),
      startAge: number(s.startAge, `${path}.startAge`, '起領年齡', 18, 120, true),
      stopAge: number(s.stopAge === '' || s.stopAge === undefined ? out.endAge : s.stopAge, `${path}.stopAge`, '停止年齡', 18, 120, true),
      growth: number(s.growthPct, `${path}.growthPct`, '收入年調整率', -20, 20) / 100,
      benefitSource: benefitSource(s.benefitSource, `${path}.benefitSource`),
    };
    if (income.stopAge <= income.startAge) errors[`${path}.stopAge`] = '停止年齡須大於起領年齡（停止當年不再計入）。';
    if (income.monthlyAmount > 0 && income.startAge < out.retirementAge) warnings.push(`「${income.label}」退休前已起領；只計入退休後部分，先前收入請自行反映至儲蓄。`);
    return income;
  });
  out.oneTimeEvents = list(raw.oneTimeEvents, 'oneTimeEvents').map((e, index) => {
    const path = `oneTimeEvents.${index}`;
    return {
      label: text(e.label, `${path}.label`, '事件名稱'),
      age: number(e.age, `${path}.age`, '事件年齡', out.retirementAge, out.endAge - 1, true),
      amountToday: number(e.amountToday, `${path}.amountToday`, '一次性金額', 0, 1e10),
      type: choice(e.type, ['income', 'expense'], `${path}.type`, '事件類型'),
      benefitSource: benefitSource(e.benefitSource, `${path}.benefitSource`),
    };
  });
  for (const source of ['laborInsurance', 'laborPension']) {
    const monthly = out.incomeStreams.filter(s => s.benefitSource === source && s.monthlyAmount > 0);
    const lumps = out.oneTimeEvents.filter(e => e.type === 'income' && e.benefitSource === source && e.amountToday > 0);
    if ((monthly.length && lumps.length) || monthly.length > 1 || lumps.length > 1) {
      out.incomeStreams.forEach((s, i) => { if (s.benefitSource === source && s.monthlyAmount > 0) errors[`incomeStreams.${i}.benefitSource`] = '同一筆給付／專戶不可重複登錄，月領與一次領須擇一。'; });
      out.oneTimeEvents.forEach((e, i) => { if (e.type === 'income' && e.benefitSource === source && e.amountToday > 0) errors[`oneTimeEvents.${i}.benefitSource`] = '同一筆給付／專戶不可重複登錄，月領與一次領須擇一。'; });
    }
  }
  if (out.monthlyIncome !== null && out.currentExpenses !== null && out.monthlySavings > out.monthlyIncome - out.currentExpenses) warnings.push('每月儲蓄高於稅後收入減目前支出；請確認是否另有收入來源。本模型只加入「每月實際儲蓄」，不重複加入收入減支出。');
  // Scenario overrides remain raw UI percentages, and are normalized only by compareScenarios.
  if (raw.scenarios !== undefined && (!Array.isArray(raw.scenarios) || raw.scenarios.length !== 3)) errors.scenarios = '請保留三組比較情境。';
  out.scenarios = list(raw.scenarios ?? [], 'scenarios').map((s, i) => {
    const result = { id: `scenario-${i}`, label: text(s.label, `scenarios.${i}.label`, '情境名稱') };
    for (const [field, spec] of Object.entries(RATE_FIELDS)) result[field] = number(s[field], `scenarios.${i}.${field}`, spec.label, spec.min, spec.max);
    return result;
  });
  const ok = Object.keys(errors).length === 0;
  return { ok, errors, warnings, normalizedInputs: ok ? out : null };
}
