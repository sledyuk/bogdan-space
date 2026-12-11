// Projects folder: each sheet pins once its bottom reaches the bottom of the screen
// (or near the top if it is shorter than the screen) and the next sheet slides over it.
// The covered sheet recedes a little and darkens, so you can see what moved.
const folder = document.querySelector<HTMLElement>('.folder');
const folds = folder ? Array.from(folder.querySelectorAll<HTMLElement>('[data-fold]')) : [];

if (folder && folds.length > 1 && CSS.supports('position', 'sticky')) {
  const TOP = 12;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let vh = 0;
  let heights: number[] = [];
  let sticks: number[] = [];
  let tops: number[] = []; // natural positions inside the folder, as if nothing were pinned
  let end = 0; // bottom of the folder, from its top
  let pad = 0;
  // The folder's own top on the page; read fresh, since anything above it can change height.
  const origin = () => folder.getBoundingClientRect().top + window.scrollY + pad;
  const last: number[] = folds.map(() => -1);

  const measure = () => {
    vh = window.innerHeight;
    const gap = parseFloat(getComputedStyle(folder).rowGap) || 0;
    heights = folds.map((f) => f.offsetHeight);
    sticks = heights.map((h) => Math.min(TOP, vh - h));
    pad = parseFloat(getComputedStyle(folder).paddingTop) || 0;
    let y = 0;
    tops = heights.map((h) => {
      const t = y;
      y += h + gap;
      return t;
    });
    end = y - gap;
    folds.forEach((f, i) => f.style.setProperty('--stick', `${sticks[i]}px`));
    last.fill(-1);
    update();
  };

  // Where a fold's untransformed top sits on screen right now.
  const screenTop = (i: number, y0: number) =>
    Math.min(Math.max(sticks[i], tops[i] + y0), end + y0 - heights[i]);

  const update = () => {
    const y0 = origin() - window.scrollY; // folder top on screen
    for (let i = 0; i < folds.length - 1; i++) {
      const top = screenTop(i, y0);
      const visTop = Math.max(top, 0);
      const visBot = Math.min(top + heights[i], vh);
      const nextTop = screenTop(i + 1, y0);
      const span = visBot - visTop;
      const p = span > 0 ? Math.min(Math.max((visBot - nextTop) / span, 0), 1) : 0;
      const q = Math.round(p * 1000) / 1000;
      if (q === last[i]) continue;
      last[i] = q;
      const f = folds[i];
      f.style.setProperty('--shade', (q * 0.42).toFixed(3));
      if (reduce.matches || q === 0) {
        f.style.transform = '';
      } else {
        f.style.setProperty('--oy', `${(visTop + visBot) / 2 - top}px`);
        f.style.transform = `scale(${(1 - q * 0.05).toFixed(4)})`;
      }
    }
  };

  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  };

  // Links to a pinned sheet: the browser would scroll to where the sheet is pinned,
  // not where it lives on the page, so scroll to its real position instead.
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = a.getAttribute('href')!.slice(1);
    const target = id ? document.getElementById(id) : null;
    const fold = target?.closest<HTMLElement>('[data-fold]');
    if (!target || !fold) return;
    const i = folds.indexOf(fold);
    if (i < 0) return;
    e.preventDefault();
    window.scrollTo({ top: Math.max(origin() + tops[i] - TOP, 0), behavior: reduce.matches ? 'auto' : 'smooth' });
    history.pushState(null, '', `#${id}`);
  });

  measure();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', measure);
  reduce.addEventListener('change', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(folder);
}
