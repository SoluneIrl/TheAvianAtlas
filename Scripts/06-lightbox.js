const LIGHTBOX_SWITCH_MS = 130;
const LIGHTBOX_CLOSE_MS = 170;
let lightboxTargetIndex = -1;
let lightboxSwitchToken = 0;
let lightboxClosing = false;

function openLightboxAt(birds, accents, index, isBoard) {
    lightboxIsBoard = !!isBoard;
    lightboxSwitchToken++;
    lightboxClosing = false;
    if (lightboxEl) lightboxEl.classList.remove('is-closing');
    if (lightboxFigureEl) lightboxFigureEl.classList.remove('is-switching');
    lightboxTriggerEl = document.activeElement;
    lightboxBirds = birds;
    lightboxAccents = accents;
    lightboxIndex = index;
    lightboxTargetIndex = index;
    renderLightboxCurrent();
}

function preloadLightboxNeighbours() {
    const n = lightboxBirds.length;
    if (n < 2) return;
    [1, -1].forEach(offset => {
        const b = lightboxBirds[(lightboxIndex + offset + n) % n];
        if (!b) return;
        if (b.thumb && !(b.ratio > 0)) {
            const t = new Image();
            t.onload = () => { if (t.naturalWidth && t.naturalHeight) b.ratio = t.naturalWidth / t.naturalHeight; };
            t.src = b.thumb;
        }
        const next = lightboxSrcFor(b);
        if (next) { const im = new Image(); im.src = next; }
    });
}

function renderLightboxCurrent() {
    if (!lightboxEl || lightboxIndex < 0 || !lightboxBirds[lightboxIndex]) return;
    const bird = lightboxBirds[lightboxIndex];
    const accent = lightboxAccents[lightboxIndex];
    openLightbox(bird, accent);
    const n = lightboxBirds.length;
    const hasMultiple = n > 1;
    if (lightboxPrevEl) lightboxPrevEl.hidden = !hasMultiple;
    if (lightboxNextEl) lightboxNextEl.hidden = !hasMultiple;
    if (lightboxCounterEl) {
        lightboxCounterEl.hidden = !hasMultiple;
        lightboxCounterEl.textContent = hasMultiple ? `${lightboxIndex + 1} / ${n}` : '';
    }
    preloadLightboxNeighbours();
}

function showLightboxOffset(offset) {
    const n = lightboxBirds.length;
    if (!n || lightboxClosing) return;

    const base = lightboxTargetIndex >= 0 ? lightboxTargetIndex : lightboxIndex;
    lightboxTargetIndex = (base + offset + n) % n;

    if (prefersReducedMotion() || !lightboxFigureEl) {
        lightboxIndex = lightboxTargetIndex;
        renderLightboxCurrent();
        return;
    }

    const token = ++lightboxSwitchToken;
    lightboxFigureEl.style.setProperty('--shift', `${offset > 0 ? -14 : 14}px`);
    lightboxFigureEl.classList.add('is-switching');

    setTimeout(() => {
        if (token !== lightboxSwitchToken || lightboxEl.hidden || lightboxClosing) return;
        lightboxIndex = lightboxTargetIndex;
        renderLightboxCurrent();

        const reveal = () => {
            if (token === lightboxSwitchToken) lightboxFigureEl.classList.remove('is-switching');
        };
        if (lightboxImgEl.complete && lightboxImgEl.naturalWidth) {
            requestAnimationFrame(reveal);
        } else {
            lightboxImgEl.addEventListener('load', reveal, { once: true });
            lightboxImgEl.addEventListener('error', reveal, { once: true });
            setTimeout(reveal, 700);
        }
    }, LIGHTBOX_SWITCH_MS);
}

function showLightboxGameOffset(offset) {
    const total = gamesData.length;
    if (!lightboxIsBoard || lightboxClosing || total < 2) return;
    const at = gamesData.findIndex(g => g.id === activeGameId);
    if (at < 0) return;

    let next = null;
    for (let step = 1; step < total; step++) {
        const candidate = gamesData[(((at + offset * step) % total) + total) % total];
        if (candidate.birds.length) { next = candidate; break; }
    }
    if (!next) return;

    selectGame(next.id);
    lightboxBirds = boardDisplayBirds.slice();
    lightboxAccents = boardDisplayAccents.slice();
    lightboxIndex = 0;
    lightboxTargetIndex = 0;

    if (prefersReducedMotion() || !lightboxFigureEl) {
        lightboxSwitchToken++;
        renderLightboxCurrent();
        return;
    }

    const token = ++lightboxSwitchToken;
    lightboxFigureEl.style.setProperty('--shift', '0px');
    lightboxFigureEl.style.setProperty('--shift-y', `${offset > 0 ? -14 : 14}px`);
    lightboxFigureEl.classList.add('is-switching');

    setTimeout(() => {
        if (token !== lightboxSwitchToken || lightboxEl.hidden || lightboxClosing) return;
        renderLightboxCurrent();

        const reveal = () => {
            if (token !== lightboxSwitchToken) return;
            lightboxFigureEl.classList.remove('is-switching');
            lightboxFigureEl.style.removeProperty('--shift-y');
        };
        if (lightboxImgEl.complete && lightboxImgEl.naturalWidth) {
            requestAnimationFrame(reveal);
        } else {
            lightboxImgEl.addEventListener('load', reveal, { once: true });
            lightboxImgEl.addEventListener('error', reveal, { once: true });
            setTimeout(reveal, 700);
        }
    }, LIGHTBOX_SWITCH_MS);
}

let lightboxImgToken = 0;
const PLACEHOLDER_FALLBACK_RATIO = 16 / 9;
const BLANK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const LIGHTBOX_FALLBACK_SRC = 'Assets/Resources/Default.webp';

function clearLightboxPlaceholder() {
    lightboxImgEl.classList.remove('is-placeholder');
    lightboxImgEl.style.backgroundImage = '';
    lightboxImgEl.style.width = '';
    lightboxImgEl.style.height = '';
}

function lightboxPlaceholderSize(ratio) {
    const padSrc = lightboxMatEl || lightboxImgEl;
    const pad = parseFloat(getComputedStyle(padSrc).paddingLeft) || 0;
    const maxH = parseFloat(getComputedStyle(lightboxImgEl).maxHeight);
    const maxW = Math.max(120, Math.min(window.innerWidth * 0.9, 900) - pad * 2);
    let w = maxW, h = w / ratio;
    if (isFinite(maxH) && h > maxH) { h = maxH; w = h * ratio; }
    return { w: Math.round(w), h: Math.round(h) };
}

function setLightboxImage(item, useOriginal = false) {
    const token = ++lightboxImgToken;
    const full = useOriginal ? item.image : lightboxSrcFor(item);
    clearLightboxPlaceholder();

    const pre = new Image();
    pre.src = full;
    pre.addEventListener('error', () => {
        if (token !== lightboxImgToken) return;
        if (full !== item.image) {
            setLightboxImage(item, true);
            return;
        }
        clearLightboxPlaceholder();
        lightboxImgEl.src = LIGHTBOX_FALLBACK_SRC;
    }, { once: true });
    if (pre.complete && pre.naturalWidth) {
        lightboxImgEl.src = full;
        return;
    }

    const { w, h } = lightboxPlaceholderSize(item.ratio > 0 ? item.ratio : PLACEHOLDER_FALLBACK_RATIO);
    lightboxImgEl.src = BLANK_PIXEL;
    lightboxImgEl.style.width = w + 'px';
    lightboxImgEl.style.height = h + 'px';
    if (item.thumb) {
        lightboxImgEl.style.backgroundImage = 'url("' + item.thumb.replace(/["\\]/g, encodeURIComponent) + '")';
    }
    lightboxImgEl.classList.add('is-placeholder');

    const swap = () => {
        if (token !== lightboxImgToken) return;
        clearLightboxPlaceholder();
        lightboxImgEl.src = full;
    };
    const maybeSwap = () => { if (pre.complete && pre.naturalWidth) swap(); };
    if (typeof pre.decode === 'function') pre.decode().then(swap, maybeSwap);
    else { pre.addEventListener('load', swap, { once: true }); }
}

function openLightbox(item, accent) {
    if (!lightboxEl) return;
    lightboxImgEl.alt = item.alt !== undefined ? item.alt : (item.title || '');

    const title = item.title || '';
    const meta = item.meta !== undefined
        ? item.meta
        : [
            item.date ? formatLogDate(item.date) : '',
            item.credit ? `Photo by ${item.credit}` : ''
        ].filter(Boolean).join(' \u00b7 ');

    lightboxCaptionTitleEl.textContent = title;
    lightboxCaptionTitleEl.hidden = !title;
    lightboxCaptionMetaEl.textContent = meta;
    lightboxCaptionMetaEl.hidden = !meta;

    if (accent !== undefined && lightboxMatEl) {
        lightboxMatEl.style.setProperty('--accent', accent);
    }
    const wasHidden = lightboxEl.hidden;
    lightboxEl.hidden = false;
    document.body.style.overflow = 'hidden';
    setLightboxImage(item);
    if (wasHidden) lightboxCloseEl.focus();
}

function closeLightbox() {
    if (!lightboxEl || lightboxEl.hidden || lightboxClosing) return;

    const finalize = () => {
        if (!lightboxClosing) return;
        lightboxClosing = false;
        lightboxEl.classList.remove('is-closing');
        if (lightboxFigureEl) lightboxFigureEl.classList.remove('is-switching');
        lightboxEl.hidden = true;
        lightboxImgToken++;
        clearLightboxPlaceholder();
        lightboxImgEl.removeAttribute('src');
        document.body.style.overflow = '';
        lightboxBirds = [];
        lightboxAccents = [];
        lightboxIndex = -1;
        lightboxTargetIndex = -1;
        if (lightboxTriggerEl && document.contains(lightboxTriggerEl)) {
            lightboxTriggerEl.focus();
        }
        lightboxTriggerEl = null;
        scheduleStickyUpdate();
    };

    lightboxSwitchToken++;
    if (prefersReducedMotion()) {
        lightboxClosing = true;
        finalize();
        return;
    }
    lightboxClosing = true;
    lightboxEl.classList.add('is-closing');
    setTimeout(finalize, LIGHTBOX_CLOSE_MS);
}

if (lightboxEl) {
    lightboxCloseEl.addEventListener('click', closeLightbox);
    lightboxEl.addEventListener('click', (e) => {
        if (e.target === lightboxEl) closeLightbox();
    });
    if (lightboxPrevEl) lightboxPrevEl.addEventListener('click', () => showLightboxOffset(-1));
    if (lightboxNextEl) lightboxNextEl.addEventListener('click', () => showLightboxOffset(1));

    let swipeX = 0, swipeY = 0, swipeActive = false;
    lightboxEl.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) { swipeActive = false; return; }
        swipeActive = true;
        swipeX = e.touches[0].clientX;
        swipeY = e.touches[0].clientY;
    }, { passive: true });
    lightboxEl.addEventListener('touchend', (e) => {
        if (!swipeActive) return;
        swipeActive = false;
        const t = e.changedTouches[0];
        const dx = t.clientX - swipeX;
        const dy = t.clientY - swipeY;
        if (lightboxBirds.length > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            showLightboxOffset(dx < 0 ? 1 : -1);
        }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
        if (lightboxEl.hidden || lightboxClosing) return;
        if (e.key === 'Escape') { closeLightbox(); return; }
        if (e.key === 'ArrowLeft') { showLightboxOffset(-1); return; }
        if (e.key === 'ArrowRight') { showLightboxOffset(1); return; }
        if (e.key === 'ArrowUp') { if (lightboxIsBoard) { e.preventDefault(); showLightboxGameOffset(-1); } return; }
        if (e.key === 'ArrowDown') { if (lightboxIsBoard) { e.preventDefault(); showLightboxGameOffset(1); } return; }

        if (e.key === 'Tab') {
            const focusable = [lightboxCloseEl, lightboxPrevEl, lightboxNextEl]
                .filter(el => el && !el.hidden);
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });
}