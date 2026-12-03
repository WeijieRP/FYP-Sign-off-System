// Owner: Role 2, Wei Jie.
// Which tree the wall shows: the 2D tree (/tree) or the 3D tree (/3dTree), chosen in the admin's
// Display 2D/3D Tree (treeParameters.treeDisplayMode). Opening the other tree's address goes straight to
// the chosen one (keeping any ?options), with no message in between; a tree page already open switches by
// itself when the admin changes the choice (frontend/tree/tree.js and frontend/3dTree/tree3d-settings.js).
// Used by server.js and kioskServer.js.
const parametersConfigStore = require('./store');

const TREE_ROUTES = Object.freeze({ '2d': '/tree', '3d': '/3dTree' });

function activeTreeDisplayMode() {
    const mode = String(parametersConfigStore.readParametersConfig().treeParameters?.treeDisplayMode || '2d').trim().toLowerCase();
    return mode === '3d' ? '3d' : '2d';
}

// A route handler for one tree's page: sends the page when that tree is chosen, otherwise redirects to
// the chosen tree's address. (chosenMode is the saved choice; a test can pass its own.)
function serveChosenTree(mode, sendPage, chosenMode = activeTreeDisplayMode) {
    return (req, res) => {
        const active = chosenMode() === '3d' ? '3d' : '2d';
        if (active === mode) return sendPage(req, res);
        const url = String(req.originalUrl || '');
        const query = url.includes('?') ? url.slice(url.indexOf('?')) : '';
        return res.redirect(302, `${TREE_ROUTES[active]}${query}`);
    };
}

// The chosen tree's address in the server's start-up lines: "Tree (2D): .../tree" or "Tree (3D): .../3dTree",
// only the one the wall shows. When the admin chooses the other tree while the server runs, its address is
// printed then (the settings save tells it: store.js onParametersWritten). base: "https://<address>:<port>".
const modeOf = config => (String(config?.treeParameters?.treeDisplayMode || '2d').trim().toLowerCase() === '3d' ? '3d' : '2d');
const treeAddressLine = (mode, base) => `🌳 Tree (${mode.toUpperCase()}): ${base}${TREE_ROUTES[mode]}`;
let announcedMode = null;
let stopWatching = null;
function announceTreeAddress(base, log = console.log) {
    announcedMode = activeTreeDisplayMode();
    log(treeAddressLine(announcedMode, base));
    if (stopWatching) stopWatching();
    stopWatching = parametersConfigStore.onParametersWritten((saved) => {
        const mode = modeOf(saved);
        if (mode === announcedMode) return;
        announcedMode = mode;
        log(`🌳 The wall now shows the ${mode.toUpperCase()} tree: ${base}${TREE_ROUTES[mode]}`);
    });
}

module.exports = { TREE_ROUTES, activeTreeDisplayMode, serveChosenTree, treeAddressLine, announceTreeAddress };
