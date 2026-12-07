function scrollItemIntoListView(item) {
    let container = item.parentElement;
    while (container && container !== document.body) {
        const style = getComputedStyle(container);
        const scrollable = /(auto|scroll)/.test(style.overflowY) &&
            container.scrollHeight > container.clientHeight;
        if (scrollable) break;
        container = container.parentElement;
    }
    if (!container || container === document.body) return;

    const cRect = container.getBoundingClientRect();
    const iRect = item.getBoundingClientRect();
    const stickyEl = gameSearchEl && gameSearchEl.closest('.sidebar__search-wrap');
    const stickyH = stickyEl && container.contains(stickyEl) && getComputedStyle(stickyEl).position === 'sticky'
        ? stickyEl.offsetHeight : 0;
    const topEdge = cRect.top + stickyH;
    let delta = 0;
    if (iRect.top < topEdge) delta = iRect.top - topEdge;
    else if (iRect.bottom > cRect.bottom) delta = iRect.bottom - cRect.bottom;
    if (delta) container.scrollBy({ top: delta, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
}

let indicatorPlaced = false;

function positionSidebarIndicator(snap) {
    const li = gameListEl.querySelector('.game-item.active');
    if (!li) {
        gameListEl.style.setProperty('--ind-o', '0');
        indicatorPlaced = false;
        return;
    }
    const instant = snap || !indicatorPlaced;
    if (instant) gameListEl.classList.add('is-indicator-snap');
    gameListEl.style.setProperty('--ind-y', li.offsetTop + 'px');
    gameListEl.style.setProperty('--ind-h', li.offsetHeight + 'px');
    gameListEl.style.setProperty('--ind-o', '1');
    if (instant) {
        void gameListEl.offsetWidth;
        gameListEl.classList.remove('is-indicator-snap');
    }
    indicatorPlaced = true;
}

function updateListFades() {
    const el = gameListEl;
    const overflowing = el.scrollHeight > el.clientHeight + 1;
    el.classList.toggle('has-fade-top', overflowing && el.scrollTop > 1);
    el.classList.toggle('has-fade-bottom', overflowing && el.scrollTop + el.clientHeight < el.scrollHeight - 1);
}
gameListEl.addEventListener('scroll', updateListFades, { passive: true });

if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { positionSidebarIndicator(true); updateListFades(); });
}

const COMBINING_MARKS = /[\u0300-\u036f]/;
function foldWithMap(str) {
    let folded = '';
    const map = [];
    for (let i = 0; i < str.length; i++) {
        const piece = str[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        for (let k = 0; k < piece.length; k++) map.push(i);
        folded += piece;
    }
    return { folded, map };
}
const foldText = str => foldWithMap(str).folded;

function highlightMatch(name, query) {
    if (!query) return escapeHTML(name);
    const { folded, map } = foldWithMap(name);
    let out = '';
    let pos = 0;
    let from = 0;
    let idx;
    while ((idx = folded.indexOf(query, from)) !== -1) {
        from = idx + query.length;
        const start = map[idx];
        let end = map[idx + query.length - 1] + 1;
        while (end < name.length && COMBINING_MARKS.test(name[end])) end++;
        if (start < pos) continue;
        out += escapeHTML(name.slice(pos, start))
            + '<mark class="game-btn__match">' + escapeHTML(name.slice(start, end)) + '</mark>';
        pos = end;
    }
    return out + escapeHTML(name.slice(pos));
}

const sidebarItems = new Map();

function renderSidebar(opts) {
    const fromSearch = !!(opts && opts.fromSearch);
    const hadSearchFocus = document.activeElement === gameSearchEl;
    const rawQuery = (gameSearchEl?.value || '').trim();
    const query = foldText(rawQuery);
    const visibleGames = query
        ? gamesData.filter(g => foldText(g.name).includes(query))
        : gamesData;

    gameListEl.innerHTML = '';
    sidebarItems.clear();

    const statusEl = document.getElementById('gameSearchStatus');
    if (statusEl) {
        statusEl.textContent = !rawQuery ? ''
            : visibleGames.length
                ? `${visibleGames.length} ${visibleGames.length === 1 ? 'game matches' : 'games match'}`
                : 'No games match your search';
    }

    if (!visibleGames.length) {
        const empty = document.createElement('li');
        empty.className = 'game-list__empty';
        empty.textContent = rawQuery ? `No games match \u201c${rawQuery}\u201d.` : 'No games logged yet.';
        gameListEl.appendChild(empty);
        gameListEl.style.setProperty('--ind-o', '0');
        indicatorPlaced = false;
        updateListFades();
        if (hadSearchFocus && document.activeElement !== gameSearchEl) gameSearchEl.focus({ preventScroll: true });
        return;
    }

    const fragment = document.createDocumentFragment();
    let activeLi = null;

    visibleGames.forEach(game => {
        const isActive = game.id === activeGameId;

        const li = document.createElement('li');
        li.className = 'game-item' + (isActive ? ' active' : '');
        li.dataset.gameId = game.id;

        const btn = document.createElement('button');
        btn.className = 'game-btn';
        btn.type = 'button';
        if (isActive) btn.setAttribute('aria-current', 'true');
        btn.innerHTML = `
    <span class="game-btn__index">${String(game.index + 1).padStart(2, '0')}</span>
    <span class="game-btn__name">${highlightMatch(game.name, query)}</span>
    <span class="game-btn__count">${game.birds.length}</span>
  `;

        li.appendChild(btn);
        fragment.appendChild(li);
        sidebarItems.set(game.id, li);
        if (isActive) activeLi = li;
    });

    gameListEl.appendChild(fragment);
    if (fromSearch) {
        const scroller = gameListEl.closest('.sidebar__sticky');
        if (scroller) scroller.scrollTop = 0;
        gameListEl.scrollTop = 0;
    } else if (activeLi) {
        requestAnimationFrame(() => scrollItemIntoListView(activeLi));
    }
    positionSidebarIndicator(fromSearch);
    updateListFades();
    if (hadSearchFocus && document.activeElement !== gameSearchEl) gameSearchEl.focus({ preventScroll: true });
}

function updateSidebarActive() {
    let activeLi = null;
    sidebarItems.forEach((li, id) => {
        const isActive = id === activeGameId;
        if (isActive) activeLi = li;
        if (li.classList.contains('active') === isActive) return;
        li.classList.toggle('active', isActive);
        const btn = li.firstElementChild;
        if (isActive) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
    });
    if (activeLi) requestAnimationFrame(() => scrollItemIntoListView(activeLi));
    positionSidebarIndicator(false);

    const activeGame = gamesData.find(g => g.id === activeGameId);
    if (activeGame && pickerNameEl) {
        pickerNameEl.textContent = activeGame.name;
    }
}

gameListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.game-btn');
    const li = btn && btn.closest('.game-item');
    if (!li || !gameListEl.contains(li)) return;
    const pt = clickPoint(e, btn);
    spawnConfetti(pt.x, pt.y);
    selectGame(li.dataset.gameId, { scrollToBoard: true });
});

function setStickyBarText(title, meta) {
    if (boardStickyTitleEl) boardStickyTitleEl.textContent = title;
    if (boardStickyMetaEl) boardStickyMetaEl.textContent = meta;
}

const boardSectionEl = document.querySelector('.board');
const boardHeaderEl  = boardTitleEl.parentElement;
let stickyVisible = null;

function updateStickyBar() {
    if (!boardStickyEl) return;
    let show = false;
    if (boardSectionEl && boardHeaderEl && activeGameId) {
        const headerRect = boardHeaderEl.getBoundingClientRect();
        const boardRect = boardSectionEl.getBoundingClientRect();
        show = headerRect.bottom < 0 && boardRect.bottom > 160;
    }
    if (show === stickyVisible) return;
    stickyVisible = show;
    boardStickyEl.classList.toggle('is-visible', show);
    if (show) {
        boardStickyEl.removeAttribute('inert');
        boardStickyEl.removeAttribute('aria-hidden');
    } else {
        boardStickyEl.setAttribute('inert', '');
        boardStickyEl.setAttribute('aria-hidden', 'true');
    }
}

let stickyRAF = 0;
function scheduleStickyUpdate() {
    if (stickyRAF) return;
    stickyRAF = requestAnimationFrame(() => { stickyRAF = 0; updateStickyBar(); });
}
window.addEventListener('scroll', scheduleStickyUpdate, { passive: true });

let resizeRAF = 0;
window.addEventListener('resize', () => {
    if (resizeRAF) return;
    resizeRAF = requestAnimationFrame(() => {
        resizeRAF = 0;
        positionSidebarIndicator(true);
        updateListFades();
        updateStickyBar();
    });
});

if (boardStickyTopEl) {
    boardStickyTopEl.addEventListener('click', () => {
        if (!boardSectionEl) return;
        window.scrollTo({ top: boardSectionEl.getBoundingClientRect().top + window.scrollY });
    });
}
