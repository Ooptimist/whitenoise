'use strict';
// Regression dates checked against Hong Kong Observatory calendar tables:
// https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2027e.pdf
// https://www.hko.gov.hk/en/gts/time/calendar/text/files/T2036e.txt
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/55c_festivals.js'), 'utf8');
const dates = source.slice(source.indexOf('const LUNAR_FESTIVAL_DATES'), source.indexOf('const LANTERN_RIDDLES'));
const detector = source.slice(source.indexOf('function detectCalendarFestival'), source.indexOf('function sceneSupportsFestival'));
const { detectCalendarFestival: detect } = vm.runInNewContext(dates + detector + ';({detectCalendarFestival})');
const cases = [
  [2026, 12, 31, 'none'],
  [2027, 1, 1, 'newyear'],
  [2027, 1, 3, 'newyear'],
  [2027, 1, 4, 'none'],
  [2025, 1, 29, 'spring'],
  [2026, 2, 14, 'spring'],
  [2026, 2, 17, 'spring'],
  [2026, 3, 1, 'spring'],
  [2026, 3, 2, 'lantern'],
  [2026, 3, 3, 'lantern'],
  [2026, 3, 4, 'lantern'],
  [2026, 3, 5, 'none'],
  [2025, 4, 3, 'qingming'],
  [2025, 4, 6, 'none'],
  [2027, 4, 3, 'none'],
  [2027, 4, 5, 'qingming'],
  [2036, 4, 4, 'qingming'],
  [2027, 4, 30, 'none'],
  [2027, 5, 1, 'laborday'],
  [2027, 5, 2, 'laborday'],
  [2027, 5, 3, 'none'],
  [2026, 6, 19, 'dragonboat'],
  [2026, 8, 19, 'qixi'],
  [2026, 9, 25, 'midautumn'],
  [2027, 2, 6, 'spring'],
  [2030, 2, 3, 'spring'],
  [2036, 7, 29, 'none'], // Leap sixth month is not Qixi.
  [2036, 8, 28, 'qixi'],
  [2025, 10, 1, 'nationalday'],
  [2025, 10, 6, 'midautumn'], // 正日优先，前后仍可进入国庆装扮。
  [2025, 10, 7, 'nationalday'],
  [2027, 10, 7, 'nationalday'],
  [2027, 10, 8, 'chongyang'],
  [2027, 10, 9, 'chongyang'],
  [2027, 10, 10, 'none'],
  [2033, 10, 1, 'chongyang'],
  [2033, 10, 2, 'nationalday'],
  [2025, 10, 29, 'chongyang'],
  [2025, 10, 31, 'halloween'],
  [2036, 10, 27, 'chongyang'],
  [2036, 10, 4, 'midautumn'],
  [2026, 10, 28, 'none'],
  [2026, 10, 29, 'halloween'],
  [2026, 11, 1, 'halloween'],
  [2026, 11, 2, 'none'],
  [2026, 12, 21, 'none'],
  [2026, 12, 22, 'christmas'],
  [2026, 12, 26, 'christmas'],
  [2026, 12, 27, 'none'],
];
for (const [year, month, day, expected] of cases) {
  assert.equal(detect(new Date(year, month - 1, day, 12)), expected, `${year}/${month}/${day}`);
}
console.log(`Passed: ${cases.length} calendar cases, including current-year selection, festival boundaries and leap-month exclusion`);
