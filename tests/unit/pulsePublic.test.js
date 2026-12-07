// Owner: Role 2, Wei Jie.
// The Pulse screen is shown on the public wall (backend/features/pulse/routes.js): a visitor's real name only with
// consent, no flagged feedback, no pledge waiting for moderation or rejected. Run: npm run test:unit
const test = require('node:test');
const assert = require('node:assert/strict');

// A database that answers each Pulse query with the rows planted here (no MySQL needed).
const dbPath = require.resolve('../../backend/core/db');
const rows = { pledges: [], badges: [], tree: [] };
const fakeDb = {
    get: (sql, params, callback) => callback(null, { count: 3 }),
    all: (sql, params, callback) => {
        if (/LIMIT 40\b/.test(sql)) return callback(null, rows.pledges);
        if (/LIMIT 300\b/.test(sql)) return callback(null, rows.badges);
        if (/LIMIT 80\b/.test(sql)) return callback(null, rows.tree);
        return callback(null, []);
    },
    pool: { promise: () => ({ query: async () => [[{ count: 9 }]] }) },
};
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakeDb };
const pulseRoutes = require('../../backend/features/pulse/routes');
const { canShowName, isShownInPublic, buildBadgeEarners } = pulseRoutes.publicWall;

const meta = (status, topic = 'climate-change') => JSON.stringify({ pledgeTopic: topic, ...(status ? { pledgeStatus: status } : {}) });

// GET /api/pulse/summary, as the Pulse page and the wall cards call it
async function summary() {
    const layer = pulseRoutes.stack.find(item => item.route?.path === '/summary');
    let body = null;
    const res = { status() { return this; }, json(data) { body = data; return this; } };
    await layer.route.stack[0].handle({}, res);
    return body;
}

test('a real name shows only with long-term consent', () => {
    assert.equal(canShowName({ data_retention: 'longterm' }), true);
    assert.equal(canShowName({ data_retention: 'indefinite' }), true);
    assert.equal(canShowName({ data_retention: 'short' }), false);
    assert.equal(canShowName({ data_retention: null }), false);
});

test('flagged feedback and pledges waiting or rejected are kept off the wall', () => {
    assert.equal(isShownInPublic({ comment: 'I pledge to recycle', metadata: meta('approved') }), true);
    assert.equal(isShownInPublic({ comment: 'I pledge to recycle', metadata: meta(null) }), true); // older pledges have no status
    assert.equal(isShownInPublic({ comment: 'I pledge to recycle', metadata: meta('rejected') }), false);
    assert.equal(isShownInPublic({ comment: 'I pledge to recycle', metadata: meta('pending') }), false);
    assert.equal(isShownInPublic({ comment: 'this place is stupid', metadata: meta('approved') }), false);
    assert.equal(isShownInPublic({ comment: 'I pledge to recycle', answer_values: 'the kiosk was awful', metadata: meta(null) }), false);
});

test('the recognition board: one entry per visitor, named only with consent', () => {
    const earners = buildBadgeEarners([
        { user_id: 1, name: 'Jason', data_retention: 'longterm', comment: 'I pledge to cycle', metadata: meta('approved'), created_at: '2026-12-07T05:00:00Z' },
        { user_id: 2, name: 'Jason', data_retention: 'short', comment: 'I pledge to walk', metadata: meta('approved'), created_at: '2026-12-07T04:00:00Z' },
        { user_id: 3, name: 'Mei Ling', data_retention: null, comment: '', metadata: '{}', created_at: '2026-12-07T03:00:00Z' },
    ]);
    assert.equal(earners.length, 3); // two different visitors called Jason stay apart
    assert.deepEqual(earners.map(e => e.name).sort(), ['Anonymous visitor', 'Anonymous visitor', 'Jason']);
    assert.ok(!earners.some(e => e.name === 'Mei Ling'));
});

test('the Pulse summary sends nothing the public wall should not show', async () => {
    rows.pledges = [
        { id: 1, comment: 'I pledge to recycle every week', metadata: meta('approved'), created_at: '2026-12-07T06:00:00Z' },
        { id: 2, comment: 'This is a rejected pledge', metadata: meta('rejected'), created_at: '2026-12-07T05:59:00Z' },
        { id: 3, comment: 'the kiosk is stupid', metadata: meta('approved'), created_at: '2026-12-07T05:58:00Z' },
        { id: 4, comment: 'Waiting for an admin', metadata: meta('pending'), created_at: '2026-12-07T05:57:00Z' },
    ];
    rows.badges = [
        { user_id: 7, name: 'Secret Name', data_retention: 'short', comment: 'I pledge to save water', metadata: meta('approved', 'ocean-conservation'), created_at: '2026-12-07T06:00:00Z' },
        { user_id: 8, name: 'Open Name', data_retention: 'longterm', comment: 'I pledge to plant trees', metadata: meta('approved'), created_at: '2026-12-07T05:00:00Z' },
        { user_id: 9, name: 'Rude Name', data_retention: 'longterm', comment: 'this is dumb', metadata: meta('approved'), created_at: '2026-12-07T04:00:00Z' },
    ];
    rows.tree = [
        { id: 11, name: 'Open Name', data_retention: 'longterm', comment: 'I pledge to plant trees', metadata: meta('approved'), created_at: '2026-12-07T05:00:00Z' },
        { id: 12, name: 'Rude Name', data_retention: 'longterm', comment: 'this is dumb', metadata: meta('approved'), created_at: '2026-12-07T04:00:00Z' },
    ];
    const data = await summary();
    assert.equal(data.success, true);
    assert.deepEqual(data.newestPledges.map(p => p.pledge), ['I pledge to recycle every week']);
    const shown = JSON.stringify(data);
    for (const hidden of ['Secret Name', 'Rude Name', 'stupid', 'dumb', 'rejected pledge', 'Waiting for an admin']) {
        assert.ok(!shown.includes(hidden), `"${hidden}" must not reach the wall`);
    }
    assert.deepEqual(data.topBadgeEarners.map(e => e.name).sort(), ['Anonymous visitor', 'Open Name']);
    assert.equal(data.stats.treeLeaves, 1); // the flagged visitor's leaf is not counted or shown
    assert.deepEqual(data.treeVisitors.map(v => v.name), ['Open Name']);
});
