// Owner: Role 2, Wei Jie.
// The 2D tree's View & Zoom (the admin's Tree Settings > 2D tree > View & zoom), as the 3D tree's (tree3d.js
// savedViews, screenView). The admin zooms and moves the 2D tree in the preview and saves the view as a snapshot;
// the one chosen for the 2D screens is shown on /tree (frontend/tree/tree.js applyScreenView).
//   treeParameters.savedViews  up to MAX_SAVED_VIEWS snapshots, each { id, name, zoom, x, y, savedAt }:
//                              zoom VIEW_ZOOM_MIN to VIEW_ZOOM_MAX (1 is the standard view, more is closer);
//                              x and y how far the view is moved from the tree's middle, as a share of the tree
//                              picture's width and height (-0.5 to 0.5; the tree page keeps the screen covered)
//   treeParameters.screenView  the snapshot the 2D screens show (its id), or '' for the standard view
const MAX_SAVED_VIEWS = 12;
const VIEW_ZOOM_MIN = 1;
const VIEW_ZOOM_MAX = 4;
const VIEW_SHIFT_MAX = 0.5;
const VIEW_ID = /^[a-z0-9-]{1,40}$/;

function badRequest(message) {
    const error = new Error(message);
    error.status = 400;
    return error;
}

function number(value, min, max, label) {
    const n = Number(value);
    if (value === null || value === '' || typeof value === 'boolean' || !Number.isFinite(n)) throw badRequest(`${label} must be a number`);
    return Math.min(max, Math.max(min, n));
}

function savedAt(value) {
    if (value === undefined || value === null || value === '') return new Date().toISOString();
    const time = new Date(value);
    if (Number.isNaN(time.getTime())) throw badRequest('View time must be a date');
    return time.toISOString();
}

// The saved views the admin sends, checked: each one's zoom and place kept within range, its name cut to 60
// characters. Throws a message for anything that cannot be a view.
function normalizeTree2dViews(views) {
    if (!Array.isArray(views)) throw badRequest('Saved views must be a list');
    if (views.length > MAX_SAVED_VIEWS) throw badRequest(`Up to ${MAX_SAVED_VIEWS} views can be saved`);
    const out = views.map((view, index) => {
        if (!view || typeof view !== 'object' || Array.isArray(view)) throw badRequest(`Saved view ${index + 1} must be an object`);
        const id = String(view.id ?? '').trim().toLowerCase();
        if (!VIEW_ID.test(id)) throw badRequest(`Saved view ${index + 1} has no valid id`);
        return {
            id,
            name: String(view.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || `View ${index + 1}`,
            zoom: Math.round(number(view.zoom, VIEW_ZOOM_MIN, VIEW_ZOOM_MAX, 'View zoom') * 1000) / 1000,
            x: Math.round(number(view.x ?? 0, -VIEW_SHIFT_MAX, VIEW_SHIFT_MAX, 'View left or right') * 10000) / 10000,
            y: Math.round(number(view.y ?? 0, -VIEW_SHIFT_MAX, VIEW_SHIFT_MAX, 'View up or down') * 10000) / 10000,
            savedAt: savedAt(view.savedAt),
        };
    });
    if (new Set(out.map(view => view.id)).size !== out.length) throw badRequest('Each saved view needs its own id');
    return out;
}

// The view the 2D screens show: a saved view's id, or '' for the standard view.
function normalizeTree2dScreenView(id) {
    const value = String(id ?? '').trim().toLowerCase();
    if (value && !VIEW_ID.test(value)) throw badRequest('The view in use must be a saved view or the standard view');
    return value;
}

module.exports = { MAX_SAVED_VIEWS, VIEW_ZOOM_MIN, VIEW_ZOOM_MAX, VIEW_SHIFT_MAX, normalizeTree2dViews, normalizeTree2dScreenView };
