// Owner: Role 2, Wei Jie.
// The one live connection to the server for every tree page in this browser (a SharedWorker, started by
// frontend/tree/live-connection.js). Each tree page used to open its own Server-Sent Events connection to
// GET /api/tree/events (backend/features/tree/liveEvents.js) and keep it open. A browser keeps at most 6
// connections to one server, so the wall, a /3dtree tab and the admin's tree previews together could take
// them all: the tree's request for its new leaves then waited for a free connection that never came, and the
// screen showed a new feedback only after a reload. Now this worker holds the one connection and passes each
// message ("ready", "tree", "settings", and "error" when the connection drops) to every page that joined.

const RECONNECT_MS = 5000;   // when the server refused or closed the connection for good, try again this soon

const ports = new Set();
let source = null;
let ready = null;            // the last "ready" message while connected, for a page that joins later
let retryTimer = null;

function send(type, data) {
    for (const port of ports) {
        try { port.postMessage({ type, data }); } catch { ports.delete(port); }
    }
}

function connect() {
    clearTimeout(retryTimer);
    retryTimer = null;
    source = new EventSource('/api/tree/events');
    source.addEventListener('ready', (event) => { ready = event.data; send('ready', event.data); });
    source.addEventListener('tree', (event) => send('tree', event.data));
    source.addEventListener('settings', (event) => send('settings', event.data));
    source.addEventListener('error', () => {
        ready = null;
        send('error', null);
        // The browser reconnects by itself, unless the server refused (then readyState is CLOSED)
        if (source && source.readyState === EventSource.CLOSED) {
            source = null;
            retryTimer = setTimeout(() => { if (ports.size && !source) connect(); }, RECONNECT_MS);
        }
    });
}

function disconnectWhenUnused() {
    if (ports.size || !source) return;
    source.close();
    source = null;
    ready = null;
}

self.onconnect = (event) => {
    const port = event.ports[0];
    ports.add(port);
    port.onmessage = (message) => {
        if (message.data === 'close') {          // the page was closed or left
            ports.delete(port);
            disconnectWhenUnused();
        } else if (message.data === 'open') {    // the page came back (the browser's back and forward cache)
            ports.add(port);
            if (!source) connect();
            else if (ready !== null) port.postMessage({ type: 'ready', data: ready });
        }
    };
    port.start();
    if (!source) connect();
    else if (ready !== null) port.postMessage({ type: 'ready', data: ready });
};
