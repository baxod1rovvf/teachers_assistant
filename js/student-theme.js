/* ================= ONE LOOK FOR EVERY STUDENT EXERCISE (2026-10-27; "Dark studio" since 2026-12-26) =================
   The teacher asked for every exercise students get to look alike, and to look good on
   phones: the start screen (ID / name), the exercise's own buttons and top bar, the
   finish card — and, in a Homework/Class set, its own screens ("Next exercise",
   "Sending your answers", the certificate). This style sheet is added to every exercise
   file when it's made (taApplyStudentTheme in common.js — files made before keep their
   old look). It only touches what all exercises share; each game's own picture (the Car
   Game's road, Can Knockdown's room, the 3D maze, the rocket in space) stays as it is.
   The look is the app's (css/tokens.css): almost black, lime buttons, and the board that spells LOOM (js/board.js) on top of the
   start and finish cards — kept here as a small picture, because an exercise file is opened from anywhere. */
const TA_STUDENT_THEME_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Geologica:wght@400;500;600;700&display=swap');
:root {
  --tas-paper: #0E1412; --tas-card: #151D1A; --tas-ink: #EEF5F0; --tas-soft: #B9C7C0; --tas-faint: #94A59C;
  --tas-line: #3A4943; --tas-edge: #64776E; --tas-field: #0E1412; --tas-brand: #C6F36B; --tas-brand-2: #D8FA95; --tas-on: #12200A;
  --tas-yellow: #0E1412; --tas-ok: #006948; --tas-bad: #BA1F1C; --tas-focus: #224A8D;
  --tas-radius: 20px; --tas-shadow: 0 24px 60px -16px rgba(0,0,0,.7);
  --tas-font: 'Geologica', 'Segoe UI', system-ui, sans-serif; --tas-title: 'Geologica', 'Segoe UI', system-ui, sans-serif;
  --tas-word: url(data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMTUiIGhlaWdodD0iNDUiPjxwYXRoIGZpbGw9IiNDNkYzNkIiIGQ9Ik0wLjUgNS41aDR2NGgtNHpNMC41IDEwLjVoNHY0aC00ek0wLjUgMTUuNWg0djRoLTR6TTAuNSAyMC41aDR2NGgtNHpNMC41IDI1LjVoNHY0aC00ek0wLjUgMzAuNWg0djRoLTR6TTAuNSAzNS41aDR2NGgtNHpNNS41IDM1LjVoNHY0aC00ek0xMC41IDM1LjVoNHY0aC00ek0xNS41IDM1LjVoNHY0aC00ek0yMC41IDM1LjVoNHY0aC00ek0zNS41IDUuNWg0djRoLTR6TTQwLjUgNS41aDR2NGgtNHpNNDUuNSA1LjVoNHY0aC00ek0zMC41IDEwLjVoNHY0aC00ek01MC41IDEwLjVoNHY0aC00ek0zMC41IDE1LjVoNHY0aC00ek01MC41IDE1LjVoNHY0aC00ek0zMC41IDIwLjVoNHY0aC00ek01MC41IDIwLjVoNHY0aC00ek0zMC41IDI1LjVoNHY0aC00ek01MC41IDI1LjVoNHY0aC00ek0zMC41IDMwLjVoNHY0aC00ek01MC41IDMwLjVoNHY0aC00ek0zNS41IDM1LjVoNHY0aC00ek00MC41IDM1LjVoNHY0aC00ek00NS41IDM1LjVoNHY0aC00ek02NS41IDUuNWg0djRoLTR6TTcwLjUgNS41aDR2NGgtNHpNNzUuNSA1LjVoNHY0aC00ek02MC41IDEwLjVoNHY0aC00ek04MC41IDEwLjVoNHY0aC00ek02MC41IDE1LjVoNHY0aC00ek04MC41IDE1LjVoNHY0aC00ek02MC41IDIwLjVoNHY0aC00ek04MC41IDIwLjVoNHY0aC00ek02MC41IDI1LjVoNHY0aC00ek04MC41IDI1LjVoNHY0aC00ek02MC41IDMwLjVoNHY0aC00ek04MC41IDMwLjVoNHY0aC00ek02NS41IDM1LjVoNHY0aC00ek03MC41IDM1LjVoNHY0aC00ek03NS41IDM1LjVoNHY0aC00ek05MC41IDUuNWg0djRoLTR6TTExMC41IDUuNWg0djRoLTR6TTkwLjUgMTAuNWg0djRoLTR6TTk1LjUgMTAuNWg0djRoLTR6TTEwNS41IDEwLjVoNHY0aC00ek0xMTAuNSAxMC41aDR2NGgtNHpNOTAuNSAxNS41aDR2NGgtNHpNMTAwLjUgMTUuNWg0djRoLTR6TTExMC41IDE1LjVoNHY0aC00ek05MC41IDIwLjVoNHY0aC00ek0xMDAuNSAyMC41aDR2NGgtNHpNMTEwLjUgMjAuNWg0djRoLTR6TTkwLjUgMjUuNWg0djRoLTR6TTExMC41IDI1LjVoNHY0aC00ek05MC41IDMwLjVoNHY0aC00ek0xMTAuNSAzMC41aDR2NGgtNHpNOTAuNSAzNS41aDR2NGgtNHpNMTEwLjUgMzUuNWg0djRoLTR6Ii8+PC9zdmc+); --tas-tile: url(data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1IiBoZWlnaHQ9IjUiPjxwYXRoIGZpbGw9IiMxRTI5MjUiIGQ9Ik0uNS41aDR2NGgtNHoiLz48L3N2Zz4=);
}
html { -webkit-text-size-adjust: 100%; }

/* ---------- the start screen: one card for every exercise, with the board on top ---------- */
.ta-login-card, .deck-container:has(#slide-welcome.active) {
  background: var(--tas-card) !important; color: var(--tas-ink) !important;
  border: 1px solid var(--tas-line) !important; border-radius: var(--tas-radius) !important; box-shadow: var(--tas-shadow) !important;
}
/* the band is 45 px high: a sheet of the card's own colour covers the board below it */
.ta-login-card, .deck-container:has(#slide-welcome.active) {
  background-image: linear-gradient(var(--tas-card), var(--tas-card)), var(--tas-word), var(--tas-tile) !important;
  background-position: 0 45px, top center, top center !important; background-size: 100% 100%, 115px 45px, 5px 5px !important; background-repeat: no-repeat, no-repeat, repeat !important;
}
.ta-login-card { padding: 72px 30px 28px !important; }
.deck-container:has(#slide-welcome.active) { padding-top: 56px !important; }
/* :is(#ta-theme, …) gives these rules an id's weight, above each template's own colours */
:is(#ta-theme, .ta-login-stage) .ta-login-form .eyebrow { display: none !important; }   /* the type shows once, under the band */
.ta-login-card h1, .ta-login-card h2, .ta-login-form h1, .ta-login-form h2, :is(#ta-theme, .ta-login-stage) .ta-login-form .headline {
  font-family: var(--tas-title) !important; font-weight: 600 !important; color: var(--tas-ink) !important;
  font-size: clamp(1.6rem, 5.6vw, 2.2rem) !important; line-height: 1.12 !important; letter-spacing: -.025em; margin: 4px 0 10px !important; overflow-wrap: anywhere;
}
.ta-login-type {
  background: none !important; color: var(--tas-soft) !important; border: 0 !important; box-shadow: none !important; transform: none !important;
  border-radius: 0 !important; font-family: var(--tas-font) !important; font-size: .95rem !important; font-weight: 600 !important; letter-spacing: 0 !important; text-transform: none !important; padding: 0 !important;
}
.ta-login-form .ta-underline, .ta-login-card .ta-underline, :is(#ta-theme, .ta-login-stage) .ta-login-form .divider-dash { display: none !important; }
:is(#ta-theme, .ta-login-stage) .ta-login-form p, .ta-login-form p, .ta-login-card p { color: var(--tas-soft) !important; font-size: 1rem !important; line-height: 1.55 !important; }

:is(#ta-theme, .ta-login-stage) :is(#studentNameInput, #classCodeInput)::placeholder { color: var(--tas-faint) !important; opacity: 1; }
.ta-btn svg, .ta-btn svg * { stroke: currentColor !important; }
:is(#ta-theme, .ta-login-stage) .ta-login-form p.results-hint, .ta-login-form .results-hint, .ta-login-form .ta-footer { color: var(--tas-faint) !important; font-size: .82rem !important; }
:is(#ta-theme, body) #studentNameInput, :is(#ta-theme, body) #classCodeInput, .ta-login-form .ta-input-wrap, :is(#ta-theme, body) .ta-login-form :is(#dcNameInput, #ecNameInput, #ilNameInput, #irNameInput, #iwNameInput) {
  min-height: 54px !important; border-radius: 12px !important; background: var(--tas-field) !important; border: 1px solid var(--tas-edge) !important; color: var(--tas-ink) !important;
  font-family: var(--tas-font) !important; font-size: 1.1rem !important; font-weight: 600 !important; box-shadow: none !important; margin-bottom: 14px !important;
}
#studentNameInput, #classCodeInput, :is(#ta-theme, body) .ta-login-form :is(#dcNameInput, #ecNameInput, #ilNameInput, #irNameInput, #iwNameInput) { width: 100% !important; padding: 0 16px !important; text-align: center !important; }
:is(#ta-theme, body) .ta-login-form :is(#dcNameInput, #ecNameInput, #ilNameInput, #irNameInput, #iwNameInput)::placeholder { color: var(--tas-faint) !important; }
.ta-login-form .ta-input-wrap { align-items: center; gap: 10px; padding: 0 16px !important; }   /* (no display here: a hidden class-code box must stay hidden) */
:is(#ta-theme, body) .ta-input-wrap #studentNameInput, :is(#ta-theme, body) .ta-input-wrap #classCodeInput {
  background: transparent !important; border: none !important; box-shadow: none !important; min-height: 50px !important; margin: 0 !important; padding: 0 !important; flex: 1; outline: none !important; }
#studentNameInput:focus, #classCodeInput:focus, .ta-login-form .ta-input-wrap:focus-within, :is(#ta-theme, body) .ta-login-form :is(#dcNameInput, #ecNameInput, #ilNameInput, #irNameInput, #iwNameInput):focus {
  border-color: var(--tas-focus) !important; outline: 2px solid var(--tas-focus) !important; outline-offset: 0; box-shadow: none !important;
}
:is(#ta-theme, .ta-login-card, .ta-login-stage) .ta-login-form :is(.btn-primary, .action-btn, .rd-start-btn, .start-btn, button[onclick*="taGate"], button[onclick*="start" i]:not(.btn-ghost):not(.ghost)) {
  width: 100% !important; min-height: 56px !important; border: 0 !important; border-radius: 12px !important;
  background: var(--tas-brand) !important; color: var(--tas-on) !important; font-family: var(--tas-font) !important; font-weight: 700 !important; font-size: 1.1rem !important;
  box-shadow: none !important; text-shadow: none !important; letter-spacing: 0 !important; transform: none !important; cursor: pointer;
  display: inline-flex !important; align-items: center; justify-content: center; gap: 8px; transition: background-color .14s ease !important;
}
:is(#ta-theme, .ta-login-card, .ta-login-stage) .ta-login-form :is(.btn-primary, .action-btn, .rd-start-btn, .start-btn, button[onclick*="taGate"], button[onclick*="start" i]:not(.btn-ghost):not(.ghost)):hover { background: var(--tas-brand-2) !important; }
:is(#ta-theme, .ta-login-card, .ta-login-stage) .ta-login-form :is(.btn-primary, .action-btn, .rd-start-btn, .start-btn, button[onclick*="taGate"], button[onclick*="start" i]:not(.btn-ghost):not(.ghost)):active { box-shadow: inset 0 3px 0 rgba(18,32,10,.35) !important; }
:is(#ta-theme, .ta-login-card, .ta-login-stage) .ta-login-form :is(.btn-primary, .action-btn, .rd-start-btn, .start-btn, button[onclick*="taGate"], button[onclick*="start" i]:not(.btn-ghost):not(.ghost)):focus-visible { outline: 3px solid var(--tas-focus) !important; outline-offset: 2px; }
.ta-login-form .btn-ghost { border-radius: 12px !important; border: 1px solid var(--tas-edge) !important; box-shadow: none !important; font-weight: 600 !important; }
/* the animation above the form: smaller on phones, the name and button come first */
@media (max-width: 560px) {
  .ta-login-card { padding: 64px 20px 20px !important; width: min(560px, 94vw) !important; }
  .ta-login-stage.ta-login-narrow .ta-login-anim { width: 104px !important; font-size: 2.4rem !important; }
  .ta-login-form p { font-size: .95rem !important; }
}

/* ---------- inside the exercise: the same buttons and top bar everywhere ---------- */
.mode-toggle, .theme-toggle-btn, #soundToggle.icon-btn, #themeToggle.icon-btn {
  min-height: 40px !important; min-width: 40px; border-radius: 12px !important; padding: 0 12px !important;
  border: 1px solid var(--tas-edge) !important; font-weight: 600 !important; font-size: .86rem !important; box-shadow: none !important;
}
.btn-primary:not(.ta-login-form .btn-primary) { border-radius: 12px !important; font-weight: 700 !important; box-shadow: none !important; }
.btn-primary:not(.ta-login-form .btn-primary):active { box-shadow: inset 0 3px 0 rgba(18,32,10,.35) !important; }
/* the student's name tag: on a phone it covered the top bar — the start and finish cards show the name */
@media (max-width: 640px) { #taStudentBadge { display: none !important; } }

/* ---------- the finish card: one look for every exercise ---------- */
.certificate-card, .certificate-box, #endOverlay .panel-card, .ta-cert-box, .modal-card:not(.ta-login-card) {
  background-color: var(--tas-card) !important; background-image: linear-gradient(var(--tas-card), var(--tas-card)), var(--tas-word), var(--tas-tile) !important;
  background-position: 0 45px, top center, top center !important; background-size: 100% 100%, 115px 45px, 5px 5px !important; background-repeat: no-repeat, no-repeat, repeat !important;
  color: var(--tas-ink) !important; border: 1px solid var(--tas-line) !important; border-radius: var(--tas-radius) !important; box-shadow: var(--tas-shadow) !important; padding-top: 68px !important;
}
.cert-title, .certificate-box h1, #endOverlay .panel-card h1, .ta-cert-box h1, .modal-card h1, .modal-card h2 {
  font-family: var(--tas-title) !important; font-weight: 600 !important; color: var(--tas-ink) !important; text-transform: none !important; letter-spacing: 0 !important;
}
.student-name-cert, #certStudentName, #hwcCertName { color: var(--tas-on) !important; font-family: var(--tas-title) !important; font-weight: 700 !important;
  background: var(--tas-brand) !important; border: 0 !important; border-radius: 8px; padding: 0 12px; box-shadow: none; display: inline-block; }
.cert-row, #endOverlay .row { border-radius: 12px !important; }
.results-actions button, #endOverlay .btn-ghost, .certificate-card .btn-ghost {
  border-radius: 12px !important; font-weight: 600 !important; min-height: 46px; border: 1px solid var(--tas-edge) !important; box-shadow: none !important; text-shadow: none !important;
}
.results-hint { color: var(--tas-soft) !important; }
@media (max-width: 560px) {
  .certificate-card, .certificate-box, #endOverlay .panel-card, .ta-cert-box { width: min(94vw, 460px) !important; padding: 62px 18px 22px !important; }
}

/* ---------- a Homework / Class set: its own screens in the same look ---------- */
.ta-screen { background: var(--tas-paper) !important; color: var(--tas-ink) !important; }
.ta-screen h1 { color: var(--tas-ink) !important; font-family: var(--tas-title) !important; font-weight: 600 !important; font-size: clamp(1.6rem, 5.6vw, 2.4rem) !important; }
.ta-screen h1 .ta-accent { color: var(--tas-brand) !important; }
.ta-screen p { color: var(--tas-soft) !important; }
.ta-screen .ta-underline { width: 72px !important; height: 4px !important; border-radius: 4px !important; background: var(--tas-brand) !important; }
.ta-screen .ta-card { background: var(--tas-card) !important; color: var(--tas-ink) !important; border-radius: var(--tas-radius) !important; box-shadow: none !important; border: 1px solid var(--tas-line) !important; }
.ta-btn { background: var(--tas-brand) !important; color: var(--tas-on) !important; border: 0 !important; border-radius: 12px !important; min-height: 56px; box-shadow: none !important;
  font-family: var(--tas-font) !important; font-weight: 700 !important; text-shadow: none !important; transform: none !important; transition: background-color .14s ease !important; }
.ta-btn:hover { background: var(--tas-brand-2) !important; }
.ta-btn:active { box-shadow: inset 0 3px 0 rgba(18,32,10,.35) !important; }
#hwcNextScreen, #hwcSaving { gap: 12px !important; }
#hwcNextScreen > svg { width: 48px; height: 48px; color: var(--tas-ok); }
#hwcNextScreen .ta-btn, #hwcSaving .ta-btn { width: min(92vw, 380px); }
#hwcBar { background: var(--tas-card) !important; color: var(--tas-ink) !important; border-bottom: 1px solid var(--tas-line) !important; font-family: var(--tas-font); }
#hwcStageCount { color: var(--tas-ink); }
#hwcReviewBar { background: var(--tas-card) !important; color: var(--tas-ink) !important; border-top: 1px solid var(--tas-line); box-shadow: none !important; }
.hwc-sent-note { color: var(--tas-ok) !important; }
`;
/* An exercise opens in its night mode, so that it matches Loom (the student can still press ☀️ Day). Runs once, last in the page. */
const TA_STUDENT_NIGHT_JS = `(function () {
  var b = document.body, d = document.documentElement;
  try {
    if (typeof taPrefs === 'object' && typeof taApplyTheme === 'function') { if (!taPrefs.theme) { taPrefs.theme = 'night'; taApplyTheme(); } return; }
    if (typeof toggleNightMode === 'function') { if (!b.classList.contains('night-mode')) toggleNightMode(); return; }
    if (typeof toggleNight === 'function') { if (!b.classList.contains('night')) toggleNight(); return; }
    if (typeof toggleTheme === 'function' && !b.classList.contains('dark-mode') && d.getAttribute('data-theme') !== 'night') toggleTheme();
  } catch (e) { /* stays in day mode */ }
})();`;
