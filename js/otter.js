import { el } from './dom.js';
import { dateValue } from './when.js';

// A small sea otter that pops up in the bottom right corner of the home page the first time the
// app is opened each day. He waves both paws twice, then stays still until the page is left.
// images/otter.webp holds his body, right arm and head, side by side, as squares of the same size.
const UNITS = 200; // the size of each square, in the units used below
const WIDTH = 236, LEFT = 22; // with room at the sides for the wave
const MIDDLE = 96;
const SHOULDER = [134, 156];
const RISE = 700, WAVE = 750, START = RISE + 200, END = START + WAVE * 2; // ms

const home = document.querySelector('[data-page="home"]');
let otter = null;
let day = ''; // the day he is showing for

const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => t * t * (3 - 2 * t);

function draw(canvas, image, time) {
  const pen = canvas.getContext('2d');
  const swing = Math.sin(clamp((time - START) / (END - START)) * Math.PI * 4);
  const part = (index) => pen.drawImage(image, index * image.height, 0, image.height, image.height, 0, 0, UNITS, UNITS);
  const arm = () => {
    pen.save();
    pen.translate(...SHOULDER);
    pen.rotate(0.3 + swing * 0.22);
    pen.translate(-SHOULDER[0], -SHOULDER[1]);
    part(1);
    pen.restore();
  };
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = 'high';
  pen.scale(canvas.height / UNITS, canvas.height / UNITS);
  pen.translate(LEFT, (1 - ease(clamp(time / RISE))) * UNITS);
  // His arms go in first, so the fur on his shoulders covers where they join.
  arm();
  // The other arm is its mirror image.
  pen.save();
  pen.translate(MIDDLE * 2, 0);
  pen.scale(-1, 1);
  arm();
  pen.restore();
  part(0);
  part(2);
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
    width: Math.round(image.height * WIDTH / UNITS),
    height: image.height,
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
