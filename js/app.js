import { defaultRawInputs, defaultScenarios, EXPENSE_CATEGORIES, EXPENSE_TIERS, PLAN_SCOPES, REGIONS, HOUSING_STATUSES, SOURCES } from './presets.js';
import { validateInputs, RATE_FIELDS, BENEFIT_SOURCES } from './validation.js';
import { calculateRetirement, compareScenarios, aggregateAnnual, recordsInTodayMoney } from './calculator.js';
import { loadSavedPlan, savePlan, clearSavedPlan } from './storage.js';
import { buildAnnualCsv, buildScenarioCsv, buildInputsCsv, downloadCsv } from './export.js';
import { renderAssetChart, renderCashChart, renderExpenseChart, renderScenarioChart } from './charts.js';
import { moneyText, numberText, compactMoney, percentText, shortfallText } from './format.js';

const $ = selector => document.querySelector(selector);
const form = $('#planner-form');
let draft = defaultRawInputs();
let current = null;
let displayReal = false;
let dirty = false;
let showingDemo = true;

/** User strings are always assigned using textContent / value, never HTML. */
function el(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') element.className = value;
    else if (key === 'text') element.textContent = value;
    else if (key === 'value') element.value = value ?? '';
    else if (value !== false && value !== undefined) element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.filter(child => child !== null && child !== undefined));
  return element;
}
const fieldId = path => `field-${path.replaceAll('.', '-')}`;
function getAtPath(object, path) { return path.split('.').reduce((value, key) => value?.[key], object); }
function setAtPath(object, path, value) { const keys = path.split('.'); const last = keys.pop(); let target = object; for (const key of keys) target = target[key]; target[last] = value; }
const copy = value => JSON.parse(JSON.stringify(value));

function field(path, label, { type = 'number', unit, min = 0, max = 1e7, step = 'any', optional = false, placeholder, options, hint } = {}) {
  const id = fieldId(path);
  let control;
  if (options) {
    control = el('select', { id, 'data-field': path, 'aria-describedby': `${id}-error` });
    for (const option of options) {
      const value = typeof option === 'string' ? option : option.value;
      control.append(el('option', { value, text: typeof option === 'string' ? option : option.label }));
    }
    control.value = getAtPath(draft, path) ?? (typeof options[0] === 'string' ? options[0] : options[0]?.value) ?? '';
  } else {
    control = el('input', { id, type, 'data-field': path, value: getAtPath(draft, path), 'aria-describedby': `${id}-error${hint ? ` ${id}-hint` : ''}`, required: !optional,
      ...(type === 'number' ? { min, max, step, inputmode: step === 1 ? 'numeric' : 'decimal' } : { maxlength: 120 }), placeholder });
  }
  const controlWrap = options ? control : el('div', { class: 'field-control' }, control, unit ? el('span', { class: 'field-unit', text: unit, 'aria-hidden': 'true' }) : null);
  return el('div', { class: 'field' }, el('label', { class: 'field-label', for: id, text: label }), controlWrap,
    el('span', { id: `${id}-error`, class: 'field-error', hidden: true }), hint ? el('span', { id: `${id}-hint`, class: 'hint', text: hint }) : null);
}
function ageField(path, label, optional = false) { return field(path, label, { unit: '歲', min: 18, max: path === 'endAge' || path.includes('Age') && path.includes('.') ? 120 : 119, step: 1, optional }); }
const grid = (...fields) => el('div', { class: 'field-grid' }, ...fields);
const note = text => el('p', { class: 'form-note', text });
function section(number, title, children, open = false) {
  return el('details', { class: 'form-section', open }, el('summary', {}, el('span', { class: 'step-number', text: number }), title), el('div', { class: 'section-body' }, ...children));
}
function advanced(title, ...children) { return el('details', { class: 'compact-details' }, el('summary', { text: title }), ...children); }

function renderForm(raw) {
  draft = copy(raw);
  draft.expenseCategories = EXPENSE_CATEGORIES.map(category => draft.expenseCategories.find(item => item.key === category.key));
  const ages = grid(ageField('currentAge', '目前年齡'), ageField('retirementAge', '退休年齡'), ageField('endAge', '規劃至')); ages.classList.add('three');
  const personal = section('01', '基本資料與資產', [ages,
    el('div', { class: 'subheading', text: '你的累積起點' }),
    field('currentAssets', '目前可動用退休資產', { unit: '元', max: 1e10 }),
    field('monthlySavings', '每月實際儲蓄', { unit: '元/月' }),
    note('僅填可動用的金融資產；不包含自住房屋價值、尚未確認可領取的勞退，或已另列的未來給付。'),
    grid(field('planScope', '規劃口徑', { options: PLAN_SCOPES }), field('region', '預計居住地區', { options: REGIONS })),
    el('p', { class: 'form-note', id: 'scope-hint' }),
    advanced('選填：目前收支與儲蓄成長',
      field('monthlyIncome', '每月稅後收入（選填）', { unit: '元/月', optional: true }),
      field('currentExpenses', '每月目前支出（選填）', { unit: '元/月', optional: true }),
      field('savingsGrowthPct', '年儲蓄成長率', { unit: '%', min: -20, max: 20 }),
      note('收入減支出只作提醒。累積期只加入每月實際儲蓄，不重複加計收入差額。')),
  ], true);

  const tierButtons = el('div', { class: 'tier-buttons', role: 'group', 'aria-label': '載入生活費假設範例' });
  for (const [key, tier] of Object.entries(EXPENSE_TIERS)) tierButtons.append(el('button', { class: 'tier-button', type: 'button', 'data-tier': key, 'aria-pressed': draft.expenseTier === key ? 'true' : 'false', text: tier.label.replace('範例', '') }));
  const expenseFields = el('div');
  EXPENSE_CATEGORIES.forEach((category, index) => {
    const row = field(`expenseCategories.${index}.amountToday`, category.label, { unit: '元', step: 1 }); row.classList.add('expense-field'); expenseFields.append(row);
  });
  const expenses = section('02', '退休生活費', [
    note('以今天的每月新台幣填寫。以下範例是人工假設，非官方平均或最低生活費。'), tierButtons, expenseFields,
    el('div', { class: 'expense-total' }, el('span', { text: '每月生活費合計' }), el('strong', { id: 'expense-total' })),
    field('housingStatus', '住宅狀況', { options: HOUSING_STATUSES }), el('p', { class: 'form-note', id: 'housing-hint' }),
    note('地區只作計畫標籤，不套用地區物價係數。醫療費用未必涵蓋長照，可於進階設定另加事件。'),
  ]);
  const incomes = section('03', '退休收入', [
    note('填寫「開始領取時」的每月名目金額，不是今天幣值。停止年齡不含當年，留白則採規劃終止年齡。年調整率預設 0%。'),
    el('div', { id: 'income-list' }), el('button', { type: 'button', class: 'add-button', 'data-action': 'add-income', text: '＋ 新增定期收入' }),
    note('勞保與勞退分開填寫，請先查詢官方試算；資格與領取期間由你確認，不預設給付自動隨通膨調整。'),
    el('div', { class: 'official-links' }, ...SOURCES.filter(s => s.url.includes('bli.gov.tw')).map(s => el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: `${s.label.replace('勞保局，', '')} ↗` }))),
  ]);
  const economyFields = Object.entries(RATE_FIELDS).map(([path, spec]) => field(path, spec.label, { unit: '%', min: spec.min, max: spec.max }));
  const scenarioEditors = el('div');
  draft.scenarios.forEach((scenario, index) => {
    const card = el('div', { class: 'dynamic-card' }, field(`scenarios.${index}.label`, `比較情境 ${index + 1} 名稱`, { type: 'text' }));
    card.append(grid(...Object.entries(RATE_FIELDS).map(([path, spec]) => field(`scenarios.${index}.${path}`, spec.label, { unit: '%', min: spec.min, max: spec.max }))));
    scenarioEditors.append(card);
  });
  const economy = section('04', '經濟假設', [
    grid(...economyFields), note('百分數填 2 代表 2%。報酬為稅費後名目年報酬；醫療年增率取代一般通膨，不相加。預設值只是示例。'),
    advanced('編輯三組比較情境', scenarioEditors, note('只變更這四項假設，其他設定保持一致。調整這裡不會改變上方目前計畫。')),
  ]);
  const events = section('05', '進階設定', [
    field('reserveToday', '規劃期末保留資產（今天幣值）', { unit: '元', max: 1e10 }),
    el('div', { class: 'subheading', text: '一次性收入與支出' }),
    note('事件金額填今天幣值，以一般通膨換算，於該年齡第一個月的月末入帳；醫療及長照事件也用一般通膨。'),
    el('div', { id: 'event-list' }), el('button', { type: 'button', class: 'add-button', 'data-action': 'add-event', text: '＋ 新增一次性事件' }),
    note('勞退／勞保一次領須選擇對應給付來源，同一筆給付月領與一次領互斥，且不得與目前資產重複計算。'),
  ]);
  $('#form-sections').replaceChildren(personal, expenses, incomes, economy, events);
  renderIncomes(); renderEvents(); updateHints(); clearErrors();
}

function renderIncomes() {
  const container = $('#income-list'); container.replaceChildren();
  draft.incomeStreams.forEach((stream, i) => {
    const path = `incomeStreams.${i}`;
    container.append(el('div', { class: 'dynamic-card' },
      el('div', { class: 'dynamic-heading' }, el('span', { text: `定期收入 ${i + 1}` }), el('button', { type: 'button', class: 'remove-button', 'data-action': 'remove-income', 'data-index': i, 'aria-label': `移除定期收入 ${i + 1}`, text: '移除 ×' })),
      field(`${path}.label`, '收入名稱', { type: 'text' }), field(`${path}.monthlyAmount`, '每月金額（起領時名目）', { unit: '元' }),
      grid(ageField(`${path}.startAge`, '開始年齡'), ageField(`${path}.stopAge`, '停止年齡', true)),
      field(`${path}.growthPct`, '年調整率', { unit: '%', min: -20, max: 20 }),
      field(`${path}.benefitSource`, '給付來源（用於避免重複）', { options: BENEFIT_SOURCES }),
      el('p', { class: 'hint', id: `income-power-${i}` }),
    ));
  });
}
function renderEvents() {
  const container = $('#event-list'); container.replaceChildren();
  if (draft.oneTimeEvents.length === 0) container.append(note('目前沒有一次性事件。可加入修繕、長照準備或一次領取的給付。'));
  draft.oneTimeEvents.forEach((event, i) => {
    const path = `oneTimeEvents.${i}`;
    const converter = el('details', { class: 'converter' }, el('summary', { text: '有未來名目金額？換算成今天幣值' }),
      el('label', { class: 'field', for: `nominal-event-${i}` }, el('span', { class: 'field-label', text: '事件當時名目金額（元）' }), el('span', { class: 'field-control' }, el('input', { id: `nominal-event-${i}`, type: 'number', min: 0, step: 'any', inputmode: 'decimal', 'data-convert-value': i }))),
      el('button', { class: 'button button-outline', type: 'button', 'data-action': 'convert-event', 'data-index': i, text: '折算並填入今天幣值' }),
      el('p', { class: 'hint', id: `converter-status-${i}`, role: 'status' }));
    container.append(el('div', { class: 'dynamic-card' },
      el('div', { class: 'dynamic-heading' }, el('span', { text: `一次性事件 ${i + 1}` }), el('button', { class: 'remove-button', type: 'button', 'data-action': 'remove-event', 'data-index': i, 'aria-label': `移除一次性事件 ${i + 1}`, text: '移除 ×' })),
      field(`${path}.label`, '事件名稱', { type: 'text' }),
      grid(field(`${path}.type`, '類型', { options: [{ value: 'expense', label: '一次性支出' }, { value: 'income', label: '一次性收入' }] }), ageField(`${path}.age`, '發生年齡')),
      field(`${path}.amountToday`, '金額（今天幣值）', { unit: '元', max: 1e10 }),
      field(`${path}.benefitSource`, '給付來源（收入時適用）', { options: BENEFIT_SOURCES }), converter,
    ));
  });
}

function readRaw() {
  const raw = copy(draft);
  form.querySelectorAll('[data-field]').forEach(control => setAtPath(raw, control.dataset.field, control.value));
  return raw;
}
function updateHints() {
  const raw = readRaw();
  const total = raw.expenseCategories.reduce((sum, category) => sum + (Number.isFinite(Number(category.amountToday)) ? Number(category.amountToday) : 0), 0);
  $('#expense-total').textContent = moneyText(total);
  $('#housing-hint').textContent = HOUSING_STATUSES.find(status => status.value === raw.housingStatus)?.hint ?? '';
  $('#scope-hint').textContent = raw.planScope === 'family' ? '家庭規劃：所有資產、收入與支出請填同一家庭總額；共用同一退休年齡，不自動乘上人數。' : '單人規劃：所有資產、收入與支出採同一個人的口徑。地區只作標籤。';
  raw.incomeStreams.forEach((income, i) => {
    const amount = Number(income.monthlyAmount); const rate = Number(raw.inflationPct) / 100;
    const years = Number(income.startAge) - Number(raw.currentAge);
    const power = amount / (1 + rate) ** years;
    $(`#income-power-${i}`).textContent = Number.isFinite(power) && rate > -1 ? `起領金額換算今天購買力：約 ${moneyText(power)}/月（依一般通膨）。${Number(income.startAge) < Number(raw.retirementAge) && amount > 0 ? '退休前部分不計入；可自行反映至儲蓄。' : ''}` : '填妥金額、年齡與通膨後，可查看今天購買力。';
  });
}
function markDirty() {
  dirty = true; showingDemo = false;
  $('#result-status').textContent = '結果尚未更新'; $('#result-status').classList.add('dirty');
  document.querySelectorAll('[data-export]').forEach(button => { button.disabled = true; });
  $('#result-announcement').textContent = '輸入已變更，結果尚未更新。請按開始試算。';
}
function notice(message, error = false) {
  const node = $('#storage-notice'); node.hidden = !message; node.textContent = message;
  node.className = `notice${error ? ' warning' : ''}`;
}
function clearErrors() {
  form.querySelectorAll('[aria-invalid]').forEach(control => control.removeAttribute('aria-invalid'));
  form.querySelectorAll('.field-error').forEach(error => { error.hidden = true; error.textContent = ''; });
  $('#validation-summary').hidden = true; $('#validation-summary').replaceChildren();
}
function showErrors(errors) {
  clearErrors();
  const summary = $('#validation-summary'); summary.hidden = false;
  summary.append(el('strong', { text: '請先修正以下欄位，再開始試算：' }));
  const list = el('ul');
  for (const [path, message] of Object.entries(errors)) {
    const control = document.getElementById(fieldId(path));
    if (control) {
      control.setAttribute('aria-invalid', 'true');
      let parent = control.parentElement;
      while (parent && parent !== form) { if (parent.tagName === 'DETAILS') parent.open = true; parent = parent.parentElement; }
      const error = document.getElementById(`${fieldId(path)}-error`); error.hidden = false; error.textContent = message;
    }
    const link = control ? el('a', { href: `#${control.id}`, text: message }) : el('span', { text: message });
    if (control) link.addEventListener('click', event => { event.preventDefault(); control.focus(); control.scrollIntoView({ block: 'center' }); });
    list.append(el('li', {}, link));
  }
  summary.append(list); summary.focus();
}

function calculate({ initial = false } = {}) {
  const raw = readRaw();
  const validation = validateInputs(raw);
  if (!validation.ok) { markDirty(); showErrors(validation.errors); return false; }
  try {
    const input = validation.normalizedInputs;
    const result = calculateRetirement(input);
    const scenarios = compareScenarios(input);
    const ageResults = [-5, 0, 5].map(offset => {
      const age = input.retirementAge + offset;
      const candidate = { ...raw, retirementAge: age };
      const checked = validateInputs(candidate);
      return { age, offset, valid: checked.ok, reason: checked.ok ? '' : Object.values(checked.errors).join(' '), result: checked.ok ? calculateRetirement(checked.normalizedInputs) : null };
    });
    current = { input, result, scenarios, ageResults }; draft = raw; dirty = false; clearErrors();
    const warnings = $('#result-warnings'); warnings.hidden = validation.warnings.length === 0;
    warnings.replaceChildren(...validation.warnings.map(message => el('p', { text: `ⓘ ${message}` })));
    renderResults();
    $('#result-status').textContent = showingDemo ? '示範計畫' : '試算已更新';
    $('#result-status').classList.remove('dirty');
    document.querySelectorAll('[data-export]').forEach(button => { button.disabled = false; });
    $('#result-announcement').textContent = `試算完成。退休目標 ${moneyText(result.targetRetirementAssets)}，預估退休資產 ${moneyText(result.projectedRetirementAssets)}，首次不足：${shortfallText(result, input.currentAge)}。`;
    if (!initial && $('#save-opt-in').checked) {
      const saved = savePlan(raw, true);
      notice(saved.ok ? '✓ 計畫已儲存於此瀏覽器。取消勾選或清除本機資料，即可移除。' : saved.message, !saved.ok);
    }
    return true;
  } catch (error) {
    markDirty(); showErrors({ calculation: error instanceof RangeError ? error.message : '無法完成試算，請確認輸入後重試。' });
    return false;
  }
}

function metric(label, amount, foot, classes = '', textOnly = false) {
  const value = el('strong', { class: `metric-value${textOnly ? ' metric-text' : ''}` });
  if (textOnly) value.textContent = amount;
  else value.append(el('span', { class: 'currency-prefix', text: 'NT$' }), document.createTextNode(numberText(amount)));
  return el('article', { class: `metric-card ${classes}` }, el('h3', { class: 'metric-label', text: label }), value, el('p', { class: 'metric-foot', text: foot }));
}
function atMonth(value, t, input = current.input) { return displayReal ? value / (1 + input.inflation) ** (t / 12) : value; }
function displayedAnnual() { return displayReal ? aggregateAnnual(recordsInTodayMoney(current.result.monthlyRecords, current.input.inflation)) : current.result.annualRecords; }

function updateMetricVisibility() {
  const toggle = $('#metrics-toggle');
  const expanded = toggle.getAttribute('aria-expanded') === 'true';
  [...$('#metrics').children].slice(4).forEach(card => { card.hidden = !expanded; });
  toggle.replaceChildren(expanded ? '收合其他指標' : '展開其他 6 項指標', el('span', { 'aria-hidden': 'true', text: expanded ? '−' : '＋' }));
}

function renderResults() {
  const { input, result: r } = current;
  const N = r.monthsToRetirement; const total = N + r.monthsInRetirement;
  const goal = atMonth(r.targetRetirementAssets, N); const projected = atMonth(r.projectedRetirementAssets, N);
  const hasGap = r.gapAtRetirement > 0.01;
  $('#plan-caption').textContent = `${input.planScope === 'family' ? '家庭' : '單人'}規劃 · ${input.region} · ${input.currentAge} 歲開始 · ${input.retirementAge} 歲退休 · 規劃至 ${input.endAge} 歲生日前 ｜ ${displayReal ? '以今天購買力顯示' : '以各時點名目新台幣顯示'}`;
  $('#metrics').replaceChildren(
    metric('退休當下需要準備', goal, `${compactMoney(goal)} · ${displayReal ? '今天購買力' : `${input.retirementAge} 歲時名目金額`}`, 'featured primary-metric'),
    metric('依目前計畫，預估可累積', projected, `${compactMoney(projected)} · 依目前資產與每月儲蓄`, 'featured'),
    metric(hasGap ? '退休資金缺口' : '退休資金盈餘', atMonth(hasGap ? r.gapAtRetirement : r.surplusAtRetirement, N), `${displayReal ? '今天購買力' : '退休當下名目元'} · 不另加安全緩衝`, hasGap ? 'caution' : 'positive'),
    r.requiredMonthlySavings === null ? metric('從今天起，所需每月儲蓄', '無累積期間', '已到預計退休年齡，請參考今日一次性缺口。', '', true) : metric('從今天起，所需每月儲蓄', r.requiredMonthlySavings, `首月金額；比目前每月增加 ${moneyText(r.additionalMonthlySavings)}`),
    metric('維持儲蓄，今日額外一次投入', r.requiredExtraLumpSumToday, '與增加月儲蓄為兩種替代方案，非同時投入'),
    metric('首次未能支付支出', shortfallText(r, input.currentAge), r.firstShortfallMonth === null ? '固定假設下，規劃期間未出現支出不足。' : '資產不足以支付當月支出；不假設借款。', r.firstShortfallMonth === null ? 'positive' : 'caution', true),
    metric('今天的每月生活費', r.monthlyExpenseToday, '今天幣值 · 七項生活費合計', 'compact'),
    metric('退休第一個月生活費', atMonth(r.firstRetirementMonthExpense, N), `${displayReal ? '今天購買力' : '退休時名目元'} · 醫療採醫療年增率`, 'compact'),
    metric(`${input.endAge} 歲生日時剩餘資產`, atMonth(r.endingBalance, total), `${displayReal ? '今天購買力' : '期末名目元'} · 保留目標 ${moneyText(atMonth(r.terminalReserveTarget, total))}`, 'compact'),
    metric('累計未支付支出', displayReal ? recordsInTodayMoney(r.monthlyRecords, input.inflation).reduce((sum, row) => sum + row.unfunded, 0) : r.totalUnfunded, `期末保留目標缺口 ${moneyText(atMonth(r.terminalReserveGap, total))}（${displayReal ? '今天購買力' : '期末名目元'}）`, `compact${r.totalUnfunded > 0.01 || r.terminalReserveGap > 0.01 ? ' caution' : ''}`),
  );
  updateMetricVisibility();
  $('#achievement').textContent = r.achievementRatio === null ? '無需額外目標資產（依本情境）' : percentText(r.achievementRatio);
  $('#achievement-bar').value = Math.min(100, Math.max(0, r.achievementRatio ?? 100));
  $('#achievement-bar').setAttribute('aria-valuetext', $('#achievement').textContent);
  $('#progress-copy').textContent = r.achievementRatio === null ? '依目前輸入，退休收入可支應每月生活費與期末目標。' : `${input.retirementAge - input.currentAge > 0 ? `距離退休還有 ${input.retirementAge - input.currentAge} 年。` : '已到預計退休年齡，無累積期間。'} ${hasGap ? '可比較調整儲蓄、生活費或退休時間的影響。' : '依此固定情境，預估退休資產已達目標。'} 達成率為資產比例，並非退休成功機率。`;
  renderCharts(); renderScenarioTable(); renderAgeTable(); renderAnnualTable();
}
function renderCharts() {
  if (!current) return;
  const { input, result, scenarios } = current;
  $('#asset-summary').textContent = renderAssetChart($('#asset-chart'), input, result, displayReal);
  const years = displayedAnnual();
  renderCashChart($('#cash-chart'), years, displayReal);
  const retirementYears = years.filter(year => year.phase === 'retirement');
  const income = retirementYears.reduce((sum, r) => sum + r.regularIncome + r.eventIncome, 0);
  const expense = retirementYears.reduce((sum, r) => sum + r.livingExpense + r.eventExpense, 0);
  $('#cash-summary').textContent = `退休期間收入合計 ${moneyText(income)}，支出合計 ${moneyText(expense)}（${displayReal ? '各期折回今天後加總' : '各期名目元加總'}；含一次性事件）。`;
  renderExpenseChart($('#expense-chart'), input.expenseCategories);
  renderScenarioChart($('#scenario-chart'), scenarios, displayReal);
}
function makeTable(headers, rows, caption) {
  const table = el('table', { class: 'data-table' });
  if (caption) table.append(el('caption', { text: caption }));
  table.append(el('thead', {}, el('tr', {}, ...headers.map(header => el('th', { scope: 'col', text: header })))));
  const body = el('tbody');
  rows.forEach(({ cells, className }) => body.append(el('tr', { class: className ?? '' }, ...cells.map((cell, i) => el(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row', text: String(cell) } : { text: String(cell) })))));
  table.append(body); return table;
}
function renderScenarioTable() {
  const rows = current.scenarios.map(s => {
    const r = s.result; const N = r.monthsToRetirement; const total = N + r.monthsInRetirement;
    return { cells: [s.label, moneyText(atMonth(r.targetRetirementAssets, N, s.inputs)), moneyText(atMonth(r.projectedRetirementAssets, N, s.inputs)), r.requiredMonthlySavings === null ? '無累積期間' : moneyText(r.requiredMonthlySavings), shortfallText(r, s.inputs.currentAge), moneyText(atMonth(r.endingBalance, total, s.inputs)), [s.inputs.inflation, s.inputs.preReturn, s.inputs.postReturn, s.inputs.healthInflation].map(rate => percentText(rate * 100)).join(' / ')] };
  });
  $('#scenario-table').replaceChildren(makeTable(['情境', '退休目標資產', '預估退休資產', '所需每月儲蓄', '首次不足', '期末資產', '通膨 / 前報酬 / 後報酬 / 醫療'], rows, `${displayReal ? '資產按各情境通膨折回今天購買力' : '資產為各時點名目元'}；月儲蓄為今天起首月金額。`));
}
function renderAgeTable() {
  const { input } = current;
  const rows = current.ageResults.map(({ age, offset, valid, reason, result: r }) => {
    const label = `${age} 歲${offset === 0 ? '（目前計畫）' : offset < 0 ? '（提前 5 年）' : '（延後 5 年）'}`;
    return { className: offset === 0 ? 'current-row' : '', cells: valid ? [label, moneyText(atMonth(r.targetRetirementAssets, r.monthsToRetirement)), moneyText(atMonth(r.projectedRetirementAssets, r.monthsToRetirement)), r.requiredMonthlySavings === null ? '無累積期間' : moneyText(r.requiredMonthlySavings), shortfallText(r, input.currentAge)] : [label, '不適用', '—', '—', reason] };
  });
  $('#age-comparison').replaceChildren(makeTable(['退休時間', '目標資產', '預估資產', '所需每月儲蓄', '首次不足／不適用原因'], rows));
}
function renderAnnualTable() {
  const { input, result } = current;
  const headers = ['年齡', '階段', '期初資產', '儲蓄', '資產報酬', '定期收入', '一次性收入', '生活支出', '一次性支出', '未支付支出', ...(displayReal ? ['購買力調整'] : []), '期末資產'];
  const rows = displayedAnnual().map(r => {
    const retirement = r.phase === 'retirement';
    const adjustment = r.closingBalance - (r.openingBalance + r.savings + r.investmentReturn + r.regularIncome + r.eventIncome - r.livingExpense - r.eventExpense + r.unfunded);
    return { className: r.age === input.retirementAge ? 'retirement-row' : '', cells: [r.age, retirement ? '退休期' : '累積期', numberText(r.openingBalance), numberText(r.savings), numberText(r.investmentReturn), retirement ? numberText(r.regularIncome) : '不適用', numberText(r.eventIncome), retirement ? numberText(r.livingExpense) : '不適用', numberText(r.eventExpense), numberText(r.unfunded), ...(displayReal ? [numberText(adjustment)] : []), numberText(r.closingBalance)] };
  });
  $('#annual-caption').textContent = `${displayReal ? '今天購買力' : '名目金額'}，單位：新台幣元。每列從該歲生日到下一歲生日前，期末餘額取第 12 個月。`;
  $('#retirement-snapshot').textContent = `${input.retirementAge} 歲退休當下期初資產：${moneyText(atMonth(result.projectedRetirementAssets, result.monthsToRetirement))} ｜ 目標：${moneyText(atMonth(result.targetRetirementAssets, result.monthsToRetirement))}`;
  $('#annual-table').replaceChildren(makeTable(headers, rows));
  $('#annual-note').textContent = `期末 = 期初 + 儲蓄 + 資產報酬 + 定期收入 + 一次性收入 − 生活支出 − 一次性支出 + 未支付支出${displayReal ? ' + 購買力調整。各月現金流逐期折算後加總；購買力調整反映期初、現金流與期末所處時點不同。' : '。未支付支出加回，以呈現未借款的實際資產。'} 顯示時才四捨五入，個別欄位可能有 1 元左右的顯示差異。CSV 固定匯出名目元。`;
}

form.addEventListener('submit', event => {
  event.preventDefault(); showingDemo = false;
  if (calculate() && window.matchMedia('(max-width: 767px)').matches) $('#results-column').scrollIntoView({ block: 'start' });
});
$('#metrics-toggle').addEventListener('click', event => {
  const toggle = event.currentTarget;
  toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  updateMetricVisibility();
});
form.addEventListener('input', event => {
  if (!event.target.matches('[data-field]')) return;
  if (event.target.dataset.field.startsWith('expenseCategories.')) {
    draft.expenseTier = 'custom'; form.querySelectorAll('[data-tier]').forEach(button => button.setAttribute('aria-pressed', 'false'));
  }
  markDirty(); updateHints();
});
form.addEventListener('change', event => {
  if (event.target.matches('select[data-field]')) { markDirty(); updateHints(); }
});
form.addEventListener('click', event => {
  const tierButton = event.target.closest('[data-tier]');
  if (tierButton) {
    const tier = tierButton.dataset.tier; const amounts = EXPENSE_TIERS[tier].amounts; draft.expenseTier = tier;
    EXPENSE_CATEGORIES.forEach((c, i) => { document.getElementById(fieldId(`expenseCategories.${i}.amountToday`)).value = amounts[c.key]; });
    form.querySelectorAll('[data-tier]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tier === tier)));
    markDirty(); updateHints(); return;
  }
  const button = event.target.closest('[data-action]'); if (!button) return;
  draft = readRaw(); const i = Number(button.dataset.index);
  if (button.dataset.action === 'convert-event') {
    const control = $(`#nominal-event-${i}`); const value = Number(control.value); const rate = Number(draft.inflationPct) / 100;
    const age = Number(draft.oneTimeEvents[i].age); const currentAge = Number(draft.currentAge);
    const today = value / (1 + rate) ** (age - currentAge);
    const valid = control.value.trim() !== '' && draft.inflationPct !== '' && draft.oneTimeEvents[i].age !== '' && draft.currentAge !== '' && Number.isFinite(today) && value >= 0 && rate >= -0.05 && rate <= 0.2 && today <= 1e10 && age >= Number(draft.retirementAge) && age < Number(draft.endAge);
    $(`#converter-status-${i}`).textContent = valid ? `已依 ${percentText(rate * 100)} 通膨，換算為今天的 ${moneyText(today)}。` : '請先填有效金額、事件年齡、目前年齡與通膨率，換算後須在 0–100 億元內。';
    if (valid) { document.getElementById(fieldId(`oneTimeEvents.${i}.amountToday`)).value = today; markDirty(); }
    return;
  }
  if (button.dataset.action === 'add-income') {
    if (draft.incomeStreams.length >= 100) { notice('每類最多可新增 100 筆。', true); return; }
    draft.incomeStreams.push({ label: '其他退休收入', monthlyAmount: 0, startAge: draft.retirementAge, stopAge: '', growthPct: 0, benefitSource: 'none' }); renderIncomes();
    document.getElementById(fieldId(`incomeStreams.${draft.incomeStreams.length - 1}.label`)).focus();
  } else if (button.dataset.action === 'remove-income') {
    draft.incomeStreams.splice(i, 1); renderIncomes(); form.querySelector('[data-action="add-income"]').focus();
  } else if (button.dataset.action === 'add-event') {
    if (draft.oneTimeEvents.length >= 100) { notice('每類最多可新增 100 筆。', true); return; }
    draft.oneTimeEvents.push({ label: '退休生活事件', age: draft.retirementAge, amountToday: 0, type: 'expense', benefitSource: 'none' }); renderEvents();
    document.getElementById(fieldId(`oneTimeEvents.${draft.oneTimeEvents.length - 1}.label`)).focus();
  } else if (button.dataset.action === 'remove-event') {
    draft.oneTimeEvents.splice(i, 1); renderEvents(); form.querySelector('[data-action="add-event"]').focus();
  }
  clearErrors(); markDirty(); updateHints();
});
document.querySelectorAll('[name="display-mode"]').forEach(control => control.addEventListener('change', () => { displayReal = control.value === 'real'; if (current) renderResults(); }));
$('#save-opt-in').addEventListener('change', event => {
  if (!event.target.checked) { const cleared = clearSavedPlan(); notice(cleared.ok ? '已關閉儲存並清除本機計畫。' : cleared.message, !cleared.ok); return; }
  if (dirty) { notice('已開啟儲存；請完成一次成功試算，才會保存更新後的輸入。'); return; }
  const saved = savePlan(readRaw(), true); notice(saved.ok ? '✓ 已將目前計畫儲存於此瀏覽器。' : saved.message, !saved.ok);
});
$('#clear-data').addEventListener('click', () => {
  const cleared = clearSavedPlan();
  if (cleared.ok) $('#save-opt-in').checked = false;
  notice(cleared.ok ? '✓ 本機資料已清除，儲存已關閉。畫面上的計畫仍可繼續使用，重新載入將回到示範。' : cleared.message, !cleared.ok);
});
$('#load-demo').addEventListener('click', () => {
  // Previewing the demo never deletes or overwrites an existing saved plan.
  showingDemo = true;
  renderForm(defaultRawInputs()); calculate({ initial: true });
  notice($('#save-opt-in').checked ? '已載入人工示範計畫；原本儲存的計畫保持原樣，下次按「開始試算」才會更新儲存。' : '已載入人工示範計畫。儲存保持關閉。');
});
document.querySelectorAll('[data-export]').forEach(button => button.addEventListener('click', () => {
  if (!current || dirty) return;
  const { input, result, scenarios } = current;
  const files = { annual: ['退休年度明細.csv', () => buildAnnualCsv(result)], scenarios: ['退休情境比較.csv', () => buildScenarioCsv(input, result, scenarios)], inputs: ['退休輸入假設.csv', () => buildInputsCsv(input)] };
  const [filename, build] = files[button.dataset.export]; downloadCsv(filename, build()); $('#export-menu').open = false;
}));

$('#source-list').replaceChildren(...SOURCES.map(source => el('li', {}, el('a', { href: source.url, target: '_blank', rel: 'noopener noreferrer', text: `${source.label} ↗` }), source.note ? el('p', { class: 'hint', text: source.note }) : null)));
const saved = loadSavedPlan();
if (saved.status === 'loaded') {
  draft = saved.inputs; $('#save-opt-in').checked = true; showingDemo = false;
  notice('已載入你主動儲存於此瀏覽器的計畫。');
} else if (saved.message) notice(saved.message, true);
// Earlier schema-v1 records may omit scenario editors; use the documented default set.
draft.scenarios = draft.scenarios?.length === 3 ? draft.scenarios : defaultScenarios();
renderForm(draft); calculate({ initial: true });
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(renderCharts, 120); });
