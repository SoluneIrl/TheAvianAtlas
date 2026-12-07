const ACCENT_CYCLE = ['var(--color-accent-gold)', 'var(--color-accent-wine-bright)', 'var(--color-accent-umber)'];
const PLACEHOLDER_ICON = `<img src="Assets/Resources/Default.webp" alt=""/>`
const USE_THUMBS = true;
const GAMES_ROOT = 'Assets/Games';
const THUMBS_ROOT = 'Assets/Thumbs/1x';
const THUMBS_2X_ROOT = 'Assets/Thumbs/2x';
const MID_ROOT = 'Assets/Thumbs/3x';

function variantPathFor(root, fullPath) {
    if (!USE_THUMBS || !fullPath || !fullPath.startsWith(GAMES_ROOT + '/')) return '';
    return root + fullPath.slice(GAMES_ROOT.length).replace(/\.[^./]+$/, '') + '.webp';
}

function thumbPathFor(fullPath) { return variantPathFor(THUMBS_ROOT, fullPath); }
function thumb2xPathFor(fullPath) { return variantPathFor(THUMBS_2X_ROOT, fullPath); }
function midPathFor(fullPath) { return variantPathFor(MID_ROOT, fullPath); }
function srcsetAttr(bird) {
    if (!bird.thumb || !bird.thumb2x) return '';
    return `srcset="${escapeHTML(`${bird.thumb} 1x, ${bird.thumb2x} 2x`)}"`;
}

function lightboxSrcFor(item) {
    return item.mid || item.image;
}

function withFullFallback(img, bird, onFail) {
    const onError = () => {
        const failedSrc = img.currentSrc || '';
        if (img.hasAttribute('srcset')) {
            img.removeAttribute('srcset');
            if (bird.thumb2x && failedSrc.endsWith(bird.thumb2x)) return;
        }
        if (bird.thumb && bird.image && img.getAttribute('src') === bird.thumb) {
            img.src = bird.image;
            return;
        }
        img.removeEventListener('error', onError);
        onFail();
    };
    img.addEventListener('error', onError);
}

let gamesData = [];
let devLogRows = [];
let smileRows = [];
let activeGameId = null;
const SORT_KEY = 'avianAtlas.sort';
const SORT_MODES = ['az', 'za', 'new', 'old'];
let sortMode = 'az';
try {
    const saved = localStorage.getItem(SORT_KEY);
    if (SORT_MODES.includes(saved)) sortMode = saved;
} catch (e) { }

function sortBirds(birds, mode) {
    const arr = birds.slice();
    switch (mode) {
        case 'az':
            arr.sort((a, b) => collator.compare(a.title, b.title));
            break;
        case 'za':
            arr.sort((a, b) => collator.compare(b.title, a.title));
            break;
        case 'new':
            arr.sort((a, b) => (!a.date - !b.date) || compareStr(b.date, a.date));
            break;
        case 'old':
            arr.sort((a, b) => (!a.date - !b.date) || compareStr(a.date, b.date));
            break;
        default:
            break;
    }
    return arr;
}

let lightboxBirds = [];
let lightboxAccents = [];
let lightboxIndex = -1;
let lightboxTriggerEl = null;
let lightboxIsBoard = false;
const DATA_VERSION = (document.querySelector('meta[name="data-version"]') || {}).content || '';

async function fetchJSON(path, options) {
    const url = DATA_VERSION
        ? `${path}${path.includes('?') ? '&' : '?'}v=${encodeURIComponent(DATA_VERSION)}`
        : path;
    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`Failed to load ${path} (${res.status})`);
    return res.json();
}

function slugify(str) {
    return String(str)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'game';
}

function encodePathSegments(path) {
    return path.split('/').map(encodeURIComponent).join('/');
}

function resolveAssetPath(defaultFolder, image) {
    const value = (image || '').trim();
    if (!value) return '';
    const rawPath = value.includes('/') ? value : `${defaultFolder}/${value}`;
    return encodePathSegments(rawPath);
}

function resolveImagePath(gameName, image) {
    return resolveAssetPath(`Assets/Games/${gameName}`, image);
}

const REAL_ROOT = 'Assets/Real';

function normalizeReal(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const image = resolveAssetPath(REAL_ROOT, String(entry.image ?? ''));
    if (!image) return null;
    const stem = String(entry.image ?? '').split('/').pop().replace(/\.[^.]+$/, '').trim();
    return {
        image,
        species: stem,
        foundIn: String(entry.found_in ?? '').trim(),
        funFact: String(entry.fun_fact ?? '').trim()
    };
}

const RESERVED_SLUGS = new Set(['top', 'collection', 'no-birds', 'logbook', 'smile', 'about-me', 'lightbox', 'realbox', 'recent']);

function rowsToGames(rows, credits = {}, real = {}) {
    const order = [];
    const byName = new Map();
    const usedSlugs = new Set();

    function uniqueSlug(name) {
        const base = slugify(name);
        let candidate = base;
        let suffix = 2;
        while (usedSlugs.has(candidate) || RESERVED_SLUGS.has(candidate)) {
            candidate = `${base}-${suffix++}`;
        }
        usedSlugs.add(candidate);
        return candidate;
    }

    rows.forEach((r, rowIndex) => {
        const gameName = String(r.game ?? '').trim() || 'Untitled Game';
        if (!byName.has(gameName)) {
            byName.set(gameName, {
                id: uniqueSlug(gameName),
                index: order.length,
                name: gameName,
                birds: []
            });
            order.push(gameName);
        }
        const entry = byName.get(gameName);
        const image = resolveImagePath(gameName, String(r.image ?? ''));
        entry.birds.push({
            key: entry.birds.length,
            seq: rowIndex,
            id: String(r.id ?? '').trim() || String(entry.birds.length + 1),
            title: String(r.title ?? '').trim() || 'Untitled bird',
            image,
            thumb: thumbPathFor(image),
            thumb2x: thumb2xPathFor(image),
            mid: midPathFor(image),
            credit: String((credits[gameName] || {})[String(r.image ?? '').trim()] ?? '').trim(),
            date: String(r.date ?? '').trim(),
            real: normalizeReal((real[gameName] || {})[String(r.image ?? '').trim()])
        });
    });

    return order.map(name => byName.get(name));
}

const RECENT_DAYS = 7;

function parseISODate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d) ? null : d;
}

function daysSince(dateStr) {
    const spotted = parseISODate(dateStr);
    if (!spotted) return NaN;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today - spotted) / 86400000);
}

function isRecentBird(bird) {
    const days = daysSince(bird && bird.date);
    return days >= -1 && days < RECENT_DAYS;
}

function relativeDayLabel(days) {
    if (!(days >= -1)) return '';
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    if (days < 14) return 'Last week';
    if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
    const months = Math.floor(days / 30);
    return months < 12 ? `${months} months ago` : 'Over a year ago';
}

const FRESH_MIN_BIRDS = 8;
const FRESH_MAX_VISITS = 4;
const FRESH_MAX_PER_GAME = 14;

function getFreshSightings() {
    const byDate = new Map();
    let weekCount = 0;
    gamesData.forEach(game => game.birds.forEach(bird => {
        const days = daysSince(bird.date);
        if (!(days >= -1)) return;
        if (days < RECENT_DAYS) weekCount++;
        let visit = byDate.get(bird.date);
        if (!visit) {
            visit = { date: bird.date, days, total: 0, games: new Map() };
            byDate.set(bird.date, visit);
        }
        let entry = visit.games.get(game.id);
        if (!entry) {
            entry = { game, birds: [], newest: -1 };
            visit.games.set(game.id, entry);
        }
        entry.birds.push(bird);
        entry.newest = Math.max(entry.newest, bird.seq);
        visit.total++;
    }));

    const ordered = [...byDate.values()].sort((a, b) => compareStr(b.date, a.date));
    const chosen = [];
    let shown = 0;
    for (const visit of ordered) {
        if (chosen.length >= FRESH_MAX_VISITS) break;
        if (chosen.length && shown >= FRESH_MIN_BIRDS && visit.days >= RECENT_DAYS) break;
        chosen.push(visit);
        shown += visit.total;
    }
    if (!chosen.length) return null;

    const visits = chosen.map(visit => ({
        date: visit.date,
        days: visit.days,
        total: visit.total,
        hasSpotlight: false,
        games: [...visit.games.values()]
            .sort((a, b) => b.newest - a.newest)
            .map(entry => ({
                game: entry.game,
                birds: entry.birds.slice().sort((a, b) => b.seq - a.seq)
            }))
    }));

    const first = visits[0].games[0];
    const spotlight = { bird: first.birds.shift(), game: first.game };
    visits[0].hasSpotlight = true;

    const trimmed = visits.map(visit => ({
        ...visit,
        games: visit.games
            .filter(g => g.birds.length)
            .map(g => ({
                game: g.game,
                birds: g.birds.slice(0, FRESH_MAX_PER_GAME),
                hidden: Math.max(0, g.birds.length - FRESH_MAX_PER_GAME)
            }))
    })).filter(visit => visit.games.length);

    return { spotlight, visits: trimmed, weekCount, newestDays: visits[0].days };
}

function catalogNumber(gameIndex, birdId) {
    const g = String(gameIndex + 1).padStart(2, '0');
    const b = String(birdId).padStart(3, '0');
    return `NO. ${g}.${b}`;
}