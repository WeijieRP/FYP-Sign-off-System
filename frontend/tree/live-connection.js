// Owner: Role 2, Wei Jie.
// window.openTreeLiveEvents(): the tree pages' live connection (2D: tree.js connectTreeLiveUpdates; 3D:
// frontend/3dTree/live-updates.js). It gives back something used like an EventSource ("ready", "tree",
// "settings" and "error" events), but every tree page in this browser shares ONE connection to the server
// through a SharedWorker (frontend/tree/live-worker.js, which says why). If the worker cannot start, the page
// opens its own EventSource as before. The admin's Tree Settings preview (?draft=1) keeps its own connection:
// preview-draft.js sends the admin's unsaved changes to the page through it.
(function () {
    'use strict';
    const EVENTS_URL = '/api/tree/events';
    const TYPES = ['ready', 'tree', 'settings'];

    // the page's own EventSource, its messages passed on to target
    function ownConnection(target) {
        const source = new EventSource(EVENTS_URL);
        TYPES.forEach((type) => source.addEventListener(type, (event) => target.dispatchEvent(new MessageEvent(type, { data: event.data }))));
        source.addEventListener('error', () => target.dispatchEvent(new Event('error')));
        return source;
    }

    function sharedConnection() {
        const target = new EventTarget();
        const worker = new SharedWorker('/tree/live-worker.js', { name: 'esg-tree-live' });
        let heard = false;
        let fallback = null;
        worker.port.onmessage = (event) => {
            const message = event.data || {};
            if (!message.type) return;
            heard = true;
            target.dispatchEvent(message.type === 'error' ? new Event('error') : new MessageEvent(message.type, { data: message.data }));
        };
        worker.addEventListener('error', () => {
            // the worker could not start: this page connects by itself
            if (heard || fallback) return;
            console.warn('The shared live connection could not start; this tree page connects by itself.');
            fallback = ownConnection(target);
        });
        worker.port.start();
        // tell the worker when this page goes, so the connection closes once no tree page is open
        window.addEventListener('pagehide', () => { try { worker.port.postMessage('close'); } catch { /* gone */ } });
        window.addEventListener('pageshow', (event) => { if (event.persisted) worker.port.postMessage('open'); });
        return target;
    }

    window.openTreeLiveEvents = function () {
        const draftPreview = new URLSearchParams(window.location.search).get('draft') === '1';
        if (!draftPreview && typeof SharedWorker === 'function') {
            try { return sharedConnection(); } catch (error) { console.warn('The shared live connection is not available.', error); }
        }
        return typeof EventSource === 'function' ? new EventSource(EVENTS_URL) : null;
    };
})();
