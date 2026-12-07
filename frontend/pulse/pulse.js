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
//    leafPositions                    - Fixed pulse leaf positions so leaves stay connected visually (DONE BY XY;
//                                       now the real tree is shown instead: fitLiveTree)
//    ultrawide no-scroll layout        - Supports 7m by 2m public display screens (DONE BY XY)
//
// FIND COMMAND
//    rg -n "XY CHANGE SUMMARY|DONE BY XY" frontend backend
// ============================================================

const REFRESH_MS = 20000;

if (new URLSearchParams(window.location.search).get('embed') === 'admin') {
    document.documentElement.classList.add('admin-embed');
}

const DEFAULT_PULSE_BADGE_COLORS = {
    'feedback-completer': '#4a7c59',
    'climate-champion': '#0f766e',
    'renewable-innovator': '#f59e0b',
    'sustainable-living-advocate': '#16a34a',
    'ocean-guardian': '#0284c7',
    'governance-guardian': '#7c3aed',
    'social-champion': '#d97706'
};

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

// The real tree the wall shows (pulse.html #tree-live). It is drawn 1600 px wide, in the panel's own shape (both
// trees fit any screen shape and fill it), and scaled down to the panel, so it fills the panel with no bands.
function fitLiveTree() {
    const stage = $('pulse-tree');
    const tree = $('tree-live');
    if (!stage || !tree) return;
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const drawWidth = 1600;
    const drawHeight = Math.round(drawWidth * (height / width));
    tree.style.height = `${drawHeight}px`;
    tree.style.setProperty('--tree-scale', (width / drawWidth).toFixed(4));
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
    resizeTimer = window.setTimeout(() => { fitLiveTree(); fitPanels(); }, 150);
}

document.addEventListener('DOMContentLoaded', () => {
    updateClock();
    fitLiveTree();
    if ('ResizeObserver' in window && $('pulse-tree')) new ResizeObserver(fitLiveTree).observe($('pulse-tree'));
    loadPulse();
    setInterval(updateClock, 1000);
    setInterval(loadPulse, REFRESH_MS);
    window.addEventListener('resize', relayout);
    if (scrollLayout.addEventListener) scrollLayout.addEventListener('change', relayout);
});
