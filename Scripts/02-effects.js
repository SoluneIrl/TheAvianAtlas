function safeDecode(str) {
    try { return decodeURIComponent(str); } catch (_) { return str; }
}

function clickPoint(e, targetEl) {
    if (e.detail === 0 && e.clientX === 0 && e.clientY === 0) {
        const el = targetEl || e.currentTarget || e.target;
        if (el && el.getBoundingClientRect) {
            const r = el.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }
    }
    return { x: e.clientX, y: e.clientY };
}

function spawnConfetti(x, y, count) {
    if (prefersReducedMotion()) return;
    const rave = document.body.classList.contains('music-playing');
    const palette = rave
        ? ['#ff5c8a', '#ff9f43', '#ffd93d', '#6bcb77', '#4d96ff', '#a66bff']
        : ['var(--color-accent-gold)', 'var(--color-accent-wine)', 'var(--color-accent-umber)', 'var(--color-accent-gold-bright)'];
    const total = count || (rave ? 22 : 14);
    for (let i = 0; i < total; i++) {
        const piece = document.createElement('span');
        piece.className = 'confetti-piece';
        const angle = Math.random() * Math.PI * 2;
        const distance = 50 + Math.random() * (rave ? 150 : 70);
        const dx = Math.cos(angle) * distance;
        const dy = Math.sin(angle) * distance - (rave ? 50 : 20);
        const duration = rave ? (0.7 + Math.random() * 0.6) : (0.55 + Math.random() * 0.35);
        piece.style.setProperty('--piece-color', palette[i % palette.length]);
        piece.style.setProperty('--piece-x1', `${dx}px`);
        piece.style.setProperty('--piece-y1', `${dy + 130}px`);
        piece.style.setProperty('--piece-spin', `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 360)}deg`);
        piece.style.setProperty('--piece-duration', `${duration}s`);
        piece.style.left = `${x}px`;
        piece.style.top = `${y}px`;
        document.body.appendChild(piece);
        piece.addEventListener('animationend', () => piece.remove());
        setTimeout(() => piece.remove(), duration * 1000 + 250);
    }
}

const colorSplashEl = document.getElementById('colorSplash');
let colorSplashTimeout = null;

function triggerColorSplash(x, y) {
    if (!colorSplashEl) return;
    if (prefersReducedMotion()) return;

    const xPct = (x / window.innerWidth) * 100;
    const yPct = (y / window.innerHeight) * 100;
    colorSplashEl.style.setProperty('--splash-x', `${xPct}%`);
    colorSplashEl.style.setProperty('--splash-y', `${yPct}%`);

    colorSplashEl.classList.remove('is-active');
    void colorSplashEl.offsetWidth;
    colorSplashEl.classList.add('is-active');

    document.body.classList.add('rave-hold');
    document.documentElement.classList.add('rave-hold');

    clearTimeout(colorSplashTimeout);
    colorSplashTimeout = setTimeout(() => {
        colorSplashEl.classList.remove('is-active');

        document.body.classList.remove('rave-hold');
        document.documentElement.classList.remove('rave-hold');
    }, 2600);
}

if (musicToggleEl && bgMusicEl) {
    let grooveShownThisLoad = false;
    musicToggleEl.addEventListener('click', (e) => {
        if (!grooveShownThisLoad) {
            grooveShownThisLoad = true;
            const pt = clickPoint(e);
            triggerColorSplash(pt.x, pt.y);
        }
        if (bgMusicEl.paused) {
            bgMusicEl.play().catch(() => {
            });
        } else {
            bgMusicEl.pause();
        }
    });

    bgMusicEl.addEventListener('play', () => {
        document.body.classList.add('music-playing');
        document.documentElement.classList.add('music-playing');
        musicToggleEl.classList.add('is-playing');
        musicToggleEl.setAttribute('aria-pressed', 'true');
        if (musicToggleIconEl) musicToggleIconEl.innerHTML = PAUSE_ICON;
    });

    bgMusicEl.addEventListener('pause', () => {
        document.body.classList.remove('music-playing');
        document.documentElement.classList.remove('music-playing');
        musicToggleEl.classList.remove('is-playing');
        musicToggleEl.setAttribute('aria-pressed', 'false');
        if (musicToggleIconEl) musicToggleIconEl.innerHTML = PLAY_ICON;
    });
}
