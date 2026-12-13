(() => {
  const HERO_CAST = [{"id": 1, "w": 267, "h": 300, "bw": "./assets/cast/doc_01_bw.webp?v=4", "color": "./assets/cast/doc_01_anim.gif?v=4"}, {"id": 2, "w": 250, "h": 300, "bw": "./assets/cast/doc_02_bw.webp?v=4", "color": "./assets/cast/doc_02_anim.gif?v=4"}, {"id": 3, "w": 245, "h": 300, "bw": "./assets/cast/doc_03_bw.webp?v=4", "color": "./assets/cast/doc_03_anim.gif?v=4"}, {"id": 4, "w": 316, "h": 300, "bw": "./assets/cast/doc_04_bw.webp?v=4", "color": "./assets/cast/doc_04_anim.gif?v=4"}, {"id": 5, "w": 286, "h": 300, "bw": "./assets/cast/doc_05_bw.webp?v=4", "color": "./assets/cast/doc_05_anim.gif?v=4"}, {"id": 6, "w": 272, "h": 300, "bw": "./assets/cast/doc_06_bw.webp?v=4", "color": "./assets/cast/doc_06_anim.gif?v=4"}, {"id": 7, "w": 245, "h": 300, "bw": "./assets/cast/doc_07_bw.webp?v=4", "color": "./assets/cast/doc_07_anim.gif?v=4"}, {"id": 8, "w": 267, "h": 300, "bw": "./assets/cast/doc_08_bw.webp?v=4", "color": "./assets/cast/doc_08_anim.gif?v=4"}, {"id": 9, "w": 235, "h": 300, "bw": "./assets/cast/doc_09_bw.webp?v=4", "color": "./assets/cast/doc_09_anim.gif?v=4"}, {"id": 10, "w": 270, "h": 300, "bw": "./assets/cast/doc_10_bw.webp?v=4", "color": "./assets/cast/doc_10_anim.gif?v=4"}, {"id": 11, "w": 280, "h": 300, "bw": "./assets/cast/doc_11_bw.webp?v=4", "color": "./assets/cast/doc_11_anim.gif?v=4"}, {"id": 12, "w": 287, "h": 300, "bw": "./assets/cast/doc_12_bw.webp?v=4", "color": "./assets/cast/doc_12_anim.gif?v=4"}, {"id": 13, "w": 231, "h": 300, "bw": "./assets/cast/doc_13_bw.webp?v=4", "color": "./assets/cast/doc_13_anim.gif?v=4"}, {"id": 14, "w": 288, "h": 300, "bw": "./assets/cast/doc_14_bw.webp?v=4", "color": "./assets/cast/doc_14_anim.gif?v=4"}, {"id": 15, "w": 277, "h": 300, "bw": "./assets/cast/doc_15_bw.webp?v=4", "color": "./assets/cast/doc_15_anim.gif?v=4"}, {"id": 16, "w": 253, "h": 300, "bw": "./assets/cast/doc_16_bw.webp?v=4", "color": "./assets/cast/doc_16_anim.gif?v=4"}];

  // ===================== 1. LAYERED CLINICIAN COLLAGE HERO =====================
  const heroState = {
    mode: 'spotlight', // 'spotlight' | 'color' | 'bw'
    slots: [],
    eligible: [],
    cursor: 0,
    litSlot: null,
    timer: null,
    resizeTimer: null
  };

  function buildHeroCollage() {
    const stage = document.getElementById('hero-collage-layer');
    const heroSection = document.querySelector('.hilos-hero');
    const homeView = document.getElementById('view-home');
    if (!stage || !heroSection || (homeView && homeView.classList.contains('hidden'))) return;

    const rect = heroSection.getBoundingClientRect();
    const vw = Math.round(rect.width) || window.innerWidth || 1440;
    const vh = Math.round(rect.height) || window.innerHeight || 820;

    const baseH = Math.round(Math.max(178, Math.min(238, Math.min(vh * 0.275, vw * 0.175))));
    const dx = Math.round(baseH * 0.62);
    const dy = Math.round(baseH * 0.56);

    const startY = -Math.round(baseH * 0.16);
    const numRows = Math.ceil((vh - startY + baseH * 0.14) / dy) + 1;
    const startX = -Math.round(baseH * 0.44);
    const numCols = Math.ceil((vw - startX + baseH * 0.44) / dx) + 1;

    stage.innerHTML = '';
    stage.setAttribute('data-mode', heroState.mode);
    stage.removeAttribute('data-hover-ready');
    stage.onmousemove = () => {
      stage.setAttribute('data-hover-ready', '1');
      stage.onmousemove = null;
    };

    heroState.slots = [];
    heroState.litSlot = null;

    function hash2(r, c, salt) {
      let n = (r * 374761393 + c * 668265263 + salt * 1442695041) | 0;
      n = ((n ^ (n >> 13)) * 1274126177) | 0;
      return ((n ^ (n >> 16)) >>> 0) / 4294967295;
    }

    const gridCast = [];
    const castCount = HERO_CAST.length;
    const usageCount = new Array(castCount).fill(0);
    const frag = document.createDocumentFragment();

    for (let r = 0; r < numRows; r++) {
      gridCast[r] = [];
      const stagger = (r % 2 === 1) ? Math.round(dx * 0.5) : 0;

      for (let c = 0; c < numCols; c++) {
        const forbidden = new Set();
        if (c > 0) forbidden.add(gridCast[r][c - 1]);
        if (c > 1) forbidden.add(gridCast[r][c - 2]);
        if (r > 0) {
          for (let dc = -2; dc <= 2; dc++) {
            if (c + dc >= 0 && c + dc < numCols && gridCast[r - 1][c + dc] !== undefined) {
              forbidden.add(gridCast[r - 1][c + dc]);
            }
          }
        }
        if (r > 1) {
          for (let dc = -1; dc <= 1; dc++) {
            if (c + dc >= 0 && c + dc < numCols && gridCast[r - 2][c + dc] !== undefined) {
              forbidden.add(gridCast[r - 2][c + dc]);
            }
          }
        }

        let bestCand = 0;
        let bestScore = Infinity;
        for (let cand = 0; cand < castCount; cand++) {
          const penalty = forbidden.has(cand) ? 1000 : 0;
          const score = penalty + usageCount[cand] * 10 + hash2(r, c, 101 + cand) * 4.5;
          if (score < bestScore) {
            bestScore = score;
            bestCand = cand;
          }
        }
        gridCast[r][c] = bestCand;
        usageCount[bestCand]++;

        const item = HERO_CAST[bestCand];
        const personH = baseH;
        const personW = Math.round(personH * (item.w / item.h));

        const jitterX = Math.round((hash2(r, c, 13) - 0.5) * 14);
        const jitterY = Math.round((hash2(r, c, 29) - 0.5) * 10);
        const scaleVar = +(0.96 + hash2(r, c, 41) * 0.08).toFixed(3);
        const rotVar = +((hash2(r, c, 53) - 0.5) * 3.0).toFixed(2);
        const flipX = hash2(r, c, 71) > 0.58 ? -1 : 1;

        const cx = startX + c * dx + stagger + jitterX;
        const topY = startY + r * dy + jitterY;
        const leftX = Math.round(cx - personW / 2);

        const el = document.createElement('div');
        el.className = 'collage-person';
        el.style.left = leftX + 'px';
        el.style.top = topY + 'px';
        el.style.width = personW + 'px';
        el.style.height = personH + 'px';
        el.style.zIndex = String(10 + r * 12 + ((c * 3 + r) % 4));
        el.style.setProperty('--sc', String(scaleVar));
        el.style.setProperty('--fx', String(flipX));
        el.style.setProperty('--rot', rotVar + 'deg');

        const bwImg = document.createElement('img');
        bwImg.className = 'cast-img cast-bw';
        bwImg.src = item.bw;
        bwImg.alt = '';
        bwImg.draggable = false;

        const colorImg = document.createElement('img');
        colorImg.className = 'cast-img cast-color';
        colorImg.src = item.color;
        colorImg.alt = '';
        colorImg.draggable = false;

        el.appendChild(bwImg);
        el.appendChild(colorImg);

        const slotObj = {
          el,
          castId: item.id,
          cx,
          topY,
          personW,
          personH,
          headY: topY + personH * 0.30
        };

        el.addEventListener('click', (e) => {
          e.stopPropagation();
          if (heroState.mode !== 'spotlight') setHeroMode('spotlight');
          highlightSlot(slotObj);
          restartSpotlightTimer();
        });

        frag.appendChild(el);
        heroState.slots.push(slotObj);
      }
    }

    stage.appendChild(frag);

    const heroRect = heroSection.getBoundingClientRect();
    const blockers = [
      document.querySelector('.hilos-hero-card'),
      document.querySelector('.hilos-pill-nav'),
      document.getElementById('hero-collage-controls')
    ]
      .filter(Boolean)
      .map((el) => {
        const b = el.getBoundingClientRect();
        return {
          left: b.left - heroRect.left,
          right: b.right - heroRect.left,
          top: b.top - heroRect.top,
          bottom: b.bottom - heroRect.top,
          width: b.width,
          height: b.height
        };
      })
      .filter((b) => b.width > 0 && b.height > 0);

    function isBlocked(x0, y0, x1, y1, pad) {
      for (const b of blockers) {
        if (x1 > b.left - pad && x0 < b.right + pad && y1 > b.top - pad && y0 < b.bottom + pad) {
          return true;
        }
      }
      return false;
    }

    const leftVis = [];
    const rightVis = [];
    const marginX = Math.max(52, Math.round(baseH * 0.25));
    for (const s of heroState.slots) {
      if (s.cx < marginX || s.cx > vw - marginX) continue;
      if (s.headY < 48 || s.headY > vh - 78) continue;
      if (isBlocked(s.cx - s.personW * 0.28, s.topY + s.personH * 0.04, s.cx + s.personW * 0.28, s.topY + s.personH * 0.56, 10)) continue;
      if (s.cx < vw * 0.5) leftVis.push(s);
      else rightVis.push(s);
    }

    function shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    }
    shuffle(leftVis);
    shuffle(rightVis);

    const interleaved = [];
    const maxLen = Math.max(leftVis.length, rightVis.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < leftVis.length) interleaved.push(leftVis[i]);
      if (i < rightVis.length) interleaved.push(rightVis[i]);
    }

    heroState.eligible = interleaved;
    heroState.cursor = 0;

    if (heroState.mode === 'spotlight' && heroState.eligible.length) {
      highlightSlot(heroState.eligible[0]);
      heroState.cursor = 1 % heroState.eligible.length;
      restartSpotlightTimer();
    }
    updateHeroModeButtons();
  }

  function highlightSlot(slotObj) {
    if (heroState.litSlot && heroState.litSlot.el) {
      heroState.litSlot.el.classList.remove('is-lit');
    }
    heroState.litSlot = slotObj || null;
    if (slotObj && slotObj.el) {
      slotObj.el.classList.add('is-lit');
    }
  }

  function stepSpotlight() {
    const homeView = document.getElementById('view-home');
    if (homeView && homeView.classList.contains('hidden')) return;
    if (heroState.mode !== 'spotlight' || !heroState.eligible.length) return;
    const list = heroState.eligible;
    const prevId = heroState.litSlot ? heroState.litSlot.castId : -1;
    let nextSlot = list[heroState.cursor % list.length];
    let guard = 0;
    while (nextSlot.castId === prevId && list.length > 2 && guard < list.length) {
      heroState.cursor = (heroState.cursor + 1) % list.length;
      nextSlot = list[heroState.cursor];
      guard++;
    }
    heroState.cursor = (heroState.cursor + 1) % list.length;
    highlightSlot(nextSlot);
  }

  function restartSpotlightTimer() {
    clearInterval(heroState.timer);
    heroState.timer = null;
    if (heroState.mode === 'spotlight') {
      heroState.timer = setInterval(stepSpotlight, 2200);
    }
  }

  function setHeroMode(mode) {
    heroState.mode = mode;
    const stage = document.getElementById('hero-collage-layer');
    if (stage) stage.setAttribute('data-mode', mode);
    if (mode === 'spotlight') {
      if (!heroState.litSlot && heroState.eligible.length) highlightSlot(heroState.eligible[0]);
      restartSpotlightTimer();
    } else {
      clearInterval(heroState.timer);
      heroState.timer = null;
      if (mode === 'bw') highlightSlot(null);
    }
    updateHeroModeButtons();
  }

  function updateHeroModeButtons() {
    ['spotlight', 'color', 'bw'].forEach((m) => {
      const btn = document.getElementById('hero-mode-' + m);
      if (btn) btn.classList.toggle('is-active', heroState.mode === m);
    });
  }

  window.setMedPassHeroMode = setHeroMode;
  window.rebuildMedPassHeroCollage = buildHeroCollage;

  // ===================== 2. BOTTOM-RIGHT TALKING FEMALE DOCTORS HUDDLE =====================
  const CORNER_DOCS_META = {
    left:  { name: 'Dr. Elena, MD',     role: 'Attending MD',       dot: '#b7d5f6', tailLeft: 58  },
    mid:   { name: 'Dr. Priya, PharmD', role: 'Lead Pharmacist',    dot: '#f7cee0', tailLeft: 136 },
    right: { name: 'Nurse Maya, NP',    role: 'Nurse Practitioner', dot: '#f8b9a3', tailLeft: 212 }
  };
  const CORNER_DIALOGUE = [
    { who: 'left',  text: 'Heads up team — scan the resident wristband first so Epic allergies and vital holds load automatically.' },
    { who: 'mid',   text: 'Good catch, Elena! Every recorded dose also generates an HL7v2 RAS^O17 write-back payload for Epic Bridges.' },
    { who: 'right', text: 'And if two iPads scan the same order at once, our central server blocks the double-dose with HTTP 409!' },
    { who: 'left',  text: 'Remember Eleanor Vance has a Heart Rate hold below 60 bpm on Metoprolol — log a fresh bedside pulse if needed.' },
    { who: 'mid',   text: 'All QR codes carry signed opaque IDs only — zero PHI or drug names ever printed on wristbands.' },
    { who: 'right', text: 'Every 5-Rights safety check is green so far this shift — tap any of us anytime!' }
  ];
  const cornerState = { idx: 0, timer: null, collapsed: false };

  function renderCornerLine(idx, animate) {
    cornerState.idx = ((idx % CORNER_DIALOGUE.length) + CORNER_DIALOGUE.length) % CORNER_DIALOGUE.length;
    const line = CORNER_DIALOGUE[cornerState.idx];
    const meta = CORNER_DOCS_META[line.who];
    const bubble = document.getElementById('corner-bubble');
    const dot = document.getElementById('corner-speaker-dot');
    const nameEl = document.getElementById('corner-speaker-name');
    const roleEl = document.getElementById('corner-speaker-role');
    const textEl = document.getElementById('corner-bubble-text');
    const tailEl = document.getElementById('corner-bubble-tail');
    const dotsEl = document.getElementById('corner-step-dots');
    if (!bubble || !textEl) return;

    const apply = () => {
      if (dot) dot.style.background = meta.dot;
      if (nameEl) nameEl.textContent = meta.name;
      if (roleEl) roleEl.textContent = '· ' + meta.role;
      textEl.textContent = '“' + line.text + '”';
      if (tailEl) tailEl.style.left = meta.tailLeft + 'px';
      ['left', 'mid', 'right'].forEach((k) => {
        const btn = document.getElementById('corner-doc-' + k);
        const speaking = k === line.who;
        if (btn) {
          btn.classList.toggle('is-speaking', speaking);
          const img = btn.querySelector('img');
          const nextSrc = `./assets/corner/doc_${k}_${speaking ? 'talk' : 'idle'}.gif?v=4`;
          if (img && img.getAttribute('src') !== nextSrc) {
            img.setAttribute('src', nextSrc);
          }
        }
      });
      if (dotsEl) {
        dotsEl.innerHTML = CORNER_DIALOGUE.map((_, i) =>
          `<span class="corner-dot ${i === cornerState.idx ? 'active' : ''}"></span>`
        ).join('');
      }
      bubble.classList.remove('is-swapping');
    };

    if (animate) {
      bubble.classList.add('is-swapping');
      setTimeout(apply, 160);
    } else {
      apply();
    }
  }

  function restartCornerTimer() {
    clearInterval(cornerState.timer);
    if (!cornerState.collapsed) {
      cornerState.timer = setInterval(() => {
        const appView = document.getElementById('view-app');
        if (appView && appView.classList.contains('hidden')) return;
        renderCornerLine(cornerState.idx + 1, true);
      }, 4600);
    }
  }

  window.advanceCornerChat = function () {
    renderCornerLine(cornerState.idx + 1, true);
    restartCornerTimer();
  };

  window.speakFromCornerDoc = function (who) {
    for (let off = 1; off <= CORNER_DIALOGUE.length; off++) {
      const cand = (cornerState.idx + off) % CORNER_DIALOGUE.length;
      if (CORNER_DIALOGUE[cand].who === who) {
        renderCornerLine(cand, true);
        restartCornerTimer();
        return;
      }
    }
  };

  window.toggleCornerDoctors = function (collapse) {
    cornerState.collapsed = !!collapse;
    const w = document.getElementById('corner-doctors-widget');
    if (w) w.classList.toggle('is-collapsed', cornerState.collapsed);
    if (cornerState.collapsed) {
      clearInterval(cornerState.timer);
      cornerState.timer = null;
    } else {
      restartCornerTimer();
    }
  };

  window.addEventListener('resize', () => {
    clearTimeout(heroState.resizeTimer);
    heroState.resizeTimer = setTimeout(buildHeroCollage, 160);
  });

  document.addEventListener('DOMContentLoaded', () => {
    requestAnimationFrame(() => {
      buildHeroCollage();
      renderCornerLine(0, false);
      if (window.innerWidth <= 640) {
        window.toggleCornerDoctors(true);
      } else {
        restartCornerTimer();
      }
    });
  });
})();
