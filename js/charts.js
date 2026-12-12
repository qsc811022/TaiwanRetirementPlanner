// Native, dependency-free SVG charts. Every graphic has a text/data-table alternative.
import { EXPENSE_CATEGORIES } from './presets.js';
import { moneyText, compactMoney, percentText, shortfallText } from './format.js';

const NS = 'http://www.w3.org/2000/svg';
let chartId = 0;
function node(tag, attrs = {}, content) {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  if (content !== undefined) element.textContent = content;
  return element;
}
function svgChart(container, title, description, width, height) {
  const id = `chart-${++chartId}`;
  const svg = node('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-labelledby': `${id}-title ${id}-desc` });
  svg.append(node('title', { id: `${id}-title` }, title), node('desc', { id: `${id}-desc` }, description));
  container.replaceChildren(svg);
  return svg;
}
const text = (svg, x, y, content, attrs = {}) => svg.appendChild(node('text', { x, y, class: 'chart-axis-text', ...attrs }, content));
function axis(svg, width, height, max, pad, valueText) {
  for (let k = 0; k <= 4; k++) {
    const y = pad.top + (height - pad.top - pad.bottom) * (1 - k / 4);
    svg.append(node('line', { x1: pad.left, x2: width - pad.right, y1: y, y2: y, class: 'chart-grid' }));
    text(svg, pad.left - 10, y + 4, valueText(max * k / 4), { 'text-anchor': 'end' });
  }
}
function unitFor(max) {
  return max >= 1e8 ? { factor: 1e8, label: '億元' } : max >= 1e4 ? { factor: 1e4, label: '萬元' } : { factor: 1, label: '元' };
}
function axisNumber(value, factor) { return new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 1 }).format(value / factor); }

export function renderAssetChart(container, input, result, real = false) {
  const width = Math.max(300, Math.min(1000, container.clientWidth || 760));
  const height = 280;
  const pad = { top: 30, right: 16, bottom: 33, left: 55 };
  const N = result.monthsToRetirement;
  const total = N + result.monthsInRetirement;
  const deflate = (value, t) => real ? value / (1 + input.inflation) ** (t / 12) : value;
  const points = [[0, input.currentAssets], ...result.monthlyRecords.map(row => [row.t + 1, deflate(row.closingBalance, row.t + 1)])];
  const goal = deflate(result.targetRetirementAssets, N);
  const max = Math.max(1, goal, ...points.map(p => p[1])) * 1.15;
  const unit = unitFor(max);
  const x = month => pad.left + month / total * (width - pad.left - pad.right);
  const y = value => height - pad.bottom - value / max * (height - pad.top - pad.bottom);
  const description = `${input.currentAge} 歲至 ${input.endAge} 歲資產走勢。${input.retirementAge} 歲退休，目標 ${moneyText(goal)}。首次不足：${shortfallText(result, input.currentAge)}。詳細數值可見年度明細表。`;
  const svg = svgChart(container, '可動用資產逐月走勢', description, width, height);
  axis(svg, width, height, max, pad, value => axisNumber(value, unit.factor));
  text(svg, pad.left, 13, `${real ? '今天購買力' : '名目'} · ${unit.label}`);
  const line = points.map(([t, value], i) => `${i ? 'L' : 'M'}${x(t).toFixed(2)},${y(value).toFixed(2)}`).join(' ');
  const gradientId = `gradient-${chartId}`;
  const defs = node('defs');
  const gradient = node('linearGradient', { id: gradientId, x1: 0, y1: 0, x2: 0, y2: 1 });
  gradient.append(node('stop', { offset: '0%', 'stop-color': '#55774f', 'stop-opacity': 0.15 }), node('stop', { offset: '100%', 'stop-color': '#55774f', 'stop-opacity': 0.01 }));
  defs.append(gradient); svg.append(defs);
  svg.append(node('path', { d: `${line} L${x(total)},${y(0)} L${x(0)},${y(0)} Z`, fill: `url(#${gradientId})` }));
  svg.append(node('line', { x1: x(N), x2: x(N), y1: pad.top, y2: y(0), stroke: '#bac1ac', 'stroke-dasharray': '3 4' }));
  svg.append(node('line', { x1: pad.left, x2: width - pad.right, y1: y(goal), y2: y(goal), stroke: '#a16c4a', 'stroke-dasharray': '5 5', 'stroke-width': 1.1 }));
  text(svg, width - pad.right, Math.max(pad.top + 12, y(goal) - 7), '退休目標', { 'text-anchor': 'end', fill: '#9b5936' });
  svg.append(node('path', { d: line, fill: 'none', stroke: '#55774f', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
  const retirementPoint = node('circle', { cx: x(N), cy: y(deflate(result.projectedRetirementAssets, N)), r: 4.5, fill: 'white', stroke: '#55774f', 'stroke-width': 2 });
  retirementPoint.append(node('title', {}, `${input.retirementAge} 歲退休：${moneyText(deflate(result.projectedRetirementAssets, N))}`)); svg.append(retirementPoint);
  text(svg, Math.min(width - 20, Math.max(pad.left + 20, x(N))), pad.top - 4, `${input.retirementAge} 歲退休`, { 'text-anchor': 'middle' });
  if (result.firstShortfallMonth !== null) {
    const month = result.firstShortfallMonth + 1;
    const marker = node('circle', { cx: x(month), cy: y(0), r: 4, fill: '#a16c4a', stroke: 'white', 'stroke-width': 1.5 });
    marker.append(node('title', {}, `首次未支付支出：${shortfallText(result, input.currentAge)}`)); svg.append(marker);
    text(svg, Math.min(width - pad.right - 20, Math.max(pad.left + 22, x(month))), y(0) - 10, '首次不足', { 'text-anchor': 'middle', fill: '#9b5936' });
  }
  for (let k = 0; k <= 4; k++) {
    const month = total * k / 4;
    const age = input.currentAge + month / 12;
    text(svg, x(month), height - 9, `${Math.round(age)} 歲`, { 'text-anchor': k === 0 ? 'start' : k === 4 ? 'end' : 'middle' });
  }
  return description;
}

export function renderCashChart(container, annualRecords, real = false) {
  const rows = annualRecords.filter(row => row.phase === 'retirement');
  const width = Math.max(290, Math.min(800, container.clientWidth || 400));
  const height = 215;
  const pad = { top: 28, right: 8, bottom: 30, left: 45 };
  const max = Math.max(1, ...rows.flatMap(r => [r.regularIncome + r.eventIncome, r.livingExpense + r.eventExpense, r.unfunded])) * 1.1;
  const unit = unitFor(max);
  const description = `每年定期與一次性收入、生活與一次性支出、未支付支出。${real ? '各月先折回今天購買力再加總。' : '金額為各年名目元。'}完整數值可見年度明細。`;
  const svg = svgChart(container, '退休後年度收支與未支付支出', description, width, height);
  axis(svg, width, height, max, pad, value => axisNumber(value, unit.factor));
  text(svg, pad.left, 13, `${real ? '今天購買力' : '名目'} · ${unit.label}`);
  const slot = (width - pad.left - pad.right) / rows.length;
  rows.forEach((row, index) => {
    const values = [row.regularIncome + row.eventIncome, row.livingExpense + row.eventExpense, row.unfunded];
    values.forEach((value, j) => {
      const barHeight = value / max * (height - pad.top - pad.bottom);
      const rect = node('rect', { x: pad.left + index * slot + slot * (0.08 + j * 0.28), y: height - pad.bottom - barHeight, width: Math.max(0.4, slot * 0.24), height: barHeight, rx: Math.min(1, slot * 0.1), fill: ['#55774f', '#bac1ac', '#b2774f'][j] });
      rect.append(node('title', {}, `${row.age} 歲${['收入', '支出', '未支付支出'][j]}：${moneyText(value)}`)); svg.append(rect);
    });
    const stride = Math.max(1, Math.ceil(rows.length / 4));
    if (index % stride === 0 || index === rows.length - 1) text(svg, pad.left + (index + 0.5) * slot, height - 9, `${row.age}`, { 'text-anchor': 'middle' });
  });
  return description;
}

export function renderExpenseChart(container, categories) {
  const total = categories.reduce((sum, c) => sum + c.amountToday, 0);
  const sum = document.createElement('div'); sum.className = 'expense-sum';
  const caption = document.createElement('span'); caption.textContent = '今天每月合計';
  const value = document.createElement('strong'); value.textContent = moneyText(total); sum.append(caption, value);
  container.replaceChildren(sum);
  if (total === 0) { const empty = document.createElement('p'); empty.className = 'chart-empty'; empty.textContent = '生活費為 0，尚無支出分類。'; container.append(empty); return; }
  const table = document.createElement('table'); table.className = 'expense-bars';
  const accessibleCaption = document.createElement('caption'); accessibleCaption.className = 'sr-only'; accessibleCaption.textContent = '每月生活費分類金額（今天新台幣）與占比'; table.append(accessibleCaption);
  const head = document.createElement('thead'); head.className = 'sr-only'; const tr = document.createElement('tr');
  for (const title of ['支出分類與占比圖', '今天每月金額及占比']) { const th = document.createElement('th'); th.textContent = title; th.scope = 'col'; tr.append(th); } head.append(tr); table.append(head);
  const body = document.createElement('tbody');
  categories.forEach(c => {
    const row = document.createElement('tr'); const labelCell = document.createElement('td'); const amountCell = document.createElement('td');
    const label = EXPENSE_CATEGORIES.find(def => def.key === c.key)?.label ?? c.key;
    labelCell.textContent = label;
    const bar = node('svg', { viewBox: '0 0 100 4', height: 4, width: '100%', 'aria-hidden': 'true' });
    bar.append(node('rect', { width: 100, height: 4, rx: 2, fill: '#eeeee4' }), node('rect', { width: c.amountToday / total * 100, height: 4, rx: 2, fill: c.isHealth ? '#8b9872' : '#55774f' })); labelCell.append(bar);
    amountCell.textContent = moneyText(c.amountToday);
    const share = document.createElement('span'); share.className = 'category-percent'; share.textContent = percentText(c.amountToday / total * 100); amountCell.append(share);
    row.append(labelCell, amountCell); body.append(row);
  });
  table.append(body); container.append(table);
}

export function renderScenarioChart(container, scenarios, real = false) {
  const width = Math.max(290, Math.min(1000, container.clientWidth || 760)); const height = 170;
  const left = width < 450 ? 95 : 125; const right = 70; const top = 20;
  const values = scenarios.map(s => {
    const factor = real ? (1 + s.inputs.inflation) ** (s.result.monthsToRetirement / 12) : 1;
    return [s.result.targetRetirementAssets / factor, s.result.projectedRetirementAssets / factor];
  });
  const max = Math.max(1, ...values.flat());
  const svg = svgChart(container, '三情境退休目標與預估資產比較', '每組上方淺色長條為退休目標、下方綠色長條為預估資產。精確數值見下方情境比較資料表。', width, height);
  scenarios.forEach((scenario, i) => {
    const y = top + i * 46;
    const shortened = scenario.label.length > 10 ? scenario.label.slice(0, 9) + '…' : scenario.label;
    text(svg, 0, y + 16, shortened);
    values[i].forEach((value, j) => {
      const length = value / max * (width - left - right);
      svg.append(node('rect', { x: left, y: y + j * 17, width: length, height: 11, rx: 3, fill: j ? '#55774f' : '#d6dccb' }));
      text(svg, left + length + 5, y + j * 17 + 9, compactMoney(value), { 'font-size': 9 });
    });
  });
  text(svg, left, height - 3, '淺灰：退休目標　綠：預估資產', { 'font-size': 9 });
}
