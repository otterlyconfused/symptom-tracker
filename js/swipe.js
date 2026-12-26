import { slideShut } from './dom.js';

// Lets a sheet at the bottom of the screen be swiped down to close it. The swipe has to
// start at the top of the sheet, where its title is, and the sheet follows the finger.
// Anywhere else, swiping only scrolls.
const TOP = 88; // pixels
const FAR = 110; // pixels
const FAST = 0.6; // pixels per millisecond

export function closeOnSwipeDown(sheet) {
  let start;
  let distance = 0;

  const settle = () => {
    sheet.style.transition = '';
    sheet.style.translate = '';
    start = undefined;
    distance = 0;
  };

  sheet.addEventListener('touchstart', (event) => {
    start = undefined;
    if (event.touches.length > 1) return;
    const [{ clientX, clientY }] = event.touches;
    if (clientY - sheet.getBoundingClientRect().top > TOP) return;
    distance = 0;
    start = { x: clientX, y: clientY, at: event.timeStamp, dragging: false };
  }, { passive: true });

  sheet.addEventListener('touchmove', (event) => {
    if (!start) return;
    const [{ clientX, clientY }] = event.touches;
    const down = clientY - start.y;
    if (!start.dragging) {
      if (down === 0 && clientX === start.x) return;
      if (down <= Math.abs(clientX - start.x)) {
        start = undefined; // sideways or up, so it isn't a swipe to close
        return;
      }
      start.dragging = true;
    }
    distance = Math.max(0, down);
    if (event.cancelable) event.preventDefault(); // moves the sheet instead of scrolling it
    sheet.style.transition = 'none';
    sheet.style.translate = `0 ${distance}px`;
  }, { passive: false });

  sheet.addEventListener('touchend', (event) => {
    if (!start?.dragging) return;
    const speed = distance / Math.max(1, event.timeStamp - start.at);
    const isClosing = distance > FAR || (distance > 40 && speed > FAST);
    if (isClosing) slideShut(sheet); // starts from where the finger left it
    settle();
  });

  sheet.addEventListener('touchcancel', settle);
}
