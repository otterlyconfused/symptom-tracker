import { drawMessage, messageFor } from './welcome.js';

async function showWelcome() {
  await document.fonts.load('200px "Great Vibes"').catch(() => {});
  drawMessage(document.getElementById('welcome'), messageFor(new Date()));
}
showWelcome();
// The app can stay open overnight, so check the day again when it comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) showWelcome();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => {
    console.error('Offline support could not start:', error);
  });
}
