// Owner: Role 2, Wei Jie.
// The 2D tree's View & Zoom snapshots (backend/features/parameters/tree2dView.js). Run: npm run test:unit
const test = require('node:test');
const assert = require('node:assert/strict');
const { MAX_SAVED_VIEWS, normalizeTree2dViews, normalizeTree2dScreenView } = require('../../backend/features/parameters/tree2dView');

const view = (changes = {}) => ({ id: 'view-a1', name: 'Close up', zoom: 1.5, x: 0.1, y: -0.05, savedAt: '2026-12-04T01:00:00.000Z', ...changes });

test('a saved view keeps its name, zoom and place', () => {
    assert.deepEqual(normalizeTree2dViews([view()]), [view()]);
});

test('zoom and place are kept within range, the name is tidied', () => {
    const [far] = normalizeTree2dViews([view({ zoom: 9, x: 3, y: -3, name: '  Wide   shot  ' })]);
    assert.equal(far.zoom, 4);
    assert.equal(far.x, 0.5);
    assert.equal(far.y, -0.5);
    assert.equal(far.name, 'Wide shot');
    const [near] = normalizeTree2dViews([view({ zoom: 0.2, name: '' })]);
    assert.equal(near.zoom, 1); // never further out than the standard view
    assert.equal(near.name, 'View 1');
});

test('something that cannot be a view is refused with a message', () => {
    assert.throws(() => normalizeTree2dViews('views'), /list/);
    assert.throws(() => normalizeTree2dViews([view({ id: 'Bad id!' })]), /valid id/);
    assert.throws(() => normalizeTree2dViews([view({ zoom: 'close' })]), /zoom must be a number/);
    assert.throws(() => normalizeTree2dViews([view(), view()]), /own id/);
    assert.throws(() => normalizeTree2dViews(Array.from({ length: MAX_SAVED_VIEWS + 1 }, (_, i) => view({ id: `v-${i}` }))), /Up to 12/);
});

test('the view the screens show: a saved view or the standard view', () => {
    assert.equal(normalizeTree2dScreenView('View-A1'), 'view-a1');
    assert.equal(normalizeTree2dScreenView(''), '');
    assert.equal(normalizeTree2dScreenView(undefined), '');
    assert.throws(() => normalizeTree2dScreenView('no such view!'), /saved view/);
});
