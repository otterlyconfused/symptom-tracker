import { el } from './dom.js';

// How the app looks. The choices are kept in localStorage by name, so a shade can be adjusted later.
// The finished style is kept too ("look"), and index.html applies it before anything is drawn.
const DEFAULTS = { size: 'Standard', font: 'Open Sans', thickness: 'Light', background: 'Blue', ink: 'White', texture: 'On' };

const SIZES = { Standard: '', Large: '112.5%', Larger: '125%', Largest: '137.5%' };
const FONTS = {
  'Open Sans': '"Open Sans", system-ui, sans-serif',
  Serif: '"Noto Serif", ui-serif, serif',
  Optima: 'Optima, Candara, sans-serif', // comes with the iPhone
};
const THICKNESSES = { Light: '300', Medium: '500', Bold: '700' };

// The texture shows more on lighter colors, so each one's strength is measured to look like Blue's.
// Lavender's looked too faint that way, so it is stronger, matched to Blue by eye.
const BACKGROUNDS = {
  Blue: { color: '#003158', texture: 0.5 },
  'Dusty Blue': { color: '#3d6b88', texture: 0.27, also: ['Black', 'Navy Blue'] },
  'Lake Blue': { color: '#0076a9', texture: 0.25, also: ['Black', 'Navy Blue'] },
  'Forest Green': { color: '#063618', texture: 0.52 },
  'Sage Green': { color: '#8c9c80', texture: 0.2 },
  Eucalyptus: { color: '#4f7568', texture: 0.26, also: ['Black', 'Navy Blue'] },
  'Rosy Coral': { color: '#b9545a', texture: 0.24, also: ['Black', 'Navy Blue', 'White'] },
  'Dusty Coral': { color: '#b76e65', texture: 0.22, also: ['Black', 'Navy Blue', 'White'] },
  'Deep Coral': { color: '#ae3f3f', texture: 0.27, also: ['Black', 'Navy Blue'] },
  Mulberry: { color: '#874a68', texture: 0.29 },
  Lavender: { color: '#a3a2c8', texture: 0.26 },
  Taupe: { color: '#b5a397', texture: 0.18 },
  Raspberry: { color: '#5c0a30', texture: 0.49 },
  Plum: { color: '#3f123c', texture: 0.62 },
  Red: { color: '#5a0006', texture: 0.51 },
  Teal: { color: '#00546b', texture: 0.34 },
  'Blue-Gray': { color: '#43576b', texture: 0.32 },
};
const INKS = {
  Black: '#000000',
  'Navy Blue': '#0a1a44',
  'Light Blue': '#a9c8e2',
  White: '#ffffff',
  'Light Pink': '#ffe3ea',
  'Light Gray': '#e4e6e8',
};
const CHOICES = { size: SIZES, font: FONTS, thickness: THICKNESSES, background: BACKGROUNDS, ink: INKS, texture: { On: true, Off: false } };

const READABLE = 4.5; // the usual lowest contrast for text

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

// Colors that are too hard to read aren't offered. A few that are a little hard to read were asked for ("also").
function inksFor(background) {
  const { color, also = [] } = BACKGROUNDS[background];
  return Object.keys(INKS).filter((ink) => also.includes(ink) || contrast(INKS[ink], color) >= READABLE);
}

// Fills in anything missing or unknown, so every choice is one that exists.
function clean(saved) {
  const settings = Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => (
    [key, typeof saved?.[key] === 'string' && Object.hasOwn(CHOICES[key], saved[key]) ? saved[key] : value])));
  if (!inksFor(settings.background).includes(settings.ink)) {
    const { color } = BACKGROUNDS[settings.background];
    settings.ink = contrast(INKS.White, color) > contrast(INKS.Black, color) ? 'White' : 'Black';
  }
  return settings;
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

let settings = clean(read('settings'));

// Optima has no medium, so a hairline around the letters thickens it.
const hairline = (font, thickness) => (font === 'Optima' && thickness === 'Medium' ? '0.4px currentcolor' : '0');

function apply() {
  const root = document.documentElement;
  const { style } = root;
  style.cssText = ''; // back to the colors in css/tailwind.css, which are the ones for white on blue
  const { color, texture } = BACKGROUNDS[settings.background];
  const ink = INKS[settings.ink];
  if (settings.size !== DEFAULTS.size) style.fontSize = SIZES[settings.size];
  if (settings.font !== DEFAULTS.font) style.setProperty('--font-sans', FONTS[settings.font]);
  if (settings.thickness !== DEFAULTS.thickness) style.fontWeight = THICKNESSES[settings.thickness];
  if (hairline(settings.font, settings.thickness) !== '0') style.webkitTextStroke = hairline(settings.font, settings.thickness);
  if (settings.background !== DEFAULTS.background || settings.ink !== DEFAULTS.ink) {
    const paint = getComputedStyle(root).getPropertyValue('--paint');
    const strength = contrast(ink, color);
    const blend = (percent) => `color-mix(in srgb, ${ink} ${percent}%, ${color})`;
    const danger = ['#ffb8b8', '#7a0000'].find((red) => contrast(red, color) >= READABLE);
    style.setProperty('--color-surface', color);
    style.setProperty('--color-ink', ink);
    style.setProperty('--color-muted', blend(strength < READABLE ? 100 : strength < 9 ? 88 : 78));
    style.setProperty('--color-panel', blend(10));
    style.setProperty('--color-line', blend(30));
    style.setProperty('--color-danger', danger ?? ink);
    style.setProperty('--paint', paint
      .replace(/lighting-color='%23\w+'/, `lighting-color='%23${color.slice(1)}'`)
      .replace(/surfaceScale='[\d.]+'/, `surfaceScale='${texture}'`));
    if (luminance(ink) < luminance(color)) style.colorScheme = 'light';
  }
  if (settings.texture === 'Off') style.setProperty('--paint', 'none');
  document.querySelector('meta[name="theme-color"]').content = color;
}

function store() {
  try {
    localStorage.setItem('settings', JSON.stringify(settings));
    localStorage.setItem('look', document.documentElement.style.cssText);
  } catch (error) {
    console.error(error); // the choice still works until the app is closed
  }
}

function choose(key, value) {
  settings = clean({ ...settings, [key]: value });
  apply();
  store();
  mark();
}

// For backups. A look already chosen on this phone is never replaced.
export const currentSettings = () => ({ ...settings });
export function restoreSettings(saved) {
  if (!saved || typeof saved !== 'object' || read('settings')) return;
  settings = clean(saved);
  apply();
  store();
}

const buttons = []; // every choice on the page, as { key, value, button }

function option(key, value, look = '') {
  const button = el('button', {
    type: 'button',
    class: 'min-h-12 text-lg text-muted decoration-1 underline-offset-4 active:opacity-50 aria-pressed:text-ink aria-pressed:underline',
    style: look,
    on: { click: () => choose(key, value) },
  }, value);
  buttons.push({ key, value, button });
  return button;
}

function colorOption(key, value, color) {
  const button = el('button', {
    type: 'button',
    class: 'group flex min-h-12 w-full items-center gap-3.5 text-left text-lg text-muted active:opacity-50 aria-pressed:text-ink',
    on: { click: () => choose(key, value) },
  },
  el('span', { class: 'size-6 shrink-0 rounded-[3px] border border-muted', style: `background: ${color}`, 'aria-hidden': 'true' }),
  el('span', { class: 'decoration-1 underline-offset-4 group-aria-pressed:underline' }, value));
  buttons.push({ key, value, button });
  return button;
}

// Shows which choices are on, and only the text colors that suit the background.
function mark() {
  const inks = inksFor(settings.background);
  for (const { key, value, button } of buttons) {
    button.setAttribute('aria-pressed', String(settings[key] === value));
    if (key === 'ink') button.hidden = !inks.includes(value);
    // Each thickness is shown in the chosen font.
    if (key === 'thickness') button.style.webkitTextStroke = hairline(settings.font, value);
    if (key === 'font') button.style.webkitTextStroke = hairline(value, settings.thickness);
  }
}

const backgroundToggle = document.getElementById('background-toggle');
const backgroundList = document.getElementById('background-list');

function openBackgrounds(isOpen) {
  backgroundToggle.setAttribute('aria-expanded', String(isOpen));
  backgroundList.hidden = !isOpen;
}
backgroundToggle.addEventListener('click', () => openBackgrounds(backgroundList.hidden));

const fill = (id, nodes) => document.getElementById(id).replaceChildren(...nodes);
fill('size-options', Object.keys(SIZES).map((name) => option('size', name)));
fill('font-options', Object.entries(FONTS).map(([name, family]) => option('font', name, `font-family: ${family}`)));
fill('thickness-options', Object.entries(THICKNESSES).map(([name, weight]) => option('thickness', name, `font-weight: ${weight}`)));
fill('background-list', Object.entries(BACKGROUNDS).map(([name, { color }]) => colorOption('background', name, color)));
fill('ink-list', Object.entries(INKS).map(([name, color]) => colorOption('ink', name, color)));
fill('texture-options', ['On', 'Off'].map((name) => option('texture', name)));

export function showSettings() {
  mark();
}

// The list of backgrounds is long, so it starts closed every time the page is opened.
addEventListener('hashchange', () => openBackgrounds(false));

apply();
if (read('settings')) store(); // in case an update to the app changed a shade
