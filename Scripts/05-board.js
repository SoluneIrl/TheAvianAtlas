let boardDisplayBirds = [];
let boardDisplayAccents = [];

const BOARD_FIRST_BATCH = 18;
const BOARD_BATCH_SIZE = 48;
const BOARD_LOAD_MARGIN = '800px 0px';
const boardSentinelEl = document.createElement('div');
boardSentinelEl.className = 'board__sentinel';
boardSentinelEl.setAttribute('aria-hidden', 'true');
boardSentinelEl.style.cssText = 'height:1px;width:100%;flex:none;pointer-events:none;';
boardSentinelEl.hidden = true;
boardGridEl.after(boardSentinelEl);
let boardObserver = null;

function stopBoardBatching() {
    if (boardObserver) { boardObserver.disconnect(); boardObserver = null; }
    boardSentinelEl.hidden = true;
}

function openCard(card, e) {
    if (!card || card.dataset.failed) return;
    const i = Number(card.dataset.i);
    if (!boardDisplayBirds[i]) return;
    const cardImg = card.querySelector('.specimen__frame img');
    if (cardImg && cardImg.naturalWidth && cardImg.naturalHeight) {
        boardDisplayBirds[i].ratio = cardImg.naturalWidth / cardImg.naturalHeight;
    }
    const rect = card.getBoundingClientRect();
    const x = (e && typeof e.clientX === 'number') ? e.clientX : rect.left + rect.width / 2;
    const y = (e && typeof e.clientY === 'number') ? e.clientY : rect.top + rect.height / 2;
    spawnConfetti(x, y);
    const failed = new Set();
    boardGridEl.querySelectorAll('.specimen[data-failed]').forEach(c => failed.add(Number(c.dataset.i)));
    const birds = [], accents = [];
    let startAt = 0;
    boardDisplayBirds.forEach((bird, ci) => {
        if (failed.has(ci)) return;
        if (ci === i) startAt = birds.length;
        birds.push(bird);
        accents.push(boardDisplayAccents[ci]);
    });
    openLightboxAt(birds, accents, startAt, true);
}

const prefetchedBirds = new WeakSet();
function prefetchLightboxImage(bird) {
    if (!bird || prefetchedBirds.has(bird)) return;
    if (navigator.connection && navigator.connection.saveData) return;
    const src = lightboxSrcFor(bird);
    if (!src) return;
    prefetchedBirds.add(bird);
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
}

let prefetchTimer = 0;
boardGridEl.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target.closest('.specimen');
    if (!card || !boardGridEl.contains(card) || card.dataset.failed) return;
    clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(() => prefetchLightboxImage(boardDisplayBirds[Number(card.dataset.i)]), 140);
});
boardGridEl.addEventListener('pointerleave', () => clearTimeout(prefetchTimer));
boardGridEl.addEventListener('focusin', (e) => {
    const card = e.target.closest && e.target.closest('.specimen');
    if (card && boardGridEl.contains(card)) prefetchLightboxImage(boardDisplayBirds[Number(card.dataset.i)]);
});

boardGridEl.addEventListener('click', (e) => {
    const realBtn = e.target.closest('.specimen__real');
    if (realBtn && boardGridEl.contains(realBtn)) {
        openRealFromCard(realBtn.closest('.specimen'), realBtn, e);
        return;
    }
    const card = e.target.closest('.specimen');
    if (card && boardGridEl.contains(card)) openCard(card, e);
});
boardGridEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('.specimen__real')) return;
    const card = e.target.closest('.specimen');
    if (!card || !boardGridEl.contains(card)) return;
    e.preventDefault();
    openCard(card);
});

function rememberRatio(bird, img) {
    const grab = () => {
        if (img.naturalWidth && img.naturalHeight) bird.ratio = img.naturalWidth / img.naturalHeight;
    };
    if (img.complete) grab();
    else img.addEventListener('load', grab, { once: true });
}

function trackImageLoad(frameEl, img) {
    if (!frameEl || !img) return;
    if (img.complete && img.naturalWidth) {
        frameEl.classList.remove('is-loading');
    } else {
        img.addEventListener('load', () => frameEl.classList.remove('is-loading'), { once: true });
    }
}

function renderBoard(opts) {
    stopBoardBatching();
    const wantFlip = !!(opts && opts.flip) && !prefersReducedMotion();
    const game = gamesData.find(g => g.id === activeGameId);
    if (!game) {
        boardTitleEl.textContent = 'Pick a game to start birdwatching';
        boardMetaEl.textContent = '';
        setStickyBarText('', '');
        if (boardSortLabelEl) boardSortLabelEl.hidden = true;
        boardGridEl.innerHTML = `<div class="board__empty">Choose a game from the list to see what I've spotted so far.</div>`;
        updateStickyBar();
        return;
    }

    const gameIndex = gamesData.indexOf(game);
    boardTitleEl.textContent = game.name;
    boardMetaEl.textContent = `${game.birds.length} bird${game.birds.length === 1 ? '' : 's'} logged`;
    setStickyBarText(game.name, boardMetaEl.textContent);
    if (boardSortLabelEl) boardSortLabelEl.hidden = false;

    if (!wantFlip) {
        boardTitleEl.parentElement.classList.remove('board__header--enter');
        void boardTitleEl.parentElement.offsetWidth;
        boardTitleEl.parentElement.classList.add('board__header--enter');
    }

    if (!game.birds.length) {
        boardGridEl.innerHTML = `<div class="board__empty">No birbs logged for this game yet — check back soon!</div>`;
        updateStickyBar();
        return;
    }

    const prevCards = new Map();
    if (wantFlip) {
        Array.from(boardGridEl.children).forEach(c => {
            if (c.dataset && c.dataset.key !== undefined) {
                prevCards.set(c.dataset.key, {
                    left: c.offsetLeft,
                    top: c.offsetTop,
                    img: c.querySelector('.specimen__frame img')
                });
            }
        });
    }
    const doFlip = wantFlip && prevCards.size > 0;

    boardGridEl.innerHTML = '';
    const displayBirds = sortBirds(game.birds, sortMode);
    const gameAccents = displayBirds.map((_, i) => ACCENT_CYCLE[(i + gameIndex) % ACCENT_CYCLE.length]);
    boardDisplayBirds = displayBirds;
    boardDisplayAccents = gameAccents;

    function buildCard(bird, i, batchStart) {
        const birdKey = String(bird.key);
        const card = document.createElement('article');
        card.className = 'specimen';
        card.dataset.key = birdKey;
        card.dataset.i = String(i);
        const tilt = (i % 5 - 2) * 0.6;
        card.style.setProperty('--tilt', `${tilt}deg`);
        card.style.setProperty('--delay', `${Math.min((i - batchStart) * 35, 400)}ms`);
        card.style.setProperty('--accent', gameAccents[i]);
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `View ${bird.title} full size`);

        card.innerHTML = `
    <div class="specimen__frame is-loading">
      <img src="${escapeHTML(bird.thumb || bird.image)}" ${srcsetAttr(bird)} alt="${escapeHTML(bird.title)}" loading="lazy" decoding="async" />
    </div>
    <div class="specimen__meta">
      <p class="specimen__id">${catalogNumber(gameIndex, bird.id)}</p>
      ${bird.real ? `<button type="button" class="specimen__real" aria-label="${escapeHTML(`Compare ${bird.title} with the real bird`)}" title="Real-life match"></button>` : ''}
    </div>
    <h3 class="specimen__title">${escapeHTML(bird.title)}</h3>
    ${bird.credit ? `<p class="specimen__credit"><span class="specimen__credit-name">${escapeHTML(bird.credit)}</span></p>` : ''}
  `;

        const frameEl = card.querySelector('.specimen__frame');
        let img = card.querySelector('img');

        const prev = prevCards.get(birdKey);
        const prevSrc = prev && prev.img ? prev.img.getAttribute('src') : null;
        if (doFlip && prev && prev.img && prev.img.complete && prev.img.naturalWidth
            && (prevSrc === bird.thumb || prevSrc === bird.image)) {
            img.replaceWith(prev.img);
            img = prev.img;
        }
        trackImageLoad(frameEl, img);
        rememberRatio(bird, img);

        withFullFallback(img, bird, () => {
            card.dataset.failed = '1';
            frameEl.classList.remove('is-loading');
            frameEl.innerHTML = PLACEHOLDER_ICON;
        });

        card.style.cursor = 'zoom-in';
        return card;
    }

    let renderedCount = 0;
    function renderNextBatch() {
        const start = renderedCount;
        const end = Math.min(start + (start === 0 ? BOARD_FIRST_BATCH : BOARD_BATCH_SIZE), displayBirds.length);
        const fragment = document.createDocumentFragment();
        for (let i = start; i < end; i++) fragment.appendChild(buildCard(displayBirds[i], i, start));
        boardGridEl.appendChild(fragment);
        renderedCount = end;
        return renderedCount < displayBirds.length;
    }

    let hasMore = renderNextBatch();
    if (hasMore) {
        if (!('IntersectionObserver' in window)) {
            while (hasMore) hasMore = renderNextBatch();
        } else {
            boardSentinelEl.hidden = false;
            boardObserver = new IntersectionObserver((entries) => {
                if (!entries.some(e => e.isIntersecting)) return;
                if (!renderNextBatch()) { stopBoardBatching(); return; }
                boardObserver.unobserve(boardSentinelEl);
                boardObserver.observe(boardSentinelEl);
            }, { rootMargin: BOARD_LOAD_MARGIN });
            boardObserver.observe(boardSentinelEl);
        }
    }

    if (doFlip) {
        const cards = Array.from(boardGridEl.children);
        const deltas = cards.map(card => {
            const prev = prevCards.get(card.dataset.key);
            return prev ? { dx: prev.left - card.offsetLeft, dy: prev.top - card.offsetTop } : null;
        });
        cards.forEach((card, i) => {
            card.style.animationDuration = '0.001s, 3.5s, 1.8s';
            card.style.animationDelay = '0s';

            const d = deltas[i];
            if (!d || (!d.dx && !d.dy)) return;
            const { dx, dy } = d;
            const tilt = (i % 5 - 2) * 0.6;
            card.animate([
                { transform: `translate(${dx}px, ${dy}px) rotate(${tilt}deg)` },
                { transform: `translate(0px, 0px) rotate(${tilt}deg)` }
            ], {
                duration: 520,
                delay: Math.min(i * 6, 140),
                easing: 'cubic-bezier(0.22, 0.85, 0.28, 1)',
                fill: 'backwards'
            });
        });
    }

    updateStickyBar();
}
