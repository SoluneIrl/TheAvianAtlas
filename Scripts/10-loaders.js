function renderBoardSkeleton(count = 8) {
    boardTitleEl.textContent = 'Loading your collection\u2026';
    boardMetaEl.textContent = '';
    boardGridEl.innerHTML = '';
    for (let i = 0; i < count; i++) {
        const card = document.createElement('div');
        card.className = 'specimen specimen--skeleton';
        card.setAttribute('aria-hidden', 'true');
        card.style.setProperty('--delay', `${i * 40}ms`);
        card.innerHTML = `
    <div class="specimen__frame"></div>
    <div class="skeleton-line skeleton-line--id"></div>
    <div class="skeleton-line skeleton-line--title"></div>
  `;
        boardGridEl.appendChild(card);
    }
}

async function loadDevLog() {
    try {
        const rows = await fetchJSON('Data/dev.json');
        devLogRows = Array.isArray(rows) ? rows : [];
    } catch (err) {
        console.error(err);
        devLogRows = [];
    }
}

function buildRealMap(real) {
    if (!Array.isArray(real)) {
        return real && typeof real === 'object' ? real : {};
    }
    const map = {};
    real.forEach(entry => {
        if (!entry || typeof entry !== 'object' || !Array.isArray(entry.games)) return;
        entry.games.forEach(match => {
            if (!match || typeof match !== 'object') return;
            const game = String(match.game ?? '').trim();
            if (!game) return;
            const images = Array.isArray(match.images) ? match.images : [match.image];
            images.forEach(img => {
                const image = String(img ?? '').trim();
                if (!image) return;
                if (!map[game]) map[game] = {};
                map[game][image] = {
                    image: entry.image,
                    found_in: entry.found_in,
                    fun_fact: entry.fun_fact
                };
            });
        });
    });
    return map;
}

async function loadBirds() {
    const [rows, credits, real] = await Promise.all([
        fetchJSON('Data/birds.json'),
        fetchJSON('Data/credits.json').catch(err => { console.error(err); return {}; }),
        fetchJSON('Data/real.json').catch(err => { console.error(err); return {}; })
    ]);
    if (!Array.isArray(rows)) throw new Error('birds.json should be an array of bird entries');
    const creditMap = credits && typeof credits === 'object' && !Array.isArray(credits) ? credits : {};
    const realMap = buildRealMap(real);
    gamesData = rowsToGames(rows, creditMap, realMap);
}

async function loadNoBirds() {
    try {
        const rows = await fetchJSON('Data/nobirds.json');
        NO_BIRDS_GAMES = (Array.isArray(rows) ? rows : [])
            .map(name => String(name ?? '').trim())
            .filter(Boolean);
    } catch (err) {
        console.error(err);
        NO_BIRDS_GAMES = [];
    }
}

async function loadSmile() {
    try {
        const rows = await fetchJSON('Data/smile.json', { cache: 'no-cache' });
        smileRows = (Array.isArray(rows) ? rows : [])
            .map((r, i) => ({
                id: String(r.id ?? '').trim() || String(i + 1),
                user: String(r.user ?? '').trim(),
                message: String(r.message ?? '').trim()
            }))
            .filter(r => r.user || r.message);
    } catch (err) {
        console.error(err);
        smileRows = [];
    }
}

const SMILE_STEP = 260 + 16;
let smileRenderedReps = 0;

function smileRepsNeeded() {
    const target = Math.max(window.innerWidth, 1600) * 1.1;
    return Math.max(1, Math.ceil(target / (smileRows.length * SMILE_STEP)));
}

function renderSmile() {
    const sectionEl = document.getElementById('smile');
    const trackEl = document.getElementById('smileTrack');
    const logbookEl = document.getElementById('logbook');
    if (!sectionEl || !trackEl) return;
    trackEl.innerHTML = '';

    if (!smileRows.length) {
        sectionEl.hidden = true;
        return;
    }

    const STEP = SMILE_STEP;
    const reps = smileRepsNeeded();
    smileRenderedReps = reps;

    const shuffle = (arr) => {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };
    const sequence = [];
    for (let r = 0; r < reps; r++) {
        const batch = shuffle(smileRows);
        const last = sequence[sequence.length - 1];
        if (last && batch.length > 1 && batch[0] === last) {
            [batch[0], batch[1]] = [batch[1], batch[0]];
        }
        sequence.push(...batch);
    }

    if (sequence.length > 2 && sequence[0] === sequence[sequence.length - 1]) {
        [sequence[0], sequence[1]] = [sequence[1], sequence[0]];
    }

    const buildGroup = (isCopy) => {
        const group = document.createElement('div');
        group.className = 'smile-group';
        if (isCopy) group.setAttribute('aria-hidden', 'true');
        sequence.forEach((row, n) => {
            const card = document.createElement('article');
            card.className = 'smile-card';
            card.dataset.id = row.id;
            card.style.setProperty('--accent', ACCENT_CYCLE[n % ACCENT_CYCLE.length]);
            card.style.setProperty('--d', `${-((n % 7) * 0.5)}s`);
            if (row.message) card.title = row.message;

            const userEl = document.createElement('p');
            userEl.className = 'smile-card__user';
            userEl.textContent = row.user;
            const msgEl = document.createElement('p');
            msgEl.className = 'smile-card__msg';
            msgEl.textContent = row.message;

            card.append(userEl, msgEl);
            group.appendChild(card);
        });
        return group;
    };

    trackEl.append(buildGroup(false), buildGroup(true));
    trackEl.style.setProperty('--smile-duration', `${Math.round((sequence.length * STEP) / 45)}s`);
    sectionEl.hidden = !(logbookEl && !logbookEl.hidden);
}
