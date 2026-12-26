import { el } from './dom.js';
import { dateValue } from './when.js';

// A small sea otter that pops up in the bottom right corner of the home page the first time the
// app is opened each day. He waves both paws twice, then stays still until the page is left.
// images/otter.webp is a grid of 4 by 4 pictures: 15 steps of the wave, from paws in to paws out,
// and then his head. His body and arms are one piece in each step, so nothing comes apart.
const COLUMNS = 4, STEPS = 15, HEAD = 15;
const RISE = 700, WAVE = 750, START = RISE + 200, END = START + WAVE * 2; // ms

const home = document.querySelector('[data-page="home"]');
let otter = null;
let day = ''; // the day he is showing for

const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => t * t * (3 - 2 * t);

function draw(canvas, image, time) {
  const pen = canvas.getContext('2d');
  const { width, height } = canvas;
  const swing = Math.sin(clamp((time - START) / (END - START)) * Math.PI * 4); // -1 is in, 1 is out
  const top = Math.round((1 - ease(clamp(time / RISE))) * height);
  pen.clearRect(0, 0, width, height);
  for (const picture of [Math.round((swing + 1) / 2 * (STEPS - 1)), HEAD]) {
    const x = (picture % COLUMNS) * width, y = Math.floor(picture / COLUMNS) * height;
    pen.drawImage(image, x, y, width, height, 0, top, width, height);
  }
}

function hide() {
  otter?.remove();
  otter = null;
  home.classList.remove('pb-26');
}

export async function showOtter() {
  const today = dateValue(new Date());
  if (home.hidden || day === today || localStorage.getItem('otter-day') === today) return;
  day = today;
  hide();
  const image = new Image();
  image.src = 'images/otter.webp';
  try {
    await image.decode();
  } catch (error) {
    console.error(error); // the page is fine without him
    day = '';
    return;
  }
  if (home.hidden) {
    day = '';
    return;
  }
  const canvas = el('canvas', {
    width: image.width / COLUMNS,
    height: image.height / COLUMNS,
    role: 'img',
    'aria-label': 'A sea otter waving',
    class: 'pointer-events-none absolute right-1.5 bottom-0 h-[104px]',
  });
  otter = canvas;
  // He sits at the end of the page, with space kept for him, so he never covers a long list.
  home.classList.add('pb-26');
  home.append(canvas);
  // He waits to be seen before he waves.
  const observer = new IntersectionObserver((changes) => {
    if (!changes.some((change) => change.isIntersecting)) return;
    observer.disconnect();
    localStorage.setItem('otter-day', today);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(canvas, image, END);
      return;
    }
    const from = performance.now();
    const step = (now) => {
      const time = Math.max(0, now - from);
      draw(canvas, image, time);
      if (time < END && canvas.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.6 });
  observer.observe(canvas);
}

addEventListener('hashchange', () => {
  hide();
  // Left before he was seen: he can still come later today.
  day = '';
});
