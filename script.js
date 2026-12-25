// wallhaus script: gallery, filters, preview with arrows and swipe, random pick,
// loading shimmer, and card reveal
  let WALLPAPERS = []; // loaded from wallpapers.json

const grid = document.getElementById("grid");
const viewer = document.getElementById("viewer");
let current = -1; // index into WALLPAPERS of the open wallpaper
let rollTimer = null; // set while the Random button is rolling
const NEW_COUNT = 5;  // how many of the latest uploads get a "New" tag

// Favourites are saved in this visitor's browser only
let favs = new Set();
try { favs = new Set(JSON.parse(localStorage.getItem("wallhaus-favs")) || []); } catch (e) {}

function saveFavs() {
  try { localStorage.setItem("wallhaus-favs", JSON.stringify([...favs])); } catch (e) {}
}

function paintHeart(btn, on) {
  btn.textContent = on ? "♥" : "♡";
  btn.classList.toggle("on", on);
  btn.setAttribute("aria-pressed", on);
}

// Shows a note when the Favourites filter has nothing in it
function updateEmpty() {
  const chip = document.querySelector(".chip.on");
  document.getElementById("empty").hidden = !(chip.dataset.f === "fav" && !visibleIndexes().length);
}

function render() {
  grid.innerHTML = "";
  WALLPAPERS.forEach((w, i) => {
    const el = document.createElement("article");
    el.className = "card";
    el.dataset.index = i;
    el.dataset.cats = w.cats.join(" ");
    el.innerHTML = `<div class="thumb shimmer" style="background:url('${w.thumb}') center/cover"></div>
      ${i < NEW_COUNT ? '<b class="new">New</b>' : ""}
      <div class="meta"><span>${w.name}</span><small>${w.res}</small></div>`;
    const thumb = el.querySelector(".thumb");
    const pre = new Image();
    pre.onload = () => thumb.classList.remove("shimmer");
    pre.src = w.thumb;
    const heart = document.createElement("button");
    heart.type = "button";
    heart.className = "heart";
    heart.setAttribute("aria-label", "Favourite " + w.name);
    paintHeart(heart, favs.has(w.full));
    heart.addEventListener("click", e => {
      e.stopPropagation(); // don't open the preview
      if (!favs.delete(w.full)) favs.add(w.full);
      saveFavs();
      paintHeart(heart, favs.has(w.full));
      if (document.querySelector(".chip.on").dataset.f === "fav" && !favs.has(w.full)) el.classList.add("hidden");
      updateEmpty();
    });
    el.appendChild(heart);
    el.addEventListener("click", () => openViewer(i));
    grid.appendChild(el);
  });
}

// Indexes of the wallpapers currently shown (respects the active filter)
function visibleIndexes() {
  return [...document.querySelectorAll(".card:not(.hidden)")].map(c => Number(c.dataset.index));
}

// preview = true shows only the small thumbnail (used while rolling)
function openViewer(i, preview) {
  current = i;
  const w = WALLPAPERS[i];
  // the thumbnail sits underneath and shows until the full image has loaded
  const thumbLayer = `#000 url('${w.thumb}') center/contain no-repeat`;
  viewer.style.background = preview ? thumbLayer : `url('${w.full}') center/contain no-repeat, ${thumbLayer}`;
  document.getElementById("caption").textContent = `${w.name} · ${w.res}`;
  const dl = document.getElementById("download");
  dl.href = w.full;
  dl.download = w.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".jpg";
  viewer.classList.add("open");
}

function stopRoll() {
  clearInterval(rollTimer);
  rollTimer = null;
}

function closeViewer() {
  stopRoll();
  viewer.classList.remove("open");
}

function step(dir) {
  stopRoll();
  const list = visibleIndexes();
  if (!list.length) return;
  const pos = list.indexOf(current);
  const next = pos === -1 ? list[0] : list[(pos + dir + list.length) % list.length];
  openViewer(next);
}

document.getElementById("close").onclick = closeViewer;
document.getElementById("prev").onclick = () => step(-1);
document.getElementById("next").onclick = () => step(1);
document.addEventListener("keydown", e => {
  if (!viewer.classList.contains("open")) return;
  if (e.key === "Escape") closeViewer();
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});

// Swipe left or right on phones
let touchX = null;
viewer.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; }, { passive: true });
viewer.addEventListener("touchend", e => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
});

// Random wallpaper from whatever is currently shown
document.getElementById("random").addEventListener("click", () => {
  const list = visibleIndexes();
  if (!list.length) return;
  const pick = () => list[Math.floor(Math.random() * list.length)];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { openViewer(pick()); return; }
  // Roll: flicker through a few thumbnails, then load one full image
  stopRoll();
  let n = 0;
  rollTimer = setInterval(() => {
    if (++n < 8) { openViewer(pick(), true); return; }
    stopRoll();
    openViewer(pick());
  }, 90);
});

document.getElementById("filters").addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  document.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === chip));
  const f = chip.dataset.f;
  let n = 0;
  document.querySelectorAll(".card").forEach(card => {
    const show = f === "all" ||
      (f === "fav" ? favs.has(WALLPAPERS[card.dataset.index].full) : card.dataset.cats.split(" ").includes(f));
    card.classList.toggle("hidden", !show);
    if (show) {
      // Re-run a small staggered pop-in on the cards that are now visible
      card.classList.remove("pop");
      void card.offsetWidth;
      card.style.animationDelay = (n++ * 30) + "ms";
      card.classList.add("pop", "in");
    }
  });
  updateEmpty();
});

// Load the wallpaper list, then build the gallery and start the card reveal
fetch("wallpapers.json")
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(data => {
    WALLPAPERS = data.reverse(); // newest first: the last entry in the file is the latest
    render();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll(".card").forEach(c => io.observe(c));
  })
  .catch(() => { grid.textContent = "Couldn't load the wallpapers. Please refresh the page."; });

// Dot network background: drifts to the right, leans toward the mouse
(() => {
  const canvas = document.getElementById("bg");
  if (!canvas) return;
  const BRAND = { line: "238,240,244", dot: "238,240,244" };  // white-grey, matches the site
  const OPACITY = 0.6;
  const DOTS = 180;          // fewer dots = lighter on phones
  const SPEED = 0.0015;      // automatic turning speed
  const DRIFT = 0.0012;      // steady drift to the right
  const g = canvas.getContext("2d");
  let W, H;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  addEventListener("resize", resize);

  const dots = Array.from({ length: DOTS }, () => {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u), r = Math.cbrt(Math.random());
    return { x: r * s * Math.cos(th), y: r * u, z: r * s * Math.sin(th) };
  });

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let angle = 0, leanX = 0, leanY = 0, mx = -1e4, my = -1e4;
  addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; });
  document.addEventListener("pointerleave", () => { mx = my = -1e4; });

  function frame() {
    g.clearRect(0, 0, W, H);
    if (!still) {
      angle += SPEED;
      for (const d of dots) {
        d.x += DRIFT;
        if (d.x > 1.2) d.x -= 2.4;   // re-enter on the left
      }
    }

    const tx = mx > -1e3 ? (mx / W - 0.5) * 0.6 : 0;
    const ty = mx > -1e3 ? (my / H - 0.5) * 0.4 : 0;
    leanX += (tx - leanX) * 0.05;
    leanY += (ty - leanY) * 0.05;

    const a = angle + leanX, t = 0.35 + leanY;
    const R = Math.hypot(W, H) * 0.45;
    const cA = Math.cos(a), sA = Math.sin(a), cT = Math.cos(t), sT = Math.sin(t);

    const p = dots.map(d => {
      const x1 = d.x * cA - d.z * sA, z1 = d.x * sA + d.z * cA;
      const y1 = d.y * cT - z1 * sT, z2 = d.y * sT + z1 * cT;
      const k = 1 / (1 + z2 * 0.35);
      return { x: W / 2 + x1 * R * k, y: H / 2 + y1 * R * k, z: z2, k };
    });

    const lim = R * 0.2;
    g.lineWidth = 1;
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const A = p[i], B = p[j], d = Math.hypot(A.x - B.x, A.y - B.y);
      if (d < lim) {
        const depth = (A.z + B.z + 2) / 4;
        let al = (1 - d / lim) * (0.25 + depth * 0.5) * OPACITY;
        const dm = Math.hypot((A.x + B.x) / 2 - mx, (A.y + B.y) / 2 - my);
        if (dm < 120) al = Math.min(1, al + (1 - dm / 120) * 0.6);
        g.strokeStyle = `rgba(${BRAND.line},${al})`;
        g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke();
      }
    }
    for (const q of p) {
      const depth = (q.z + 1) / 2;
      g.fillStyle = `rgba(${BRAND.dot},${(0.35 + depth * 0.65) * OPACITY})`;
      g.beginPath(); g.arc(q.x, q.y, 1.2 + q.k * 1.3, 0, Math.PI * 2); g.fill();
    }
    requestAnimationFrame(frame);
  }
  frame();
})();

// Scroll motion: cards grow as they reach the middle of the screen and ease down near the edges
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let ticking = false;
  function update() {
    const vh = innerHeight;
    document.querySelectorAll(".card:not(.hidden)").forEach(card => {
      const r = card.getBoundingClientRect();
      const offset = ((r.top + r.height / 2) - vh / 2) / vh;   // -0.5 top .. 0.5 bottom
      const closeness = 1 - Math.min(1, Math.abs(offset) * 2);  // 1 = centered, 0 = at the edge
      card.style.scale = (0.94 + 0.06 * closeness).toFixed(3);
    });
    ticking = false;
  }
  addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  addEventListener("resize", update);
  update();
})();

// Title parallax and header shrink on scroll
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const h1 = document.querySelector(".hero h1");
  let ticking = false;
  function onScroll() {
    const y = scrollY;
    document.body.classList.toggle("scrolled", y > 40);
    if (!reduce && h1) h1.style.setProperty("--py", (y * 0.3).toFixed(1) + "px");
    ticking = false;
  }
  addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();
})();
