const assert = require('assert'); const { plan } = require('./owner-shown-check.js');
const T = 1e12, d = '2026-12-11';
assert.strictEqual(plan(null, d, T).ok, false);
assert.strictEqual(plan({ ok: true, ledger: [] }, d, T).ok, true);
assert.strictEqual(plan({ ok: true, ledger: [{ day: d, mid: 'owner-20261211-v1', status: 'accepted', at: T - 31 * 60000, shown: 0 }] }, d, T).ok, false);
assert.strictEqual(plan({ ok: true, ledger: [{ day: d, mid: 'owner-20261211-v1', status: 'accepted', at: T - 5 * 60000, shown: 0 }] }, d, T).ok, true);
assert.strictEqual(plan({ ok: true, ledger: [{ day: d, mid: 'owner-20261211-v1', msha: 'a', shownSha: 'a', status: 'accepted', at: T - 60 * 60000, shown: T }] }, d, T).ok, true);
assert.strictEqual(plan({ ok: true, ledger: [{ day: d, mid: 'owner-20261211-v1', msha: 'a', shownSha: 'b', status: 'accepted', at: T - 60 * 60000, shown: T }] }, d, T).ok, false);
console.log('owner-shown-check 6/6');
