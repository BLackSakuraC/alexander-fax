/* ==========================================================================
   EVIL MI MI HQ · PURE-3D DIEGETIC FAX & BIRTHDAY RITUAL CONTROLLER
   Zero outer HUD · Direct 3D machine key control · Silky 60/120fps RAF
   thermal-stepper paper ejection · Pure-3D zoom-in reading & on-paper UV
   hotspots · Desk-mounted 3D Birthday Cake ritual · Crisp Web Audio synth ·
   VIP Voucher 1200×680 PNG export · Retina confetti · GPU visibility lifecycle
   ========================================================================== */

(() => {
  const TOTAL_PAGES = 7;
  const SINGLE_EJECT_MS = 4100;
  const AUTO_EJECT_MS = 3200;
  const STEPPER_PULSES = 48; // Rhythmic thermal-stepper micro-pulses per sheet
  const NEXT_FEED_TRANSITION_MS = 280;
  const LCD_TOAST_MS = 1400;
  const DEFAULT_CAKE_PROMPT =
    "许个愿，对着麦克风吹灭蜡烛吧 · Make a wish & blow out the candles";

  /* ========================================================================
     APPLICATION STATE
     ======================================================================== */

  let soundEnabled = true;
  let receivedCount = 0;
  let isFeeding = false;
  let isAutoFeeding = false;
  let cancelAutoBatch = false;
  let sessionId = 0; // Monotonic guard against replay/cancel races

  // 3D scene & inspection lifecycle state
  let faxBooted = false;
  let inspectedPage = null; // 1..7 when zoomed into a 3D sheet or Page 6 cake, else null
  let ejectionRafId = null;
  let lcdTempTimer = null;
  let isPageHidden = Boolean(document.hidden);
  let lightboxOpen = false;

  // Web Audio state
  let audioCtx = null;
  let sharedNoiseBuffer = null;
  let fallbackMelodyTimer = null;
  let voicePlayId = 0;

  // Page 6 Cake & Mic state
  let micStream = null;
  let micSourceNode = null;
  let micRafId = null;
  let micListening = false;
  let customSongFailed = false;
  let fallbackHintTimer = null;
  let cakeAutoReturnTimer = null;
  let voiceFadeRafId = null;

  // Page 7 Voucher & Confetti state
  let voucherClaimed = false;
  let confettiRafId = null;

  const pageLabels = {
    1: "COVER SHEET",
    2: "HANDWRITTEN (1/3)",
    3: "HANDWRITTEN (2/3)",
    4: "HANDWRITTEN (3/3)",
    5: "BIRTHDAY DIRECTIVE",
    6: "3D BIRTHDAY CAKE",
    7: "VIP VOUCHER & HD",
  };

  /* ========================================================================
     MINIMAL PURE-3D DOM HOOKS (defensively null-guarded)
     ======================================================================== */

  const cursorHint = document.getElementById("cursorHint");

  // Page 6 borderless desk-cake ritual overlay
  const cakeRitualOverlay = document.getElementById("cakeRitualOverlay");
  const cakePromptMain = document.getElementById("cakePromptMain");
  const cakePromptFallback = document.getElementById("cakePromptFallback");
  const cakePromptMicLink = document.getElementById("cakePromptMicLink");
  const btnEnableMicText = document.getElementById("btnEnableMicText");
  const btnReplayVoice = document.getElementById("btnReplayVoice");
  const voiceStatusLabel = document.getElementById("voiceStatusLabel");
  const btnRelight3D = document.getElementById("btnRelight3D");
  const micPill = document.getElementById("micPill");
  const micBarFill = document.getElementById("micBarFill");
  const btnExitCake = document.getElementById("btnExitCake");

  // Media, Full-res HD Lightbox & Confetti
  const birthdayAudio = document.getElementById("birthdayAudio");
  const hdLightbox = document.getElementById("hdLightbox");
  const btnCloseLightbox = document.getElementById("btnCloseLightbox");
  const confettiCanvas = document.getElementById("confettiCanvas");

  const defaultVoiceLabel =
    (voiceStatusLabel && voiceStatusLabel.textContent.trim()) || "语音播放";

  /* ========================================================================
     UTILITIES
     ======================================================================== */

  function pad2(n) {
    return n < 10 ? `0${n}` : String(n);
  }

  function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function clearLcdTempTimer() {
    if (lcdTempTimer) {
      clearTimeout(lcdTempTimer);
      lcdTempTimer = null;
    }
  }

  function syncMachineHighlights() {
    window.FaxMachine3D?.setMachineHighlights?.({
      startPulse: !isFeeding && receivedCount < TOTAL_PAGES,
      receivedCount,
      soundEnabled,
    });
  }

  function restoreIdleLcd() {
    clearLcdTempTimer();
    if (isFeeding) return;

    const api = window.FaxMachine3D;
    if (!api || typeof api.updateLcd !== "function") return;

    if (receivedCount === 0) {
      api.updateLcd("INCOMING FAX · CHINA → USA", "PRESS [START] TO RECEIVE", 0);
    } else if (receivedCount < TOTAL_PAGES) {
      api.updateLcd(
        `PAGE ${pad2(receivedCount)}/${pad2(TOTAL_PAGES)} READY`,
        "CLICK PAPER · [START] NEXT",
        receivedCount / TOTAL_PAGES
      );
    } else {
      api.updateLcd(
        "RX COMPLETE · 7/7 READY",
        "CLICK PAPER OR KEYS 1-7",
        1
      );
    }
  }

  function flashLcdStatus(line1, line2, durationMs = LCD_TOAST_MS) {
    clearLcdTempTimer();
    window.FaxMachine3D?.updateLcd?.(line1, line2, receivedCount / TOTAL_PAGES);
    lcdTempTimer = setTimeout(() => {
      lcdTempTimer = null;
      if (!isFeeding) {
        restoreIdleLcd();
      }
    }, durationMs);
  }

  /* ========================================================================
     WHISPER-QUIET CURSOR HOVER MICRO-HINT (#cursorHint)
     ======================================================================== */

  function hideCursorHint() {
    if (!cursorHint) return;
    cursorHint.classList.remove("visible");
  }

  function handleHoverChange(info) {
    if (!cursorHint) return;
    if (isFeeding || lightboxOpen || !info || !info.label) {
      hideCursorHint();
      return;
    }

    const label = String(info.label).trim();
    if (!label) {
      hideCursorHint();
      return;
    }

    const slot = cursorHint.querySelector("[data-hint-text], .cursor-hint-text");
    if (slot) {
      slot.textContent = label;
    } else {
      cursorHint.textContent = label;
    }

    if (typeof info.x === "number" && Number.isFinite(info.x)) {
      cursorHint.style.setProperty("--cx", `${Math.round(info.x)}px`);
    }
    if (typeof info.y === "number" && Number.isFinite(info.y)) {
      cursorHint.style.setProperty("--cy", `${Math.round(info.y)}px`);
    }

    cursorHint.classList.toggle("is-pointer", Boolean(info.pointer));
    cursorHint.classList.add("visible");
  }

  /* ========================================================================
     WEB AUDIO API — REFINED RETRO STUDIO FAX & RITUAL SOUND SYNTHESIZER
     ======================================================================== */

  function ensureAudio() {
    if (!soundEnabled) return null;
    try {
      if (!audioCtx) {
        const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextCtor) return null;
        audioCtx = new AudioContextCtor();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function getSharedNoiseBuffer(ctx) {
    if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
      return sharedNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    sharedNoiseBuffer = buf;
    return buf;
  }

  function playMechanicalKeyClick() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.028);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  function playFaxHandshake() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.value = 0.068;

    // Gentle telephone-line bandpass filter so modem tones sound warm & studio-authentic
    const lineFilter = ctx.createBiquadFilter();
    lineFilter.type = "bandpass";
    lineFilter.frequency.value = 1650;
    lineFilter.Q.value = 0.85;
    lineFilter.connect(master);
    master.connect(ctx.destination);

    // CNG calling tone (1100 Hz)
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(1100, now);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.95, now + 0.024);
    g1.gain.setValueAtTime(0.95, now + 0.27);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc1.connect(g1);
    g1.connect(lineFilter);
    osc1.start(now);
    osc1.stop(now + 0.36);

    // CED answer + V.21 FSK handshake chirp
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(2100, now + 0.42);
    osc2.frequency.setValueAtTime(1650, now + 0.67);
    osc2.frequency.setValueAtTime(1850, now + 0.74);
    osc2.frequency.setValueAtTime(1650, now + 0.81);
    osc2.frequency.setValueAtTime(1850, now + 0.88);
    osc2.frequency.setValueAtTime(1650, now + 0.95);
    g2.gain.setValueAtTime(0.001, now + 0.42);
    g2.gain.linearRampToValueAtTime(0.82, now + 0.45);
    g2.gain.setValueAtTime(0.68, now + 0.98);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 1.08);
    osc2.connect(g2);
    g2.connect(lineFilter);
    osc2.start(now + 0.42);
    osc2.stop(now + 1.1);
  }

  function playStepperTick(stepIndex) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Subtle damped precision stepper body thump
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    const baseFreq = stepIndex % 2 === 0 ? 168 : 186;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.028);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.024, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);

    // 2. Crisp micro-tactile roller tooth tick (zero-alloc shared noise buffer)
    const src = ctx.createBufferSource();
    src.buffer = getSharedNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = stepIndex % 2 === 0 ? 2200 : 2550;
    bp.Q.value = 2.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.016, now + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    const offset = (stepIndex * 0.037) % 0.42;
    src.start(now, offset, 0.018);
  }

  function playPaperCutterSnick() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.14;

    // Sliding rotary blade paper shear
    const src = ctx.createBufferSource();
    src.buffer = getSharedNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1600, now);
    hp.frequency.exponentialRampToValueAtTime(3400, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start(now, 0.02, dur + 0.01);

    // Subtle metallic latch click at the end of the cut
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = "sine";
    click.frequency.setValueAtTime(1450, now + 0.045);
    click.frequency.exponentialRampToValueAtTime(420, now + 0.075);
    cg.gain.setValueAtTime(0.001, now + 0.045);
    cg.gain.linearRampToValueAtTime(0.028, now + 0.048);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    click.connect(cg);
    cg.connect(ctx.destination);
    click.start(now + 0.045);
    click.stop(now + 0.085);
  }

  function playDecodeChime() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.052, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  function playBirthdayMusicBoxFallback() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody = [
      [523.25, 0.0, 0.24],
      [523.25, 0.26, 0.18],
      [587.33, 0.46, 0.38],
      [523.25, 0.86, 0.38],
      [698.46, 1.26, 0.38],
      [659.25, 1.68, 0.72],
    ];
    melody.forEach(([freq, offset, dur]) => {
      const t = now + offset;
      // Warm celesta fundamental
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, t);
      g1.gain.setValueAtTime(0.001, t);
      g1.gain.linearRampToValueAtTime(0.058, t + 0.016);
      g1.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc1.connect(g1);
      g1.connect(ctx.destination);
      osc1.start(t);
      osc1.stop(t + dur + 0.03);

      // Gentle sparkling music-box overtone
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2, t);
      g2.gain.setValueAtTime(0.001, t);
      g2.gain.linearRampToValueAtTime(0.014, t + 0.01);
      g2.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.55);
      osc2.connect(g2);
      g2.connect(ctx.destination);
      osc2.start(t);
      osc2.stop(t + dur * 0.6);
    });
  }

  function playStampThud() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy ink-stamp body thud
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.12);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    // Subtle crisp paper slap
    const src = ctx.createBufferSource();
    src.buffer = getSharedNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.055, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(ctx.destination);
    src.start(now, 0.1, 0.05);
  }

  function playBlowWhoosh() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.36;

    const src = ctx.createBufferSource();
    src.buffer = getSharedNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(860, now);
    filter.frequency.exponentialRampToValueAtTime(190, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.045);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now, 0.05, dur + 0.02);
  }

  /* ========================================================================
     SILKY 60/120FPS RAF-DRIVEN 3D CURVED PAPER EJECTION
     ======================================================================== */

  function cancelActiveEjection() {
    if (ejectionRafId !== null) {
      cancelAnimationFrame(ejectionRafId);
      ejectionRafId = null;
    }
  }

  function updatePrintingLcd(pageNum, ratio, pct) {
    const pStr = pad2(pageNum);
    const totalStr = pad2(TOTAL_PAGES);
    const line2 = cancelAutoBatch ? "AUTO-FEED PAUSED" : (pageLabels[pageNum] || "");

    window.FaxMachine3D?.updateLcd?.(
      `PRINTING PG ${pStr}/${totalStr} · ${pct}%`,
      line2,
      (pageNum - 1 + ratio) / TOTAL_PAGES
    );
  }

  function ejectPage3D(
    pageNum,
    {
      durationMs = SINGLE_EJECT_MS,
      keepPrintingCamera = false,
      mySession = sessionId,
      bypassFeedGuard = false,
    } = {}
  ) {
    if (isFeeding && !bypassFeedGuard) {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      cancelActiveEjection();
      clearLcdTempTimer();
      isFeeding = true;
      hideCursorHint();
      syncMachineHighlights();

      const api = window.FaxMachine3D;
      api?.setCameraMode?.("printing");
      api?.setLedState?.({ line: "on", rx: "active" });
      api?.startSheetEjection?.(pageNum);

      updatePrintingLcd(pageNum, 0, 0);

      let elapsedMs = -95; // Brief mechanical roller-engage beat
      let lastNow = performance.now();
      let lastTickIdx = -1;
      let lastReportedPct = 0;
      let lastLcdUpdateNow = lastNow;

      const stepFrame = (now) => {
        if (mySession !== sessionId) {
          ejectionRafId = null;
          resolve(false);
          return;
        }

        const rawDt = now - lastNow;
        lastNow = now;
        // Clamp delta so background tab switches resume smoothly without jumping
        const dt = isPageHidden ? 0 : Math.min(Math.max(rawDt, 0), 48);
        elapsedMs += dt;

        if (elapsedMs < 0) {
          ejectionRafId = requestAnimationFrame(stepFrame);
          return;
        }

        const u = Math.min(1, elapsedMs / durationMs);

        // Smooth spin-up & cutter-deceleration envelope (strictly monotonic, 0 -> 1)
        const uEased = u - (0.2 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);

        // Realistic tactile thermal-stepper micro-pulse curve (strictly monotonic, 60/120fps fluid)
        const pulsePhase = uEased * STEPPER_PULSES;
        const stepperRipple =
          (Math.sin(2 * Math.PI * pulsePhase) / (2 * Math.PI * STEPPER_PULSES)) * 0.38;
        const ratio = u >= 1 ? 1 : Math.min(1, Math.max(0, uEased - stepperRipple));

        // 60/120fps smooth 3D paper curve update
        window.FaxMachine3D?.setSheetProgress?.(pageNum, ratio);

        // Synchronized rhythmic Web Audio stepper ticks (48 ticks cleanly aligned with pulses)
        const currentTick = Math.floor(pulsePhase);
        if (currentTick > lastTickIdx && currentTick < STEPPER_PULSES) {
          lastTickIdx = currentTick;
          playStepperTick(currentTick);
        }

        // Throttle 3D LCD canvas redraws (~15fps / integer % change)
        const pct = Math.min(100, Math.round(ratio * 100));
        if (pct !== lastReportedPct && (now - lastLcdUpdateNow >= 66 || pct === 100)) {
          lastReportedPct = pct;
          lastLcdUpdateNow = now;
          updatePrintingLcd(pageNum, ratio, pct);
        }

        if (u < 1) {
          ejectionRafId = requestAnimationFrame(stepFrame);
          return;
        }

        // Paper reached 100% — finalize sheet on tray & play cutter snick
        ejectionRafId = null;
        window.FaxMachine3D?.setSheetProgress?.(pageNum, 1);
        window.FaxMachine3D?.finishSheetEjection?.(pageNum);
        playPaperCutterSnick();

        isFeeding = false;
        receivedCount = Math.max(receivedCount, pageNum);

        const isLast = receivedCount >= TOTAL_PAGES;
        window.FaxMachine3D?.setLedState?.({ line: "on", rx: isLast ? "done" : "off" });
        syncMachineHighlights();

        window.FaxMachine3D?.updateLcd?.(
          isLast ? "RX COMPLETE · 7/7 READY" : `PAGE ${pad2(pageNum)}/${pad2(TOTAL_PAGES)} READY`,
          isLast ? "CLICK PAPER OR KEYS 1-7" : "CLICK PAPER · [START] NEXT",
          receivedCount / TOTAL_PAGES
        );

        if (isLast) {
          window.FaxMachine3D?.setCameraMode?.("complete");
        } else if (!keepPrintingCamera) {
          window.FaxMachine3D?.setCameraMode?.("hero");
        }

        resolve(true);
      };

      ejectionRafId = requestAnimationFrame(stepFrame);
    });
  }

  async function startFaxSequence({
    durationMs = SINGLE_EJECT_MS,
    keepPrintingCamera = false,
    mySession = sessionId,
  } = {}) {
    if (isFeeding) return false;
    clearLcdTempTimer();
    isFeeding = true;
    hideCursorHint();
    syncMachineHighlights();

    const api = window.FaxMachine3D;
    api?.skipIntro?.();
    api?.setCameraMode?.("printing");
    api?.setLedState?.({ line: "on", rx: "active" });
    api?.updateLcd?.("CONNECTING · CHINA → USA", "HANDSHAKE OK · 14.4K BPS", 0.03);

    playFaxHandshake();
    await waitMs(1150);
    if (mySession !== sessionId) {
      isFeeding = false;
      return false;
    }

    return ejectPage3D(1, {
      durationMs,
      keepPrintingCamera,
      mySession,
      bypassFeedGuard: true,
    });
  }

  async function autoFeedRemaining({ mySession = sessionId, fromChain = false } = {}) {
    if (!fromChain && (isFeeding || isAutoFeeding)) return;
    if (receivedCount >= TOTAL_PAGES) {
      isAutoFeeding = false;
      return;
    }

    isAutoFeeding = true;
    if (!fromChain) {
      cancelAutoBatch = false;
    }

    try {
      for (let p = receivedCount + 1; p <= TOTAL_PAGES; p++) {
        if (cancelAutoBatch || inspectedPage !== null || mySession !== sessionId) break;
        const ok = await ejectPage3D(p, {
          durationMs: AUTO_EJECT_MS,
          keepPrintingCamera: p < TOTAL_PAGES,
          mySession,
        });
        if (!ok || cancelAutoBatch || mySession !== sessionId) break;
        if (p < TOTAL_PAGES) {
          await waitMs(380);
          if (cancelAutoBatch || inspectedPage !== null || mySession !== sessionId) break;
        }
      }
    } finally {
      if (mySession === sessionId) {
        const wasPaused = cancelAutoBatch && receivedCount < TOTAL_PAGES;
        isAutoFeeding = false;
        cancelAutoBatch = false;
        syncMachineHighlights();

        if (!isFeeding && inspectedPage === null && receivedCount < TOTAL_PAGES) {
          window.FaxMachine3D?.setCameraMode?.("hero");
          if (wasPaused) {
            flashLcdStatus("AUTO-FEED PAUSED", "CLICK PAPER · [START] NEXT", 1500);
          }
        }
      }
    }
  }

  async function startFaxAndAutoFeed() {
    if (isFeeding || isAutoFeeding) return;
    const mySession = sessionId;
    isAutoFeeding = true;
    cancelAutoBatch = false;

    const ok = await startFaxSequence({
      durationMs: AUTO_EJECT_MS,
      keepPrintingCamera: true,
      mySession,
    });

    if (!ok || cancelAutoBatch || inspectedPage !== null || mySession !== sessionId) {
      if (mySession === sessionId) {
        const wasPaused = cancelAutoBatch && receivedCount < TOTAL_PAGES;
        isAutoFeeding = false;
        cancelAutoBatch = false;
        syncMachineHighlights();
        if (!isFeeding && inspectedPage === null && receivedCount < TOTAL_PAGES) {
          window.FaxMachine3D?.setCameraMode?.("hero");
          if (wasPaused) {
            flashLcdStatus("AUTO-FEED PAUSED", "CLICK PAPER · [START] NEXT", 1500);
          }
        }
      }
      return;
    }

    await waitMs(380);
    if (cancelAutoBatch || inspectedPage !== null || mySession !== sessionId) {
      if (mySession === sessionId) {
        const wasPaused = cancelAutoBatch && receivedCount < TOTAL_PAGES;
        isAutoFeeding = false;
        cancelAutoBatch = false;
        syncMachineHighlights();
        if (!isFeeding && inspectedPage === null && receivedCount < TOTAL_PAGES) {
          window.FaxMachine3D?.setCameraMode?.("hero");
          if (wasPaused) {
            flashLcdStatus("AUTO-FEED PAUSED", "CLICK PAPER · [START] NEXT", 1500);
          }
        }
      }
      return;
    }

    await autoFeedRemaining({ mySession, fromChain: true });
  }

  /* ========================================================================
     PURE-3D ZOOM-IN PAPER INSPECTION & PAGE 6 DESK CAKE RITUAL
     ======================================================================== */

  function setCakeOverlayVisible(visible) {
    if (!cakeRitualOverlay) return;
    if (visible) {
      cakeRitualOverlay.hidden = false;
      void cakeRitualOverlay.offsetWidth;
      requestAnimationFrame(() => {
        if (inspectedPage === 6) {
          cakeRitualOverlay.classList.add("visible", "is-open");
        }
      });
    } else {
      cakeRitualOverlay.classList.remove("visible", "is-open");
      cakeRitualOverlay.hidden = true;
    }
  }

  function clearCakeAutoReturnTimer() {
    if (cakeAutoReturnTimer) {
      clearTimeout(cakeAutoReturnTimer);
      cakeAutoReturnTimer = null;
    }
  }

  function cancelVoiceFade() {
    if (voiceFadeRafId !== null) {
      cancelAnimationFrame(voiceFadeRafId);
      voiceFadeRafId = null;
    }
  }

  function stopBirthdayVoice({ fadeMs = 0 } = {}) {
    voicePlayId++;
    cancelVoiceFade();
    if (fallbackMelodyTimer) {
      clearTimeout(fallbackMelodyTimer);
      fallbackMelodyTimer = null;
    }
    btnReplayVoice?.classList.remove("playing");
    if (voiceStatusLabel) {
      voiceStatusLabel.textContent = defaultVoiceLabel;
    }
    if (!birthdayAudio || birthdayAudio.paused) {
      if (birthdayAudio) birthdayAudio.volume = 1;
      return;
    }
    if (fadeMs > 0) {
      const startVol = birthdayAudio.volume;
      const startTs = performance.now();
      const fadeMyId = voicePlayId;
      const step = (now) => {
        if (fadeMyId !== voicePlayId) return;
        const t = Math.min(1, (now - startTs) / fadeMs);
        birthdayAudio.volume = Math.max(0, startVol * (1 - t));
        if (t < 1 && !birthdayAudio.paused) {
          voiceFadeRafId = requestAnimationFrame(step);
        } else {
          voiceFadeRafId = null;
          birthdayAudio.pause();
          birthdayAudio.volume = 1;
        }
      };
      voiceFadeRafId = requestAnimationFrame(step);
    } else {
      birthdayAudio.pause();
      birthdayAudio.volume = 1;
    }
  }

  function dismissCakeToPaperView({ wished, keepVoiceLooping = false } = {}) {
    clearCakeAutoReturnTimer();
    setCakeOverlayVisible(false);
    stopMicBlow();
    clearFallbackTimer();
    if (!keepVoiceLooping) {
      stopBirthdayVoice({ fadeMs: 650 });
    }
    window.FaxMachine3D?.dismissCakeToPaper?.({ wished });
  }

  function syncCakePromptForLitCount(lit) {
    if (lit <= 0) {
      if (cakePromptMain) {
        cakePromptMain.textContent = "★ Happy Birthday, Alexander · 愿望已签收 · 即将返回纸面 ★";
        cakePromptMain.classList.add("wished");
      }
      if (cakePromptFallback) cakePromptFallback.hidden = true;
      if (cakePromptMicLink) cakePromptMicLink.hidden = true;
      if (btnRelight3D) btnRelight3D.hidden = false;
    } else {
      if (cakePromptMain) {
        cakePromptMain.textContent =
          lit >= 3
            ? DEFAULT_CAKE_PROMPT
            : `还有 ${lit} 根蜡烛，继续吹灭吧 · ${lit} candle${lit > 1 ? "s" : ""} left`;
        cakePromptMain.classList.remove("wished");
      }
      if (btnRelight3D) btnRelight3D.hidden = true;
    }
  }

  function onCakeRitualEntered() {
    clearCakeAutoReturnTimer();
    setCakeOverlayVisible(true);
    playBirthdayVoice({ restart: true });

    const lit =
      typeof window.FaxMachine3D?.getLitCandleCount === "function"
        ? window.FaxMachine3D.getLitCandleCount()
        : 3;

    syncCakePromptForLitCount(lit);

    if (lit > 0) {
      startMicBlow({ silentFail: true });
      scheduleFallbackTapHint();
    } else {
      stopMicBlow();
      clearFallbackTimer();
    }
  }

  function onCakeRitualExited({ fadeVoice = true } = {}) {
    clearCakeAutoReturnTimer();
    setCakeOverlayVisible(false);
    stopMicBlow();
    clearFallbackTimer();
    stopBirthdayVoice({ fadeMs: fadeVoice ? 650 : 0 });
  }

  function inspectPage(pageNum) {
    if (isFeeding || lightboxOpen) return;
    const clampedPage = Math.max(1, Math.min(TOTAL_PAGES, Math.floor(pageNum)));
    if (clampedPage < 1 || clampedPage > receivedCount) return;

    cancelAutoBatch = true;
    hideCursorHint();

    const prevPage = inspectedPage;
    inspectedPage = clampedPage;

    if (clampedPage === 6) {
      // If returning to Page 6 after all candles were already blown out, open the cake fresh & relit
      if (
        typeof window.FaxMachine3D?.getLitCandleCount === "function" &&
        window.FaxMachine3D.getLitCandleCount() === 0
      ) {
        window.FaxMachine3D.relightAllCandles?.();
      }
      window.FaxMachine3D?.inspectSheet?.(6, { showCake: true });
      onCakeRitualEntered();
    } else {
      window.FaxMachine3D?.inspectSheet?.(clampedPage);
      if (prevPage === 6) {
        onCakeRitualExited({ fadeVoice: true });
      } else {
        setCakeOverlayVisible(false);
        stopMicBlow();
        clearFallbackTimer();
      }
    }
  }

  function exitInspectMode({ sync3D = true } = {}) {
    const wasInspecting = inspectedPage !== null;
    inspectedPage = null;
    hideCursorHint();
    onCakeRitualExited();

    if (sync3D && wasInspecting) {
      window.FaxMachine3D?.exitInspect?.();
    }
  }

  /* ========================================================================
     PAGE 6: BIRTHDAY VOICE / MUSIC-BOX FALLBACK + MIC BLOW ANALYZER
     ======================================================================== */

  function hasConfiguredAudioSources() {
    if (!birthdayAudio) return false;
    if (birthdayAudio.getAttribute("src")) return true;
    return Boolean(birthdayAudio.querySelector("source[src]"));
  }

  if (birthdayAudio) {
    birthdayAudio.addEventListener("play", () => {
      btnReplayVoice?.classList.add("playing");
      if (voiceStatusLabel) voiceStatusLabel.textContent = "正在播放 · PLAYING";
    });
    birthdayAudio.addEventListener("pause", () => {
      btnReplayVoice?.classList.remove("playing");
      if (voiceStatusLabel) voiceStatusLabel.textContent = defaultVoiceLabel;
    });
    birthdayAudio.addEventListener("ended", () => {
      btnReplayVoice?.classList.remove("playing");
      if (voiceStatusLabel) voiceStatusLabel.textContent = defaultVoiceLabel;
    });
    birthdayAudio.addEventListener("error", () => {
      customSongFailed = true;
    });
    const audioSources = birthdayAudio.querySelectorAll("source");
    const lastAudioSource = audioSources[audioSources.length - 1];
    if (lastAudioSource) {
      lastAudioSource.addEventListener("error", () => {
        customSongFailed = true;
      });
    }
  }

  function triggerMusicBoxFallback(myVoiceId) {
    if (myVoiceId !== voicePlayId || !soundEnabled) return;
    playBirthdayMusicBoxFallback();
    btnReplayVoice?.classList.add("playing");
    if (voiceStatusLabel) voiceStatusLabel.textContent = "音乐盒播放 · MELODY";

    if (fallbackMelodyTimer) clearTimeout(fallbackMelodyTimer);
    fallbackMelodyTimer = setTimeout(() => {
      fallbackMelodyTimer = null;
      if (myVoiceId === voicePlayId) {
        btnReplayVoice?.classList.remove("playing");
        if (voiceStatusLabel) voiceStatusLabel.textContent = defaultVoiceLabel;
      }
    }, 2450);
  }

  async function playBirthdayVoice({ restart = false } = {}) {
    if (!soundEnabled) return;
    const myVoiceId = ++voicePlayId;
    cancelVoiceFade();

    if (fallbackMelodyTimer) {
      clearTimeout(fallbackMelodyTimer);
      fallbackMelodyTimer = null;
    }

    if (birthdayAudio && hasConfiguredAudioSources() && !customSongFailed) {
      try {
        birthdayAudio.loop = true;
        birthdayAudio.volume = 1;
        if (restart && birthdayAudio.readyState >= 1) {
          birthdayAudio.currentTime = 0;
        }
        await birthdayAudio.play();
        if (myVoiceId !== voicePlayId || !soundEnabled || inspectedPage !== 6) {
          birthdayAudio.pause();
        }
        return;
      } catch (err) {
        if (
          err?.name === "NotSupportedError" ||
          birthdayAudio.networkState === HTMLMediaElement.NETWORK_NO_SOURCE
        ) {
          customSongFailed = true;
        }
        // Gracefully fall back to warm synthesized music-box melody below
      }
    }

    if (myVoiceId !== voicePlayId || !soundEnabled || inspectedPage !== 6) return;
    triggerMusicBoxFallback(myVoiceId);
  }

  function clearFallbackTimer() {
    if (fallbackHintTimer) {
      clearTimeout(fallbackHintTimer);
      fallbackHintTimer = null;
    }
  }

  function scheduleFallbackTapHint() {
    clearFallbackTimer();
    if (cakePromptFallback) cakePromptFallback.hidden = true;
    fallbackHintTimer = setTimeout(() => {
      fallbackHintTimer = null;
      const lit =
        typeof window.FaxMachine3D?.getLitCandleCount === "function"
          ? window.FaxMachine3D.getLitCandleCount()
          : 0;
      if (lit > 0 && inspectedPage === 6 && cakePromptFallback) {
        cakePromptFallback.hidden = false;
      }
    }, 8500);
  }

  function handleCakeExtinguish(_idx, remainingLit) {
    playBlowWhoosh();

    if (remainingLit === 0) {
      clearFallbackTimer();
      stopMicBlow();
      syncCakePromptForLitCount(0);
      launchConfetti();

      // Celebrate smoke & confetti briefly, then automatically lower the 3D cake and return to the paper page!
      clearCakeAutoReturnTimer();
      cakeAutoReturnTimer = setTimeout(() => {
        cakeAutoReturnTimer = null;
        if (inspectedPage === 6 && window.FaxMachine3D?.isCakeActive?.()) {
          dismissCakeToPaperView({ wished: true, keepVoiceLooping: true });
        }
      }, 2500);
    } else {
      syncCakePromptForLitCount(remainingLit);
    }
  }

  function stopMicBlow() {
    micListening = false;
    if (micRafId !== null) {
      cancelAnimationFrame(micRafId);
      micRafId = null;
    }
    if (micSourceNode) {
      try {
        micSourceNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      micSourceNode = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (micPill) micPill.hidden = true;
    if (micBarFill) micBarFill.style.width = "0%";
    window.FaxMachine3D?.setCakeBlowIntensity?.(0);
  }

  async function startMicBlow({ silentFail = false } = {}) {
    if (micListening || inspectedPage !== 6) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (cakePromptMicLink) cakePromptMicLink.hidden = true;
      if (cakePromptFallback) cakePromptFallback.hidden = false;
      return;
    }

    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (inspectedPage !== 6) {
        // User exited Page 6 while responding to browser mic prompt
        stopMicBlow();
        return;
      }

      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      const ctx = ensureAudio() || (AudioContextCtor ? new AudioContextCtor() : null);
      if (!ctx) {
        stopMicBlow();
        return;
      }

      micSourceNode = ctx.createMediaStreamSource(micStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      micSourceNode.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      micListening = true;
      if (micPill) micPill.hidden = false;
      if (cakePromptMicLink) cakePromptMicLink.hidden = true;

      let smoothedLevel = 0;
      let smoothedBlow = 0;
      let sustainedBlowSec = 0;
      let lastBarPct = -1;
      let lastNow = performance.now();

      const sample = (now) => {
        if (!micListening || inspectedPage !== 6) {
          stopMicBlow();
          return;
        }
        const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
        lastNow = now;

        analyser.getByteFrequencyData(data);
        let sum = 0;
        const bins = Math.min(80, data.length);
        for (let i = 0; i < bins; i++) sum += data[i];
        const avg = sum / bins;

        // Framerate-independent exponential damping for liquid flame tilt & meter bar
        const damp = 1 - Math.exp(-14 * dt);
        smoothedLevel += (avg - smoothedLevel) * damp;
        const targetBlow = Math.max(0, Math.min(1, (smoothedLevel - 22) / 65));
        smoothedBlow += (targetBlow - smoothedBlow) * damp;

        const barPct = Math.min(100, Math.round((smoothedLevel / 110) * 100));
        if (micBarFill && barPct !== lastBarPct) {
          lastBarPct = barPct;
          micBarFill.style.width = `${barPct}%`;
        }

        window.FaxMachine3D?.setCakeBlowIntensity?.(smoothedBlow);

        // Time-based blow threshold (~150ms sustained breath — consistent across 60Hz & 120Hz)
        if (smoothedLevel > 50) {
          sustainedBlowSec += dt;
          if (sustainedBlowSec >= 0.15) {
            window.FaxMachine3D?.extinguishNextCandle?.();
            sustainedBlowSec = 0;
          }
        } else {
          sustainedBlowSec = Math.max(0, sustainedBlowSec - dt * 0.85);
        }

        if (micListening) {
          micRafId = requestAnimationFrame(sample);
        }
      };

      micRafId = requestAnimationFrame(sample);
    } catch {
      if (silentFail) {
        if (cakePromptMicLink) cakePromptMicLink.hidden = false;
      } else {
        if (cakePromptMicLink) cakePromptMicLink.hidden = true;
        if (cakePromptFallback) cakePromptFallback.hidden = false;
      }
      stopMicBlow();
    }
  }

  if (btnRelight3D) {
    btnRelight3D.addEventListener("click", () => {
      clearCakeAutoReturnTimer();
      window.FaxMachine3D?.relightAllCandles?.();
      syncCakePromptForLitCount(3);
      if (cakePromptFallback) cakePromptFallback.hidden = true;
      startMicBlow({ silentFail: true });
      scheduleFallbackTapHint();
    });
  }

  if (btnReplayVoice) {
    btnReplayVoice.addEventListener("click", () => {
      if (birthdayAudio && !birthdayAudio.paused) {
        birthdayAudio.pause();
      } else {
        if (!soundEnabled) {
          soundEnabled = true;
          syncMachineHighlights();
        }
        playBirthdayVoice({ restart: true });
      }
    });
  }

  if (btnEnableMicText) {
    btnEnableMicText.addEventListener("click", () => startMicBlow({ silentFail: false }));
  }

  if (btnExitCake) {
    btnExitCake.addEventListener("click", () => {
      if (inspectedPage === 6 && window.FaxMachine3D?.isCakeActive?.()) {
        dismissCakeToPaperView({ keepVoiceLooping: true });
      } else {
        exitInspectMode();
      }
    });
  }

  window.addEventListener("pagehide", stopMicBlow);

  /* ========================================================================
     PAGE 7: VIP CHEF VOUCHER 1200×680 HIGH-RES PNG EXPORT
     ======================================================================== */

  function downloadVoucherPng() {
    const canvas = document.createElement("canvas");
    const W = 1200;
    const H = 680;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#fcfbf7";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, W - 76, H - 76);

    ctx.fillStyle = "#111111";
    ctx.fillRect(56, 56, W - 112, 118);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "900 36px 'Noto Sans SC', 'PingFang SC', sans-serif";
    ctx.fillText("【VIP 餐券 · 邪恶咪咪当主厨一天】", W / 2, 112);
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText("EVIL MI MI HEAD CHEF — ONE-DAY VOUCHER", W / 2, 150);

    ctx.fillStyle = "#111111";
    ctx.textAlign = "left";
    ctx.font = "700 26px 'Noto Sans SC', sans-serif";
    ctx.fillText("持券人：Alexander", 72, 236);
    ctx.fillRect(172, 244, 230, 3);

    ctx.font = "500 22px 'Noto Sans SC', sans-serif";
    ctx.fillText("特权内容：凭本传真原件，可随时召唤“邪恶咪咪”担任专属主厨一天，", 72, 296);
    ctx.fillText("全权负责买菜、备菜、掌勺与投喂。", 72, 334);

    ctx.font = "700 22px 'Noto Sans SC', sans-serif";
    ctx.fillText("厨房条款：", 72, 396);
    ctx.font = "500 21px 'Noto Sans SC', sans-serif";
    ctx.fillText("• 有效期：永久有效（下次见面随时核销）", 84, 438);
    ctx.fillText("• 点单权限：可提前指定想吃的菜，也可开启主厨盲盒菜单", 84, 476);
    ctx.fillText("• 免责声明：吃撑概不负责；洗碗归属权可现场商议；本券禁止转赠", 84, 514);

    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "#444444";
    ctx.fillText("NO. EMM-2026-1225  //  EVIL MI MI HQ  //  DEC 25, 2026", 72, 608);

    ctx.save();
    ctx.translate(970, 395);
    ctx.rotate(0.14);
    ctx.strokeStyle = "#c9332b";
    ctx.lineWidth = 6;
    ctx.strokeRect(-145, -52, 290, 104);
    ctx.fillStyle = "#c9332b";
    ctx.textAlign = "center";
    ctx.font = "700 24px 'IBM Plex Mono', monospace";
    ctx.fillText("CLAIMED · ALEXANDER", 0, -6);
    ctx.font = "700 16px 'IBM Plex Mono', monospace";
    ctx.fillText("★ VALID FOREVER ★", 0, 28);
    ctx.restore();

    const link = document.createElement("a");
    link.download = "VIP_Chef_Voucher_Alexander_EMM-2026-1225.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  /* ========================================================================
     FULL-SCREEN HD PHOTO LIGHTBOX (#hdLightbox)
     ======================================================================== */

  function openLightbox() {
    if (!hdLightbox) return;
    lightboxOpen = true;
    hideCursorHint();
    hdLightbox.hidden = false;
    void hdLightbox.offsetWidth;
    requestAnimationFrame(() => {
      if (lightboxOpen) {
        hdLightbox.classList.add("is-open");
      }
    });
    playDecodeChime();
    window.FaxMachine3D?.pause?.();
  }

  function closeLightbox({ resume3D = true } = {}) {
    if (!hdLightbox) return;
    lightboxOpen = false;
    hdLightbox.classList.remove("is-open");
    hdLightbox.hidden = true;

    if (resume3D && !isPageHidden) {
      window.FaxMachine3D?.resume?.();
      window.FaxMachine3D?.resize?.();
    }
  }

  if (btnCloseLightbox) {
    btnCloseLightbox.addEventListener("click", () => closeLightbox());
  }
  if (hdLightbox) {
    hdLightbox.addEventListener("click", (e) => {
      if (e.target === hdLightbox || e.target.classList?.contains("lightbox-scroll")) {
        closeLightbox();
      }
    });
  }

  /* ========================================================================
     DIEGETIC 3D MACHINE & ON-PAPER ACTION HANDLERS
     ======================================================================== */

  function resetTransmission() {
    sessionId++;
    cancelActiveEjection();
    clearLcdTempTimer();
    cancelAutoBatch = true;
    isAutoFeeding = false;
    isFeeding = false;
    receivedCount = 0;
    voucherClaimed = false;

    hideCursorHint();
    closeLightbox({ resume3D: false });
    exitInspectMode({ sync3D: false });

    syncCakePromptForLitCount(3);
    if (cakePromptFallback) cakePromptFallback.hidden = true;
    if (cakePromptMicLink) cakePromptMicLink.hidden = true;

    const api = window.FaxMachine3D;
    if (api) {
      api.exitInspect?.();
      api.relightAllCandles?.();
      api.setVoucherClaimed?.(false);
      api.clearAllSheets?.();
      api.setLedState?.({ line: "blink", rx: "off" });
      api.setMachineHighlights?.({
        startPulse: true,
        receivedCount: 0,
        soundEnabled,
      });
      api.updateLcd?.("INCOMING FAX · CHINA → USA", "PRESS [START] TO RECEIVE", 0);
      api.setCameraMode?.("hero");
      if (!isPageHidden) {
        api.resume?.();
      }
    }
  }

  function handleMachineAction(payload) {
    if (!payload || lightboxOpen) return;
    const { action, pageNum } = payload;

    if (action === "tone") {
      if (soundEnabled) {
        playMechanicalKeyClick();
        soundEnabled = false;
        stopBirthdayVoice();
      } else {
        soundEnabled = true;
        playMechanicalKeyClick();
      }
      syncMachineHighlights();
      flashLcdStatus(
        soundEnabled ? "AUDIO TONE: ON" : "AUDIO TONE: OFF",
        soundEnabled ? "SOUND SYNTH ENABLED" : "AUDIO MUTED",
        LCD_TOAST_MS
      );
      return;
    }

    if (action === "start") {
      if (inspectedPage !== null || isFeeding) return;
      playMechanicalKeyClick();
      hideCursorHint();
      window.FaxMachine3D?.skipIntro?.();

      if (receivedCount === 0) {
        startFaxSequence();
      } else if (receivedCount < TOTAL_PAGES) {
        ejectPage3D(receivedCount + 1, { durationMs: SINGLE_EJECT_MS });
      } else {
        inspectPage(TOTAL_PAGES);
      }
      return;
    }

    if (action === "feed") {
      if (inspectedPage !== null) return;

      if (isAutoFeeding) {
        playMechanicalKeyClick();
        cancelAutoBatch = true;
        window.FaxMachine3D?.updateLcd?.(
          "AUTO-FEED PAUSED",
          isFeeding ? "FINISHING CURRENT SHEET" : "CLICK PAPER · [START] NEXT",
          receivedCount / TOTAL_PAGES
        );
        return;
      }

      if (isFeeding) return;
      playMechanicalKeyClick();
      hideCursorHint();
      window.FaxMachine3D?.skipIntro?.();

      if (receivedCount === 0) {
        startFaxAndAutoFeed();
      } else if (receivedCount < TOTAL_PAGES) {
        autoFeedRemaining();
      } else {
        resetTransmission();
      }
      return;
    }

    if (action === "page") {
      if (isFeeding) return;
      if (typeof pageNum === "number" && pageNum >= 1 && pageNum <= receivedCount) {
        playMechanicalKeyClick();
        hideCursorHint();
        window.FaxMachine3D?.skipIntro?.();
        inspectPage(pageNum);
      }
    }
  }

  async function handleSheetAction(payload) {
    if (!payload || lightboxOpen) return;
    const { type, pageNum } = payload;
    const targetPage = typeof pageNum === "number" ? pageNum : inspectedPage;

    switch (type) {
      case "inspect": {
        if (!isFeeding && typeof pageNum === "number" && pageNum >= 1 && pageNum <= receivedCount) {
          inspectPage(pageNum);
        }
        break;
      }

      case "exit": {
        exitInspectMode();
        break;
      }

      case "prev": {
        if (!isFeeding && targetPage && targetPage > 1) {
          inspectPage(targetPage - 1);
        }
        break;
      }

      case "next": {
        if (isFeeding || !targetPage || targetPage >= TOTAL_PAGES) return;
        const nextPage = targetPage + 1;
        if (nextPage <= receivedCount) {
          inspectPage(nextPage);
        } else {
          const mySession = sessionId;
          exitInspectMode();
          await waitMs(NEXT_FEED_TRANSITION_MS);
          if (mySession !== sessionId || isFeeding || inspectedPage !== null || lightboxOpen) {
            return;
          }
          await ejectPage3D(nextPage, { durationMs: SINGLE_EJECT_MS, mySession });
        }
        break;
      }

      case "decode": {
        if (!targetPage) return;
        const api = window.FaxMachine3D;
        const res = api?.toggleSheetDecode?.(targetPage);
        const isDecoded =
          typeof res === "boolean"
            ? res
            : Boolean(api?.isSheetDecoded?.(targetPage));
        if (isDecoded) {
          playDecodeChime();
        } else {
          playMechanicalKeyClick();
        }
        break;
      }

      case "claim": {
        if (!voucherClaimed) {
          voucherClaimed = true;
          window.FaxMachine3D?.setVoucherClaimed?.(true);
          playStampThud();
          launchConfetti();
        }
        break;
      }

      case "downloadVoucher": {
        downloadVoucherPng();
        break;
      }

      case "summonCake": {
        if (isFeeding || inspectedPage !== 6) return;
        if (
          typeof window.FaxMachine3D?.getLitCandleCount === "function" &&
          window.FaxMachine3D.getLitCandleCount() === 0
        ) {
          window.FaxMachine3D.relightAllCandles?.();
        }
        window.FaxMachine3D?.summonCake?.();
        onCakeRitualEntered();
        break;
      }

      case "openLightbox": {
        openLightbox();
        break;
      }

      default:
        break;
    }
  }

  /* ========================================================================
     BOOT 3D SCENE & WIRE DIEGETIC CONTRACTS
     ======================================================================== */

  function bootFax3D() {
    if (faxBooted || !window.FaxMachine3D) return;
    faxBooted = true;

    const api = window.FaxMachine3D;

    api.onMachineAction?.(handleMachineAction);
    api.onSheetAction?.(handleSheetAction);
    api.onHoverChange?.(handleHoverChange);
    api.onCakeExtinguish?.(handleCakeExtinguish);

    api.init?.();
    api.setLedState?.({ line: "blink", rx: "off" });
    api.setMachineHighlights?.({
      startPulse: true,
      receivedCount: 0,
      soundEnabled,
    });
    api.updateLcd?.("INCOMING FAX · CHINA → USA", "PRESS [START] TO RECEIVE", 0);

    if (isPageHidden) {
      api.pause?.();
    } else {
      api.playIntro?.();
    }
  }

  window.addEventListener("fax3d:ready", bootFax3D);
  if (window.FaxMachine3D) {
    bootFax3D();
  } else {
    let pollAttempts = 0;
    const pollFax = () => {
      if (faxBooted) return;
      if (window.FaxMachine3D) {
        bootFax3D();
        return;
      }
      if (++pollAttempts < 60) {
        setTimeout(pollFax, 100);
      }
    };
    setTimeout(pollFax, 100);
  }

  /* ========================================================================
     KEYBOARD NAVIGATION & TAB VISIBILITY GPU LIFECYCLE
     ======================================================================== */

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (lightboxOpen || (hdLightbox && !hdLightbox.hidden)) {
        e.preventDefault();
        closeLightbox();
      } else if (inspectedPage === 6 && window.FaxMachine3D?.isCakeActive?.()) {
        e.preventDefault();
        dismissCakeToPaperView({ keepVoiceLooping: true });
      } else if (inspectedPage !== null) {
        e.preventDefault();
        exitInspectMode();
      } else {
        window.FaxMachine3D?.skipIntro?.();
      }
      return;
    }

    if (inspectedPage !== null && !lightboxOpen && !isFeeding) {
      if (e.key === "ArrowLeft" && inspectedPage > 1) {
        e.preventDefault();
        inspectPage(inspectedPage - 1);
      } else if (e.key === "ArrowRight" && inspectedPage < receivedCount) {
        e.preventDefault();
        inspectPage(inspectedPage + 1);
      }
    }
  });

  document.addEventListener("visibilitychange", () => {
    isPageHidden = Boolean(document.hidden);
    if (isPageHidden) {
      window.FaxMachine3D?.pause?.();
    } else if (!lightboxOpen) {
      window.FaxMachine3D?.resume?.();
      window.FaxMachine3D?.resize?.();
    }
  });

  /* ========================================================================
     CONFETTI CELEBRATION (RETINA + FRAMERATE-INDEPENDENT 60/120FPS)
     ======================================================================== */

  function launchConfetti() {
    if (!confettiCanvas) return;
    const ctx = confettiCanvas.getContext("2d");
    if (!ctx) return;

    if (confettiRafId !== null) {
      cancelAnimationFrame(confettiRafId);
      confettiRafId = null;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    confettiCanvas.width = Math.round(width * dpr);
    confettiCanvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#e2b46b", "#c84336", "#f6f1e6", "#4cc97a", "#8f6a38", "#171513"];
    const particles = Array.from({ length: 84 }, () => ({
      x: Math.random() * width,
      y: -20 - Math.random() * 140,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 190,
      vy: 170 + Math.random() * 240,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 12,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
    }));

    let elapsedSec = 0;
    let lastNow = performance.now();

    function tick(now) {
      const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      elapsedSec += dt;

      ctx.clearRect(0, 0, width, height);
      let alive = false;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
        p.rot += p.vr * dt;
        if (elapsedSec > 1.5) {
          p.alpha -= 0.9 * dt;
        }
        if (p.alpha > 0 && p.y < height + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive && elapsedSec < 3.4) {
        confettiRafId = requestAnimationFrame(tick);
      } else {
        confettiRafId = null;
        ctx.clearRect(0, 0, width, height);
      }
    }

    confettiRafId = requestAnimationFrame(tick);
  }
})();
