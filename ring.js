// Projects on the outside of a turning cylinder, the front card biggest.
// Scrolling through the dark section turns the ring one full lap; dragging,
// swiping sideways or a trackpad side-scroll turns it too. Each card is cut
// into thin vertical strips, each placed on the curve, so the card bends.
(() => {
  const ring = document.querySelector('.ring');
  const space = ring.querySelector('.space');
  const section = document.querySelector('.work');
  const items = [...document.querySelectorAll('.projects li')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const U = items.length;
  const N = U * Math.ceil(7 / U); // enough cards that none shows twice at once
  const S = 14;                   // strips per card

  const projects = items.map((li) => {
    const a = li.querySelector('a');
    return { href: a.getAttribute('href'), name: a.querySelector('b').textContent, line: a.querySelector('span').textContent, tag: li.dataset.tag, img: li.dataset.img };
  });

  function face(p) {
    const f = document.createElement('div');
    f.className = 'face';
    f.innerHTML = `<img src="${p.img}" alt="" draggable="false"><div class="meta"><div><b></b><span></span></div><i></i></div>`;
    f.querySelector('b').textContent = p.name;
    f.querySelector('span').textContent = p.line;
    f.querySelector('i').textContent = p.tag;
    return f;
  }

  const strips = [];
  for (let c = 0; c < N; c++) {
    for (let k = 0; k < S; k++) {
      const s = document.createElement('div');
      s.className = 'strip';
      s.dataset.card = c;
      s.appendChild(face(projects[c % U]));
      space.appendChild(s);
      strips.push({ el: s, card: c, k, face: s.firstChild });
    }
  }

  let W, R, A, SW, Y; // card width, radius, angle per card, strip width, vertical offset
  function size() {
    const vw = ring.clientWidth, vh = ring.clientHeight;
    W = vw < 760 ? vw * 0.74 : Math.min(vw * 0.4, 700, (vh * 0.72 - 50) * 1.6);
    R = W * 1.7;
    A = (W * 1.06) / R;
    SW = W / S;
    Y = -(W / 1.6) / 2 - 18;
    ring.style.perspective = `${R * 1.3}px`;
    for (const s of strips) {
      s.el.style.width = `${SW + 1}px`;           // 1px overlap hides seams
      s.el.style.height = `${W / 1.6 + 110}px`;
      s.face.style.width = `${W}px`;
      s.face.style.left = `${-s.k * SW}px`;
    }
  }

  // ---- where the ring should be ----
  let pos = 0, extra = 0, raf = 0;
  const progress = () => {
    const top = section.getBoundingClientRect().top;
    const run = section.offsetHeight - innerHeight;
    return Math.min(1, Math.max(0, -top / run));
  };
  const target = () => progress() * U + extra;
  const wrap = (d) => { d = ((d % N) + N) % N; return d >= N / 2 ? d - N : d; };

  function draw() {
    for (const s of strips) {
      const t = wrap(s.card - pos) * A + ((s.k + 0.5) / S - 0.5) * (W / R);
      if (Math.abs(t) > 1.35) { s.el.style.visibility = 'hidden'; continue; }
      s.el.style.visibility = 'visible';
      s.el.style.transform = `translate3d(${R * Math.sin(t) - SW / 2}px,${Y}px,${R * (Math.cos(t) - 1)}px) rotateY(${t}rad)`;
    }
  }
  function tick() {
    const goal = target();
    pos += (goal - pos) * (reduce || dragging ? 1 : 0.12);
    if (Math.abs(goal - pos) < 0.0005) pos = goal;
    draw();
    raf = pos === goal ? 0 : requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const settle = () => { extra += Math.round(target()) - target(); kick(); };

  // ---- input ----
  let dragging = false, start = null, moved = false, lastX = 0, lastT = 0, vel = 0;
  ring.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    start = { x: e.clientX, extra };
    moved = false; lastX = e.clientX; lastT = performance.now(); vel = 0;
  });
  addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    if (!moved && Math.abs(dx) > 6) { moved = true; dragging = true; ring.classList.add('grab'); }
    if (!moved) return;
    const now = performance.now();
    vel = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
    extra = start.extra - dx / (W * 1.06);
    kick();
  });
  addEventListener('pointerup', (e) => {
    if (!start) return;
    const wasDrag = moved;
    start = null; dragging = false; ring.classList.remove('grab');
    if (wasDrag) {
      extra -= Math.max(-1.5, Math.min(1.5, (vel * 200) / (W * 1.06)));
      settle();
      return;
    }
    // a click: open the card in front, or bring a side card to the front
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('.strip');
    if (!hit) return;
    const d = Math.round(wrap(+hit.dataset.card - pos));
    if (d === 0) location.href = projects[+hit.dataset.card % U].href;
    else { extra += d; settle(); }
  });
  ring.addEventListener('dragstart', (e) => e.preventDefault());

  let wheelEnd;
  ring.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // leave normal scrolling alone
    e.preventDefault();
    extra += e.deltaX / (W * 1.06);
    kick();
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(settle, 140);
  }, { passive: false });

  // keyboard: the real links are hidden until focused; focusing one turns the ring to it
  items.forEach((li, j) => li.querySelector('a').addEventListener('focus', () => {
    let d = (((j - target()) % U) + U) % U;
    if (d > U / 2) d -= U;
    extra += d; // lands exactly on a copy of project j
    kick();
  }));

  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { size(); draw(); });
  size();
  pos = target();
  draw();
})();
