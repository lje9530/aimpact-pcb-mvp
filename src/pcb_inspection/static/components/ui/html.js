// String helpers shared by every component. Components return HTML strings;
// text props are escaped here, props named `html`/`body`/`actions` are trusted markup.

export const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));

export const cx = (...names) => names.filter(Boolean).join(' ');

export function attrs(map = {}) {
  return Object.entries(map).map(([key, value]) => {
    if (value === false || value === null || value === undefined) return '';
    if (value === true) return ` ${key}`;
    return ` ${key}="${escape(value)}"`;
  }).join('');
}
