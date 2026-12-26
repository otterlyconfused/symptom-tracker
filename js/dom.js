// Creates an element. Text always goes in as text, never as HTML.
export function el(tag, { class: className, on = {}, ...attributes } = {}, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  for (const [name, value] of Object.entries(attributes)) {
    if (value === true) node.setAttribute(name, '');
    else if (value !== false && value != null) node.setAttribute(name, value);
  }
  for (const [event, handler] of Object.entries(on)) node.addEventListener(event, handler);
  node.append(...children.filter((child) => child != null));
  return node;
}

let hideToast;
export function toast(message) {
  const box = document.getElementById('toast');
  box.textContent = message;
  box.dataset.shown = '';
  clearTimeout(hideToast);
  hideToast = setTimeout(() => delete box.dataset.shown, 2500);
}

// Slides the menu or the log sheet away, then closes it. Safari hides a dialog the moment it
// closes, so the slide has to come first. Opening is in css/tailwind.css (slide-from-…).
const SLIDE = 250; // ms
export async function slideShut(dialog) {
  if (!dialog.open || dialog.inert) return;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    dialog.inert = true; // so a second tap can't save twice
    const away = dialog.id === 'menu' ? '100% 0' : '0 100%';
    const timing = { duration: SLIDE, easing: 'ease-in', fill: 'forwards' };
    const moves = [
      dialog.animate([{ translate: getComputedStyle(dialog).translate }, { translate: away }], timing),
      dialog.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, pseudoElement: '::backdrop' }),
    ];
    // A timer, because an animation may never finish if the app is put away meanwhile.
    await new Promise((resolve) => setTimeout(resolve, SLIDE));
    dialog.close();
    for (const move of moves) move.cancel();
    dialog.inert = false;
    return;
  }
  dialog.close();
}

// The arrow on anything that opens a list. It flips when the button around it (a "group") is open.
export const arrow = () => el('span', {
  class: 'size-2.5 shrink-0 -translate-y-0.5 rotate-45 border-r-2 border-b-2 border-muted transition-transform group-aria-expanded:translate-y-0.5 group-aria-expanded:-rotate-135',
  'aria-hidden': 'true',
});
