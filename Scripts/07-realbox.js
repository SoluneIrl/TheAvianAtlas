let realboxTriggerEl = null;
let realboxClosing = false;

const REAL_MAX_HEIGHT = 330;

const REAL_FIT_MQ = window.matchMedia('(max-width: 780px), (max-height: 540px)');

const REAL_LANDSCAPE_MQ = window.matchMedia('(orientation: landscape) and (max-height: 540px)');

function clearRealSizes() {
    [realboxGameFrameEl, realboxRealFrameEl].forEach(frame => {
        frame.style.height = '';
        frame.parentElement.style.width = '';
    });
}

function layoutRealPair() {
    if (!REAL_FIT_MQ.matches) {
        delete realboxPairEl.dataset.layout;
        clearRealSizes();
        return;
    }
    const frames = [realboxGameFrameEl, realboxRealFrameEl];
    const figs = frames.map(f => f.parentElement);
    const ratios = figs.map(f => parseFloat(f.style.getPropertyValue('--r')));
    realboxPairEl.dataset.layout = 'stack';
    clearRealSizes();
    if (ratios.some(r => !(r > 0))) return;

    const W = realboxPairEl.clientWidth;
    let H;
    if (REAL_LANDSCAPE_MQ.matches) {
        H = realboxPairEl.clientHeight;
    } else {
        const box = getComputedStyle(realboxEl);
        const card = getComputedStyle(realboxCardEl);
        const head = realboxCardEl.querySelector('.realbox__head');
        const shown = [head, realboxPairEl, realboxNotesEl].filter(el => !el.hidden);
        const boxH = realboxEl.clientHeight - parseFloat(box.paddingTop) - parseFloat(box.paddingBottom);
        const used = parseFloat(card.paddingTop) + parseFloat(card.paddingBottom)
            + (parseFloat(card.rowGap) || 0) * (shown.length - 1)
            + head.offsetHeight + (realboxNotesEl.hidden ? 0 : realboxNotesEl.offsetHeight);
        H = boxH - used;
    }
    if (!W || !(H > 0)) return;

    const gap = parseFloat(getComputedStyle(realboxPairEl).gap) || 0;
    const inset = (parseFloat(getComputedStyle(frames[0]).paddingLeft) || 0) * 2;
    const cap = figs[0].querySelector('.realbox__cap');
    const figGap = parseFloat(getComputedStyle(figs[0]).rowGap) || 0;
    const extra = (cap ? cap.offsetHeight : 14) + figGap + inset;

    const stackH = Math.max(0, H - gap - extra * 2);
    const naturalSum = ratios.reduce((sum, r) => sum + (W - inset) / r, 0);
    const k = Math.min(1, stackH / naturalSum);
    const stackSizes = ratios.map(r => {
        const h = ((W - inset) / r) * k;
        return { w: h * r, h };
    });

    const sideH = Math.max(0, Math.min((W - gap - inset * 2) / (ratios[0] + ratios[1]), H - extra));
    const sideSizes = ratios.map(r => ({ w: sideH * r, h: sideH }));

    const areaOf = sizes => sizes.reduce((sum, z) => sum + z.w * z.h, 0);
    const useSide = areaOf(sideSizes) > areaOf(stackSizes) * 1.05;
    const sizes = useSide ? sideSizes : stackSizes;

    realboxPairEl.dataset.layout = useSide ? 'side' : 'stack';
    frames.forEach((frame, i) => {
        frame.style.height = `${Math.floor(sizes[i].h + inset)}px`;
        figs[i].style.width = `${Math.floor(sizes[i].w + inset)}px`;
    });
}

function updateRealPairCap() {
    if (REAL_FIT_MQ.matches) {
        realboxPairEl.style.maxWidth = '';
        layoutRealPair();
        return;
    }
    delete realboxPairEl.dataset.layout;
    const figs = [realboxGameFrameEl.parentElement, realboxRealFrameEl.parentElement];
    const ratios = figs.map(f => parseFloat(f.style.getPropertyValue('--r')));
    if (ratios.some(r => !(r > 0))) {
        realboxPairEl.style.maxWidth = '';
        return;
    }
    const gap = parseFloat(getComputedStyle(realboxPairEl).columnGap) || 0;
    realboxPairEl.style.maxWidth = `${Math.round(REAL_MAX_HEIGHT * (ratios[0] + ratios[1]) + gap)}px`;
}

function setRealImage(imgEl, frameEl, sources, alt) {
    const list = sources.filter(Boolean);
    list.push(LIGHTBOX_FALLBACK_SRC);
    const figEl = frameEl.parentElement;
    let n = 0;
    frameEl.classList.add('is-loading');
    figEl.style.removeProperty('--r');
    updateRealPairCap();
    imgEl.onload = () => {
        if (imgEl.naturalWidth && imgEl.naturalHeight) {
            figEl.style.setProperty('--r', (imgEl.naturalWidth / imgEl.naturalHeight).toFixed(4));
            updateRealPairCap();
        }
        frameEl.classList.remove('is-loading');
    };
    imgEl.onerror = () => {
        n++;
        if (n < list.length) {
            imgEl.src = list[n];
        } else {
            imgEl.onerror = null;
            frameEl.classList.remove('is-loading');
        }
    };
    imgEl.alt = alt;
    imgEl.src = list[0];
}

function openRealbox(bird, accent, catNo, triggerEl) {
    if (!realboxEl || !bird || !bird.real) return;
    const real = bird.real;
    realboxClosing = false;
    realboxEl.classList.remove('is-closing');
    realboxTriggerEl = triggerEl || document.activeElement;

    realboxEyebrowEl.textContent = catNo;
    realboxTitleEl.textContent = real.species || bird.title;
    realboxFoundInTextEl.textContent = real.foundIn;
    realboxFoundInEl.hidden = !real.foundIn;
    realboxFunFactTextEl.textContent = real.funFact;
    realboxFunFactEl.hidden = !real.funFact;
    realboxNotesEl.hidden = !real.foundIn && !real.funFact;
    if (accent) realboxCardEl.style.setProperty('--accent', accent);

    setRealImage(realboxGameImgEl, realboxGameFrameEl, [lightboxSrcFor(bird), bird.image], `${bird.title} in the game`);
    setRealImage(realboxRealImgEl, realboxRealFrameEl, [real.image], real.species ? `A real ${real.species}` : `The real-life bird that matches ${bird.title}`);

    realboxCardEl.scrollTop = 0;
    realboxEl.hidden = false;
    updateRealPairCap();
    document.body.style.overflow = 'hidden';
    realboxCloseEl.focus({ preventScroll: true });
}

function openRealFromCard(card, triggerEl, e) {
    if (!card) return;
    const i = Number(card.dataset.i);
    const bird = boardDisplayBirds[i];
    const game = gamesData.find(g => g.id === activeGameId);
    if (!bird || !game) return;
    const pt = clickPoint(e, triggerEl);
    spawnConfetti(pt.x, pt.y);
    openRealbox(bird, boardDisplayAccents[i], catalogNumber(game.index, bird.id), triggerEl);
}

function closeRealbox() {
    if (!realboxEl || realboxEl.hidden || realboxClosing) return;

    const finalize = () => {
        if (!realboxClosing) return;
        realboxClosing = false;
        realboxEl.classList.remove('is-closing');
        realboxEl.hidden = true;
        [realboxGameImgEl, realboxRealImgEl].forEach(img => {
            img.onload = img.onerror = null;
            img.removeAttribute('src');
        });
        document.body.style.overflow = '';
        if (realboxTriggerEl && document.contains(realboxTriggerEl)) {
            realboxTriggerEl.focus({ preventScroll: true });
        }
        realboxTriggerEl = null;
        scheduleStickyUpdate();
    };

    realboxClosing = true;
    if (prefersReducedMotion()) {
        finalize();
        return;
    }
    realboxEl.classList.add('is-closing');
    setTimeout(finalize, LIGHTBOX_CLOSE_MS);
}

if (realboxEl) {
    window.addEventListener('resize', () => { if (!realboxEl.hidden) updateRealPairCap(); });
    realboxCloseEl.addEventListener('click', closeRealbox);
    realboxEl.addEventListener('click', (e) => {
        if (e.target === realboxEl) closeRealbox();
    });
    document.addEventListener('keydown', (e) => {
        if (realboxEl.hidden || realboxClosing) return;
        if (e.key === 'Escape') { e.preventDefault(); closeRealbox(); return; }
        if (e.key === 'Tab') {
            const focusable = [realboxCloseEl, realboxCardEl];
            const at = focusable.indexOf(document.activeElement);
            e.preventDefault();
            const next = e.shiftKey ? (at <= 0 ? focusable.length - 1 : at - 1) : (at + 1) % focusable.length;
            focusable[next].focus({ preventScroll: true });
        }
    });
}
