/** Return the theme currently painted by the browser. */
function resolvedTheme() {
  const explicitTheme = document.documentElement.dataset.theme;
  if (explicitTheme === 'light' || explicitTheme === 'dark') return explicitTheme;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Keep the switch position and its accessible state in agreement. */
function updateThemeToggle() {
  const toggle = document.querySelector('.theme-toggle');
  if (toggle) toggle.setAttribute('aria-checked', String(resolvedTheme() === 'dark'));
}

/** Save the selected contact, even if browser settings prevent persistence. */
function selectTheme(theme) {
  document.documentElement.dataset.theme = theme;
  updateThemeToggle();
  try {
    localStorage.setItem('laboratory-theme', theme);
  } catch {
    // The switch still works for this page when storage is unavailable.
  }
}

/** Use native button activation and let a deliberate horizontal drag throw the blade. */
function initializeThemeToggle() {
  const toggle = document.querySelector('.theme-toggle');
  if (!toggle) return;

  let drag;
  let ignorePointerClick = false;

  toggle.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    ignorePointerClick = false;
    drag = { id: event.pointerId, from: event.clientX, moved: false };
    toggle.setPointerCapture(event.pointerId);
  });

  toggle.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const distance = event.clientX - drag.from;
    if (Math.abs(distance) < 7 && !drag.moved) return;
    drag.moved = true;
    const startAngle = resolvedTheme() === 'dark' ? 67 : -67;
    const angle = Math.max(-67, Math.min(67, startAngle + distance * 5));
    toggle.dataset.dragging = '';
    toggle.style.setProperty('--drag-angle', `${angle}deg`);
  });

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved && event.type === 'pointerup') {
      ignorePointerClick = true;
      const distance = event.clientX - drag.from;
      if (Math.abs(distance) >= 14) selectTheme(distance > 0 ? 'dark' : 'light');
    }
    drag = undefined;
    delete toggle.dataset.dragging;
    toggle.style.removeProperty('--drag-angle');
  }

  toggle.addEventListener('pointerup', finishDrag);
  toggle.addEventListener('pointercancel', finishDrag);
  toggle.addEventListener('lostpointercapture', finishDrag);
  toggle.addEventListener('click', (event) => {
    if (ignorePointerClick && event.detail !== 0) {
      ignorePointerClick = false;
      return;
    }
    selectTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', updateThemeToggle);
  updateThemeToggle();
}

/** Set shared shell behaviour after the document exists. */
function initializeShell() {
  initializeThemeToggle();
  const year = document.getElementById('currentYear');
  if (year) year.textContent = new Date().getFullYear();
}

document.addEventListener('DOMContentLoaded', initializeShell);
