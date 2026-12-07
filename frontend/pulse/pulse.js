// Owner: Role 2, Wei Jie. Previous team: XY (Xuanyang) (8).
// ============================================================
// XY CHANGE SUMMARY (DONE BY XY)
// ============================================================
//
// 1. LIVE PULSE DASHBOARD RENDERING
//    const REFRESH_MS                 - Auto-refresh interval for pulse dashboard data (DONE BY XY)
//    function loadPulse()             - Fetch and render live ESG pledge/badge/tree summary (DONE BY XY)
//    function renderPledges()         - Render newest anonymous pledges in pulse view (DONE BY XY)
//    function renderBadgeMix()        - Render badge breakdown bars in pulse view (DONE BY XY)
//
// 2. DIGITAL TREE PREVIEW
//    leafPositions                    - Fixed pulse leaf positions so leaves stay connected visually (DONE BY XY)
//    ultrawide no-scroll layout        - Supports 7m by 2m public display screens (DONE BY XY)
//
// FIND COMMAND
//    rg -n "XY CHANGE SUMMARY|DONE BY XY" frontend backend
// ============================================================

const REFRESH_MS = 20000;
const MAX_TREE_LEAVES = 54;

if (new URLSearchParams(window.location.search).get('embed') === 'admin') {
    document.documentElement.classList.add('admin-embed');
}

const leafImages = [
    '/assets/Tree/leaf/NewLeftLeaf.png',
    '/assets/Tree/leaf/NewRightLeaf.png',
    '/assets/Tree/leaf/OldLeftLeaf.png',
    '/assets/Tree/leaf/OldRightLeaf.png'
];

const DEFAULT_PULSE_BADGE_COLORS = {
    'feedback-completer': '#4a7c59',
    'climate-champion': '#0f766e',
    'renewable-innovator': '#f59e0b',
    'sustainable-living-advocate': '#16a34a',
    'ocean-guardian': '#0284c7',
    'governance-guardian': '#7c3aed',
    'social-champion': '#d97706'
};

const branchAnchors = [
    { left: 42, top: 36 },
    { left: 50, top: 31 },
    { left: 58, top: 36 },
    { left: 36, top: 45 },
    { left: 48, top: 43 },
    { left: 62, top: 45 },
    { left: 43, top: 53 },
    { left: 56, top: 53 }
];

const leafPositions = Array.from({ length: MAX_TREE_LEAVES }, (_, index) => {
    const anchor = branchAnchors[index % branchAnchors.length];
    const lap = Math.floor(index / branchAnchors.length);
    const spreadX = (((index * 17) % 9) - 4) + ((lap % 3) - 1) * 2;
    const spreadY = (((index * 11) % 7) - 3) + (lap % 2 ? 2 : -1);
    return {
        left: anchor.left + spreadX,
        top: anchor.top + spreadY,
        rotation: ((index * 37) % 50) - 25
    };
});

function $(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
}

function formatNumber(value) {
    return new Intl.NumberFormat('en-SG').format(Number(value) || 0);
}

function formatTime(value) {
    if (!value) return 'Just now';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Recently';

    return date.toLocaleTimeString('en-SG', {
        hour: '2-digit',
        minute: '2-digit'
    });
}

function escapeHtml(value) {
    const div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    return div.innerHTML;
}

function normalizeHexColor(value, fallback) {
    const color = String(value || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(color) ? color : fallback;
}

function getPulseLeafScale(visitor) {
    const scale = Number(visitor?.leafScale);
    return Number.isFinite(scale) ? Math.min(2, Math.max(0.4, scale)) : 1;
}

function getPulseBadgeColor(visitor) {
    const badgeKey = visitor?.badgeKey || 'feedback-completer';
    return normalizeHexColor(visitor?.badgeColor, DEFAULT_PULSE_BADGE_COLORS[badgeKey] || DEFAULT_PULSE_BADGE_COLORS['feedback-completer']);
}

function updateClock() {
    const now = new Date();
    setText('pulse-time', now.toLocaleTimeString('en-SG', {
        hour: '2-digit',
        minute: '2-digit'
    }));
    setText('pulse-date', now.toLocaleDateString('en-SG', {
        weekday: 'long',
        day: 'numeric',
        month: 'short'
    }));
}

// ---------- Redesign (Role 2, Wei Jie): layout helpers ----------
// The board fits the screen on a wall or a landscape screen (pulse.css FIT) and scrolls on a narrow or upright one.
const scrollLayout = window.matchMedia('(max-width: 999px), (max-aspect-ratio: 5/4)');
const PLEDGE_SECONDS = 8;     // each pledge shows this long before the next
const NAMED_LEAVES = 6;       // the newest leaves carry a name tag
const TREE_ASPECT = 1344 / 768; // /assets/Tree/stage4.png
const TREE_CROP = 1.1;          // the tree may be this much wider than its panel: the picture's empty sides are cut off

const BADGE_KEYS = {
    'Feedback Contributor': 'feedback-completer',
    'Climate Champion': 'climate-champion',
    'Renewable Innovator': 'renewable-innovator',
    'Sustainable Living Advocate': 'sustainable-living-advocate',
    'Ocean Guardian': 'ocean-guardian',
    'Governance Guardian': 'governance-guardian',
    'Social Champion': 'social-champion'
};

// A panel's text is made smaller (down to 60%) until it fits, so nothing is cut off on a fixed-size board.
function fitPanels() {
    document.querySelectorAll('.card.fit').forEach((panel) => {
        panel.style.setProperty('--fit', '1');
        if (scrollLayout.matches) return;
        let fit = 1;
        while (fit > 0.6 && panel.scrollHeight > panel.clientHeight + 1) {
            fit -= 0.04;
            panel.style.setProperty('--fit', fit.toFixed(2));
        }
    });
}

// The tree keeps its own shape, as large as its panel allows (a little larger than the panel's width: the
// picture's empty sides are cut off), so the leaves stay on its branches.
function fitTreeFrame() {
    const stage = $('pulse-tree');
    const frame = $('tree-frame');
    if (!stage || !frame) return;
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const frameWidth = Math.min(width * TREE_CROP, height * TREE_ASPECT);
    frame.style.width = `${Math.floor(frameWidth)}px`;
    frame.style.height = `${Math.floor(frameWidth / TREE_ASPECT)}px`;
}

// Where the leaves go: spots on the tree's own canopy (stage4leaves.png, the leaf area the 2D tree uses), read once
// and spread out so each next spot is as far as possible from those already taken. The newest visitors get the
// first spots, so their name tags are far apart. Until it is read, the fixed spots above (leafPositions).
let canopySpots = null;
function loadCanopySpots() {
    const image = new Image();
    image.onload = () => {
        try {
            const w = 240, h = Math.round(240 / TREE_ASPECT);
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            context.drawImage(image, 0, 0, w, h);
            const data = context.getImageData(0, 0, w, h).data;
            const points = [];
            for (let y = 0; y < h; y += 2) {
                for (let x = 0; x < w; x += 2) {
                    if (data[(y * w + x) * 4 + 3] > 120) points.push([x, y]);
                }
            }
            if (points.length < MAX_TREE_LEAVES) return;
            // start from the canopy's middle, then always the point farthest from every spot taken
            const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
            const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
            const distance = points.map(p => Math.hypot(p[0] - cx, p[1] - cy));
            const spots = [];
            for (let n = 0; n < MAX_TREE_LEAVES; n++) {
                let best = 0;
                for (let i = 1; i < points.length; i++) if (n === 0 ? distance[i] < distance[best] : distance[i] > distance[best]) best = i;
                const [bx, by] = points[best];
                spots.push({ left: (bx / w) * 100, top: (by / h) * 100, rotation: ((n * 37) % 50) - 25 });
                for (let i = 0; i < points.length; i++) distance[i] = Math.min(n === 0 ? Infinity : distance[i], Math.hypot(points[i][0] - bx, points[i][1] - by));
            }
            canopySpots = spots;
            renderTree(lastTreeVisitors);
        } catch (error) {
            console.warn('The canopy could not be read; the leaves keep their fixed spots.', error);
        }
    };
    image.src = '/assets/Tree/stage4leaves.png';
}

// Numbers count up (or down) to their new value.
function setNumber(id, value) {
    const element = $(id);
    if (!element) return;
    const target = Number(value) || 0;
    const from = Number(element.dataset.value || 0);
    element.dataset.value = String(target);
    if (from === target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        element.textContent = formatNumber(target);
        return;
    }
    const started = performance.now();
    const step = (now) => {
        const t = Math.min(1, (now - started) / 900);
        const eased = 1 - Math.pow(1 - t, 3);
        element.textContent = formatNumber(Math.round(from + (target - from) * eased));
        if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

function renderMetrics(stats, activeCampaign = null) {
    setNumber('pledges-today', stats.pledgesToday);
    setNumber('pledges-month', stats.pledgesThisMonth);
    setNumber('tree-leaves', stats.treeLeaves);
    setNumber('total-pledges', stats.totalPledges);

    const percent = Math.max(0, Math.min(100, Number(stats.progressPercent) || 0));
    setText('campaign-percent', `${percent}%`);
    setText('campaign-title', activeCampaign?.title ? `${activeCampaign.title} goal` : 'Monthly pledge goal');
    setText('campaign-copy', `${formatNumber(stats.pledgesThisMonth)} of ${formatNumber(stats.campaignGoal)} pledges reached`);
    const ring = $('campaign-ring');
    if (ring) ring.style.strokeDashoffset = String(326.73 * (1 - percent / 100));
}

// One pledge at a time, whole, changing every PLEDGE_SECONDS, with a dot for each.
let pledgeList = [];
let pledgeIndex = 0;
let pledgeTimer = null;

function showPledge(index) {
    const feature = $('pledge-feature');
    const pledge = pledgeList[index];
    if (!feature || !pledge) return;
    const draw = () => {
        setText('pledge-text', pledge.pledge);
        setText('pledge-meta', `${pledge.displayName} · ${pledge.badge} · ${formatTime(pledge.created_at)}`);
        document.querySelectorAll('#pledge-dots span').forEach((dot, i) => dot.classList.toggle('on', i === index));
        feature.classList.remove('is-changing');
        fitPanels();
    };
    if (!feature.dataset.shown) { feature.dataset.shown = '1'; draw(); return; }
    feature.classList.add('is-changing');
    window.setTimeout(draw, 450);
}

function renderPledges(pledges) {
    const list = Array.isArray(pledges) ? pledges : [];
    const same = JSON.stringify(list.map(p => p.id)) === JSON.stringify(pledgeList.map(p => p.id));
    pledgeList = list;
    if (!list.length) {
        window.clearInterval(pledgeTimer);
        pledgeTimer = null;
        setText('pledge-text', 'No pledges yet. The next visitor can start the pulse.');
        setText('pledge-meta', '');
        $('pledge-dots').innerHTML = '';
        return;
    }
    if (same && pledgeTimer) return;
    $('pledge-dots').innerHTML = list.map(() => '<span></span>').join('');
    pledgeIndex = 0;
    showPledge(0);
    window.clearInterval(pledgeTimer);
    pledgeTimer = list.length > 1
        ? window.setInterval(() => { pledgeIndex = (pledgeIndex + 1) % pledgeList.length; showPledge(pledgeIndex); }, PLEDGE_SECONDS * 1000)
        : null;
}

function renderBadgeEarners(earners) {
    const container = $('badge-earners');
    if (!container) return;

    if (!earners || earners.length === 0) {
        container.innerHTML = '<li class="empty-state">No badges earned yet.</li>';
        return;
    }

    container.innerHTML = earners.map((earner, index) => `
        <li class="board-row">
            <span class="board-rank">${index + 1}</span>
            <div>
                <div class="board-name">${escapeHtml(earner.name)}</div>
                <div class="board-badge">${escapeHtml(earner.latestBadge || 'Feedback Contributor')}</div>
            </div>
            <span class="board-count">${formatNumber(earner.badgeCount)}</span>
        </li>
    `).join('');
}

function renderBadgeBreakdown(items) {
    const container = $('badge-breakdown');
    if (!container) return;

    if (!items || items.length === 0) {
        container.innerHTML = '<div class="empty-state">Badge topics will appear after pledges arrive.</div>';
        return;
    }

    const max = Math.max(...items.map(item => Number(item.count) || 0), 1);
    container.innerHTML = items.slice(0, 6).map((item) => {
        const width = Math.max(6, Math.round(((Number(item.count) || 0) / max) * 100));
        const colour = DEFAULT_PULSE_BADGE_COLORS[BADGE_KEYS[item.badge]] || 'var(--green)';
        return `
            <div class="mix-row${item.emphasized ? ' campaign' : ''}" style="--bar: ${colour};">
                <span class="mix-name">${escapeHtml(item.badge)}</span>
                <span class="mix-count">${formatNumber(item.count)}</span>
                <div class="mix-track"><div class="mix-fill" style="width: ${width}%"></div></div>
            </div>
        `;
    }).join('');
}

let lastTreeVisitors = [];

function renderTree(visitors) {
    lastTreeVisitors = Array.isArray(visitors) ? visitors : [];
    const container = $('pulse-leaves');
    const frame = $('tree-frame');
    if (!container || !frame) return;
    fitTreeFrame();
    const frameWidth = frame.getBoundingClientRect().width || 600;

    const visibleVisitors = lastTreeVisitors.slice(0, MAX_TREE_LEAVES);
    const spots = canopySpots || leafPositions;
    const leaves = visibleVisitors.map((visitor, index) => {
        const position = spots[index];
        const isNew = index < NAMED_LEAVES;
        const image = leafImages[index % leafImages.length];
        const size = Math.round(frameWidth * (isNew ? 0.05 : 0.036) * getPulseLeafScale(visitor));
        const badgeColor = getPulseBadgeColor(visitor);
        const delay = (index % 8) * -0.6;
        return `
            <div class="pulse-leaf${isNew ? ' new' : ''}"
                title="${escapeHtml(visitor.name || 'Visitor')} - ${escapeHtml(visitor.badge || 'Feedback Contributor')}"
                style="left: ${position.left}%; top: ${position.top}%; width: ${size}px; height: ${size}px;
                    --pulse-leaf-image: url('${image}'); --pulse-leaf-color: ${badgeColor};
                    --leaf-rotate: ${position.rotation}deg; animation-delay: ${delay}s;"></div>
        `;
    });
    // name tags for the newest leaves, under each leaf
    const tags = visibleVisitors.slice(0, NAMED_LEAVES).map((visitor, index) => {
        const position = spots[index];
        const size = frameWidth * 0.05 * getPulseLeafScale(visitor);
        // a tag near either side of the tree is lined up to stay inside the panel, never cut off
        const visible = (1 - 1 / TREE_CROP) * 50 + 4; // % of the tree hidden on each side, plus a margin
        const shift = position.left < visible + 12 ? '0%' : position.left > 100 - visible - 12 ? '-100%' : '-50%';
        const left = Math.min(100 - visible, Math.max(visible, position.left));
        return `<span class="leaf-tag" style="left: ${left}%; top: calc(${position.top}% + ${Math.round(size * 0.55)}px); transform: translate(${shift}, 0); --tag-color: ${getPulseBadgeColor(visitor)};">${escapeHtml(visitor.name || 'Visitor')}</span>`;
    });
    container.innerHTML = leaves.join('') + tags.join('');
}

async function loadPulse() {
    try {
        const response = await fetch('/api/pulse/summary', {
            headers: { 'Cache-Control': 'no-cache' }
        });
        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || 'Unable to load pulse data');
        }

        renderMetrics(data.stats || {}, data.activeCampaign || null);
        renderPledges(data.newestPledges || []);
        renderBadgeEarners(data.topBadgeEarners || []);
        renderBadgeBreakdown(data.badgeBreakdown || []);
        renderTree(data.treeVisitors || []);
        setText('last-updated', `Updated ${formatTime(data.generatedAt)}`);
        fitPanels();
    } catch (error) {
        console.error('Pulse load failed:', error);
        setText('last-updated', 'Connection issue');
    }
}

let resizeTimer = null;
function relayout() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { renderTree(lastTreeVisitors); fitPanels(); }, 150);
}

document.addEventListener('DOMContentLoaded', () => {
    updateClock();
    loadCanopySpots();
    loadPulse();
    setInterval(updateClock, 1000);
    setInterval(loadPulse, REFRESH_MS);
    window.addEventListener('resize', relayout);
    if (scrollLayout.addEventListener) scrollLayout.addEventListener('change', relayout);
});
