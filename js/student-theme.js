/* ================= ONE LOOK FOR EVERY STUDENT EXERCISE (2026-10-27; "The cloth" since 2026-12-26) =================
   The teacher asked for every exercise students get to look alike, and to look good on
   phones: the start screen (ID / name), the exercise's own buttons and top bar, the
   finish card — and, in a Homework/Class set, its own screens ("Next exercise",
   "Sending your answers", the certificate). This style sheet is added to every exercise
   file when it's made (taApplyStudentTheme in common.js — files made before keep their
   old look). It only touches what all exercises share; each game's own picture (the Car
   Game's road, Can Knockdown's room, the 3D maze, the rocket in space) stays as it is.
   The look is the app's (css/tokens.css): paper, wine buttons, and a band of ikat on top of the start and finish cards. The band
   is js/cloth.js's cloth for "loom school", kept here as a small picture, because an exercise file is opened from anywhere. */
const TA_STUDENT_THEME_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;600;700&family=Piazzolla:wght@700;800&display=swap');
:root {
  --tas-paper: #F3F6F3; --tas-card: #FBFDFB; --tas-ink: #2B1423; --tas-soft: #4F3B48; --tas-faint: #675460;
  --tas-line: #B4A6AF; --tas-edge: #8B7884; --tas-field: #FBFDFB; --tas-brand: #761542; --tas-brand-2: #942052; --tas-on: #FBF4F6;
  --tas-yellow: #FBBB28; --tas-ok: #006948; --tas-bad: #BA1F1C; --tas-focus: #224A8D;
  --tas-radius: 6px; --tas-shadow: 0 18px 44px -20px rgba(43,20,35,.45);
  --tas-font: 'Golos Text', 'Segoe UI', system-ui, sans-serif; --tas-title: 'Piazzolla', Georgia, serif;
  --tas-cloth: url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFgAAAAsBAMAAAATCGLQAAAAGFBMVEXy7ej2tSvmqSkPc1XuXI7fVoYmJS8pFCZBklM1AAABWElEQVR42qWV27GDMAxETxg3oBbcgltwC9SSomiBFtKCW1AL98MP/FBmLkQfJBFMdFgty+tNrgQceIZK7EDrutrX7tjV0NjK5werhPPsTm7cqIKRxEIGBQGS7y9WbOSxt13EJ1K73pchgnWD/2dOQv8/oiDlh6Rzb9Cux9J6saCiK/SFcTZgfDkUqdtd3WVOlXUSwFcHZGo8rmPSSa2FeruQhS/+eKbz650AODB2poOr8e478gq9fQy2b/WEubOyIV2FdouVxXKydhinNTR130+AcNMbIcF+XNNVZp5EY14SQ4zIaMwBiN2ptCJHgHD/GcxzdQwN7ZElu90ZoSFLhOi47jgsbKr4NDdCYpS6F7CK7KfcGKDVsPWWFcxNNYfHH7IOAXYG6mvp0jLFYYXdwDxnXZgf56a1xvhLPhfC/UAznFbkmoPWO8V4regaBaEp2i+jCR8eMP8BGYhynULaYXAAAAAASUVORK5CYII=);
}
html { -webkit-text-size-adjust: 100%; }

/* ---------- the start screen: one card for every exercise, with a band of cloth on top ---------- */
.ta-login-card, .deck-container:has(#slide-welcome.active) {
  background: var(--tas-cloth) top center / 88px auto repeat-x var(--tas-card) !important; color: var(--tas-ink) !important;
  border: 1px solid var(--tas-line) !important; border-radius: var(--tas-radius) !important; box-shadow: var(--tas-shadow) !important;
}
/* the band is 44 px high: a sheet of the card's own colour covers the cloth below it */
.ta-login-card, .deck-container:has(#slide-welcome.active) {
  background-image: linear-gradient(var(--tas-card), var(--tas-card)), var(--tas-cloth) !important;
  background-position: 0 44px, top center !important; background-size: 100% 100%, 88px auto !important; background-repeat: no-repeat, repeat-x !important;
}
.ta-login-card { padding: 72px 30px 28px !important; }
.deck-container:has(#slide-welcome.active) { padding-top: 56px !important; }
/* :is(#ta-theme, …) gives these rules an id's weight, above each template's own colours */
:is(#ta-theme, .ta-login-stage) .ta-login-form .eyebrow { display: none !important; }   /* the type shows once, under the band */
.ta-login-card h1, .ta-login-card h2, .ta-login-form h1, .ta-login-form h2, :is(#ta-theme, .ta-login-stage) .ta-login-form .headline {
  font-family: var(--tas-title) !important; font-weight: 800 !important; color: var(--tas-ink) !important;
  font-size: clamp(1.6rem, 5.6vw, 2.2rem) !important; line-height: 1.12 !important; letter-spacing: -.01em; word-spacing: .06em; margin: 4px 0 10px !important; overflow-wrap: anywhere;
}
.ta-login-type {
  background: none !important; color: var(--tas-soft) !important; border: 0 !important; box-shadow: none !important; transform: none !important;
  border-radius: 0 !important; font-family: var(--tas-font) !important; font-size: .95rem !important; font-weight: 600 !important; letter-spacing: 0 !important; text-transform: none !important; padding: 0 !important;
}
.ta-login-form .ta-underline, .ta-login-card .ta-underline, :is(#ta-theme, .ta-login-stage) .ta-login-form .divider-dash { display: none !important; }
.ta-login-form p, .ta-login-card p { color: var(--tas-soft) !important; font-size: 1rem !important; line-height: 1.55 !important; }
.ta-login-form .results-hint, .ta-login-form .ta-footer { color: var(--tas-faint) !important; font-size: .82rem !important; }
:is(#ta-theme, body) #studentNameInput, :is(#ta-theme, body) #classCodeInput, .ta-login-form .ta-input-wrap, :is(#ta-theme, body) .ta-login-form :is(#dcNameInput, #ecNameInput, #ilNameInput, #irNameInput, #iwNameInput) {
  min-height: 54px !important; border-radius: 4px !important; background: var(--tas-field) !important; border: 1px solid var(--tas-edge) !important; color: var(--tas-ink) !important;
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
  width: 100% !important; min-height: 56px !important; border: 0 !important; border-radius: 4px !important;
  background: var(--tas-brand) !important; color: var(--tas-on) !important; font-family: var(--tas-font) !important; font-weight: 700 !important; font-size: 1.1rem !important;
  box-shadow: none !important; text-shadow: none !important; letter-spacing: 0 !important; transform: none !important; cursor: pointer;
  display: inline-flex !important; align-items: center; justify-content: center; gap: 8px; transition: background-color .14s ease !important;
}
:is(#ta-theme, .ta-login-card, .ta-login-stage) .ta-login-form :is(.btn-primary, .action-btn, .rd-start-btn, .start-btn, button[onclick*="taGate"], button[onclick*="start" i]:not(.btn-ghost):not(.ghost)):hover { background: var(--tas-brand-2) !important; }
:is(#ta-theme, .ta-login-card, .ta-login-stage) .ta-login-form :is(.btn-primary, .action-btn, .rd-start-btn, .start-btn, button[onclick*="taGate"], button[onclick*="start" i]:not(.btn-ghost):not(.ghost)):active { box-shadow: inset 0 3px 0 rgba(43,20,35,.45) !important; }
:is(#ta-theme, .ta-login-card, .ta-login-stage) .ta-login-form :is(.btn-primary, .action-btn, .rd-start-btn, .start-btn, button[onclick*="taGate"], button[onclick*="start" i]:not(.btn-ghost):not(.ghost)):focus-visible { outline: 3px solid var(--tas-focus) !important; outline-offset: 2px; }
.ta-login-form .btn-ghost { border-radius: 4px !important; border: 1px solid var(--tas-edge) !important; box-shadow: none !important; font-weight: 600 !important; }
/* the animation above the form: smaller on phones, the name and button come first */
@media (max-width: 560px) {
  .ta-login-card { padding: 64px 20px 20px !important; width: min(560px, 94vw) !important; }
  .ta-login-stage.ta-login-narrow .ta-login-anim { width: 104px !important; font-size: 2.4rem !important; }
  .ta-login-form p { font-size: .95rem !important; }
}

/* ---------- inside the exercise: the same buttons and top bar everywhere ---------- */
.mode-toggle, .theme-toggle-btn, #soundToggle.icon-btn, #themeToggle.icon-btn {
  min-height: 40px !important; min-width: 40px; border-radius: 4px !important; padding: 0 12px !important;
  border: 1px solid var(--tas-edge) !important; font-weight: 600 !important; font-size: .86rem !important; box-shadow: none !important;
}
.btn-primary:not(.ta-login-form .btn-primary) { border-radius: 4px !important; font-weight: 700 !important; box-shadow: none !important; }
.btn-primary:not(.ta-login-form .btn-primary):active { box-shadow: inset 0 3px 0 rgba(43,20,35,.35) !important; }
/* the student's name tag: on a phone it covered the top bar — the start and finish cards show the name */
@media (max-width: 640px) { #taStudentBadge { display: none !important; } }

/* ---------- the finish card: one look for every exercise ---------- */
.certificate-card, .certificate-box, #endOverlay .panel-card, .ta-cert-box, .modal-card:not(.ta-login-card) {
  background-color: var(--tas-card) !important; background-image: linear-gradient(var(--tas-card), var(--tas-card)), var(--tas-cloth) !important;
  background-position: 0 44px, top center !important; background-size: 100% 100%, 88px auto !important; background-repeat: no-repeat, repeat-x !important;
  color: var(--tas-ink) !important; border: 1px solid var(--tas-line) !important; border-radius: var(--tas-radius) !important; box-shadow: var(--tas-shadow) !important; padding-top: 68px !important;
}
.cert-title, .certificate-box h1, #endOverlay .panel-card h1, .ta-cert-box h1, .modal-card h1, .modal-card h2 {
  font-family: var(--tas-title) !important; font-weight: 800 !important; color: var(--tas-ink) !important; text-transform: none !important; letter-spacing: 0 !important;
}
.student-name-cert, #certStudentName, #hwcCertName { color: var(--tas-ink) !important; font-family: var(--tas-title) !important; font-weight: 700 !important;
  background: var(--tas-yellow) !important; border: 0 !important; border-radius: 2px; padding: 0 12px; box-shadow: none; display: inline-block; }
.cert-row, #endOverlay .row { border-radius: 4px !important; }
.results-actions button, #endOverlay .btn-ghost, .certificate-card .btn-ghost {
  border-radius: 4px !important; font-weight: 600 !important; min-height: 46px; border: 1px solid var(--tas-edge) !important; box-shadow: none !important; text-shadow: none !important;
}
.results-hint { color: var(--tas-soft) !important; }
@media (max-width: 560px) {
  .certificate-card, .certificate-box, #endOverlay .panel-card, .ta-cert-box { width: min(94vw, 460px) !important; padding: 62px 18px 22px !important; }
}

/* ---------- a Homework / Class set: its own screens in the same look ---------- */
.ta-screen { background: var(--tas-paper) !important; color: var(--tas-ink) !important; }
.ta-screen h1 { color: var(--tas-ink) !important; font-family: var(--tas-title) !important; font-weight: 800 !important; font-size: clamp(1.6rem, 5.6vw, 2.4rem) !important; }
.ta-screen h1 .ta-accent { color: var(--tas-brand) !important; }
.ta-screen p { color: var(--tas-soft) !important; }
.ta-screen .ta-underline { width: 176px !important; height: 22px !important; border-radius: 0 !important; background: var(--tas-cloth) center / 88px auto !important; }
.ta-screen .ta-card { border-radius: var(--tas-radius) !important; box-shadow: none !important; border: 1px solid var(--tas-line) !important; }
.ta-btn { background: var(--tas-brand) !important; color: var(--tas-on) !important; border: 0 !important; border-radius: 4px !important; min-height: 56px; box-shadow: none !important;
  font-family: var(--tas-font) !important; font-weight: 700 !important; text-shadow: none !important; transform: none !important; transition: background-color .14s ease !important; }
.ta-btn:hover { background: var(--tas-brand-2) !important; }
.ta-btn:active { box-shadow: inset 0 3px 0 rgba(43,20,35,.45) !important; }
#hwcNextScreen, #hwcSaving { gap: 12px !important; }
#hwcNextScreen > svg { width: 48px; height: 48px; color: var(--tas-ok); }
#hwcNextScreen .ta-btn, #hwcSaving .ta-btn { width: min(92vw, 380px); }
#hwcBar { background: var(--tas-yellow) !important; color: var(--tas-ink) !important; border-bottom: 0 !important; font-family: var(--tas-font); }
#hwcStageCount { color: var(--tas-ink); }
#hwcReviewBar { background: var(--tas-card) !important; color: var(--tas-ink) !important; border-top: 1px solid var(--tas-line); box-shadow: none !important; }
.hwc-sent-note { color: var(--tas-ok) !important; }
`;
