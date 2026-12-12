import { EXPENSE_CATEGORIES } from './presets.js';

/** RFC 4180 + UTF-8 BOM. Numeric cells stay numeric; free text is formula-safe. */
export function createCsv(rows) {
  const cell = value => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new RangeError('無法匯出非有限數字。');
      return String(value);
    }
    let text = String(value);
    if (/^[\t\r\n]/.test(text) || /^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function buildAnnualCsv(result) {
  return createCsv([
    ['年度明細', '名目新台幣元；模型起點為目前年齡生日；期末為下一歲生日；未支付支出未借款'],
    ['年齡', '階段', '期初資產', '儲蓄', '資產報酬', '定期收入', '一次性收入', '生活支出', '一次性支出', '未支付支出', '期末資產'],
    ...result.annualRecords.map(r => [r.age, r.phase === 'retirement' ? '退休期' : '累積期', r.openingBalance, r.savings, r.investmentReturn, r.phase === 'retirement' ? r.regularIncome : '不適用', r.eventIncome, r.phase === 'retirement' ? r.livingExpense : '不適用', r.eventExpense, r.unfunded, r.closingBalance]),
  ]);
}

export function buildScenarioCsv(input, result, scenarios) {
  return createCsv([
    ['情境摘要', '資產為各時點名目新台幣元；月儲蓄與今日一次投入為今天開始的元'],
    ['情境', '退休目標資產', '預估退休資產', '退休缺口', '每月所需儲蓄', '今日額外一次投入', '首次不足年齡', '期末資產', '未支付支出', '期末保留缺口', '通膨率(%)', '退休前報酬率(%)', '退休後報酬率(%)', '醫療年增率(%)'],
    ...[{ label: '目前計畫', inputs: input, result }, ...scenarios].map(s => {
      const r = s.result;
      const first = r.firstShortfallMonth;
      return [s.label, r.targetRetirementAssets, r.projectedRetirementAssets, r.gapAtRetirement, r.requiredMonthlySavings ?? '無累積期間', r.requiredExtraLumpSumToday, first === null ? '期間內無不足' : `${input.currentAge + Math.floor(first / 12)} 歲 ${first % 12} 個月`, r.endingBalance, r.totalUnfunded, r.terminalReserveGap, s.inputs.inflation * 100, s.inputs.preReturn * 100, s.inputs.postReturn * 100, s.inputs.healthInflation * 100];
    }),
  ]);
}

export function buildInputsCsv(input) {
  const rows = [['輸入假設', '值', '單位／說明'], ['所有預設均為人工示例', '非官方給付核定或收益保證', '']];
  for (const [key, label, unit] of [
    ['currentAge', '目前年齡', '歲'], ['retirementAge', '退休年齡', '歲'], ['endAge', '規劃終止年齡', '歲'],
    ['currentAssets', '目前可動用資產', '元'], ['monthlySavings', '每月實際儲蓄', '元/月'],
    ['monthlyIncome', '每月稅後收入', '元/月；選填'], ['currentExpenses', '每月目前支出', '元/月；選填'],
    ['reserveToday', '期末保留資產', '今天幣值元'], ['planScope', '規劃口徑', 'single=單人；family=家庭'],
    ['region', '地區', '僅作標籤'], ['housingStatus', '住宅狀況', '不自動調整費用'],
    ['inflation', '通膨率', '%/年'], ['preReturn', '退休前名目報酬率', '%/年；稅費後'],
    ['postReturn', '退休後名目報酬率', '%/年；稅費後'], ['healthInflation', '醫療年增率', '%/年；取代一般通膨'],
    ['savingsGrowth', '儲蓄年成長率', '%/年'],
  ]) rows.push([label, input[key] === null ? '未填' : unit.startsWith('%') ? input[key] * 100 : input[key], unit]);
  input.expenseCategories.forEach(c => rows.push([EXPENSE_CATEGORIES.find(def => def.key === c.key)?.label ?? c.key, c.amountToday, '今天幣值元/月']));
  rows.push([], ['定期收入名稱', '每月金額（起領時名目元）', '起領年齡', '停止年齡（不含）', '年調整率(%)', '給付來源']);
  input.incomeStreams.forEach(s => rows.push([s.label, s.monthlyAmount, s.startAge, s.stopAge, s.growth * 100, s.benefitSource]));
  rows.push([], ['事件名稱', '類型', '發生年齡', '今日幣值元', '給付來源']);
  input.oneTimeEvents.forEach(e => rows.push([e.label, e.type, e.age, e.amountToday, e.benefitSource]));
  rows.push([], ['比較情境', '通膨率(%)', '退休前報酬率(%)', '退休後報酬率(%)', '醫療年增率(%)']);
  input.scenarios.forEach(s => rows.push([s.label, s.inflationPct, s.preReturnPct, s.postReturnPct, s.healthInflationPct]));
  return createCsv(rows);
}

export function downloadCsv(filename, content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
