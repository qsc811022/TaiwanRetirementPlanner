import { runTests } from './calculator.test.js';
import { runBrowserTests } from './browser.test.js';
const results = runTests();
function show(result) {
  const li = document.createElement('li');
  li.textContent = `${result.pass ? 'PASS ✓' : 'FAIL ✕'} ${result.id} ${result.description}${result.message ? '：' + result.message : ''}`;
  li.className = result.pass ? 'test-pass' : 'test-fail';
  document.querySelector('#results').append(li);
}
results.forEach(show);
try {
  const frame = document.querySelector('#app-frame');
  const response = await fetch('../index.html');
  if (!response.ok) throw new Error('無法載入本機測試頁');
  const html = await response.text();
  // Install a fresh, in-memory localStorage before the app and its CSP are parsed.
  // Tests cannot read, clear, or overwrite the user's actual saved plan.
  const bootstrap = `<base href="${new URL('../', location.href).href}"><script>
    const testMemory = new Map();
    Object.defineProperty(window, 'localStorage', { value: {
      getItem: key => testMemory.get(key) ?? null,
      setItem: (key, value) => testMemory.set(key, String(value)),
      removeItem: key => testMemory.delete(key)
    }});
  </script>`;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('測試頁載入逾時')), 15000);
    frame.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
    frame.srcdoc = html.replace('<head>', `<head>${bootstrap}`);
  });
  const browser = await runBrowserTests(frame); results.push(...browser); browser.forEach(show);
} catch (error) {
  const result = { id: 'T18', description: '瀏覽器整合測試', pass: false, message: error.message }; results.push(result); show(result);
}
document.querySelector('#frame-details').open = false;
document.querySelector('#summary').textContent = `${results.filter(r => r.pass).length} / ${results.length} 通過`;
