import { showActive } from './active.js';
import { showCorrelations } from './correlations.js';
import { showData } from './data.js';
import { slideShut } from './dom.js';
import { showHistory } from './history.js';
import { showNewNote, showPastEntries } from './journal.js';
import { showLog } from './log.js';
import { showOtter } from './otter.js';
import { showSettings } from './settings.js';
import './tables.js';
import { drawMessage, messageFor } from './welcome.js';

// Each page is a <section data-page> in index.html, opened by its #name.
const PAGES = {
  home: async () => {
    await Promise.all([
      drawMessage(document.getElementById('welcome'), messageFor(new Date())),
      showActive(),
    ]);
    await showOtter();
  },
  log: showLog,
  history: showHistory,
  'my-data': null,
  correlations: showCorrelations,
  journal: null,
  'new-note': showNewNote,
  'past-entries': showPastEntries,
  graphs: null,
  tables: null,
  data: showData,
  settings: showSettings,
};

// Pages that are opened from another page go back to it. The rest go back home.
const OPENED_FROM = {
  'new-note': 'journal',
  'past-entries': 'journal',
  correlations: 'my-data',
  graphs: 'my-data',
  tables: 'my-data',
  data: 'my-data',
};

function currentPage() {
  const name = location.hash.slice(1);
  return Object.hasOwn(PAGES, name) ? name : 'home';
}

// On the home page the menu is a list that drops down under the affirmation. Other pages have the
// button in the corner, and the menu slides in from the side.
const menu = document.getElementById('menu');
const menuButton = document.getElementById('menu-open');
const homeMenu = document.getElementById('home-menu');
document.getElementById('home-links').append(menu.querySelector('nav ul').cloneNode(true));

function openHomeMenu(isOpen) {
  homeMenu.setAttribute('aria-expanded', String(isOpen));
}

function showPage() {
  const name = currentPage();
  for (const dialog of document.querySelectorAll('dialog[open]')) {
    if (dialog.id === 'menu' || dialog.id === 'entry-sheet') slideShut(dialog);
    else dialog.close();
  }
  for (const section of document.querySelectorAll('[data-page]')) section.hidden = section.dataset.page !== name;
  const back = document.getElementById('back');
  back.hidden = name === 'home';
  menuButton.hidden = name === 'home';
  openHomeMenu(false);
  back.href = `#${OPENED_FROM[name] ?? ''}`;
  scrollTo(0, 0);
  refresh();
}

async function refresh() {
  try {
    await PAGES[currentPage()]?.();
  } catch (error) {
    console.error(error);
    alert('Your entries couldn’t be opened. Close the app fully and open it again.');
  }
}

addEventListener('hashchange', showPage);
showPage();

// The app can stay open overnight, so check the day again when it comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});

homeMenu.addEventListener('click', () => openHomeMenu(homeMenu.getAttribute('aria-expanded') === 'false'));
menuButton.addEventListener('click', () => menu.showModal());
menu.addEventListener('click', (event) => {
  // The dialog itself is only hit when the tap lands outside the panel.
  if (event.target === menu || event.target.closest('a, button')) slideShut(menu);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => {
    console.error('Offline support could not start:', error);
  });
}
