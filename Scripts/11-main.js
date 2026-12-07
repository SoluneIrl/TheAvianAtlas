let secretOpened = false;
let secretRendered = false;
let secretLoad = null;

let smileResizeTimer = 0;
window.addEventListener('resize', () => {
    clearTimeout(smileResizeTimer);
    smileResizeTimer = setTimeout(() => {
        if (secretRendered && smileRows.length && smileRepsNeeded() !== smileRenderedReps) renderSmile();
    }, 200);
});

function loadSecretData() {
    if (!secretLoad) secretLoad = Promise.all([loadDevLog(), loadSmile()]);
    return secretLoad;
}

async function renderSecretSections() {
    if (secretRendered || !secretOpened) return;
    await loadSecretData();
    if (secretRendered) return;
    secretRendered = true;
    renderLogbook();
    renderSmile();
}

async function init() {
    renderBoardSkeleton();

    const birdsLoad   = loadBirds();
    const noBirdsLoad = loadNoBirds();

    noBirdsLoad.then(initNoBirds);

    let birdsOk = true;
    try {
        await birdsLoad;
    } catch (err) {
        birdsOk = false;
        console.error(err);
    }

    if (birdsOk) {
        noBirdsLoad.then(renderStats);
        renderRecent();
        renderSidebar();
        if (gameSearchEl) {
            document.addEventListener('keydown', (e) => {
                if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
                const t = e.target;
                if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
                if (!lightboxEl.hidden || !realboxEl.hidden) return;
                e.preventDefault();
                if (mobileMQ.matches && !sheetOpen) openSheet();
                gameSearchEl.focus();
                gameSearchEl.select();
            });
            let searchRAF = 0;
            gameSearchEl.addEventListener('input', () => {
                if (searchRAF) return;
                searchRAF = requestAnimationFrame(() => { searchRAF = 0; renderSidebar({ fromSearch: true }); });
            });
            gameSearchEl.addEventListener('keydown', (e) => {
                if (e.isComposing) return;
                if (e.key === 'Escape' && gameSearchEl.value) {
                    e.preventDefault();
                    gameSearchEl.value = '';
                    renderSidebar({ fromSearch: true });
                } else if (e.key === 'Enter') {
                    const firstBtn = gameListEl.querySelector('.game-item .game-btn');
                    if (!firstBtn) return;
                    e.preventDefault();
                    const gameId = firstBtn.closest('.game-item').dataset.gameId;
                    const r = firstBtn.getBoundingClientRect();
                    setTimeout(() => {
                        spawnConfetti(r.left + r.width / 2, r.top + r.height / 2);
                        selectGame(gameId, { scrollToBoard: true });
                    }, 0);
                }
            });
        }
        if (!gamesData.length) {
            boardTitleEl.textContent = 'No birds logged yet';
            boardMetaEl.textContent = '';
            boardGridEl.innerHTML = `<div class="board__empty">Nothing here yet, check back soon!</div>`;
            if (boardSortLabelEl) boardSortLabelEl.hidden = true;
        } else {
            const hashId = safeDecode(location.hash.slice(1));
            const startGame = gamesData.find(g => g.id === hashId) || gamesData[0];
            selectGame(startGame.id, { updateHash: false });
        }
    } else {
        if (location.protocol !== 'file:') {
            fileNoticeEl.textContent = 'Something went wrong loading the bird collection. Please check your connection and try refreshing the page.';
        }
        fileNoticeEl.hidden = false;
        boardTitleEl.textContent = 'Couldn\u2019t load your collection';
        boardMetaEl.textContent = '';
        boardGridEl.innerHTML = '';
    }
}

function initSortDropdown() {
    if (!boardSortEl || !boardSortLabelEl || !boardSortMenuEl) return;

    const options = Array.from(boardSortMenuEl.querySelectorAll('[role="option"]'));
    const currentEl = boardSortEl.querySelector('.board__sort-current');
    const valueEl = boardSortEl.querySelector('.board__sort-value');
    let activeIndex = -1;

    options.forEach(opt => {
        const sizer = document.createElement('span');
        sizer.className = 'board__sort-sizer';
        sizer.setAttribute('aria-hidden', 'true');
        sizer.textContent = opt.textContent.trim();
        valueEl.appendChild(sizer);
    });

    const isOpen = () => boardSortLabelEl.classList.contains('is-open');

    function markSelected(index) {
        options.forEach((opt, n) => opt.setAttribute('aria-selected', String(n === index)));
        if (options[index]) currentEl.textContent = options[index].textContent.trim();
    }

    function setActive(index) {
        activeIndex = index;
        options.forEach((opt, n) => opt.classList.toggle('is-active', n === index));
        if (options[index]) boardSortMenuEl.setAttribute('aria-activedescendant', options[index].id);
    }

    function openMenu() {
        if (isOpen()) return;
        boardSortLabelEl.classList.add('is-open');
        boardSortEl.setAttribute('aria-expanded', 'true');
        setActive(Math.max(0, options.findIndex(opt => opt.dataset.value === sortMode)));
        boardSortMenuEl.focus({ preventScroll: true });
        if (document.activeElement !== boardSortMenuEl) {
            requestAnimationFrame(() => boardSortMenuEl.focus({ preventScroll: true }));
        }
    }

    function closeMenu(returnFocus) {
        if (!isOpen()) return;
        boardSortLabelEl.classList.remove('is-open');
        boardSortEl.setAttribute('aria-expanded', 'false');
        boardSortMenuEl.removeAttribute('aria-activedescendant');
        options.forEach(opt => opt.classList.remove('is-active'));
        if (returnFocus) boardSortEl.focus({ preventScroll: true });
    }

    function choose(index) {
        const opt = options[index];
        if (!opt) return;
        const changed = opt.dataset.value !== sortMode;
        markSelected(index);
        closeMenu(true);
        if (changed) {
            sortMode = opt.dataset.value;
            try { localStorage.setItem(SORT_KEY, sortMode); } catch (e) { }
            if (activeGameId) renderBoard({ flip: true });
        }
    }

    markSelected(Math.max(0, options.findIndex(opt => opt.dataset.value === sortMode)));

    boardSortLabelEl.addEventListener('click', (e) => {
        if (boardSortMenuEl.contains(e.target)) return;
        if (isOpen()) closeMenu(true); else openMenu();
    });

    boardSortEl.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openMenu();
        }
    });

    boardSortMenuEl.addEventListener('keydown', (e) => {
        const last = options.length - 1;
        switch (e.key) {
            case 'ArrowDown': e.preventDefault(); setActive(activeIndex >= last ? 0 : activeIndex + 1); break;
            case 'ArrowUp':   e.preventDefault(); setActive(activeIndex <= 0 ? last : activeIndex - 1); break;
            case 'Home':      e.preventDefault(); setActive(0); break;
            case 'End':       e.preventDefault(); setActive(last); break;
            case 'Enter':
            case ' ':         e.preventDefault(); choose(activeIndex); break;
            case 'Escape':    e.preventDefault(); closeMenu(true); break;
            case 'Tab':       closeMenu(true); break;
            default: break;
        }
    });

    options.forEach((opt, i) => {
        opt.addEventListener('pointermove', () => { if (activeIndex !== i) setActive(i); });
        opt.addEventListener('click', () => choose(i));
    });

    document.addEventListener('pointerdown', (e) => {
        if (isOpen() && !boardSortLabelEl.contains(e.target)) closeMenu(false);
    });
}

function initScrollReveal() {
    const targets = document.querySelectorAll('.reveal-on-scroll');
    if (!targets.length) return;
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
        targets.forEach(el => el.classList.add('is-visible'));
        return;
    }
    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                obs.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });
    targets.forEach(el => observer.observe(el));
}

function initAboutMe() {
    const toggleEl = document.getElementById('aboutMeToggle');
    const sectionEl = document.getElementById('aboutMe');
    const logbookSectionEl = document.getElementById('logbook');
    const smileSectionEl = document.getElementById('smile');
    if (!toggleEl || !sectionEl) return;

    const forceClosed = () => {
        sectionEl.hidden = true;
        if (logbookSectionEl) logbookSectionEl.hidden = true;
        if (smileSectionEl) smileSectionEl.hidden = true;
        toggleEl.setAttribute('aria-expanded', 'false');
    };
    forceClosed();
    window.addEventListener('pageshow', (e) => {
        if (e.persisted) forceClosed();
    });

    const warmUp = () => { loadSecretData(); };
    toggleEl.addEventListener('pointerenter', warmUp, { once: true });
    toggleEl.addEventListener('focus', warmUp, { once: true });

    toggleEl.addEventListener('click', (e) => {
        const opening = sectionEl.hidden;
        sectionEl.hidden = !opening;
        if (logbookSectionEl) logbookSectionEl.hidden = !opening;
        if (smileSectionEl) smileSectionEl.hidden = !opening || !smileRows.length;
        toggleEl.setAttribute('aria-expanded', String(opening));

        if (opening) {
            secretOpened = true;
            renderSecretSections();
            sectionEl.scrollIntoView({ behavior: prefersReducedMotion() ? 'instant' : 'smooth', block: 'start' });
            const pt = clickPoint(e);
            spawnConfetti(pt.x, pt.y);
        }
    });
}

function initInPageAnchors() {
    document.addEventListener('click', (e) => {
        if (e.defaultPrevented || e.button !== 0) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const link = e.target.closest && e.target.closest('a[href^="#"]');
        if (!link || link.target === '_blank') return;

        const id = safeDecode(link.getAttribute('href').slice(1));
        const target = id ? document.getElementById(id) : null;
        if (!target) return;

        e.preventDefault();
        target.scrollIntoView({ block: 'start' });
    });
}

function initHeroPause() {
    const hero = document.querySelector('.hero');
    if (!hero || !('IntersectionObserver' in window)) return;
    new IntersectionObserver((entries) => {
        document.documentElement.classList.toggle('hero-away', !entries[entries.length - 1].isIntersecting);
    }).observe(hero);
}

initHeroPause();
initInPageAnchors();
initSortDropdown();
initScrollReveal();
init();
initAboutMe();
