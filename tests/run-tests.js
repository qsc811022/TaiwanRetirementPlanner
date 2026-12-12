// Optional development runner. The identical tests run in tests/index.html.
import { runTests } from './calculator.test.js';
const results = runTests();
for (const test of results) console.log(`${test.pass ? 'PASS' : 'FAIL'} ${test.id} ${test.description}${test.message ? `：${test.message}` : ''}`);
console.log(`${results.filter(test => test.pass).length}/${results.length} passed`);
if (results.some(test => !test.pass)) process.exitCode = 1;
