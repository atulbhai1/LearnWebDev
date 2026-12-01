// Locks scrolling while the sticky stage is pinned, so the user can't skip past
// the pentagon animation. Wheel, touch and keyboard input inside the pinned
// window is redirected into window.scrollTo, so the scroll-driven CSS animation
// still follows the user's input. Once the window's end (where the animation
// finishes) is reached, normal scrolling is handed back.

const runway = document.querySelector('.scroll-runway');

let start = 0; // scroll position where the stage pins
let end = 0;   // scroll position where the stage unpins (animation finished)

function measure() {
    start = runway.getBoundingClientRect().top + window.scrollY;
    // The stage is pinned while the runway scrolls past a viewport-height window.
    end = start + runway.offsetHeight - window.innerHeight;
}

// Moves the page by dy if the lock applies, returning true when it handled the input.
function lockedScrollBy(dy) {
    const y = window.scrollY;

    // Native scrolling applies outside the locked window.
    if (dy > 0 && (y >= end || y + dy <= start)) return false;
    if (dy < 0 && (y <= start || y > end)) return false;

    const target = Math.min(end, Math.max(start, y + dy));
    window.scrollTo(0, target);
    return true;
}

window.addEventListener('wheel', (e) => {
    if (lockedScrollBy(e.deltaY)) e.preventDefault();
}, { passive: false });

let touchY = null;
window.addEventListener('touchstart', (e) => {
    touchY = e.touches[0].clientY;
}, { passive: true });

window.addEventListener('touchmove', (e) => {
    const y = e.touches[0].clientY;
    const dy = touchY - y;
    touchY = y;
    if (lockedScrollBy(dy)) e.preventDefault();
}, { passive: false });

const KEY_SCROLL = {
    ArrowDown: () => 40,
    ArrowUp: () => -40,
    PageDown: () => window.innerHeight * 0.9,
    PageUp: () => -window.innerHeight * 0.9,
    ' ': (shift) => (shift ? -1 : 1) * window.innerHeight * 0.9,
};

window.addEventListener('keydown', (e) => {
    const amount = KEY_SCROLL[e.key];
    if (!amount) return;
    if (lockedScrollBy(amount(e.shiftKey))) e.preventDefault();
});

window.addEventListener('resize', measure);
window.addEventListener('load', measure);
measure();

// --- Random arcs for the pentagon and shapes -------------------------------
// Each moving shape gets a random start edge, a different random end edge, and a
// parabola whose apex points in a random direction. Coordinates are written as
// [a, b]: a is in cqw/cqh (% of the hero), b is in % of the shape's own size. The b
// term puts a shape's edge on the screen edge, e.g. a shape starting on the right
// edge uses x = [50, -50], so its right edge sits at the screen's right edge.

const EDGES = ['top', 'right', 'bottom', 'left'];

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// A point fully outside the screen, just past the given edge. The % term is 60 rather
// than 50 so the shape clears the edge by 10% of its own size. At exactly 50% its outer
// edge sits on the screen edge, and the anti-aliased border stays visible.
function edgePoint(edge, along) {
    switch (edge) {
        case 'right':  return { x: [50, 60], y: [along, 0] };
        case 'left':   return { x: [-50, -60], y: [along, 0] };
        case 'top':    return { x: [along, 0], y: [-50, -60] };
        case 'bottom': return { x: [along, 0], y: [50, 60] };
    }
}

// Direction pointing into the screen from each edge (y grows downward).
const INWARD = { right: [-1, 0], left: [1, 0], top: [0, 1], bottom: [0, -1] };

function randomArc(i, j) {
    const startEdge = EDGES[i];

    // Start and end both fully off-screen: the shape flies in from one edge and out the other.
    const P0 = edgePoint(startEdge, rand(-40, 40));
    const P2 = edgePoint(EDGES[j], rand(-40, 40));
    const M = {
        x: [(P0.x[0] + P2.x[0]) / 2, (P0.x[1] + P2.x[1]) / 2],
        y: [(P0.y[0] + P2.y[0]) / 2, (P0.y[1] + P2.y[1]) / 2],
    };

    // The apex of a quadratic Bezier is (M + C) / 2, so C = 2 * apex - M.
    // Pick the apex at a random direction from M. Retry until the first part of the path
    // heads into the screen, so the shape really flies in rather than drifting outward first.
    let C;
    for (let attempt = 0; attempt < 200; attempt++) {
        const angle = rand(0, 2 * Math.PI);
        const height = rand(20, 38);
        const apex = {
            x: [clamp(M.x[0] + height * Math.cos(angle), -42, 42), M.x[1]],
            y: [clamp(M.y[0] + height * Math.sin(angle), -42, 42), M.y[1]],
        };
        C = {
            x: [2 * apex.x[0] - M.x[0], 2 * apex.x[1] - M.x[1]],
            y: [2 * apex.y[0] - M.y[0], 2 * apex.y[1] - M.y[1]],
        };
        const [ix, iy] = INWARD[startEdge];
        const inward = (C.x[0] - P0.x[0]) * ix + (C.y[0] - P0.y[0]) * iy;
        if (inward > 20) break;
    }
    return { P0, C, P2 };
}

const fmt = (a, unit, b) =>
    `calc(${a.toFixed(2)}${unit} ${b < 0 ? '-' : '+'} ${Math.abs(b).toFixed(2)}%)`;

// tilt: a fixed rotation in degrees, so the shape stays tilted along its whole path.
function arcKeyframes(name, { P0, C, P2 }, tilt) {
    let css = `@keyframes ${name} {\n`;
    for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const c0 = (1 - t) ** 2, c1 = 2 * t * (1 - t), c2 = t * t;
        const mix = (axis) => [
            c0 * P0[axis][0] + c1 * C[axis][0] + c2 * P2[axis][0],
            c0 * P0[axis][1] + c1 * C[axis][1] + c2 * P2[axis][1],
        ];
        const [xa, xb] = mix('x');
        const [ya, yb] = mix('y');
        css += `    ${k * 10}% { transform: translate(${fmt(xa, 'cqw', xb)}, ${fmt(ya, 'cqh', yb)}) rotate(${tilt.toFixed(1)}deg); }\n`;
    }
    return css + '}\n';
}

// Shuffled groups of all four edges, so start and end edges are spread evenly across shapes
// instead of clustering on one side.
function balancedEdges(n) {
    const out = [];
    while (out.length < n) {
        const group = [0, 1, 2, 3];
        for (let k = group.length - 1; k > 0; k--) {
            const r = Math.floor(Math.random() * (k + 1));
            [group[k], group[r]] = [group[r], group[k]];
        }
        out.push(...group);
    }
    return out.slice(0, n);
}

const movers = document.querySelectorAll('.pentagon, .shape');
const n = movers.length;
const starts = balancedEdges(n);
let ends;
do {
    ends = balancedEdges(n); // re-roll until no shape ends on the edge it starts from
} while (ends.some((e, k) => e === starts[k]));

const style = document.createElement('style');
let css = '';
movers.forEach((el, k) => {
    // About half the shapes get a random tilt of up to 35 degrees; the rest stay upright.
    const tilt = Math.random() < 0.5 ? rand(-35, 35) : 0;
    css += arcKeyframes(`move-in-arc-${k}`, randomArc(starts[k], ends[k]), tilt);
    el.style.animationName = `move-in-arc-${k}, reveal`;
});
style.textContent = css;
document.head.append(style);
