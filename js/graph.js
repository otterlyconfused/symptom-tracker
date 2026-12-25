import { el } from './dom.js';
import { findRating } from './ratings.js';
import { minuteOf, monthDay, placeAt, timeName } from './when.js';

// The graph of one entry's ratings, where they can be changed. Dragging a dot changes it, and
// double-tapping one deletes it. Tapping the line adds a dot there, or tapping anywhere if there
// is only one dot. Nothing is saved from here.
//
// points: [{ rating, date, time, utcOffset }], in order of time. The array is changed in place.
// getEnd: the minute the line ends, or undefined if that isn't known. isNow: still active.

const WIDTH = 353;
const HEIGHT = 200;
const LEFT = 76; // room for the words at the side
const PAD = 14;
const STEP = 5; // minutes
const REACH = 24; // how close to the line or a dot a tap has to be
const DOUBLE_TAP = 400; // milliseconds
const LINK = 'min-h-12 min-w-11 text-lg text-left underline decoration-1 underline-offset-4 active:opacity-50';

function svg(tag, attributes = {}, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.textContent = text;
  return node;
}

const yOf = (rating) => HEIGHT * (1 - (rating - 0.5) / 10);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const roundTo = (value) => Math.round(value / STEP) * STEP;

export function ratingGraph(points, { getEnd, isNow }) {
  let selected;
  let dots = []; // the drawn parts of each point

  const line = svg('path', { class: 'fill-none stroke-ink stroke-2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  const ring = svg('circle', { r: 13, class: 'fill-none stroke-ink' });
  const layer = svg('g');
  const from = svg('text', { x: LEFT, y: HEIGHT + 20, class: 'fill-muted text-[13px]' });
  const to = svg('text', { x: WIDTH, y: HEIGHT + 20, 'text-anchor': 'end', class: 'fill-muted text-[13px]' });
  const graph = svg('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT + 26}`, class: 'mt-2 block w-full overflow-visible select-none' });
  graph.append(
    ...[10.5, 6.5, 4.5].map((rating) => svg('path', { d: `M0 ${yOf(rating)}H${WIDTH}`, class: 'stroke-line' })),
    svg('path', { d: `M0 ${HEIGHT}H${WIDTH}`, class: 'stroke-muted' }),
    ...[['Severe', 8.5], ['Moderate', 5.5], ['Mild', 2.5]].map(([word, rating]) => (
      svg('text', { x: 0, y: yOf(rating) + 4.5, class: 'fill-muted text-[13px]' }, word))),
    from, to, line, ring, layer,
  );
  const panel = el('div', { class: 'mt-2 min-h-32' });

  const first = () => minuteOf(points[0]);
  const lastDot = () => minuteOf(points.at(-1));
  // Where the line ends, and the right edge of the graph. Without an end, there is room to add dots.
  const last = () => Math.max(getEnd() ?? -Infinity, lastDot());
  const edge = () => (getEnd() === undefined ? Math.max(lastDot(), first() + 120) : last());
  const span = () => Math.max(edge() - first(), 30);
  const xOf = (minute) => LEFT + PAD + ((minute - first()) / span()) * (WIDTH - LEFT - 2 * PAD);
  const spotOf = ({ clientX, clientY }) => {
    const box = graph.getBoundingClientRect();
    const x = ((clientX - box.left) * WIDTH) / box.width;
    const y = ((clientY - box.top) * WIDTH) / box.width;
    return {
      x,
      y,
      minute: roundTo(first() + ((x - LEFT - PAD) / (WIDTH - LEFT - 2 * PAD)) * span()),
      rating: clamp(Math.round((1 - y / HEIGHT) * 10 + 0.5), 1, 10),
    };
  };

  // Moves what is drawn. Nothing is replaced, because iOS loses a touch if its target goes away.
  function draw() {
    if (dots.length !== points.length) {
      dots = points.map(() => ({
        dot: svg('circle', { r: 7, class: 'fill-ink' }),
        // Larger than the dot, so it is easy to touch. The page doesn't scroll from here.
        target: svg('circle', { r: REACH, class: 'touch-none fill-transparent', role: 'button' }),
      }));
      layer.replaceChildren(...dots.map(({ dot }) => dot), ...dots.map(({ target }) => target));
    }
    const at = (point) => ({ cx: xOf(minuteOf(point)), cy: yOf(point.rating) });
    points.forEach((point, i) => {
      for (const part of Object.values(dots[i])) {
        for (const [name, value] of Object.entries(at(point))) part.setAttribute(name, value);
      }
      dots[i].target.setAttribute('aria-label', `${point.rating} at ${timeName(point.time)}`);
    });
    line.setAttribute('d', `M${points.map((point) => `${at(point).cx} ${at(point).cy}`).join('L')}H${xOf(last())}`);
    ring.setAttribute('visibility', selected ? 'visible' : 'hidden');
    if (selected) for (const [name, value] of Object.entries(at(selected))) ring.setAttribute(name, value);
    const ending = placeAt(edge(), points.at(-1));
    const label = ({ date, time }) => `${points[0].date === ending.date ? '' : `${monthDay(date)}, `}${timeName(time)}`;
    from.textContent = label(points[0]);
    to.textContent = isNow ? 'Now' : label(ending);
    drawPanel();
  }

  const link = (text, click, more = '') => el('button', { type: 'button', class: `${LINK} ${more}`, on: { click } }, text);

  function drawPanel() {
    if (!selected) {
      panel.replaceChildren(el('p', { class: 'text-base text-muted' }, points.length > 1
        ? 'Tap the line to add a dot. Drag a dot to change it. Double-tap a dot to delete it.'
        : 'Tap the graph to add a dot. Drag a dot to change it.'));
      return;
    }
    const change = (by) => () => {
      selected.rating = clamp(selected.rating + by, 1, 10);
      draw();
    };
    const { group, can } = findRating(selected.rating);
    const day = points[0].date === placeAt(edge(), points.at(-1)).date ? '' : `${monthDay(selected.date)}, `;
    panel.replaceChildren(...[
      el('p', { class: 'text-xl', role: 'status' }, `${selected.rating} · ${group}, ${day}${timeName(selected.time)}`),
      el('p', { class: 'text-base text-muted' }, can),
      el('div', { class: 'flex gap-6' },
        link('Lower', change(-1)),
        link('Higher', change(1)),
        selected === points[0] ? null : link('Delete Dot', () => removeDot(selected), 'ml-auto')),
      selected === points[0] ? null : el('p', { class: 'text-base text-muted' }, 'Double-tap a dot to delete it.'),
    ].filter(Boolean));
  }

  // The first dot is when it started, so it stays.
  function removeDot(point) {
    if (point === points[0]) return;
    points.splice(points.indexOf(point), 1);
    selected = undefined;
    draw();
  }

  function add(minute, rating) {
    const place = clamp(minute, first(), edge());
    const after = points.findLastIndex((point) => minuteOf(point) <= place);
    selected = { rating, ...placeAt(place, points[after]) };
    points.splice(after + 1, 0, selected);
    draw();
  }

  // The rating where the line was tapped, or undefined if the tap missed it.
  function ratingOnLine({ x, y }) {
    const corners = [...points.map((point) => [xOf(minuteOf(point)), yOf(point.rating)]), [xOf(last()), yOf(points.at(-1).rating)]];
    for (let i = 1; i < corners.length; i += 1) {
      const [[x1, y1], [x2, y2]] = [corners[i - 1], corners[i]];
      const length = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      const along = length ? clamp(((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / length, 0, 1) : 0;
      if (Math.hypot(x1 + along * (x2 - x1) - x, y1 + along * (y2 - y1) - y) <= REACH) {
        return clamp(Math.round((1 - (y1 + along * (y2 - y1)) / HEIGHT) * 10 + 0.5), 1, 10);
      }
    }
    return undefined;
  }

  // The dot being touched, or the closest one if several overlap.
  const touched = (event) => {
    if (!dots.some(({ target }) => target === event.target)) return undefined;
    const { x, y } = spotOf(event);
    const distance = (point) => Math.hypot(xOf(minuteOf(point)) - x, yOf(point.rating) - y);
    return points.reduce((best, point) => (distance(point) < distance(best) ? point : best));
  };

  let dragging;
  let lastTap = {}; // the dot last tapped, and when
  let ignoreClick = false; // the click that follows touching a dot
  graph.addEventListener('pointerdown', (event) => {
    const point = event.isPrimary ? touched(event) : undefined;
    ignoreClick = Boolean(point);
    if (!point) return;
    event.preventDefault();
    selected = point;
    dragging = { x: event.clientX, y: event.clientY, moved: false };
    graph.setPointerCapture(event.pointerId);
    draw();
  });
  graph.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    // A tap that wobbles a little isn't a drag.
    dragging.moved ||= Math.hypot(event.clientX - dragging.x, event.clientY - dragging.y) > 6;
    if (!dragging.moved) return;
    const { minute, rating } = spotOf(event);
    selected.rating = rating;
    const i = points.indexOf(selected);
    if (i > 0) {
      const low = minuteOf(points[i - 1]);
      const high = points[i + 1] ? minuteOf(points[i + 1]) : edge();
      Object.assign(selected, placeAt(clamp(minute, low, high), selected));
    }
    draw();
  });
  graph.addEventListener('pointerup', (event) => {
    if (!dragging) return;
    const wasTap = !dragging.moved;
    dragging = undefined;
    if (wasTap && lastTap.point === selected && event.timeStamp - lastTap.time < DOUBLE_TAP) {
      lastTap = {};
      removeDot(selected);
    } else lastTap = wasTap ? { point: selected, time: event.timeStamp } : {};
  });
  graph.addEventListener('pointercancel', () => { dragging = undefined; });

  graph.addEventListener('click', (event) => {
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    const point = touched(event); // VoiceOver taps a dot without touching it first
    if (point) {
      selected = point;
      draw();
      return;
    }
    const spot = spotOf(event);
    const isInside = spot.x >= LEFT && spot.y >= 0 && spot.y <= HEIGHT;
    const rating = points.length > 1 ? ratingOnLine(spot) : isInside ? spot.rating : undefined;
    if (rating !== undefined) add(spot.minute, rating);
    else if (selected) {
      selected = undefined;
      draw();
    }
  });

  draw();
  return { node: el('div', {}, graph, panel), draw };
}
