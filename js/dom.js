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
