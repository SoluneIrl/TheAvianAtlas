let pendingBoardRender = null;
let boardFadeAnims = [];

function cancelBoardFade() {
    boardFadeAnims.forEach(a => a.cancel());
    boardFadeAnims = [];
}

function currentBoardOpacity() {
    if (!boardFadeAnims.length) return 1;
    const v = parseFloat(getComputedStyle(boardGridEl).opacity);
    return Number.isFinite(v) ? v : 1;
}

function startBoardFade(from, ms) {
    cancelBoardFade();
    const headerEl = boardTitleEl.parentElement;
    boardFadeAnims = [headerEl, boardGridEl].filter(Boolean).map(el =>
        el.animate([{ opacity: from }, { opacity: 0 }], {
            duration: ms,
            easing: 'cubic-bezier(0.42, 0, 0.58, 1)',
            fill: 'forwards'
        })
    );
}

const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function glideToBoard(done) {
    const boardEl = document.querySelector('.board');
    const reduceMotion = prefersReducedMotion();
    if (!boardEl || reduceMotion) {
        if (boardEl) window.scrollTo({ top: boardEl.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
        done();
        return () => {};
    }

    const startY = window.scrollY;
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    const targetY = Math.max(0, Math.min(boardEl.getBoundingClientRect().top + startY, maxY));
    const distance = targetY - startY;
    const startOpacity = currentBoardOpacity();

    const duration = Math.abs(distance) < 2
        ? 180
        : Math.min(700, Math.max(380, 280 + Math.abs(distance) * 0.15));

    const startedAt = performance.now();
    let rafId = 0;
    let finished = false;

    const stopListening = () => {
        ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(evt =>
            window.removeEventListener(evt, interrupt));
    };
    function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        stopListening();
        done();
    }
    function interrupt() { finish(); }
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(evt =>
        window.addEventListener(evt, interrupt, { passive: true }));

    function frame(now) {
        if (finished) return;
        const p = Math.min(1, (now - startedAt) / duration);
        if (Math.abs(distance) >= 2) {
            window.scrollTo({ top: startY + distance * easeInOutCubic(p), behavior: 'instant' });
        }
        if (p < 1) rafId = requestAnimationFrame(frame);
        else finish();
    }
    startBoardFade(startOpacity, duration * 0.9);
    rafId = requestAnimationFrame(frame);

    return () => {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        stopListening();
    };
}

function syncSheetA11y() {
    if (!sidebarEl) return;
    const mobile = mobileMQ.matches;
    sidebarEl.toggleAttribute('inert', mobile && !sheetOpen);
    if (mobile) {
        sidebarEl.setAttribute('role', 'dialog');
        sidebarEl.setAttribute('aria-modal', 'true');
        if (sheetOpen) sidebarEl.removeAttribute('aria-hidden');
        else sidebarEl.setAttribute('aria-hidden', 'true');
    } else {
        sidebarEl.removeAttribute('role');
        sidebarEl.removeAttribute('aria-modal');
        sidebarEl.removeAttribute('aria-hidden');
    }
}

function centerActiveInList() {
    const li = gameListEl.querySelector('.game-item.active');
    if (!li) return;
    gameListEl.scrollTop = Math.max(0, li.offsetTop - (gameListEl.clientHeight - li.offsetHeight) / 2);
}

function openSheet() {
    if (!sidebarEl || !mobileMQ.matches || sheetOpen) return;
    sheetOpen = true;
    syncSheetA11y();
    document.documentElement.classList.add('sheet-open');
    sidebarEl.classList.add('is-open');
    pickerBtnEl.setAttribute('aria-expanded', 'true');
    positionSidebarIndicator(true);
    centerActiveInList();
    updateListFades();
    if (sheetCloseEl) sheetCloseEl.focus({ preventScroll: true });
}

function closeSheet(opts) {
    if (!sheetOpen) return;
    sheetOpen = false;
    document.documentElement.classList.remove('sheet-open');
    sidebarEl.classList.remove('is-open');
    pickerBtnEl.setAttribute('aria-expanded', 'false');
    if (!opts || opts.restoreFocus !== false) pickerBtnEl.focus({ preventScroll: true });
    syncSheetA11y();
}

function initGamePicker() {
    if (!sidebarEl || !pickerBtnEl) return;
    syncSheetA11y();

    pickerBtnEl.addEventListener('click', () => (sheetOpen ? closeSheet() : openSheet()));
    if (sheetCloseEl) sheetCloseEl.addEventListener('click', () => closeSheet());
    if (sheetBackdropEl) sheetBackdropEl.addEventListener('click', () => closeSheet());
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sheetOpen && !e.defaultPrevented) closeSheet();
    });

    const onBreakpoint = () => {
        if (!mobileMQ.matches && sheetOpen) closeSheet({ restoreFocus: false });
        syncSheetA11y();
    };
    if (mobileMQ.addEventListener) mobileMQ.addEventListener('change', onBreakpoint);
    else mobileMQ.addListener(onBreakpoint);

    if (window.visualViewport) {
        const vv = window.visualViewport;
        const onViewport = () => {
            const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
            sidebarEl.style.setProperty('--kb', kb + 'px');
            sidebarEl.style.setProperty('--vvh', vv.height + 'px');
        };
        vv.addEventListener('resize', onViewport);
        vv.addEventListener('scroll', onViewport);
    }

    if (sheetTopEl) {
        let startY = null, dy = 0;
        sheetTopEl.addEventListener('pointerdown', (e) => {
            if (!sheetOpen || e.target.closest('button')) return;
            startY = e.clientY;
            dy = 0;
            sheetTopEl.setPointerCapture(e.pointerId);
            sidebarEl.style.transition = 'none';
        });
        sheetTopEl.addEventListener('pointermove', (e) => {
            if (startY === null) return;
            dy = Math.max(0, e.clientY - startY);
            sidebarEl.style.transform = `translateY(${dy}px)`;
        });
        const endDrag = () => {
            if (startY === null) return;
            startY = null;
            sidebarEl.style.transition = '';
            sidebarEl.style.transform = '';
            if (dy > 90) closeSheet();
        };
        sheetTopEl.addEventListener('pointerup', endDrag);
        sheetTopEl.addEventListener('pointercancel', endDrag);
    }
}
initGamePicker();

function selectGame(gameId, options) {
    const opts = options || {};
    closeSheet({ restoreFocus: false });

    if (pendingBoardRender) { pendingBoardRender(); pendingBoardRender = null; }

    activeGameId = gameId;
    updateSidebarActive();

    if (opts.scrollToBoard) {
        pendingBoardRender = glideToBoard(() => {
            pendingBoardRender = null;
            cancelBoardFade();
            boardGridEl.classList.add('board__grid--soft');
            renderBoard();
        });
    } else {
        cancelBoardFade();
        boardGridEl.classList.remove('board__grid--soft');
        renderBoard();
    }

    if (opts.updateHash !== false) {
        const newHash = '#' + encodeURIComponent(gameId);
        if (location.hash !== newHash) {
            history.replaceState(null, '', newHash);
        }
    }
}

window.addEventListener('hashchange', () => {
    const targetId = safeDecode(location.hash.slice(1));
    if (targetId && targetId !== activeGameId && gamesData.some(g => g.id === targetId)) {
        selectGame(targetId, { updateHash: false });
    }
});
