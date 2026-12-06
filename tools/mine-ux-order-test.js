/* #204 static regression: selected result and main information first. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const s = fs.readFileSync(path.join(__dirname, '../mine/index.html'), 'utf8');
function before(a,b){assert.ok(s.includes(a) && s.includes(b) && s.indexOf(a)<s.indexOf(b), a+' must precede '+b);}
before('id="findSec"','id="res"');
before('id="res"','id="homesSec"');
before('id="res"','data-fc-soon="short"');
before('class="rf-v"','class="mine-actions"');
before('id="cPrice"','id="cVol"');
before('id="cVol"','id="trades"');
before('id="trades"','<h2>평형별 시세</h2>');
before('id="trades"','id="saveBox"');
assert.ok(s.includes('<details id="mineFinder" open>'));
assert.ok(s.includes("$('mineFinder').open = false"));
assert.ok(s.includes('<details class="save" id="saveBox">'));
assert.ok(s.includes('.wrap .fcs .fcs-t small{color:#4e5968}'));
console.log('mine UX static order: 12 checks passed');
