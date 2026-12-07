const gameListEl   = document.getElementById('gameList');
const gameSearchEl = document.getElementById('gameSearch');
const boardTitleEl = document.getElementById('boardTitle');
const boardMetaEl  = document.getElementById('boardMeta');
const boardGridEl  = document.getElementById('boardGrid');
const boardSortEl      = document.getElementById('boardSort');
const boardSortLabelEl = boardSortEl ? boardSortEl.closest('.board__sort-label') : null;
const boardSortMenuEl  = document.getElementById('boardSortMenu');
const statBirdsEl  = document.getElementById('statBirds');
const statGamesEl  = document.getElementById('statGames');
const statContributorsEl = document.getElementById('statContributors');
const fileNoticeEl = document.getElementById('fileNotice');
const lightboxEl        = document.getElementById('lightbox');
const lightboxImgEl     = document.getElementById('lightboxImg');
const lightboxMatEl     = document.querySelector('.lightbox__mat');
const lightboxCaptionTitleEl = document.getElementById('lightboxCaptionTitle');
const lightboxCaptionMetaEl  = document.getElementById('lightboxCaptionMeta');
const lightboxCloseEl   = document.getElementById('lightboxClose');
const lightboxPrevEl    = document.getElementById('lightboxPrev');
const lightboxNextEl    = document.getElementById('lightboxNext');
const musicToggleEl     = document.getElementById('musicToggle');
const musicToggleIconEl = document.getElementById('musicToggleIcon');
const bgMusicEl         = document.getElementById('bgMusic');
const heroEl            = document.querySelector('.hero');
const heroImgEl         = document.querySelector('.hero__img');
const collectionEl      = document.getElementById('collection');
const logPanelDevEl     = document.getElementById('logPanelDev');
const lightboxFigureEl  = document.querySelector('.lightbox__figure');
const lightboxCounterEl = document.getElementById('lightboxCounter');
const realboxEl          = document.getElementById('realbox');
const realboxCardEl      = document.getElementById('realboxCard');
const realboxCloseEl     = document.getElementById('realboxClose');
const realboxEyebrowEl   = document.getElementById('realboxEyebrow');
const realboxTitleEl     = document.getElementById('realboxTitle');
const realboxGameFrameEl = document.getElementById('realboxGameFrame');
const realboxGameImgEl   = document.getElementById('realboxGameImg');
const realboxRealFrameEl = document.getElementById('realboxRealFrame');
const realboxRealImgEl   = document.getElementById('realboxRealImg');
const realboxPairEl      = document.getElementById('realboxPair');
const realboxNotesEl     = document.getElementById('realboxNotes');
const realboxFoundInEl   = document.getElementById('realboxFoundIn');
const realboxFoundInTextEl = document.getElementById('realboxFoundInText');
const realboxFunFactEl   = document.getElementById('realboxFunFact');
const realboxFunFactTextEl = document.getElementById('realboxFunFactText');
const boardStickyEl      = document.getElementById('boardSticky');
const boardStickyTitleEl = document.getElementById('boardStickyTitle');
const boardStickyMetaEl  = document.getElementById('boardStickyMeta');
const boardStickyTopEl   = document.getElementById('boardStickyTop');
const sidebarEl       = document.getElementById('gameSidebar');
const pickerEl        = document.getElementById('gamePicker');
const pickerBtnEl     = document.getElementById('gamePickerBtn');
const pickerNameEl    = document.getElementById('gamePickerName');
const sheetBackdropEl = document.getElementById('sheetBackdrop');
const sheetCloseEl    = document.getElementById('sheetClose');
const sheetTopEl      = document.getElementById('sheetTop');
const mobileMQ        = window.matchMedia('(max-width: 780px)');
let sheetOpen = false;
const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefersReducedMotion = () => reducedMotionMQ.matches;
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const plainCollator = new Intl.Collator();
const compareStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const PLAY_ICON  = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.4086 9.35258C23.5305 10.5065 23.5305 13.4935 21.4086 14.6474L8.59662 21.6145C6.53435 22.736 4 21.2763 4 18.9671L4 5.0329C4 2.72368 6.53435 1.26402 8.59661 2.38548L21.4086 9.35258Z"/></svg>';
const PAUSE_ICON = '<svg viewBox="-1 0 8 8" fill="currentColor"><path d="M172,3605 C171.448,3605 171,3605.448 171,3606 L171,3612 C171,3612.552 171.448,3613 172,3613 C172.552,3613 173,3612.552 173,3612 L173,3606 C173,3605.448 172.552,3605 172,3605 M177,3606 L177,3612 C177,3612.552 176.552,3613 176,3613 C175.448,3613 175,3612.552 175,3612 L175,3606 C175,3605.448 175.448,3605 176,3605 C176.552,3605 177,3605.448 177,3606" transform="translate(-171,-3605)"/></svg>';

if (heroEl && heroImgEl
    && window.matchMedia('(hover: hover) and (pointer: fine)').matches
    && !prefersReducedMotion()) {
    let targetX = 0, targetY = 0, currentX = 0, currentY = 0, parallaxRAF = 0;
    const settle = () => {
        currentX += (targetX - currentX) * 0.09;
        currentY += (targetY - currentY) * 0.09;
        heroImgEl.style.setProperty('--parallax-x', currentX.toFixed(2));
        heroImgEl.style.setProperty('--parallax-y', currentY.toFixed(2));
        if (Math.abs(targetX - currentX) > 0.02 || Math.abs(targetY - currentY) > 0.02) {
            parallaxRAF = requestAnimationFrame(settle);
        } else {
            parallaxRAF = 0;
        }
    };
    const kick = () => { if (!parallaxRAF) parallaxRAF = requestAnimationFrame(settle); };
    heroEl.addEventListener('mousemove', (e) => {
        const rect = heroEl.getBoundingClientRect();
        targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2 * -10;
        targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2 * -6;
        kick();
    });
    heroEl.addEventListener('mouseleave', () => {
        targetX = 0;
        targetY = 0;
        kick();
    });
}
