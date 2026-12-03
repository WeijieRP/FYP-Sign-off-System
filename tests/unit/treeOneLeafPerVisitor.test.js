// Owner: Role 2, Wei Jie.
// The tree shows one leaf per visitor: a visitor who sends the form again keeps the same leaf (its id, date and
// place from their first submission), showing what they sent last.
// Run: npm run test:unit
const test = require('node:test');
const assert = require('node:assert/strict');
const { onePerVisitor, mapRowsToVisitors } = require('../../backend/features/tree/routes');

const shown = rows => onePerVisitor(...rows).map(row => [row.leaf_id ?? row.feedback_id, row.feedback_id]);

test('a visitor who sends the form again keeps the same leaf, with their latest submission', () => {
    const rows = [ // oldest first, as the tree's query gives them
        { feedback_id: 1, user_id: 10, comment: 'first, with a mistake', created_at: '2026-12-01T01:00:00.000Z' },
        { feedback_id: 2, user_id: 11, comment: 'another visitor', created_at: '2026-12-01T02:00:00.000Z' },
        { feedback_id: 3, user_id: 10, comment: 'second try', created_at: '2026-12-01T03:00:00.000Z' },
        { feedback_id: 4, user_id: 10, comment: 'corrected', created_at: '2026-12-01T04:00:00.000Z' },
    ];
    // [the leaf's id, the submission it shows]: the first visitor's leaf stays leaf 1, in its place, showing 4
    assert.deepEqual(shown([rows]), [[1, 4], [2, 2]]);
    const leaf = onePerVisitor(rows)[0];
    assert.equal(leaf.comment, 'corrected');
    assert.equal(leaf.leaf_created_at, '2026-12-01T01:00:00.000Z');
    assert.equal(leaf.first_row.feedback_id, 1);
});

test('every visitor keeps their leaf, in order', () => {
    const rows = [1, 2, 3].map(id => ({ feedback_id: id, user_id: 100 + id }));
    assert.deepEqual(shown([rows]), [[1, 1], [2, 2], [3, 3]]);
    assert.deepEqual(onePerVisitor([]), []);
});

test('a submission without a visitor keeps its own leaf', () => {
    const rows = [{ feedback_id: 7, user_id: null }, { feedback_id: 8, user_id: null }];
    assert.deepEqual(shown([rows]), [[7, 7], [8, 8]]);
});

test('same name, off (the default): one leaf per name, showing its latest, even without an email', () => {
    const rows = [
        { feedback_id: 1, user_id: 20, name: 'Wei Jie' },
        { feedback_id: 2, user_id: 21, name: 'Ryan' },
        { feedback_id: 3, user_id: 22, name: '  wei   JIE ' }, // the same name, another users row (no email)
    ];
    assert.deepEqual(shown([rows]), [[1, 3], [2, 2]]);
    assert.deepEqual(shown([rows, { allowSameName: false }]), [[1, 3], [2, 2]]);
});

test('same name, on: two visitors with the same name keep a leaf each; the same visitor still keeps one', () => {
    const rows = [
        { feedback_id: 1, user_id: 20, name: 'Wei Jie' },
        { feedback_id: 2, user_id: 22, name: 'Wei Jie' },
        { feedback_id: 3, user_id: 20, name: 'Wei Jie' },
    ];
    assert.deepEqual(shown([rows, { allowSameName: true }]), [[1, 3], [2, 2]]);
});

test('leaves without a name are never joined by their name', () => {
    const rows = [{ feedback_id: 1, user_id: 30, name: '' }, { feedback_id: 2, user_id: 31, name: '   ' }, { feedback_id: 3, user_id: 32, name: null }];
    assert.deepEqual(shown([rows]), [[1, 1], [2, 2], [3, 3]]);
});

test('the leaf sent to the trees: the first leaf\'s id, date and 2D spot, the latest name and pledge', () => {
    const first = { feedback_id: 5, user_id: 40, name: 'Ali', data_retention: 'longterm', comment: 'I pledge to recylce', created_at: new Date('2026-12-02T01:00:00Z'), metadata: '{}' };
    const again = { feedback_id: 9, user_id: 40, name: 'Ali', data_retention: 'longterm', comment: 'I pledge to recycle every week', created_at: new Date('2026-12-02T05:00:00Z'), metadata: '{}' };
    const [leaf] = mapRowsToVisitors(onePerVisitor([first, again]), new Set());
    assert.equal(leaf.id, 5);
    assert.deepEqual(leaf.created_at, first.created_at);
    assert.deepEqual(leaf.updated_at, again.created_at);
    assert.equal(leaf.pledgeSnippet, 'I pledge to recycle every week');
    const [before] = mapRowsToVisitors([first], new Set()); // the leaf as it was before the second submission
    assert.equal(leaf.leafSeed, ['feedback:5', before.name, '2026-12-02T01:00:00.000Z', before.badgeKey].join('|'));
    // a visitor who sent the form once: no leafSeed, the trees place it as before
    assert.equal(before.leafSeed, undefined);
});
