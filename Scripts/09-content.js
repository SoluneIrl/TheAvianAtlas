function animateCount(el, target, duration = 900) {
    if (!el) return;
    if (prefersReducedMotion()) {
        el.textContent = target;
        return;
    }
    const startTime = performance.now();
    function tick(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(target * eased);
        if (progress < 1) requestAnimationFrame(tick);
        else el.textContent = target;
    }
    requestAnimationFrame(tick);
}

function whenLedgerReady(cb) {
    const ledgerEl = document.querySelector('.ledger');
    if (!ledgerEl || !('IntersectionObserver' in window)) { cb(); return; }

    let fired = false;
    const fire = () => {
        if (fired) return;
        fired = true;
        const anims = ledgerEl.getAnimations
            ? ledgerEl.getAnimations().filter(a => {
                const t = a.effect && a.effect.getComputedTiming();
                return t && isFinite(t.endTime);
            })
            : [];
        if (!anims.length) { cb(); return; }
        Promise.race([
            Promise.all(anims.map(a => a.finished.catch(() => {}))),
            new Promise(resolve => setTimeout(resolve, 2500))
        ]).then(cb);
    };

    const io = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) { io.disconnect(); fire(); }
    }, { threshold: 0.4 });
    io.observe(ledgerEl);
}

function renderStats() {
    const totalBirds = gamesData.reduce((sum, g) => sum + g.birds.length, 0);
    const contributors = new Set();
    gamesData.forEach(g => g.birds.forEach(bird => {
        const name = (bird.credit || '').trim().toLowerCase();
        if (name) contributors.add(name);
    }));
    const totalCredits = contributors.size;

    const exploredGames = new Set();
    gamesData.forEach(g => exploredGames.add((g.name || '').trim().toLowerCase()));
    NO_BIRDS_GAMES.forEach(name => {
        const key = (name || '').trim().toLowerCase();
        if (key) exploredGames.add(key);
    });

    whenLedgerReady(() => {
        animateCount(statBirdsEl, totalBirds);
        animateCount(statGamesEl, exploredGames.size);
        if (statContributorsEl) animateCount(statContributorsEl, totalCredits);
    });
}

function escapeHTML(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
}

const LOG_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function formatLogDate(isoDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
    if (!match) return isoDate || '';
    const [, year, month, day] = match;
    const monthName = LOG_MONTHS[Number(month) - 1] || month;
    return `${monthName} ${Number(day)}, ${year}`;
}

const LOG_ACCENTS = ACCENT_CYCLE;

function resolveDevImagePath(image) {
    return resolveAssetPath('Assets/Dev', image);
}

function buildDevLogItems() {
    return devLogRows
        .map(r => ({
            date: String(r.date ?? '').trim(),
            text: (Array.isArray(r.text) ? r.text.join('\n') : String(r.text ?? '')).trim(),
            images: (Array.isArray(r.img) ? r.img : String(r.img ?? '').split(/\s*\|\s*/))
                .map(name => resolveDevImagePath(String(name ?? '')))
                .filter(Boolean)
        }))
        .filter(item => item.date || item.text)
        .sort((a, b) => compareStr(a.date, b.date));
}

const FRESH_SHOWN = 6;

function freshMeta(game, bird) {
    return [game.name, formatLogDate(bird.date), bird.credit ? `Photo by ${bird.credit}` : '']
        .filter(Boolean).join(' \u00b7 ');
}

function renderRecent() {
    const sectionEl = document.getElementById('recent');
    const bodyEl = document.getElementById('recentBody');
    const subEl = document.getElementById('recentSub');
    if (!sectionEl || !bodyEl) return;
    bodyEl.innerHTML = '';

    const fresh = getFreshSightings();
    if (!fresh) {
        sectionEl.hidden = true;
        return;
    }

    const items = [{ bird: fresh.spotlight.bird, game: fresh.spotlight.game }];
    fresh.visits.forEach(visit => visit.games.forEach(({ game, birds }) => {
        birds.forEach(bird => items.push({ bird, game }));
    }));
    const shown = items.slice(0, FRESH_SHOWN);

    const entries = shown.map((item, i) => ({
        bird: item.bird,
        game: item.game,
        el: null,
        accent: ACCENT_CYCLE[i % ACCENT_CYCLE.length]
    }));

    const openEntry = (entry) => {
        if (entry.el.dataset.failed) return;
        const live = entries.filter(x => !x.el.dataset.failed);
        openLightboxAt(
            live.map(x => Object.assign({}, x.bird, { meta: freshMeta(x.game, x.bird) })),
            live.map(x => x.accent),
            Math.max(0, live.indexOf(entry)),
            false
        );
    };

    let listEl = null;
    let lastGameId = null;

    entries.forEach((entry, i) => {
        const { bird, game } = entry;
        const src = bird.thumb || bird.image;

        const card = document.createElement('article');
        card.className = 'specimen fresh-item';
        card.style.setProperty('--tilt', `${(i % 5 - 2) * 0.6}deg`);
        card.style.setProperty('--delay', `${Math.min(i * 35, 400)}ms`);
        card.style.setProperty('--accent', entry.accent);
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `View ${bird.title} full size`);
        entry.el = card;
        card.innerHTML = `
            <div class="specimen__frame${src ? ' is-loading' : ''}">${src ? `<img src="${escapeHTML(src)}" ${srcsetAttr(bird)} alt="${escapeHTML(bird.title)}" loading="lazy" decoding="async" />` : PLACEHOLDER_ICON}</div>
            <p class="specimen__id">${escapeHTML(catalogNumber(game.index, bird.id))}</p>
            <h3 class="specimen__title">${escapeHTML(bird.title)}</h3>
        `;

        const frameEl = card.querySelector('.specimen__frame');
        const imgEl = card.querySelector('img');
        if (imgEl) {
            trackImageLoad(frameEl, imgEl);
            rememberRatio(bird, imgEl);
            withFullFallback(imgEl, bird, () => {
                card.dataset.failed = '1';
                frameEl.classList.remove('is-loading');
                frameEl.innerHTML = PLACEHOLDER_ICON;
            });
        }

        card.addEventListener('click', () => openEntry(entry));
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEntry(entry); }
        });
        card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') prefetchLightboxImage(bird); }, { once: true });
        card.addEventListener('focus', () => prefetchLightboxImage(bird), { once: true });

        if (!listEl || game.id !== lastGameId) {
            const groupEl = document.createElement('section');
            groupEl.className = 'fresh-group';
            const nameEl = document.createElement('h3');
            nameEl.className = 'fresh-group__name';
            nameEl.textContent = game.name;
            listEl = document.createElement('div');
            listEl.className = 'fresh-list';
            groupEl.append(nameEl, listEl);
            bodyEl.appendChild(groupEl);
            lastGameId = game.id;
        }
        listEl.appendChild(card);
    });

    const newest = relativeDayLabel(fresh.newestDays).toLowerCase();
    if (subEl) subEl.textContent = `Last updated ${newest || formatLogDate(fresh.spotlight.bird.date)}`;
    sectionEl.hidden = false;
}

function parseDevText(text) {
    return String(text || '')
        .split(/\r?\n|\s+\|\s+/)
        .map(seg => seg.trim())
        .filter(Boolean)
        .map(seg => {
            const m = seg.match(/^[-*\u2022]\s+(.*)$/);
            return m ? { bullet: true, text: m[1] } : { bullet: false, text: seg };
        });
}

function devTextToHTML(text) {
    const parts = parseDevText(text);
    let html = '';
    let list = [];
    const flush = () => {
        if (list.length) {
            html += `<ul class="dev-entry__list">${list.map(t => `<li>${escapeHTML(t)}</li>`).join('')}</ul>`;
            list = [];
        }
    };
    parts.forEach(part => {
        if (part.bullet) {
            list.push(part.text);
        } else {
            flush();
            html += `<p class="dev-entry__line">${escapeHTML(part.text)}</p>`;
        }
    });
    flush();
    return html;
}

const DEV_IMAGE_MAX_HEIGHT = 320;

function renderDevLog(panelEl, items) {
    if (!panelEl) return;
    panelEl.innerHTML = '';

    if (!items.length) {
        panelEl.innerHTML = `<p class="logbook__empty">Nothing logged yet, check back soon!</p>`;
        return;
    }

    const lightboxItems = items.flatMap(item =>
        item.images.map(image => ({
            image,
            alt: '',
            title: '',
            meta: item.date ? formatLogDate(item.date) : ''
        }))
    );
    const lightboxAccentsForDev = lightboxItems.map((_, i) => LOG_ACCENTS[i % LOG_ACCENTS.length]);
    let imageCursor = -1;

    items.forEach((item, i) => {
        const entry = document.createElement('article');
        entry.className = 'dev-entry';
        entry.style.setProperty('--delay', `${Math.min(i * 30, 300)}ms`);

        entry.innerHTML = `
    <p class="dev-entry__date">${escapeHTML(formatLogDate(item.date))}</p>
    <div class="dev-entry__text">${devTextToHTML(item.text)}</div>
    ${item.images.length ? `<div class="dev-entry__images" style="--n:${item.images.length}">${item.images.map(src => `<div class="dev-entry__frame"><img src="${escapeHTML(src)}" alt="" loading="lazy" decoding="async" /></div>`).join('')}</div>` : ''}
  `;

        entry.querySelectorAll('.dev-entry__frame').forEach(frameEl => {
            const imgEl = frameEl.querySelector('img');
            if (!imgEl) return;
            const lbItem = lightboxItems[++imageCursor];
            const rowEl = frameEl.parentElement;
            let imageFailed = false;

            const capRowHeight = () => {
                const frames = Array.from(rowEl.children);
                if (!frames.length) return;
                let ratioSum = 0;
                for (const f of frames) {
                    const r = Number(f.dataset.ratio);
                    if (!(r > 0)) return;
                    ratioSum += r;
                }
                const gap = parseFloat(getComputedStyle(rowEl).columnGap) || 0;
                const cap = DEV_IMAGE_MAX_HEIGHT * ratioSum + gap * (frames.length - 1);
                rowEl.style.setProperty('--row-cap', `${Math.round(cap)}px`);
            };

            const applyRatio = () => {
                if (imgEl.naturalWidth && imgEl.naturalHeight) {
                    const ratio = imgEl.naturalWidth / imgEl.naturalHeight;
                    frameEl.dataset.ratio = String(ratio);
                    frameEl.style.flexGrow = ratio.toFixed(4);
                    capRowHeight();
                }
            };
            if (imgEl.complete) applyRatio();
            imgEl.addEventListener('load', applyRatio, { once: true });

            imgEl.addEventListener('error', () => {
                imageFailed = true;
                frameEl.remove();
                capRowHeight();

                const at = lightboxItems.indexOf(lbItem);
                if (at !== -1) {
                    lightboxItems.splice(at, 1);
                    lightboxAccentsForDev.pop();
                }
            }, { once: true });

            frameEl.style.cursor = 'zoom-in';
            frameEl.tabIndex = 0;
            frameEl.setAttribute('role', 'button');
            frameEl.setAttribute('aria-label', 'View image full size');

            const open = (e) => {
                if (imageFailed) return;
                const rect = frameEl.getBoundingClientRect();
                const x = (e && typeof e.clientX === 'number') ? e.clientX : rect.left + rect.width / 2;
                const y = (e && typeof e.clientY === 'number') ? e.clientY : rect.top + rect.height / 2;
                spawnConfetti(x, y);
                openLightboxAt(lightboxItems, lightboxAccentsForDev, lightboxItems.indexOf(lbItem));
            };
            frameEl.addEventListener('click', open);
            frameEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    open();
                }
            });
        });

        panelEl.appendChild(entry);
    });
}

function renderLogbook() {
    renderDevLog(logPanelDevEl, buildDevLogItems());
}

let NO_BIRDS_GAMES = [];
function initNoBirds() {
    const listEl = document.getElementById('noBirdsList');
    if (!listEl) return;
    const sectionEl = document.getElementById('no-birds');
    if (!NO_BIRDS_GAMES.length) {
        if (sectionEl) sectionEl.hidden = true;
        return;
    }

    const sortedGames = [...NO_BIRDS_GAMES].sort((a, b) =>
        collator.compare((a || '').trim(), (b || '').trim())
    );

    listEl.innerHTML = '';
    sortedGames.forEach(name => {
        const trimmed = (name || '').trim();
        if (!trimmed) return;

        const li = document.createElement('li');
        li.className = 'no-birds__chip';
        li.textContent = trimmed;
        listEl.appendChild(li);
    });
}