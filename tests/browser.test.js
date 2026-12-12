// Browser-only integration checks: actual app UI, storage lifecycle, and 360px layout.
// runner.js gives the actual app a fresh memory-only localStorage in the test iframe.
export async function runBrowserTests(frame) {
  const results = [];
  const test = async (id, description, fn) => {
    try { await fn(); results.push({ id, description, pass: true }); }
    catch (error) { results.push({ id, description, pass: false, message: error.message }); }
  };
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  const get = selector => doc.querySelector(selector);
  const change = (selector, value) => {
    const control = get(selector); control.value = value;
    control.dispatchEvent(new win.Event('input', { bubbles: true }));
    control.dispatchEvent(new win.Event('change', { bubbles: true }));
  };
  const submit = () => get('#planner-form').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
  const key = 'tw-retirement-planner:v1';
  await test('T18', '360px 版面、相對路徑、表單標籤及 SVG 替代', () => {
    assert(win.innerWidth === 360, `測試框寬度應為 360，實際 ${win.innerWidth}`);
    assert(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, '主頁水平溢位');
    assert(get('#metrics').children.length === 10, 'ES Modules 未載入或計算未完成');
    assert(get('link[rel="stylesheet"]').sheet?.cssRules.length > 0, 'CSS 未載入');
    assert([...doc.querySelectorAll('input,select')].every(control => control.labels?.length || control.getAttribute('aria-label')), '表單缺少標籤');
    const charts = [...doc.querySelectorAll('svg[role="img"]')];
    assert(charts.length === 3 && charts.every(chart => chart.querySelector(':scope > title') && chart.querySelector(':scope > desc')), 'SVG 缺少 accessible title/description');
    assert(get('#annual-table table') && get('#scenario-table table') && get('#expense-chart table'), '缺少圖表資料表替代');
    const focus = get('#field-currentAge'); focus.focus();
    assert(doc.activeElement === focus && focus.tabIndex >= 0, '年齡欄位無法以鍵盤聚焦');
  });
  await test('B01', '輸入改動後標示尚未更新並停用匯出', () => {
    change('#field-monthlySavings', '22222');
    assert(get('#result-status').textContent === '結果尚未更新', '缺少過期結果提示');
    assert([...doc.querySelectorAll('[data-export]')].every(button => button.disabled), '過期結果仍可匯出');
    submit(); assert(get('#result-status').textContent.includes('已更新'), '有效輸入未完成計算');
    assert(win.localStorage.getItem(key) === null, '未開啟儲存卻有資料寫入');
  });
  await test('B02', '錯序年齡與必填空白顯示錯誤，成功後清除', () => {
    change('#field-retirementAge', '29'); submit();
    assert(get('#field-retirementAge').getAttribute('aria-invalid') === 'true', '年齡錯誤未標記');
    assert(!get('#validation-summary').hidden, '缺少錯誤摘要');
    change('#field-retirementAge', '65'); change('#field-currentAssets', ''); submit();
    assert(get('#field-currentAssets').getAttribute('aria-invalid') === 'true', '必填空白未攔截');
    change('#field-currentAssets', '500000'); submit(); assert(get('#validation-summary').hidden, '修正後仍顯示錯誤');
  });
  await test('B03', '顯示切換不改所需首月儲蓄；年度表反映今天購買力', () => {
    const before = get('#metrics').children[3].querySelector('.metric-value').textContent;
    const nominalGoal = get('#metrics').children[0].querySelector('.metric-value').textContent;
    const radio = get('[name="display-mode"][value="real"]'); radio.checked = true; radio.dispatchEvent(new win.Event('change', { bubbles: true }));
    assert(get('#metrics').children[3].querySelector('.metric-value').textContent === before, '顯示切換改變首月儲蓄');
    assert(get('#metrics').children[0].querySelector('.metric-value').textContent !== nominalGoal, '資產未折回今天');
    assert(get('#annual-table thead').textContent.includes('購買力調整'), '缺少實質年度對帳調整');
  });
  await test('B04', '新增事件、保留固定事件年齡、無效退休年齡比較不適用', () => {
    get('[data-action="add-event"]').click(); change('#field-oneTimeEvents-0-label', '=測試,含"引號"'); change('#field-oneTimeEvents-0-age', '65'); change('#field-oneTimeEvents-0-amountToday', '100000'); submit();
    assert(get('#result-status').textContent.includes('已更新'), '事件未完成試算');
    assert(get('#age-comparison').textContent.includes('不適用'), '延後退休造成事件落在退休前，應標示不適用');
    assert(get('#field-oneTimeEvents-0-age').value === '65', '退休比較不應移動事件年齡');
    assert(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, '新增資料後主頁溢位');
  });
  await test('B05', '勾選才寫入，取消勾選立即移除，使用獨立測試儲存區', () => {
    const checkbox = get('#save-opt-in');
    checkbox.checked = true; checkbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    const saved = JSON.parse(win.localStorage.getItem(key));
    assert(saved.schemaVersion === 1 && Number(saved.inputs.monthlySavings) === 22222, '主動儲存未保存有效輸入');
    checkbox.checked = false; checkbox.dispatchEvent(new win.Event('change', { bubbles: true }));
    assert(win.localStorage.getItem(key) === null, '取消儲存後資料仍存在');
  });
  return results;
}
