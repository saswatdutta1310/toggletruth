const $ = (id) => document.getElementById(id);

const auditForm = $("audit-form");
const proposeForm = $("propose-form");
const preflightForm = $("preflight-form");
const resultShell = document.querySelector(".result-shell");
const resultContent = $("result-content");
const resultTitle = $("result-title");
const resultSubtitle = $("result-subtitle");
const resultTag = $("result-tag");
const liveMessage = $("live-message");
const rawOutput = $("raw-output");
const rawCode = $("raw-code");
const rawLabel = $("raw-label");
const preflightResult = $("preflight-result");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let pending = false;

/* ==================== UTILITIES ==================== */
function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fmtP(p) {
  if (typeof p !== "number") return "n/a";
  if (p < 0.000001) return "<1e-6";
  return p < 0.0001 ? p.toExponential(1) : p.toFixed(4);
}

function pct(value) {
  return typeof value === "number" ? `${(value * 100).toFixed(1)}%` : "n/a";
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/* ==================== 1. INTRO LOADER & CURTAIN ==================== */
function initLoader(onComplete) {
  const loader = document.querySelector("[data-loader]");
  const numEl = document.querySelector("[data-loader-num]");
  const barEl = document.querySelector("[data-loader-bar]");

  if (!loader || reducedMotion) {
    if (loader) loader.classList.add("is-done");
    onComplete();
    return;
  }

  loader.classList.add("is-animating");
  const start = performance.now();
  const duration = 680;

  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = Math.round(eased * 100);
    if (numEl) numEl.textContent = String(val).padStart(2, "0");
    if (barEl) barEl.style.transform = `scaleX(${eased})`;

    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      setTimeout(() => {
        loader.classList.add("is-done");
        onComplete();
      }, 120);
    }
  }

  requestAnimationFrame(tick);
}

function initCurtainLinks() {
  const curtain = document.querySelector("[data-curtain-overlay]");
  document.querySelectorAll("[data-curtain-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      const target = document.querySelector(href);
      if (!target) return;

      if (reducedMotion || !curtain) return;
      event.preventDefault();
      curtain.classList.remove("is-leaving");
      curtain.classList.add("is-entering");

      setTimeout(() => {
        target.scrollIntoView({ behavior: "auto" });
        curtain.classList.remove("is-entering");
        curtain.classList.add("is-leaving");
        setTimeout(() => curtain.classList.remove("is-leaving"), 520);
      }, 360);
    });
  });
}

/* ==================== 2. TEXT REVEALS & SCROLL PROGRESS ==================== */
function prepareTextMasks() {
  document.querySelectorAll('[data-gl-text="chars"]').forEach((el) => {
    if (el.dataset.masked) return;
    el.dataset.masked = "1";
    const text = el.textContent;
    const htmlParts = [];
    let delayIdx = 0;
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        for (const ch of node.textContent) {
          if (ch === " ") {
            htmlParts.push(" ");
          } else {
            const delay = Math.min(delayIdx * 28, 360);
            htmlParts.push(
              `<span class="gl-char-mask"><span class="gl-char-inner" style="transition-delay:${delay}ms">${esc(ch)}</span></span>`
            );
            delayIdx++;
          }
        }
      } else if (node.nodeName === "BR") {
        htmlParts.push("<br>");
      }
    }
    if (htmlParts.length) el.innerHTML = htmlParts.join("");
    else el.textContent = text;
  });
}

function triggerVisibleReveals() {
  const targets = document.querySelectorAll("[data-gl-text], [data-reveal-line]");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -4% 0px" }
  );

  targets.forEach((el) => observer.observe(el));
}

function initScrollEffects() {
  const navLinks = [...document.querySelectorAll("[data-nav-link]")];
  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute("href");
      return id?.startsWith("#") ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  let rafPending = false;
  function update() {
    rafPending = false;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
    document.documentElement.style.setProperty("--scroll-progress", progress.toFixed(4));

    const probe = window.scrollY + window.innerHeight * 0.35;
    let activeIdx = 0;
    sections.forEach((sec, idx) => {
      if (sec.offsetTop <= probe) activeIdx = idx;
    });
    navLinks.forEach((link, idx) => link.classList.toggle("is-active", idx === activeIdx));
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();
}

/* ==================== 3. HERO KINETIC TELEMETRY RIBBON CANVAS ==================== */
function initHeroRibbonCanvas() {
  const canvas = $("hero-marquee-canvas");
  if (!canvas || reducedMotion) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cards = [
    { label: "VERDICT", value: "TRUSTWORTHY", sub: "EXIT 0 · SHIP" },
    { label: "SRM CHECK", value: "p = 0.9271", sub: "THRESHOLD > 0.001" },
    { label: "QUARANTINE", value: "0 IDENTITIES", sub: "0.00% CONTAMINATED" },
    { label: "OBSERVED LIFT", value: "+86.5%", sub: "95% CI: 23.9% → 149.1%" },
    { label: "CHANCE TO WIN", value: "99.7%", sub: "EXPECTED LOSS: 0.03%" },
    { label: "PREFLIGHT", value: "16,818 / ARM", sub: "84.1 DAYS HORIZON" },
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let offset = 0;
  let pointerY = 0.5;
  let isVisible = true;
  let rafId = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
  }

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.01 }
  );
  observer.observe(canvas);

  window.addEventListener("resize", resize);
  window.addEventListener(
    "pointermove",
    (e) => {
      pointerY = e.clientY / Math.max(1, window.innerHeight);
    },
    { passive: true }
  );

  resize();

  function draw(now) {
    rafId = requestAnimationFrame(draw);
    if (!isVisible || width < 480) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cardW = 240;
    const cardH = 112;
    const gap = 28;
    const stride = cardW + gap;
    const totalW = cards.length * stride;

    offset = (offset + 0.55) % totalW;
    const centerY = height * 0.43 + (pointerY - 0.5) * 18;
    const t = now * 0.0014;

    const copies = Math.ceil(width / totalW) + 2;
    for (let c = 0; c < copies; c++) {
      for (let i = 0; i < cards.length; i++) {
        const x = c * totalW + i * stride - offset;
        if (x > width + 40 || x + cardW < -40) continue;

        const normX = x / width;
        const waveY = Math.sin(normX * Math.PI * 2.4 + t) * 16;
        const tilt = Math.cos(normX * Math.PI * 2.4 + t) * 0.025;
        const y = centerY + waveY - cardH / 2;

        ctx.save();
        ctx.translate(x + cardW / 2, y + cardH / 2);
        ctx.rotate(tilt);

        // Translucent editorial specimen frame
        ctx.fillStyle = "rgba(10, 10, 10, 0.14)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#c6fb50";
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(cards[i].label, -cardW / 2 + 14, -cardH / 2 + 24);

        ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
        ctx.font = '600 19px "Oswald", sans-serif';
        ctx.fillText(cards[i].value, -cardW / 2 + 14, -cardH / 2 + 58);

        ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        ctx.font = '400 10px "JetBrains Mono", monospace';
        ctx.fillText(cards[i].sub, -cardW / 2 + 14, -cardH / 2 + 88);

        ctx.restore();
      }
    }
  }

  rafId = requestAnimationFrame(draw);
  window.addEventListener("beforeunload", () => cancelAnimationFrame(rafId));
}

/* ==================== 4. CURSOR-FOLLOWING MAGNETIC CTA ==================== */
function initCursorReveal() {
  const area = document.querySelector("[data-cursor-area]");
  const item = document.querySelector("[data-cursor-item]");
  if (!area || !item) return;

  if (reducedMotion || window.matchMedia("(pointer: coarse)").matches) {
    item.style.transform = "translate(calc(50vw - 50%), 0)";
    item.classList.add("is-active");
    return;
  }

  let targetX = area.clientWidth * 0.52;
  let targetY = area.clientHeight * 0.5;
  let curX = targetX;
  let curY = targetY;
  let active = false;

  area.addEventListener("pointerenter", (e) => {
    const rect = area.getBoundingClientRect();
    targetX = e.clientX - rect.left;
    targetY = e.clientY - rect.top;
    curX = targetX;
    curY = targetY;
    active = true;
    item.classList.add("is-active");
  });

  area.addEventListener("pointermove", (e) => {
    const rect = area.getBoundingClientRect();
    targetX = Math.max(80, Math.min(rect.width - 80, e.clientX - rect.left));
    targetY = Math.max(24, Math.min(rect.height - 24, e.clientY - rect.top));
  });

  area.addEventListener("pointerleave", () => {
    active = false;
    item.classList.remove("is-active");
  });

  function loop() {
    if (active) {
      curX = lerp(curX, targetX, 0.16);
      curY = lerp(curY, targetY, 0.16);
      item.style.transform = `translate(${curX - item.offsetWidth / 2}px, ${curY - item.offsetHeight / 2}px)`;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

/* ==================== 5. WHEEL / LIST GALLERY SWITCHER ==================== */
const SCENARIOS = [
  {
    code: "FIXTURE / 01",
    badge: "TRUSTWORTHY",
    title: "Healthy Experiment (invite_cta)",
    desc: "Valid freshness, clean 50/50 split (p = 0.9271), zero quarantine drift, 99.7% chance to win.",
    cmd: "check --demo fixed",
    action: () => runDemo("fixed", null),
  },
  {
    code: "FIXTURE / 02",
    badge: "INVALID",
    title: "Broken SRM Split (checkout_v2)",
    desc: "Sample ratio mismatch beyond p = 0.001 halts rollout immediately and withholds inference.",
    cmd: "check --demo broken",
    action: () => runDemo("broken", null),
  },
  {
    code: "FIXTURE / 03",
    badge: "SNAPSHOT",
    title: "Exposure & Quarantine Audit",
    desc: "Inspect per-variant identity exposures and cross-arm quarantine exclusions over time buckets.",
    cmd: "exposures --demo",
    action: () => runDemo("exposures", null),
  },
  {
    code: "TOOL / 04",
    badge: "PREFLIGHT",
    title: "Traffic Horizon Calculator",
    desc: "Compute required sample size per arm and days-to-significance before flipping a feature flag.",
    cmd: "preflight --baseline",
    action: () => $("preflight-section")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" }),
  },
  {
    code: "TOOL / 05",
    badge: "PROPOSE",
    title: "PR Rollout Spec Generator",
    desc: "Generate a clean markdown rollout proposal and --approve gate specification from flag inputs.",
    cmd: "propose --flag",
    action: () => {
      switchCommandTab("propose");
      $("propose-flag")?.focus();
    },
  },
];

function initGallery() {
  const wheelBtn = document.querySelector('[data-gallery="wheel-btn"]');
  const listBtn = document.querySelector('[data-gallery="list-btn"]');
  const wheelPanel = document.querySelector('[data-gallery-panel="wheel"]');
  const listPanel = document.querySelector('[data-gallery-panel="list"]');
  const wheelStage = $("wheel-stage");
  const wheelTrack = $("wheel-track");
  const listRows = $("scenario-list-rows");
  const counterEl = $("gallery-counter");
  const capCode = $("wheel-active-code");
  const capTitle = $("wheel-active-title");
  const capSub = $("wheel-active-sub");

  if (!wheelTrack || !listRows) return;

  let current = 0;
  let targetPos = 0;
  let currentPos = 0;
  let dragging = false;
  let dragStartX = 0;
  let dragStartPos = 0;
  let movedPx = 0;

  // Render Wheel cards
  wheelTrack.innerHTML = SCENARIOS.map(
    (item, idx) => `
    <article class="wheel_card" data-wheel-idx="${idx}" tabindex="0">
      <div class="wheel_card_top">
        <span>${esc(item.code)}</span>
        <span class="wheel_card_badge">${esc(item.badge)}</span>
      </div>
      <div>
        <h3 class="wheel_card_title">${esc(item.title)}</h3>
        <p class="wheel_card_desc">${esc(item.desc)}</p>
      </div>
      <div class="wheel_card_foot">
        <span>${esc(item.cmd)}</span>
        <span>Run →</span>
      </div>
    </article>`
  ).join("");

  // Render List rows
  listRows.innerHTML = SCENARIOS.map(
    (item, idx) => `
    <div class="lib_list_grid" data-list-idx="${idx}" tabindex="0" role="button">
      <span class="lib_list_num">0${idx + 1}</span>
      <span class="lib_list_title">${esc(item.title)}</span>
      <span class="lib_list_desc">${esc(item.desc)}</span>
      <span class="lib_list_cmd">${esc(item.cmd)}</span>
      <span class="lib_list_action">Execute →</span>
    </div>`
  ).join("");

  const cardEls = [...wheelTrack.querySelectorAll(".wheel_card")];
  const listEls = [...listRows.querySelectorAll(".lib_list_grid")];

  function updateCaption(idx) {
    const wrapped = ((idx % SCENARIOS.length) + SCENARIOS.length) % SCENARIOS.length;
    current = wrapped;
    const item = SCENARIOS[wrapped];
    if (counterEl) counterEl.textContent = `0${wrapped + 1} / 0${SCENARIOS.length}`;
    if (capCode) capCode.textContent = item.code;
    if (capTitle) capTitle.textContent = item.title;
    if (capSub) capSub.textContent = item.desc;
    listEls.forEach((el, i) => el.classList.toggle("is-active", i === wrapped));
  }

  function renderWheel() {
    currentPos = reducedMotion ? targetPos : lerp(currentPos, targetPos, 0.14);
    const n = SCENARIOS.length;
    const stageW = wheelStage?.clientWidth || 900;
    const stepX = Math.min(270, Math.max(205, stageW * 0.24));

    cardEls.forEach((card, idx) => {
      let delta = idx - currentPos;
      while (delta > n / 2) delta -= n;
      while (delta < -n / 2) delta += n;

      const x = delta * stepX;
      const y = Math.pow(delta, 2) * 16;
      const rot = delta * 5.5;
      const scale = Math.max(0.78, 1 - Math.abs(delta) * 0.09);
      const opacity = Math.max(0.25, 1 - Math.abs(delta) * 0.26);
      const z = 20 - Math.round(Math.abs(delta) * 5);

      card.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) scale(${scale})`;
      card.style.opacity = opacity.toFixed(3);
      card.style.zIndex = String(z);
      card.classList.toggle("is-center", Math.abs(delta) < 0.45);
    });

    const nearest = Math.round(currentPos);
    const wrapped = ((nearest % n) + n) % n;
    if (wrapped !== current) updateCaption(wrapped);

    if (!reducedMotion) requestAnimationFrame(renderWheel);
  }

  function goTo(pos) {
    targetPos = pos;
    if (reducedMotion) renderWheel();
  }

  $("wheel-prev")?.addEventListener("click", () => goTo(Math.round(targetPos) - 1));
  $("wheel-next")?.addEventListener("click", () => goTo(Math.round(targetPos) + 1));

  wheelStage?.addEventListener("pointerdown", (e) => {
    dragging = true;
    movedPx = 0;
    dragStartX = e.clientX;
    dragStartPos = targetPos;
  });

  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    movedPx = Math.max(movedPx, Math.abs(dx));
    targetPos = dragStartPos - dx / 220;
  });

  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    targetPos = Math.round(targetPos);
  });

  wheelStage?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") goTo(Math.round(targetPos) + 1);
    else if (e.key === "ArrowLeft") goTo(Math.round(targetPos) - 1);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      SCENARIOS[current].action();
    }
  });

  cardEls.forEach((card, idx) => {
    card.addEventListener("click", () => {
      if (movedPx > 8) return;
      if (idx === current) {
        SCENARIOS[idx].action();
      } else {
        goTo(idx);
      }
    });
  });

  listEls.forEach((row, idx) => {
    row.addEventListener("mouseenter", () => updateCaption(idx));
    row.addEventListener("click", () => {
      updateCaption(idx);
      targetPos = idx;
      SCENARIOS[idx].action();
    });
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        SCENARIOS[idx].action();
      }
    });
  });

  function setMode(mode) {
    const isWheel = mode === "wheel";
    wheelBtn?.classList.toggle("is-active", isWheel);
    listBtn?.classList.toggle("is-active", !isWheel);
    wheelBtn?.setAttribute("aria-selected", String(isWheel));
    listBtn?.setAttribute("aria-selected", String(!isWheel));
    if (wheelPanel) wheelPanel.hidden = !isWheel;
    if (listPanel) listPanel.hidden = isWheel;
  }

  wheelBtn?.addEventListener("click", () => setMode("wheel"));
  listBtn?.addEventListener("click", () => setMode("list"));

  updateCaption(0);
  renderWheel();
}

/* ==================== 6. PRINCIPLES ACCORDION & USE-CASE SLIDER ==================== */
function initPrincipleList() {
  const items = [...document.querySelectorAll("[data-principle-list-item]")];
  if (!items.length) return;

  function activate(target) {
    items.forEach((item) => item.classList.toggle("is-active", item === target));
  }

  items.forEach((item) => {
    item.addEventListener("mouseenter", () => activate(item));
    item.addEventListener("click", () => activate(item));
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate(item);
      }
    });
  });
}

function initUseCaseSlide() {
  const slides = [...document.querySelectorAll(".uc_slide_item")];
  const prevBtn = document.querySelector("[data-uc-slide-prev-btn]");
  const nextBtn = document.querySelector("[data-uc-slide-next-btn]");
  const curEl = document.querySelector("[data-uc-slide-current]");
  const totalEl = document.querySelector("[data-uc-slide-total]");
  const bar = document.querySelector("[data-uc-slide-progress-bar]");

  if (!slides.length) return;
  let index = 0;

  if (totalEl) totalEl.textContent = String(slides.length);

  function show(nextIdx) {
    index = ((nextIdx % slides.length) + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle("is-active", i === index));
    if (curEl) curEl.textContent = String(index + 1);
    if (bar) bar.style.transform = `scaleX(${(index + 1) / slides.length})`;
  }

  prevBtn?.addEventListener("click", () => show(index - 1));
  nextBtn?.addEventListener("click", () => show(index + 1));
  show(0);
}

/* ==================== 7. MOBILE MENU & CLI/API SWITCHERS ==================== */
function initMobileMenu() {
  const btn = document.querySelector("[data-menu-button]");
  const panel = document.querySelector("[data-menu-panel]");
  if (!btn || !panel) return;

  function setOpen(open) {
    btn.classList.toggle("is-open", open);
    panel.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
    panel.setAttribute("aria-hidden", String(!open));
  }

  btn.addEventListener("click", () => setOpen(!panel.classList.contains("is-open")));
  panel.querySelectorAll("[data-mobile-nav]").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });
}

function initSwitchers() {
  // Footer switch
  const fDesBtn = document.querySelector("[data-footer-switch-des-btn]");
  const fDevBtn = document.querySelector("[data-footer-switch-dev-btn]");
  const fDesLinks = document.querySelectorAll("[data-footer-switch-des-link]");
  const fDevLinks = document.querySelectorAll("[data-footer-switch-dev-link]");

  if (fDesBtn && fDevBtn) {
    const toggleFooter = (des) => {
      fDesBtn.classList.toggle("is-active", des);
      fDevBtn.classList.toggle("is-active", !des);
      fDesLinks.forEach((el) => el.classList.toggle("is-active", des));
      fDevLinks.forEach((el) => el.classList.toggle("is-active", !des));
    };
    fDesBtn.addEventListener("click", () => toggleFooter(true));
    fDevBtn.addEventListener("click", () => toggleFooter(false));
  }

  // Mobile menu switch
  const mDesBtn = document.querySelector("[data-menu-switch-des-btn]");
  const mDevBtn = document.querySelector("[data-menu-switch-dev-btn]");
  const mDesLinks = document.querySelectorAll("[data-menu-switch-des-link]");
  const mDevLinks = document.querySelectorAll("[data-menu-switch-dev-link]");

  if (mDesBtn && mDevBtn) {
    const toggleMenu = (des) => {
      mDesBtn.classList.toggle("is-active", des);
      mDevBtn.classList.toggle("is-active", !des);
      mDesLinks.forEach((el) => el.classList.toggle("is-active", des));
      mDevLinks.forEach((el) => el.classList.toggle("is-active", !des));
    };
    mDesBtn.addEventListener("click", () => toggleMenu(true));
    mDevBtn.addEventListener("click", () => toggleMenu(false));
  }
}

/* ==================== 8. INTERACTIVE 2D PHYSICS LETTER-PILE FOOTER ==================== */
function initLetterPile() {
  const canvas = $("letter-pile-canvas");
  const stage = $("letter-pile-stage");
  const resetBtn = $("reset-pile-btn");
  if (!canvas || !stage || reducedMotion) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const letters = "TOGGLETRUTH".split("");
  let width = 0;
  let height = 0;
  let dpr = 1;
  let bodies = [];
  let dragged = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let lastPointer = { x: -999, y: -999, vx: 0, vy: 0 };
  let isVisible = false;
  let rafId = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = stage.clientWidth;
    height = stage.clientHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
  }

  function spawn() {
    resize();
    const blockSize = Math.max(40, Math.min(68, width / 14));
    const startX = Math.max(36, (width - letters.length * (blockSize * 0.92)) / 2);

    bodies = letters.map((char, idx) => ({
      char,
      size: blockSize,
      r: blockSize * 0.48,
      x: startX + idx * (blockSize * 0.92) + (Math.random() - 0.5) * 14,
      y: -40 - idx * 32 - Math.random() * 40,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 0,
      angle: (Math.random() - 0.5) * 0.5,
      vAngle: (Math.random() - 0.5) * 0.04,
      accent: idx === 0 || idx === 6 || idx === 10,
    }));
  }

  function step() {
    rafId = requestAnimationFrame(step);
    if (!isVisible || width === 0) return;

    const gravity = 0.42;
    const bounce = 0.52;
    const friction = 0.985;

    for (const b of bodies) {
      if (b === dragged) continue;
      b.vy += gravity;
      b.vx *= friction;
      b.vy *= 0.996;
      b.x += b.vx;
      b.y += b.vy;
      b.angle += b.vAngle;
      b.vAngle *= 0.96;

      // Floor / ceiling / walls
      if (b.y + b.r > height - 6) {
        b.y = height - 6 - b.r;
        b.vy = -b.vy * bounce;
        b.vx *= 0.92;
        if (Math.abs(b.vy) < 0.4) b.vy = 0;
        b.vAngle += b.vx * 0.002;
      }
      if (b.x - b.r < 6) {
        b.x = 6 + b.r;
        b.vx = Math.abs(b.vx) * bounce;
      } else if (b.x + b.r > width - 6) {
        b.x = width - 6 - b.r;
        b.vx = -Math.abs(b.vx) * bounce;
      }
    }

    // Circle-circle rigid collision resolution
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.r + b.r;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          if (a !== dragged) {
            a.x -= nx * overlap;
            a.y -= ny * overlap;
          }
          if (b !== dragged) {
            b.x += nx * overlap;
            b.y += ny * overlap;
          }

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const impulse = -(1 + bounce) * velAlongNormal * 0.5;
            if (a !== dragged) {
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
              a.vAngle -= nx * 0.015;
            }
            if (b !== dragged) {
              b.vx += impulse * nx;
              b.vy += impulse * ny;
              b.vAngle += nx * 0.015;
            }
          }
        }
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    for (const b of bodies) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      const s = b.size;
      ctx.fillStyle = b.accent ? "#c6fb50" : "#ffffff";
      ctx.beginPath();
      ctx.roundRect(-s / 2, -s / 2, s, s, 8);
      ctx.fill();

      ctx.fillStyle = "#0a0a0a";
      ctx.font = `700 ${Math.round(s * 0.62)}px "Oswald", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.char, 0, 2);

      ctx.restore();
    }
  }

  function pointerCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener("pointerdown", (e) => {
    const pt = pointerCoords(e);
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (Math.hypot(pt.x - b.x, pt.y - b.y) <= b.r * 1.1) {
        dragged = b;
        dragOffsetX = b.x - pt.x;
        dragOffsetY = b.y - pt.y;
        b.vx = 0;
        b.vy = 0;
        canvas.setPointerCapture(e.pointerId);
        break;
      }
    }
    lastPointer = { ...pt, vx: 0, vy: 0 };
  });

  canvas.addEventListener("pointermove", (e) => {
    const pt = pointerCoords(e);
    const vx = pt.x - lastPointer.x;
    const vy = pt.y - lastPointer.y;
    if (dragged) {
      dragged.x = pt.x + dragOffsetX;
      dragged.y = pt.y + dragOffsetY;
      dragged.vx = vx * 0.8;
      dragged.vy = vy * 0.8;
    } else {
      // Gentle cursor wake impulse
      for (const b of bodies) {
        const d = Math.hypot(pt.x - b.x, pt.y - b.y);
        if (d < b.r * 1.5 && d > 1) {
          b.vx += ((b.x - pt.x) / d) * 0.9 + vx * 0.08;
          b.vy += ((b.y - pt.y) / d) * 0.9 + vy * 0.08 - 0.35;
        }
      }
    }
    lastPointer = { ...pt, vx, vy };
  });

  canvas.addEventListener("pointerup", () => {
    dragged = null;
  });

  resetBtn?.addEventListener("click", spawn);
  window.addEventListener("resize", resize);

  const observer = new IntersectionObserver(
    (entries) => {
      const wasVisible = isVisible;
      isVisible = entries[0]?.isIntersecting ?? false;
      if (isVisible && !wasVisible && bodies.length === 0) spawn();
    },
    { threshold: 0.05 }
  );
  observer.observe(stage);

  rafId = requestAnimationFrame(step);
  window.addEventListener("beforeunload", () => cancelAnimationFrame(rafId));
}

/* ==================== 9. TOGGLETRUTH CLI WIRING & RENDERERS ==================== */
function switchCommandTab(tabName) {
  document.querySelectorAll("[data-cmd-tab]").forEach((btn) => {
    const active = btn.dataset.cmdTab === tabName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  if (auditForm) auditForm.hidden = tabName !== "audit";
  if (proposeForm) proposeForm.hidden = tabName !== "propose";
}

function setFieldError(id, message) {
  const input = $(id);
  const error = $(id + "-error");
  if (!input || !error) return;
  if (message) {
    input.setAttribute("aria-invalid", "true");
    error.textContent = message;
    error.hidden = false;
  } else {
    input.removeAttribute("aria-invalid");
    error.textContent = "";
    error.hidden = true;
  }
}

function clearFieldErrors() {
  setFieldError("environment", "");
  setFieldError("experiment", "");
}

function liveFlags() {
  clearFieldErrors();
  let valid = true;
  const environment = $("environment").value.trim();
  const experiment = $("experiment").value.trim();
  if (!environment) {
    setFieldError("environment", "Add the environment key, or use the offline fixtures below.");
    valid = false;
  }
  if (!experiment) {
    setFieldError("experiment", "Add the experiment id, or use the offline fixtures below.");
    valid = false;
  }
  if (!valid) {
    $("environment").focus();
    return null;
  }
  const flags = {
    environment,
    experiment,
    json: true,
  };
  const apiUrl = $("api-url").value.trim();
  const token = $("token").value;
  if (apiUrl) flags["api-url"] = apiUrl;
  if (token) flags.token = token;
  return flags;
}

async function invoke(command, flags) {
  const response = await fetch("/api/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command, flags }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `The console returned ${response.status}.`);
  }
  return data;
}

function setPending(button, label) {
  pending = true;
  if (button) {
    const labelEl = button.querySelector(".btn_main_text") || button;
    if (button.dataset.original === undefined) button.dataset.original = labelEl.textContent;
    button.setAttribute("aria-disabled", "true");
    labelEl.textContent = label;
  }
}

function clearPending(button) {
  pending = false;
  if (button) {
    const labelEl = button.querySelector(".btn_main_text") || button;
    button.removeAttribute("aria-disabled");
    labelEl.textContent = button.dataset.original || "Run check";
    delete button.dataset.original;
  }
}

function showSkeleton() {
  resultShell.removeAttribute("data-verdict");
  resultTag.textContent = "running";
  resultTitle.textContent = "Result";
  resultSubtitle.textContent = "Reading the experiment…";
  resultContent.innerHTML = `
    <div class="skeleton-grid" aria-hidden="true">
      <div class="skeleton-line tall"></div>
      <div class="skeleton-line wide"></div>
      <div class="skeleton-line mid"></div>
      <div class="skeleton-line wide"></div>
    </div>`;
  rawOutput.hidden = true;
}

function setRaw(text, label) {
  rawCode.textContent = text;
  rawLabel.textContent = label;
  rawOutput.hidden = false;
}

function ledgerRow(name, state, value) {
  return `<div class="ledger-row" data-state="${esc(state)}">
    <span class="ledger-name">${esc(name)}</span>
    <span class="ledger-mark" aria-hidden="true"></span>
    <span class="ledger-value">${esc(value)}</span>
  </div>`;
}

function renderCheck(stdout) {
  let result;
  try {
    result = JSON.parse(stdout);
  } catch {
    throw new Error("The console returned text instead of a result. Check the raw output.");
  }
  const verdict = result.verdict || "INCONCLUSIVE";
  const tone = verdict === "TRUSTWORTHY" ? "good" : verdict === "INVALID" ? "bad" : "warn";
  const inference = result.inference;

  const freshness = result.lastErrorAt
    ? ["fail", `refresh failed ${result.lastErrorAt}`]
    : result.asOf
      ? ["pass", `as of ${result.asOf}`]
      : ["hold", "fixture / no timestamp"];
  const srm =
    typeof result.srm === "number"
      ? [result.srm > 0.001 ? "pass" : "fail", `p = ${fmtP(result.srm)}`]
      : ["hold", "not evaluated"];
  const quarantine =
    typeof result.quarantined === "number"
      ? [result.quarantined === 0 ? "pass" : "hold", `${result.quarantined} quarantined`]
      : ["hold", "not available"];
  const interval = inference
    ? [verdict === "TRUSTWORTHY" ? "pass" : "hold", `${pct(inference.ciLow)} to ${pct(inference.ciHigh)}`]
    : ["hold", "withheld"];

  const metrics = [];
  if (inference) {
    metrics.push(["Lift", pct(inference.lift)]);
    metrics.push(["95% interval", `${pct(inference.ciLow)} to ${pct(inference.ciHigh)}`]);
    metrics.push(["Chance to win", pct(inference.chanceToWin)]);
  }
  metrics.push(["SRM p", fmtP(result.srm)]);
  if (typeof result.expectedLoss === "number") {
    metrics.push(["Expected loss", `${(result.expectedLoss * 100).toFixed(2)}% of lift`]);
  }

  resultShell.dataset.verdict = verdict;
  resultTag.textContent = `exit ${result.exitCode ?? 0}`;
  resultTitle.textContent = "Verdict";
  resultSubtitle.textContent = result.featureName ? `Flag: ${result.featureName}` : "Audit complete";
  resultContent.innerHTML = `
    <div class="verdict-line">
      <p class="verdict-word ${tone}">${esc(verdict)}</p>
      <span class="verdict-meta">${esc(result.control || "control")} → ${esc(result.treatment || "variant")}</span>
    </div>
    <div class="ledger">
      ${ledgerRow("Freshness", ...freshness)}
      ${ledgerRow("Split", ...srm)}
      ${ledgerRow("Quarantine", ...quarantine)}
      ${ledgerRow("Interval", ...interval)}
    </div>
    <dl class="metric-grid">
      ${metrics.map(([name, value]) => `<div class="metric"><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join("")}
    </dl>
    ${
      result.reasons?.length
        ? `<ul class="reasons">${result.reasons.map((reason) => `<li>${esc(reason)}</li>`).join("")}</ul>`
        : ""
    }`;
  setRaw(stdout, "json");
  return verdict;
}

function renderExposures(stdout) {
  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    throw new Error("The console returned text instead of an exposure report.");
  }
  const variants = Object.entries(report.perVariant || {});
  resultShell.removeAttribute("data-verdict");
  resultTag.textContent = "exposures";
  resultTitle.textContent = "Exposures";
  resultSubtitle.textContent = report.asOf ? `As of ${report.asOf}` : "Current exposure snapshot";
  resultContent.innerHTML = `
    <div class="ledger">
      ${variants.map(([name, count]) => ledgerRow(name, "pass", `${count} exposures`)).join("")}
      ${ledgerRow("Excluded", report.excluded ? "hold" : "pass", `${report.excluded || 0} identities`)}
      ${ledgerRow("Buckets", "hold", `${report.buckets || 0} time buckets`)}
    </div>
    <p class="verdict-meta">Flagsmith quarantines identities exposed to more than one variant. A small share is normal; a growing share makes check return INVALID.</p>`;
  setRaw(stdout, "json");
}

function renderTextResult(stdout, title) {
  resultShell.removeAttribute("data-verdict");
  resultTag.textContent = title.toLowerCase();
  resultTitle.textContent = title;
  resultSubtitle.textContent = "Output generated directly by the local CLI.";
  const firstLine = stdout.split("\n")[0] || "";
  resultContent.innerHTML = `<p class="verdict-word good">${esc(firstLine)}</p>`;
  setRaw(stdout, "text");
  rawOutput.open = true;
}

async function runDemo(kind, button) {
  if (pending) return;
  showSkeleton();
  liveMessage.textContent = "";
  setPending(button, "Loading…");
  try {
    if (kind === "exposures") {
      const result = await invoke("exposures", { demo: true, json: true });
      renderExposures(result.stdout);
      liveMessage.textContent = "Deterministic exposure fixture loaded.";
    } else {
      const result = await invoke("check", { demo: true, scenario: kind, json: true });
      const verdict = renderCheck(result.stdout);
      liveMessage.textContent = `Demo loaded: ${verdict}. No Flagsmith instance was contacted.`;
    }
  } catch (error) {
    resultTag.textContent = "error";
    resultTitle.textContent = "Could not load the demo";
    resultContent.innerHTML = `<p class="error-text">${esc(error.message)}</p>`;
    liveMessage.textContent = "Check that the local console is running and try again.";
  } finally {
    clearPending(button);
  }
}

function bindFormsAndActions() {
  document.querySelectorAll("[data-cmd-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchCommandTab(btn.dataset.cmdTab));
  });

  document.querySelectorAll("[data-jump-mode]").forEach((link) => {
    link.addEventListener("click", () => {
      const mode = link.dataset.jumpMode;
      if (mode === "propose") switchCommandTab("propose");
      else switchCommandTab("audit");
    });
  });

  document.querySelectorAll("[data-jump-demo]").forEach((link) => {
    link.addEventListener("click", () => runDemo(link.dataset.jumpDemo, null));
  });

  auditForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending) return;
    const button = event.submitter;
    const action = button?.dataset.action || "check";
    const flags = liveFlags();
    if (!flags) return;
    showSkeleton();
    liveMessage.textContent = "";
    setPending(button, action === "check" ? "Checking…" : "Reading…");
    try {
      const result = await invoke(action, flags);
      if (action === "check") {
        const verdict = renderCheck(result.stdout);
        liveMessage.textContent = `Verdict: ${verdict}.`;
      } else {
        renderExposures(result.stdout);
        liveMessage.textContent = "Exposures loaded.";
      }
    } catch (error) {
      resultTag.textContent = "error";
      resultTitle.textContent = "Audit failed";
      resultSubtitle.textContent = "The audit did not complete.";
      resultContent.innerHTML = `<p class="error-text">${esc(error.message)}</p>`;
      liveMessage.textContent = "Check the API URL, environment key and token, then run again.";
    } finally {
      clearPending(button);
    }
  });

  proposeForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending) return;
    const button = event.submitter;
    const errEl = $("propose-error");
    if (errEl) errEl.hidden = true;

    const request = $("propose-request").value.trim();
    const flag = $("propose-flag").value.trim();
    const metric = $("propose-metric").value.trim();
    const variant = $("propose-variant").value.trim();
    const approve = $("propose-approve").checked;

    if (!request) {
      if (errEl) {
        errEl.textContent = "Provide a hypothesis or request description for --request.";
        errEl.hidden = false;
      }
      $("propose-request").focus();
      return;
    }

    showSkeleton();
    setPending(button, "Generating…");
    try {
      const result = await invoke("propose", {
        request,
        ...(flag ? { flag } : {}),
        ...(metric ? { metric } : {}),
        ...(variant ? { variant } : {}),
        ...(approve ? { approve: true } : {}),
      });
      renderTextResult(result.stdout || result.stderr, "Propose PR");
      liveMessage.textContent = "Experiment proposal spec generated.";
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message;
        errEl.hidden = false;
      }
    } finally {
      clearPending(button);
    }
  });

  preflightForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending) return;
    const button = event.submitter;
    const error = $("preflight-error");
    error.hidden = true;
    const values = {
      baseline: Number($("baseline").value),
      mde: Number($("mde").value),
      traffic: Number($("traffic").value),
      "days-until": Number($("days-until").value),
    };
    if (
      Object.values(values).some((value) => !Number.isFinite(value) || value <= 0) ||
      values.baseline >= 100 ||
      values.mde >= 100
    ) {
      error.textContent = "Use positive numbers below 100 for rates and positive counts for traffic and days.";
      error.hidden = false;
      return;
    }
    const flags = {
      baseline: values.baseline / 100,
      mde: values.mde / 100,
      traffic: values.traffic,
      "days-until": values["days-until"],
    };
    setPending(button, "Estimating…");
    try {
      const result = await invoke("preflight", flags);
      preflightResult.textContent = result.stdout;
      renderTextResult(result.stdout, "Preflight");
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    } finally {
      clearPending(button);
    }
  });

  document.querySelectorAll("[data-demo]").forEach((button) => {
    button.addEventListener("click", () => runDemo(button.dataset.demo, button));
  });

  $("copy-raw")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    try {
      await navigator.clipboard.writeText(rawCode.textContent);
      button.textContent = "Copied";
      setTimeout(() => {
        button.textContent = "Copy";
      }, 1200);
    } catch {
      button.textContent = "Select text";
    }
  });
}

async function readConfig() {
  try {
    const response = await fetch("/api/config");
    const config = await response.json();
    if (config.apiUrl && $("api-url")) $("api-url").value = config.apiUrl;
    const stateEl = $("config-state");
    if (stateEl) {
      stateEl.textContent = config.tokenConfigured ? "Server token ready" : "Token per request";
    }
    document.querySelector(".status-dot")?.classList.add("ready");
  } catch {
    const stateEl = $("config-state");
    if (stateEl) stateEl.textContent = "Local config offline";
  }
}

/* ==================== BOOTSTRAP ==================== */
prepareTextMasks();
readConfig();
bindFormsAndActions();
initCurtainLinks();
initScrollEffects();
initCursorReveal();
initHeroRibbonCanvas();
initGallery();
initPrincipleList();
initUseCaseSlide();
initMobileMenu();
initSwitchers();
initLetterPile();

initLoader(() => {
  triggerVisibleReveals();
});
