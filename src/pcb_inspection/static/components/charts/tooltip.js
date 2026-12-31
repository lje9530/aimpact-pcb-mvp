/** Shared hover/focus tooltip for marks carrying data-tip-title / data-tip-value (donut slices). Text only, via textContent. */
export function bindMarkTooltip(root) {
  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip chart-tooltip--floating';
  tooltip.hidden = true;
  document.body.append(tooltip);
  const show = (mark, clientX, clientY) => {
    const value = document.createElement('b');
    value.textContent = mark.dataset.tipValue;
    const title = document.createElement('span');
    title.textContent = mark.dataset.tipTitle;
    tooltip.replaceChildren(value, title);
    tooltip.hidden = false;
    tooltip.style.left = `${Math.min(clientX + 14, window.innerWidth - tooltip.offsetWidth - 8)}px`;
    tooltip.style.top = `${clientY + 14}px`;
  };
  root.addEventListener('pointermove', event => {
    const mark = event.target.closest?.('[data-tip-title]');
    if (mark) show(mark, event.clientX, event.clientY); else tooltip.hidden = true;
  });
  root.addEventListener('pointerleave', () => { tooltip.hidden = true; });
  root.addEventListener('focusin', event => {
    const mark = event.target.closest?.('[data-tip-title]');
    if (!mark) return;
    const box = mark.getBoundingClientRect();
    show(mark, box.left + box.width / 2, box.top + box.height / 2);
  });
  root.addEventListener('focusout', () => { tooltip.hidden = true; });
}
