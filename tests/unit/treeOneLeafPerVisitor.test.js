// Owner: Role 2, Wei Jie.
// The tree shows one leaf per visitor: a visitor who sends the form again keeps one leaf, with what they sent last.
// Run: npm run test:unit
const test = require('node:test');
const assert = require('node:assert/strict');
const { onePerVisitor } = require('../../backend/features/tree/routes');

test('a visitor who sends the form again keeps one leaf, with their latest submission', () => {
    const rows = [ // oldest first, as the tree's query gives them
        { feedback_id: 1, user_id: 10, comment: 'first, with a mistake' },
        { feedback_id: 2, user_id: 11, comment: 'another visitor' },
        { feedback_id: 3, user_id: 10, comment: 'second try' },
        { feedback_id: 4, user_id: 10, comment: 'corrected' },
    ];
    assert.deepEqual(onePerVisitor(rows).map(row => row.feedback_id), [2, 4]);
    assert.equal(onePerVisitor(rows).find(row => row.user_id === 10).comment, 'corrected');
});

test('every visitor keeps their leaf, in the order of their latest submission', () => {
    const rows = [1, 2, 3].map(id => ({ feedback_id: id, user_id: 100 + id }));
    assert.deepEqual(onePerVisitor(rows).map(row => row.feedback_id), [1, 2, 3]);
    assert.deepEqual(onePerVisitor([]), []);
});

test('a submission without a visitor keeps its own leaf', () => {
    const rows = [{ feedback_id: 7, user_id: null }, { feedback_id: 8, user_id: null }];
    assert.deepEqual(onePerVisitor(rows).map(row => row.feedback_id), [7, 8]);
});

test('same name, off (the default): one leaf per name, its latest, even without an email', () => {
    const rows = [
        { feedback_id: 1, user_id: 20, name: 'Wei Jie' },
        { feedback_id: 2, user_id: 21, name: 'Ryan' },
        { feedback_id: 3, user_id: 22, name: '  wei   JIE ' }, // the same name, another users row (no email)
    ];
    assert.deepEqual(onePerVisitor(rows).map(row => row.feedback_id), [2, 3]);
    assert.deepEqual(onePerVisitor(rows, { allowSameName: false }).map(row => row.feedback_id), [2, 3]);
});

test('same name, on: two visitors with the same name keep a leaf each; the same visitor still keeps one', () => {
    const rows = [
        { feedback_id: 1, user_id: 20, name: 'Wei Jie' },
        { feedback_id: 2, user_id: 22, name: 'Wei Jie' },
        { feedback_id: 3, user_id: 20, name: 'Wei Jie' },
    ];
    assert.deepEqual(onePerVisitor(rows, { allowSameName: true }).map(row => row.feedback_id), [2, 3]);
});

test('leaves without a name are never joined by their name', () => {
    const rows = [{ feedback_id: 1, user_id: 30, name: '' }, { feedback_id: 2, user_id: 31, name: '   ' }, { feedback_id: 3, user_id: 32, name: null }];
    assert.deepEqual(onePerVisitor(rows).map(row => row.feedback_id), [1, 2, 3]);
});
