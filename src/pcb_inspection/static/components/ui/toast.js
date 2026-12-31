/**
 * Toast — one live-region message at a time, auto-hidden after 4 s.
 *
 * tone  'default' | 'danger'
 * Mount Toast() once, then call showToast(message, {tone}).
 */
export function Toast({id = 'toast'} = {}) {
  return `<div class="ui-toast" id="${id}" role="status" aria-live="polite" hidden></div>`;
}

let timer;
export function showToast(message, {tone = 'default', id = 'toast'} = {}) {
  const element = document.getElementById(id);
  if (!element) return;
  clearTimeout(timer);
  element.textContent = message;
  element.className = `ui-toast ui-toast--${tone}`;
  element.hidden = false;
  timer = setTimeout(() => { element.hidden = true; }, 4000);
}
