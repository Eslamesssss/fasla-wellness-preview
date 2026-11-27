// FASLA homepage motion: scroll-bound portal (reversible), fold drift (reversible),
// one-time entry reveals, and the programs rail. The comma mark lives in site.js.
(() => {
  const root = document.documentElement;
  const motion = root.classList.contains('motion');
  const rtl = root.dir === 'rtl';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // Header height drives the sticky stage offset.
  const bar = document.querySelector('.bar');
  const setBar = () => bar && root.style.setProperty('--bar-h', bar.offsetHeight + 'px');
  setBar();
  addEventListener('resize', setBar);

  // ---------- Scroll-bound portal and fold ----------
  const portal = document.querySelector('.portal');
  const fold = document.querySelector('.fold');
  if (motion && portal) {
    const ease = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    let queued = false;
    const update = () => {
      queued = false;
      const r = portal.getBoundingClientRect();
      const travel = portal.offsetHeight - (innerHeight - bar.offsetHeight);
      const p = clamp((bar.offsetHeight - r.top) / Math.max(1, travel));
      // Timeline: assemble at a calm pace (0 → .55), open the panels (.12 → .65),
      // bring in the copy (.62 → .8), then hold everything still until 1
      // so the finished logo is seen in full before the page moves on.
      portal.style.setProperty('--p', p.toFixed(4));
      portal.style.setProperty('--a', ease(clamp(p / .55)).toFixed(4));
      portal.style.setProperty('--open', ease(clamp((p - .12) / .53)).toFixed(4));
      portal.style.setProperty('--c', clamp((p - .62) / .18).toFixed(4));
      if (fold) {
        const fr = fold.getBoundingClientRect();
        const f = clamp((innerHeight - fr.top) / (innerHeight + fr.height));
        fold.style.setProperty('--f', f.toFixed(4));
      }
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);

    // Measure, for this screen, how far each logo part sits from its corner.
    const logo = portal.querySelector('.logo-assemble');
    const stage = portal.querySelector('.portal-stage');
    const placeLogo = () => {
      if (!logo || !logo.getScreenCTM()) return;
      const inv = logo.getScreenCTM().inverse();
      const sr = stage.getBoundingClientRect();
      const user = (x, y) => new DOMPoint(x, y).matrixTransform(inv);
      const ix = sr.width * .13, top = sr.top + sr.height * .2, bottom = sr.bottom - sr.height * .24;
      const corners = {
        '.lg-diamond': user(sr.left + ix, top), '.lg-fa': user(sr.right - ix, top),
        '.lg-lower': user(sr.left + ix, bottom), '.lg-comma': user(sr.right - ix, bottom),
      };
      for (const [sel, t] of Object.entries(corners)) {
        const el = logo.querySelector(sel), b = el.getBBox();
        el.style.setProperty('--dx', (t.x - (b.x + b.width / 2)).toFixed(1) + 'px');
        el.style.setProperty('--dy', (t.y - (b.y + b.height / 2)).toFixed(1) + 'px');
      }
      // FAS waits at the start edge, LA at the end edge, keeping their own spacing.
      const letters = [...logo.querySelectorAll('.lg-l')];
      const left = letters.filter(l => l.style.getPropertyValue('--side').trim() === '-1');
      const right = letters.filter(l => l.style.getPropertyValue('--side').trim() === '1');
      const minX = Math.min(...left.map(l => l.getBBox().x));
      const maxX = Math.max(...right.map(l => { const b = l.getBBox(); return b.x + b.width; }));
      const dxL = user(sr.left + sr.width * .07, 0).x - minX;
      const dxR = user(sr.right - sr.width * .07, 0).x - maxX;
      left.forEach(l => l.style.setProperty('--dx', dxL.toFixed(1) + 'px'));
      right.forEach(l => l.style.setProperty('--dx', dxR.toFixed(1) + 'px'));
    };
    placeLogo();
    addEventListener('resize', () => requestAnimationFrame(placeLogo));
    document.fonts?.ready.then(placeLogo);

    // Entry reveals fire once and never un-reveal.
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
    update();
  }

  // ---------- Programs rail: endless loop with gentle autoplay ----------
  // The cards are cloned once before and once after the real set. Whenever the
  // centred card lands in a clone set, the rail jumps silently by one set width,
  // so it can keep moving in either direction forever.
  const rail = document.querySelector('.rail');
  if (!rail) return;
  const real = [...rail.querySelectorAll('.card')];
  const n = real.length;
  const makeClone = c => {
    const k = c.cloneNode(true);
    k.classList.add('is-clone');
    k.setAttribute('aria-hidden', 'true');
    k.querySelectorAll('a').forEach(a => (a.tabIndex = -1));
    return k;
  };
  const before = real.map(makeClone), after = real.map(makeClone);
  rail.prepend(...before);
  rail.append(...after);
  const cards = [...rail.querySelectorAll('.card')]; // 3n cards: clones, real, clones
  const dots = [...document.querySelectorAll('.deck-dots button')];
  const prev = document.querySelector('.rail-btn.prev');
  const next = document.querySelector('.rail-btn.next');
  const status = document.getElementById('deck-status');
  let active = -1;
  document.querySelector('.pd-deck').classList.add('rail-ready');

  const centreOffset = c => {
    const rr = rail.getBoundingClientRect(), cr = c.getBoundingClientRect();
    return (cr.left + cr.width / 2) - (rr.left + rr.width / 2);
  };
  const jumpTo = i => rail.scrollBy({ left: centreOffset(cards[i]), behavior: 'instant' });

  function measure() {
    const step = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left || 1;
    let best = 0, bestD = Infinity;
    cards.forEach((c, i) => {
      const d = Math.abs(centreOffset(c)) / Math.abs(step);
      if (d < bestD) { bestD = d; best = i; }
      const t = Math.min(d, 1);
      c.style.setProperty('--s', (1 - t * .13).toFixed(3));
      c.style.setProperty('--o', (1 - t * .42).toFixed(3));
    });
    if (best !== active) {
      active = best;
      const logical = active % n;
      cards.forEach((c, i) => {
        c.classList.toggle('is-active', i === active);
        if (!c.classList.contains('is-clone')) c.querySelectorAll('a').forEach(a => (a.tabIndex = i === active ? 0 : -1));
      });
      dots.forEach((d, i) => d.setAttribute('aria-current', String(i === logical)));
      if (status) status.textContent = `${real[logical].querySelector('h3').textContent} (${logical + 1} / ${n})`;
    }
  }

  // After scrolling settles, move from a clone set back to the real set.
  let settle;
  const recentre = () => {
    if (drag || active < 0) return;
    if (active < n) jumpTo(active + n);
    else if (active >= 2 * n) jumpTo(active - n);
    measure();
  };
  let mq = false;
  rail.addEventListener('scroll', () => {
    if (!mq) { mq = true; requestAnimationFrame(() => { mq = false; measure(); }); }
    clearTimeout(settle); settle = setTimeout(recentre, 140);
  }, { passive: true });
  addEventListener('resize', () => { jumpTo(n + Math.max(0, active % n)); measure(); });

  function go(i) {
    const c = cards[Math.max(0, Math.min(cards.length - 1, i))];
    rail.scrollBy({ left: centreOffset(c), behavior: reduce ? 'auto' : 'smooth' });
  }
  const nearestReal = logical => n + logical; // the real card for a logical index
  prev?.addEventListener('click', () => { pause(); go(active - 1); });
  next?.addEventListener('click', () => { pause(); go(active + 1); });
  dots.forEach((d, i) => d.addEventListener('click', () => {
    pause();
    // Take the shortest way round the loop.
    const cur = active % n; let delta = i - cur;
    if (delta > n / 2) delta -= n; else if (delta < -n / 2) delta += n;
    go(active + delta);
  }));

  rail.addEventListener('keydown', e => {
    const fwd = rtl ? 'ArrowLeft' : 'ArrowRight', back = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === fwd) go(active + 1);
    else if (e.key === back) go(active - 1);
    else if (e.key === 'Home') go(nearestReal(0));
    else if (e.key === 'End') go(nearestReal(n - 1));
    else return;
    e.preventDefault(); pause();
  });

  // Mouse drag to scroll (touch already scrolls natively).
  let drag = null, moved = false;
  rail.addEventListener('pointerdown', e => {
    pause();
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('a, button')) return;
    drag = { x: e.clientX, left: rail.scrollLeft, id: e.pointerId };
    moved = false;
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!moved && Math.abs(dx) > 5) { moved = true; rail.classList.add('grabbing'); }
    if (moved) rail.scrollLeft = drag.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    drag = null;
    if (moved) { rail.classList.remove('grabbing'); measure(); go(active); }
  });

  // A click on a side card (or a clone) brings it to the front instead of following its link.
  rail.addEventListener('click', e => {
    if (moved) { e.preventDefault(); moved = false; return; }
    const c = e.target.closest('.card');
    if (!c) return;
    const i = cards.indexOf(c);
    if (i !== active) { e.preventDefault(); pause(); go(i); }
  }, true);

  // Autoplay: one step every 4.5 s, paused while the visitor is interacting,
  // while the rail is off screen or the tab is hidden, and never with reduced motion.
  let hovering = false, focused = false, visible = false, idleUntil = 0;
  function pause() { idleUntil = Date.now() + 7000; }
  rail.addEventListener('pointerenter', () => (hovering = true));
  rail.addEventListener('pointerleave', () => (hovering = false));
  rail.addEventListener('focusin', () => (focused = true));
  rail.addEventListener('focusout', () => (focused = false));
  rail.addEventListener('touchstart', pause, { passive: true });
  rail.addEventListener('wheel', pause, { passive: true });
  new IntersectionObserver(es => (visible = es.some(e => e.isIntersecting)), { threshold: .4 }).observe(rail);
  if (!reduce) {
    setInterval(() => {
      if (hovering || focused || drag || !visible || document.hidden || Date.now() < idleUntil) return;
      go(active + 1);
    }, 4500);
  }

  jumpTo(nearestReal(0));
  measure();
})();
