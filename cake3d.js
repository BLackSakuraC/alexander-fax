/* ==========================================================================
   EVIL MI MI HQ · LUXURY MIDNIGHT PATISSERIE 3D BIRTHDAY CAKE RIG (THREE.JS)
   Unified ES module rig factory mounted directly atop Page 6 on the 3D desk.
   Preserves full sculptural patisserie craft: fluted Limoges porcelain stand
   with gold rim & beaded collar, two-tier chamfered ivory buttercream cake,
   66 instanced star-tip meringue rosettes, glossy Valrhona mirror ganache +
   gravity drip skirt + chocolate curls, seeded heart-tapered strawberries +
   calyxes, midnight blueberries, brushed gold dragee pearls, curved gold-foil
   "12 · 25" chocolate medallion plaque, 3 helical twisted-rib taper candles
   with melted drips, curved charred wicks, cooling embers, lockstep dual-layer
   GLSL flames, additive bokeh halos, flickering dynamic desk PointLights,
   zero-alloc 42-sprite rising curling smoke pool, and orbiting golden bokeh.
   ========================================================================== */

/* --------------------------------------------------------------------------
   CONSTANTS & DETERMINISTIC PSEUDO-RANDOM HELPER
   -------------------------------------------------------------------------- */

const PEDESTAL_FOOT_Y = -0.94; // Lowest vertex of porcelain stand foot
const RIG_SCALE = 0.418;       // Plate diameter ~1.76, total height to flame tips ~1.93
const REVEAL_IN_DURATION = 1.1;
const REVEAL_OUT_DURATION = 0.55;

function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/* --------------------------------------------------------------------------
   PROCEDURAL HIGH-CRAFT PATISSERIE TEXTURES
   -------------------------------------------------------------------------- */

function createButtercreamTextures(THREE, maxAniso) {
  const size = 512;

  // Color + delicate vanilla bean specks + palette knife horizontal micro-strokes
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, "#fdf6ea");
  grad.addColorStop(0.5, "#f8edd9");
  grad.addColorStop(1, "#f2e2c8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle hand-troweled spatula striations
  for (let i = 0; i < 240; i++) {
    const y = hash1(i * 3.1) * size;
    const h = 1 + hash1(i * 7.3) * 3.5;
    const bright = hash1(i * 5.7) > 0.5;
    ctx.fillStyle = bright
      ? `rgba(255, 252, 246, ${0.04 + hash1(i * 2.1) * 0.08})`
      : `rgba(218, 194, 158, ${0.03 + hash1(i * 9.3) * 0.06})`;
    ctx.fillRect(0, y, size, h);
  }

  // Tiny authentic Madagascar vanilla bean flecks
  for (let i = 0; i < 420; i++) {
    const x = hash1(i * 11.7 + 1) * size;
    const y = hash1(i * 19.3 + 2) * size;
    const r = 0.45 + hash1(i * 23.1) * 0.75;
    ctx.fillStyle = `rgba(92, 66, 44, ${0.12 + hash1(i * 4.3) * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);
  map.anisotropy = maxAniso;

  // Matching velvety micro-bump canvas
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d");
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const y = hash1(i * 3.1) * size;
    const h = 1.5 + hash1(i * 7.3) * 4.5;
    const v = Math.floor(110 + hash1(i * 13.7) * 38);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, size, h);
  }
  for (let i = 0; i < 1600; i++) {
    const x = hash1(i * 17.3) * size;
    const y = hash1(i * 29.1) * size;
    const v = Math.floor(116 + hash1(i * 41.3) * 24);
    bctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    bctx.fillRect(x, y, 2, 2);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createStrawberryTextures(THREE, maxAniso) {
  const w = 512;
  const h = 512;

  const colCanvas = document.createElement("canvas");
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext("2d");

  // Canvas y = 0 is TOP (UV.y = 1 apex), y = h is BOTTOM (UV.y = 0 calyx base)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, "#8f0e18");
  grad.addColorStop(0.28, "#b81421");
  grad.addColorStop(0.68, "#cf1e28");
  grad.addColorStop(0.9, "#d9453c");
  grad.addColorStop(1.0, "#e88a6e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic mottled ripeness variation
  for (let i = 0; i < 90; i++) {
    const x = hash1(i * 13.1) * w;
    const y = hash1(i * 7.9) * h;
    const r = 14 + hash1(i * 19.7) * 34;
    const rg = ctx.createRadialGradient(x, y, 1, x, y, r);
    rg.addColorStop(0, "rgba(110, 8, 16, 0.14)");
    rg.addColorStop(1, "rgba(110, 8, 16, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext("2d");
  bctx.fillStyle = "#b4b4b4";
  bctx.fillRect(0, 0, w, h);

  // Staggered rows of recessed achenes (golden seeds)
  const rows = 13;
  for (let r = 1; r < rows; r++) {
    const vNorm = r / rows;
    const y = vNorm * h;
    const cols = Math.max(8, Math.round(22 * Math.sin(vNorm * Math.PI * 0.92 + 0.12)));
    const rowOffset = (r % 2) * (w / cols) * 0.5;
    for (let c = 0; c < cols; c++) {
      const jitterX = (hash1(r * 53 + c * 17) - 0.5) * 6;
      const jitterY = (hash1(r * 29 + c * 31) - 0.5) * 5;
      const x = (c / cols) * w + rowOffset + jitterX;
      const yy = y + jitterY;

      // Dark indented dimple shadow
      const dimple = ctx.createRadialGradient(x, yy, 0.5, x, yy, 6.2);
      dimple.addColorStop(0, "rgba(62, 6, 10, 0.72)");
      dimple.addColorStop(0.55, "rgba(88, 10, 14, 0.28)");
      dimple.addColorStop(1, "rgba(88, 10, 14, 0)");
      ctx.fillStyle = dimple;
      ctx.beginPath();
      ctx.ellipse(x, yy, 5.2, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden teardrop seed inside dimple
      ctx.fillStyle = "#e6bc6a";
      ctx.beginPath();
      ctx.ellipse(x, yy + 0.4, 2.0, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny highlight dot on seed
      ctx.fillStyle = "#fff1c2";
      ctx.beginPath();
      ctx.arc(x - 0.5, yy - 0.6, 0.85, 0, Math.PI * 2);
      ctx.fill();

      // Bump dimple crater with raised seed center
      const bDimple = bctx.createRadialGradient(x, yy, 0.5, x, yy, 7);
      bDimple.addColorStop(0, "#383838");
      bDimple.addColorStop(0.6, "#787878");
      bDimple.addColorStop(1, "#b4b4b4");
      bctx.fillStyle = bDimple;
      bctx.beginPath();
      bctx.ellipse(x, yy, 5.8, 7.2, 0, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = "#dadada";
      bctx.beginPath();
      bctx.ellipse(x, yy, 1.8, 2.8, 0, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createPlaqueTextures(THREE, maxAniso) {
  const w = 768;
  const h = 384;

  const colCanvas = document.createElement("canvas");
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext("2d");

  const metalCanvas = document.createElement("canvas");
  metalCanvas.width = w;
  metalCanvas.height = h;
  const mctx = metalCanvas.getContext("2d");

  // Tempered dark Valrhona couverture chocolate base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#24110a");
  bg.addColorStop(0.5, "#2f170f");
  bg.addColorStop(1, "#1c0d08");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal chocolate tempering grain
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255, 224, 190, ${0.015 + hash1(i * 4.7) * 0.02})`;
    ctx.fillRect(0, hash1(i * 9.1) * h, w, 1.5);
  }

  // Non-metallic background in metalness map
  mctx.fillStyle = "#0a0a0a";
  mctx.fillRect(0, 0, w, h);

  const drawGoldArt = (targetCtx, isMetalMap) => {
    const goldGrad = targetCtx.createLinearGradient(60, 30, w - 60, h - 30);
    if (isMetalMap) {
      goldGrad.addColorStop(0, "#f2f2f2");
      goldGrad.addColorStop(1, "#ffffff");
    } else {
      goldGrad.addColorStop(0, "#dfae52");
      goldGrad.addColorStop(0.32, "#fae09c");
      goldGrad.addColorStop(0.55, "#d8a446");
      goldGrad.addColorStop(0.82, "#f8dc92");
      goldGrad.addColorStop(1, "#c99238");
    }

    targetCtx.strokeStyle = goldGrad;
    targetCtx.fillStyle = goldGrad;

    // Outer & inner hairline Art Deco frame
    targetCtx.lineWidth = 6;
    targetCtx.strokeRect(24, 24, w - 48, h - 48);
    targetCtx.lineWidth = 2;
    targetCtx.strokeRect(38, 38, w - 76, h - 76);

    // Ornate corner diamond pips
    const corners = [
      [38, 38],
      [w - 38, 38],
      [38, h - 38],
      [w - 38, h - 38],
    ];
    corners.forEach(([cx, cy]) => {
      targetCtx.save();
      targetCtx.translate(cx, cy);
      targetCtx.rotate(Math.PI / 4);
      targetCtx.fillRect(-6, -6, 12, 12);
      targetCtx.restore();
    });

    // Subtle side flourish lines
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.moveTo(86, 174);
    targetCtx.lineTo(148, 174);
    targetCtx.moveTo(w - 148, 174);
    targetCtx.lineTo(w - 86, 174);
    targetCtx.stroke();

    targetCtx.textAlign = "center";
    targetCtx.textBaseline = "middle";

    // Primary gold-foil date typography: "12 · 25"
    targetCtx.font = "600 124px 'Georgia', 'Times New Roman', serif";
    targetCtx.fillText("12 · 25", w / 2, 168);

    // Delicate uppercase editorial engraving below
    targetCtx.font = "600 26px 'IBM Plex Mono', monospace";
    targetCtx.fillText("A L E X A N D E R", w / 2, 276);

    // Top tiny crown mark
    targetCtx.beginPath();
    targetCtx.moveTo(w / 2, 66);
    targetCtx.lineTo(w / 2 + 8, 76);
    targetCtx.lineTo(w / 2, 86);
    targetCtx.lineTo(w / 2 - 8, 76);
    targetCtx.closePath();
    targetCtx.fill();
  };

  // Subtle dark deboss shadow behind gold lettering for crisp legibility
  ctx.save();
  ctx.translate(2, 3);
  ctx.fillStyle = "rgba(8, 3, 1, 0.72)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 124px 'Georgia', 'Times New Roman', serif";
  ctx.fillText("12 · 25", w / 2, 168);
  ctx.restore();

  drawGoldArt(ctx, false);
  drawGoldArt(mctx, true);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  metalnessMap.anisotropy = maxAniso;

  return { map, metalnessMap };
}

function createContactShadowTexture(THREE) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft circular contact occlusion beneath porcelain foot + wide gentle platter penumbra
  const g = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.5);
  g.addColorStop(0.0, "rgba(4, 2, 1, 0.90)");
  g.addColorStop(0.38, "rgba(5, 3, 2, 0.76)");
  g.addColorStop(0.52, "rgba(7, 4, 2, 0.42)");
  g.addColorStop(0.76, "rgba(8, 5, 3, 0.14)");
  g.addColorStop(1.0, "rgba(8, 5, 3, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaxSubsurfaceTexture(THREE) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d");

  // Top of canvas (v=1 -> top of candle) glows warmly, fading down into dark wax
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, "#ffffff");
  grad.addColorStop(0.14, "#ffad54");
  grad.addColorStop(0.36, "#752c09");
  grad.addColorStop(0.62, "#140602");
  grad.addColorStop(1.0, "#000000");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCandleWaxTexture(THREE, baseHex, ribAccentHex, maxAniso) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed-gold / warm sheen bands aligning softly with the 6 sculptural spiral flutes
  ctx.strokeStyle = ribAccentHex;
  ctx.lineWidth = 10;
  for (let i = -6; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 42.66, 0);
    ctx.lineTo(i * 42.66 + 128, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createChocolateGoldCurlTexture(THREE, maxAniso) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#22100a";
  ctx.fillRect(0, 0, 256, 128);

  // Delicate artisanal gold-dust brush sweep along one curved edge
  const g = ctx.createLinearGradient(0, 0, 256, 36);
  g.addColorStop(0, "rgba(232, 186, 86, 0.92)");
  g.addColorStop(0.35, "rgba(248, 219, 134, 0.72)");
  g.addColorStop(0.7, "rgba(220, 168, 68, 0.25)");
  g.addColorStop(1, "rgba(220, 168, 68, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 24);

  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = `rgba(245, 212, 122, ${0.15 + hash1(i * 7.7) * 0.45})`;
    ctx.beginPath();
    ctx.arc(hash1(i * 11.3) * 240, 18 + hash1(i * 5.1) * 30, 1 + hash1(i * 3.7) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createGlowTexture(THREE) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, "rgba(255, 248, 216, 0.92)");
  grad.addColorStop(0.18, "rgba(255, 206, 110, 0.62)");
  grad.addColorStop(0.45, "rgba(255, 140, 44, 0.22)");
  grad.addColorStop(0.75, "rgba(255, 96, 20, 0.05)");
  grad.addColorStop(1.0, "rgba(255, 80, 0, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokeWispTexture(THREE) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  // Layered soft organic smoke puff (not a hard circle)
  const blobs = [
    [64, 64, 52, 0.34],
    [52, 54, 34, 0.28],
    [76, 58, 30, 0.24],
    [60, 76, 36, 0.22],
  ];
  blobs.forEach(([x, y, r, a]) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(226, 222, 216, ${a})`);
    g.addColorStop(0.55, `rgba(205, 200, 196, ${a * 0.45})`);
    g.addColorStop(1, "rgba(195, 190, 186, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* --------------------------------------------------------------------------
   SCULPTURAL PROCEDURAL GEOMETRY BUILDERS
   -------------------------------------------------------------------------- */

/** Graceful French Limoges porcelain cake stand pedestal + lip (lowest vertex at PEDESTAL_FOOT_Y = -0.94) */
function createPorcelainStandGeometry(THREE) {
  const pts = [
    // Flat underside center of foot -> outer flared base
    new THREE.Vector2(0.001, PEDESTAL_FOOT_Y),
    new THREE.Vector2(0.96, PEDESTAL_FOOT_Y),
    new THREE.Vector2(1.04, -0.926),
    new THREE.Vector2(1.055, -0.896),
    new THREE.Vector2(1.00, -0.865),
    new THREE.Vector2(0.85, -0.832),
    // Sweeping concave pedestal waist
    new THREE.Vector2(0.60, -0.745),
    new THREE.Vector2(0.41, -0.635),
    new THREE.Vector2(0.33, -0.52),
    // Sculpted turned collar knop
    new THREE.Vector2(0.39, -0.445),
    new THREE.Vector2(0.455, -0.395),
    new THREE.Vector2(0.40, -0.345),
    new THREE.Vector2(0.355, -0.295),
    // Tulip flare out to underside of cake platter
    new THREE.Vector2(0.54, -0.215),
    new THREE.Vector2(0.95, -0.135),
    new THREE.Vector2(1.48, -0.095),
    new THREE.Vector2(1.88, -0.068),
    new THREE.Vector2(2.01, -0.035),
    // Upturned chamfered gallery rim
    new THREE.Vector2(2.085, 0.012),
    new THREE.Vector2(2.092, 0.036),
    new THREE.Vector2(2.055, 0.052),
    new THREE.Vector2(2.00, 0.044),
    // Recessed smooth platter deck
    new THREE.Vector2(1.91, 0.006),
    new THREE.Vector2(1.76, 0.001),
    new THREE.Vector2(0.001, 0.001),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.computeVertexNormals();
  return geo;
}

/** Precision brushed-gold chamfered rim band hugging the porcelain plate crest */
function createGoldRimBandGeometry(THREE) {
  const pts = [
    new THREE.Vector2(2.078, 0.016),
    new THREE.Vector2(2.104, 0.028),
    new THREE.Vector2(2.102, 0.044),
    new THREE.Vector2(2.062, 0.059),
    new THREE.Vector2(2.012, 0.053),
    new THREE.Vector2(2.002, 0.042),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.computeVertexNormals();
  return geo;
}

/** Chamfered artisanal buttercream cake tier (soft beveled bottom & pillowy top shoulder) */
function createChamferedTierGeometry(THREE, radius, height) {
  const b = 0.042; // bottom tuck bevel
  const t = 0.072; // pillowy top shoulder chamfer
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(radius - b, 0.0),
    new THREE.Vector2(radius - b * 0.25, b * 0.35),
    new THREE.Vector2(radius + 0.004, b * 1.15),
    new THREE.Vector2(radius + 0.008, height * 0.28),
    new THREE.Vector2(radius + 0.003, height * 0.56),
    new THREE.Vector2(radius - 0.003, height * 0.82),
    new THREE.Vector2(radius - 0.008, height - t * 1.1),
    new THREE.Vector2(radius - t * 0.34, height - t * 0.38),
    new THREE.Vector2(radius - t * 0.88, height - t * 0.06),
    new THREE.Vector2(radius - t * 1.65, height + 0.005),
    new THREE.Vector2(radius * 0.45, height + 0.011),
    new THREE.Vector2(0.001, height + 0.013),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted fluted star-tip piped meringue cream rosette */
function createPipedRosetteGeometry(THREE) {
  const segU = 32;
  const segV = 14;
  const flutes = 7;
  const baseRadius = 0.106;
  const height = 0.145;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const env = Math.sin(v * Math.PI * 0.88 + 0.18) * Math.pow(1 - v, 0.48);
    const y = v * height;
    const twist = v * 1.65;
    const tipLeanX = Math.pow(v, 2.4) * 0.018;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const fluteDepth = 0.22 * (1 - v * 0.65);
      const r = v === 1 ? 0.002 : baseRadius * env * (1 + fluteDepth * Math.sin(flutes * theta + twist));

      const x = Math.cos(theta) * r + tipLeanX;
      const z = Math.sin(theta) * r;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Glossy domed dark-chocolate mirror ganache cap sitting cleanly on top tier */
function createGanacheCapGeometry(THREE, radius, baseY) {
  const pts = [
    new THREE.Vector2(radius + 0.012, baseY - 0.048),
    new THREE.Vector2(radius + 0.022, baseY - 0.018),
    new THREE.Vector2(radius + 0.015, baseY + 0.012),
    new THREE.Vector2(radius - 0.028, baseY + 0.036),
    new THREE.Vector2(radius - 0.11, baseY + 0.046),
    new THREE.Vector2(radius * 0.52, baseY + 0.052),
    new THREE.Vector2(0.001, baseY + 0.054),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.computeVertexNormals();
  return geo;
}

/** Continuous organic chocolate drip skirt with gravity-beaded bulbous droplets (1 draw call!) */
function createChocolateDripSkirtGeometry(THREE, radius, topY) {
  const segU = 144;
  const segV = 16;

  const dripSpecs = [];
  const dripCount = 22;
  for (let i = 0; i < dripCount; i++) {
    const center = (i / dripCount) * Math.PI * 2 + (hash1(i * 17.3) - 0.5) * 0.12;
    const len = 0.14 + Math.pow(hash1(i * 31.7 + 3), 1.25) * 0.42;
    const width = 0.082 + hash1(i * 13.9 + 7) * 0.048;
    dripSpecs.push({ center, len, width });
  }

  const evalDripDepth = (theta) => {
    let depth = 0.058;
    for (let i = 0; i < dripSpecs.length; i++) {
      const sp = dripSpecs[i];
      let d = theta - sp.center;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const g = Math.exp(-(d * d) / (2 * sp.width * sp.width));
      depth += sp.len * g;
    }
    return depth;
  };

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const dropLen = evalDripDepth(theta);

      const y = topY - dropLen * Math.pow(v, 0.92);
      const beadStrength = Math.min(1, (dropLen - 0.058) / 0.18);
      const beadBulge = Math.sin(Math.pow(v, 1.55) * Math.PI) * (0.016 + 0.022 * beadStrength);
      const topShoulder = Math.pow(1 - v, 3.0) * 0.016;
      const bottomTuck = Math.pow(v, 6.0) * 0.022;
      const r = radius + 0.006 + topShoulder + beadBulge - bottomTuck;

      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
      uvs.push(u * 4, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Delicate curved dark-chocolate decorative ribbon/sail curl */
function createChocolateCurlGeometry(THREE, length = 0.42, width = 0.145) {
  const segU = 22;
  const segV = 8;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    const angle = (u - 0.5) * 1.45;
    const taper = Math.sin(u * Math.PI);
    const halfW = width * 0.5 * (0.18 + 0.82 * Math.pow(taper, 0.55));
    const twist = (u - 0.5) * 0.62;

    const spineX = Math.sin(angle) * length * 0.58;
    const spineY = (1 - Math.cos(angle)) * length * 0.42 + u * 0.06;
    const spineZ = Math.cos(angle) * 0.08 - 0.08;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const across = (v - 0.5) * 2 * halfW;
      const cup = (1 - Math.pow((v - 0.5) * 2, 2)) * 0.018;

      const x = spineX - Math.sin(twist) * across * 0.35;
      const y = spineY + Math.cos(twist) * across * 0.45 + cup;
      const z = spineZ + Math.cos(twist) * across + Math.sin(twist) * cup;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const row = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * row + iv;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Plump heart-tapered sculptural strawberry profile (LatheGeometry) */
function createStrawberryGeometry(THREE) {
  const pts = [
    new THREE.Vector2(0.001, 0.006),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.118, 0.022),
    new THREE.Vector2(0.142, 0.064),
    new THREE.Vector2(0.144, 0.112),
    new THREE.Vector2(0.128, 0.165),
    new THREE.Vector2(0.098, 0.218),
    new THREE.Vector2(0.062, 0.262),
    new THREE.Vector2(0.026, 0.289),
    new THREE.Vector2(0.001, 0.298),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted 7-petal curved green calyx star crown */
function createStrawberryCalyxGeometry(THREE) {
  const petals = 7;
  const positions = [];
  const indices = [];
  let vertOffset = 0;

  for (let p = 0; p < petals; p++) {
    const baseAngle = (p / petals) * Math.PI * 2 + (p % 2) * 0.08;
    const len = 0.165 + (p % 2) * 0.024;
    const w = 0.044;

    const addPt = (r, lateral, y) => {
      const ca = Math.cos(baseAngle);
      const sa = Math.sin(baseAngle);
      positions.push(ca * r - sa * lateral, y, sa * r + ca * lateral);
    };

    addPt(0.012, 0, -0.004);
    addPt(len * 0.38, -w, 0.006);
    addPt(len * 0.42, 0, -0.006);
    addPt(len * 0.38, w, 0.006);
    addPt(len * 0.78, -w * 0.45, 0.024);
    addPt(len * 0.78, w * 0.45, 0.024);
    addPt(len, 0, 0.042);

    const o = vertOffset;
    indices.push(
      o + 0, o + 1, o + 2,
      o + 0, o + 2, o + 3,
      o + 1, o + 4, o + 2,
      o + 2, o + 5, o + 3,
      o + 4, o + 6, o + 2,
      o + 2, o + 6, o + 5
    );
    vertOffset += 7;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted slightly oblate blueberry with tiny calyx crown dimple */
function createBlueberryGeometry(THREE) {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.036, 0.006),
    new THREE.Vector2(0.058, 0.028),
    new THREE.Vector2(0.062, 0.054),
    new THREE.Vector2(0.048, 0.082),
    new THREE.Vector2(0.026, 0.095),
    new THREE.Vector2(0.018, 0.086),
    new THREE.Vector2(0.001, 0.084),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

/** Curved solid beveled chocolate medallion plaque following bottom-tier curvature */
function createCurvedPlaqueGeometry(THREE, innerR, thickness, arcAngle, height) {
  const segU = 28;
  const segV = 8;
  const halfH = height * 0.5;
  const bevel = 0.014;

  const positions = [];
  const uvs = [];
  const sideIndices = [];
  const frontIndices = [];

  const outerR = innerR + thickness;

  // Front embossed face (Group 1 — mapped cleanly to [0..1] UVs)
  const frontStart = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const y = (v - 0.5) * (height - bevel * 2);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const phi = (u - 0.5) * (arcAngle - 0.022);
      positions.push(Math.sin(phi) * outerR, y, Math.cos(phi) * outerR);
      uvs.push(u, v);
    }
  }
  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = frontStart + iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      frontIndices.push(a, b, c, b, d, c);
    }
  }

  // Beveled perimeter skirt connecting front outer face to back curved face nestled into tier
  const ringPts = [];
  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    ringPts.push({ phiF: (u - 0.5) * (arcAngle - 0.022), yF: -(halfH - bevel), phiB: (u - 0.5) * arcAngle, yB: -halfH });
  }
  for (let i = 1; i <= segV; i++) {
    const v = i / segV;
    ringPts.push({ phiF: (arcAngle - 0.022) * 0.5, yF: (v - 0.5) * (height - bevel * 2), phiB: arcAngle * 0.5, yB: (v - 0.5) * height });
  }
  for (let i = 1; i <= segU; i++) {
    const u = 1 - i / segU;
    ringPts.push({ phiF: (u - 0.5) * (arcAngle - 0.022), yF: halfH - bevel, phiB: (u - 0.5) * arcAngle, yB: halfH });
  }
  for (let i = 1; i < segV; i++) {
    const v = 1 - i / segV;
    ringPts.push({ phiF: -(arcAngle - 0.022) * 0.5, yF: (v - 0.5) * (height - bevel * 2), phiB: -arcAngle * 0.5, yB: (v - 0.5) * height });
  }

  const ringStart = positions.length / 3;
  const nRing = ringPts.length;
  for (let i = 0; i < nRing; i++) {
    const p = ringPts[i];
    positions.push(Math.sin(p.phiF) * outerR, p.yF, Math.cos(p.phiF) * outerR);
    uvs.push(0, 0);
    positions.push(Math.sin(p.phiB) * innerR, p.yB, Math.cos(p.phiB) * innerR);
    uvs.push(0, 0);
  }

  for (let i = 0; i < nRing; i++) {
    const next = (i + 1) % nRing;
    const f0 = ringStart + i * 2;
    const b0 = f0 + 1;
    const f1 = ringStart + next * 2;
    const b1 = f1 + 1;
    sideIndices.push(f0, b0, f1, b0, b1, f1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));

  const allIndices = sideIndices.concat(frontIndices);
  geo.setIndex(allIndices);
  geo.clearGroups();
  geo.addGroup(0, sideIndices.length, 0);
  geo.addGroup(sideIndices.length, frontIndices.length, 1);
  geo.computeVertexNormals();
  return geo;
}

/** Turned fluted brass bobeche candle cup */
function createBrassCandleCupGeometry(THREE) {
  const pts = [
    new THREE.Vector2(0.001, -0.01),
    new THREE.Vector2(0.056, -0.01),
    new THREE.Vector2(0.068, 0.012),
    new THREE.Vector2(0.072, 0.036),
    new THREE.Vector2(0.098, 0.058),
    new THREE.Vector2(0.102, 0.068),
    new THREE.Vector2(0.088, 0.072),
    new THREE.Vector2(0.064, 0.048),
    new THREE.Vector2(0.001, 0.042),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted helical twisted-rib taper candle wax body with dished melted top crater */
function createSpiralTaperCandleGeometry(THREE, height, baseR = 0.062, topR = 0.053) {
  const segU = 36;
  const segV = 42;
  const ribs = 6;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const y = v * height;
    const ribFade = Math.sin(Math.min(1, v * 8) * Math.PI * 0.5) * (1 - Math.pow(v, 5.5) * 0.85);
    const baseRadius = baseR + (topR - baseR) * v;
    const twist = v * Math.PI * 2.5;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const r = baseRadius * (1 + 0.095 * ribFade * Math.sin(ribs * theta + twist));
      const topWave = v > 0.88 ? ((v - 0.88) / 0.12) * Math.sin(theta * 3 + 0.7) * 0.012 : 0;

      positions.push(Math.cos(theta) * r, y + topWave, Math.sin(theta) * r);
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Concave melted wax crater cap closing the candle top
  const capStart = positions.length / 3;
  const centerIdx = capStart;
  positions.push(0, height - 0.022, 0);
  uvs.push(0.5, 1.0);

  const midRingStart = capStart + 1;
  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU;
    const theta = u * Math.PI * 2;
    const r = topR * 0.55;
    positions.push(Math.cos(theta) * r, height - 0.014, Math.sin(theta) * r);
    uvs.push(u, 0.98);
  }

  const topEdgeStart = segV * row;
  for (let iu = 0; iu < segU; iu++) {
    const m0 = midRingStart + iu;
    const m1 = m0 + 1;
    const e0 = topEdgeStart + iu;
    const e1 = e0 + 1;
    indices.push(centerIdx, m1, m0);
    indices.push(m0, m1, e0, m1, e1, e0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Organic teardrop wax drip running down candle top shoulder */
function createWaxDripGeometry(THREE) {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.015, 0.006),
    new THREE.Vector2(0.019, 0.022),
    new THREE.Vector2(0.013, 0.052),
    new THREE.Vector2(0.010, 0.092),
    new THREE.Vector2(0.014, 0.128),
    new THREE.Vector2(0.001, 0.138),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth teardrop flame LatheGeometry (tip height = 0.44) */
function createFlameGeometry(THREE) {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.047, 0.036),
    new THREE.Vector2(0.076, 0.106),
    new THREE.Vector2(0.073, 0.186),
    new THREE.Vector2(0.050, 0.278),
    new THREE.Vector2(0.023, 0.368),
    new THREE.Vector2(0.001, 0.44),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/* --------------------------------------------------------------------------
   CUSTOM GPU SHADERS (LAYERED CANDLE FLAME & GOLDEN BOKEH MOTES)
   -------------------------------------------------------------------------- */

function createFlameShaderMaterials(THREE, phaseOffset) {
  const sharedUniforms = {
    uTime: { value: 0 },
    uBlow: { value: 0 },
    uHover: { value: 0 },
    uPhase: { value: phaseOffset },
  };

  const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uBlow;
    uniform float uHover;
    uniform float uPhase;
    varying vec2 vUv;
    varying vec3 vNormalV;
    varying vec3 vViewDir;

    void main() {
      vUv = uv;
      vec3 p = position;
      float h = clamp(uv.y, 0.0, 1.0);
      float bendW = pow(max(h, 0.0001), 1.65);

      // Organic multi-harmonic flame dance anchored at wick
      float swayX = (sin(uTime * 10.5 + uPhase + h * 3.8) * 0.017
                   + sin(uTime * 19.3 + uPhase * 1.7) * 0.009) * bendW;
      float swayZ = (cos(uTime * 8.7 + uPhase * 1.3 + h * 3.1) * 0.014) * bendW;

      // Wind bend under mic blow intensity
      float windX = -uBlow * 0.185 * bendW;
      float windZ = uBlow * 0.082 * bendW;
      float blowSquash = 1.0 - uBlow * 0.28;
      float hoverBoost = 1.0 + uHover * 0.13;

      p.x = p.x * (1.0 + uBlow * 0.12) * hoverBoost + swayX + windX;
      p.z = p.z * (1.0 + uBlow * 0.12) * hoverBoost + swayZ + windZ;
      p.y = p.y * blowSquash * hoverBoost;

      vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
      vNormalV = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const outerMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBlow;
      uniform float uHover;
      uniform float uPhase;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;

      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        float ndotv = abs(dot(normalize(vNormalV), normalize(vViewDir)));

        // Layered realistic candle flame spectrum:
        // Sapphire-blue oxidized base -> creamy white core -> honey gold -> warm amber tip
        vec3 colBlue  = vec3(0.18, 0.48, 1.00);
        vec3 colCore  = vec3(1.00, 0.98, 0.86);
        vec3 colGold  = vec3(1.00, 0.68, 0.18);
        vec3 colTip   = vec3(1.00, 0.32, 0.05);

        vec3 col = mix(colBlue, colCore, smoothstep(0.06, 0.28, h));
        col = mix(col, colGold, smoothstep(0.32, 0.68, h));
        col = mix(col, colTip, smoothstep(0.66, 0.96, h));

        // Incandescent hot core along center axis
        float coreGlow = smoothstep(0.35, 0.92, ndotv) * smoothstep(0.08, 0.3, h) * smoothstep(0.84, 0.35, h);
        col = mix(col, vec3(1.0, 0.99, 0.92), coreGlow * 0.74);

        float flick = 0.94 + 0.06 * sin(uTime * 21.0 + uPhase * 2.1);
        col *= (1.14 + uHover * 0.28) * flick;

        float edgeAlpha = pow(max(ndotv, 0.0001), 0.58);
        float baseFade  = smoothstep(0.0, 0.11, h);
        float tipFade   = smoothstep(1.0, 0.74, h);
        float alpha = edgeAlpha * baseFade * tipFade * (0.94 - uBlow * 0.12);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // Lockstep inner incandescent white-blue heart sharing identical wind/flutter deformation
  const innerMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform float uHover;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;

      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        float ndotv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
        vec3 col = mix(vec3(0.45, 0.72, 1.0), vec3(1.0, 0.98, 0.88), smoothstep(0.05, 0.35, h));
        float alpha = pow(max(ndotv, 0.0001), 0.75) * smoothstep(0.0, 0.16, h) * smoothstep(1.0, 0.65, h) * (0.74 + uHover * 0.22);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });

  return { outerMat, innerMat, uniforms: sharedUniforms };
}

function createFloatingBokehMotes(THREE) {
  const count = 46;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3); // [phase, speed, size]

  // Orbit gracefully around the desk-scaled cake (~0.62..1.48 world radius, y = 0.18..2.12)
  for (let i = 0; i < count; i++) {
    const r = 0.62 + hash1(i * 11.7) * 0.86;
    const theta = hash1(i * 23.3) * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = 0.18 + hash1(i * 17.1) * 1.94;
    positions[i * 3 + 2] = Math.sin(theta) * r;

    seeds[i * 3] = hash1(i * 31.9) * Math.PI * 2;
    seeds[i * 3 + 1] = 0.28 + hash1(i * 41.3) * 0.52;
    seeds[i * 3 + 2] = 0.55 + hash1(i * 53.7) * 1.15;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));

  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: dpr },
    uWarmth: { value: 1.0 },
    uReveal: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying float vWarm;

      void main() {
        float phase = aSeed.x;
        float speed = aSeed.y;
        float sizeScale = aSeed.z;

        vec3 p = position;
        float orbit = uTime * 0.085 * speed;
        float c = cos(orbit);
        float s = sin(orbit);
        p.xz = mat2(c, -s, s, c) * p.xz;
        p.y += sin(uTime * speed + phase) * 0.085;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((14.0 * sizeScale * uPixelRatio) / max(1.0, -mvPos.z), 2.0, 16.0);

        vTwinkle = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * (1.4 + speed) + phase * 2.0));
        vWarm = fract(phase * 1.37);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWarmth;
      uniform float uReveal;
      varying float vTwinkle;
      varying float vWarm;

      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float dist = length(d) * 2.0;
        if (dist > 1.0) discard;

        float core = exp(-dist * dist * 4.5);
        float ring = smoothstep(1.0, 0.42, dist) * 0.42;
        float alpha = (core * 0.75 + ring) * vTwinkle * (0.34 + 0.36 * uWarmth) * uReveal;

        vec3 gold = mix(vec3(1.0, 0.84, 0.52), vec3(1.0, 0.93, 0.76), vWarm);
        vec3 star = vec3(0.84, 0.90, 1.0);
        vec3 col = mix(star, gold, 0.45 + 0.55 * uWarmth);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.visible = false;
  return { points, uniforms };
}

/* --------------------------------------------------------------------------
   DESK-MOUNTED 3D BIRTHDAY CAKE RIG FACTORY
   -------------------------------------------------------------------------- */

export function createBirthdayCakeRig(THREE, { onExtinguish } = {}) {
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const maxAniso = 8; // Automatically clamped by Three.js to GPU maxAnisotropy
  const _dummyObj = new THREE.Object3D();
  const _litHitMeshes = [];

  // Root group added directly to fax3d's scene at Page 6 center (y = 0 = porcelain foot base)
  const group = new THREE.Group();
  group.name = "BirthdayCakeRig";
  group.visible = false;

  // Reveal pivot blooms cleanly upward from Page 6 surface (y = 0)
  const revealRoot = new THREE.Group();
  revealRoot.scale.setScalar(0.01);
  group.add(revealRoot);

  // Turntable pivot scaled cleanly to desk hero dimensions (plate diam ~1.76, flame tip ~1.93)
  const turntableGroup = new THREE.Group();
  turntableGroup.scale.setScalar(RIG_SCALE);
  revealRoot.add(turntableGroup);

  // Internal assembly shifted upward by -PEDESTAL_FOOT_Y (+0.94) so foot bottom rests at EXACT y = 0.000
  const cakeContent = new THREE.Group();
  cakeContent.position.y = -PEDESTAL_FOOT_Y;
  turntableGroup.add(cakeContent);

  // --- Textures ---
  const buttercreamTex = createButtercreamTextures(THREE, maxAniso);
  const berryTex = createStrawberryTextures(THREE, maxAniso);
  const plaqueTex = createPlaqueTextures(THREE, maxAniso);
  const contactShadowTex = createContactShadowTexture(THREE);
  const waxGlowTex = createWaxSubsurfaceTexture(THREE);
  const curlTex = createChocolateGoldCurlTexture(THREE, maxAniso);
  const glowTex = createGlowTexture(THREE);
  const smokeTex = createSmokeWispTexture(THREE);

  // --- Soft Grounding Contact Shadow on Page 6 (y = 0.004, depthWrite: false) ---
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.94), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;
  group.add(contactShadow);

  // --- Luxury PBR Materials (harmonized with fax3d's unified studio PMREM) ---
  const porcelainMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6efe4,
    roughness: 0.17,
    metalness: 0.02,
    clearcoat: 0.88,
    clearcoatRoughness: 0.11,
    envMapIntensity: 1.12,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8bf66,
    roughness: 0.2,
    metalness: 0.95,
    clearcoat: 0.3,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.48,
  });

  const buttercreamMat = new THREE.MeshPhysicalMaterial({
    map: buttercreamTex.map,
    bumpMap: buttercreamTex.bumpMap,
    bumpScale: 0.008,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.48,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xfff5e3),
    envMapIntensity: 0.65,
  });

  const meringueMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff7ea,
    roughness: 0.44,
    metalness: 0.0,
    sheen: 0.52,
    sheenRoughness: 0.54,
    sheenColor: new THREE.Color(0xfffaf0),
    envMapIntensity: 0.72,
  });

  const mirrorGlazeMat = new THREE.MeshPhysicalMaterial({
    color: 0x220f09,
    roughness: 0.11,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    reflectivity: 0.95,
    envMapIntensity: 1.6,
  });

  const chocoCurlMat = new THREE.MeshPhysicalMaterial({
    map: curlTex,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.62,
    clearcoatRoughness: 0.16,
    side: THREE.DoubleSide,
    envMapIntensity: 1.25,
  });

  const chocoPlainCurlMat = new THREE.MeshPhysicalMaterial({
    color: 0x28120b,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
    envMapIntensity: 1.15,
  });

  const berryMat = new THREE.MeshPhysicalMaterial({
    map: berryTex.map,
    bumpMap: berryTex.bumpMap,
    bumpScale: 0.01,
    roughness: 0.26,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.25,
  });

  const calyxMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a6232,
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
    envMapIntensity: 0.75,
  });

  const blueberryMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2244,
    roughness: 0.28,
    metalness: 0.04,
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0x6d84be),
    clearcoat: 0.52,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.15,
  });

  const plaqueSideMat = new THREE.MeshPhysicalMaterial({
    color: 0x241009,
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.4,
    envMapIntensity: 0.9,
  });

  const plaqueFaceMat = new THREE.MeshPhysicalMaterial({
    map: plaqueTex.map,
    metalnessMap: plaqueTex.metalnessMap,
    bumpMap: plaqueTex.metalnessMap,
    bumpScale: 0.006,
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.38,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.5,
  });

  // --- 1. Sculpted Fluted Limoges Porcelain Stand + Gold Accents + Beaded Collar ---
  const standMesh = new THREE.Mesh(createPorcelainStandGeometry(THREE), porcelainMat);
  standMesh.castShadow = true;
  standMesh.receiveShadow = true;
  cakeContent.add(standMesh);

  const goldRimBand = new THREE.Mesh(createGoldRimBandGeometry(THREE), goldMat);
  cakeContent.add(goldRimBand);

  const collarGold = new THREE.Mesh(new THREE.TorusGeometry(0.452, 0.014, 14, 48), goldMat);
  collarGold.rotation.x = Math.PI / 2;
  collarGold.position.y = -0.395;
  cakeContent.add(collarGold);

  const footGold = new THREE.Mesh(new THREE.TorusGeometry(1.046, 0.013, 12, 64), goldMat);
  footGold.rotation.x = Math.PI / 2;
  footGold.position.y = -0.898;
  cakeContent.add(footGold);

  // Porcelain pearl beading encircling under the plate gallery lip (1 draw call)
  const beadGeo = new THREE.SphereGeometry(0.036, 10, 8);
  const beadCount = 48;
  const beadInst = new THREE.InstancedMesh(beadGeo, porcelainMat, beadCount);
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    _dummyObj.position.set(Math.cos(a) * 1.98, -0.044, Math.sin(a) * 1.98);
    _dummyObj.rotation.set(0, 0, 0);
    _dummyObj.scale.set(1.0, 0.85, 1.0);
    _dummyObj.updateMatrix();
    beadInst.setMatrixAt(i, _dummyObj.matrix);
  }
  beadInst.instanceMatrix.needsUpdate = true;
  cakeContent.add(beadInst);

  // --- 2. Two-Tier Chamfered Ivory Buttercream Cake ---
  const tier1H = 1.06;
  const tier2H = 0.88;
  const tier2TopY = tier1H + tier2H; // 1.94

  const tier1 = new THREE.Mesh(createChamferedTierGeometry(THREE, 1.54, tier1H), buttercreamMat);
  tier1.position.y = 0.0;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  cakeContent.add(tier1);

  const tier2 = new THREE.Mesh(createChamferedTierGeometry(THREE, 1.08, tier2H), buttercreamMat);
  tier2.position.y = tier1H;
  tier2.castShadow = true;
  tier2.receiveShadow = true;
  cakeContent.add(tier2);

  // --- 3. 66 Sculpted Star-Tip Piped Meringue Rosettes (Single InstancedMesh!) ---
  const rosetteGeo = createPipedRosetteGeometry(THREE);
  const baseRosettes = 34;
  const midRosettes = 24;
  const topRosettes = 8;
  const totalRosettes = baseRosettes + midRosettes + topRosettes; // 66
  const rosetteInst = new THREE.InstancedMesh(rosetteGeo, meringueMat, totalRosettes);
  rosetteInst.castShadow = true;
  rosetteInst.receiveShadow = true;

  let rIdx = 0;
  // Bottom tier perimeter ring
  for (let i = 0; i < baseRosettes; i++) {
    const a = (i / baseRosettes) * Math.PI * 2;
    _dummyObj.position.set(Math.cos(a) * 1.565, 0.002, Math.sin(a) * 1.565);
    _dummyObj.rotation.set(0, -a + Math.PI * 0.5, 0);
    _dummyObj.rotateX(0.24);
    const s = 0.98 + (i % 2) * 0.05;
    _dummyObj.scale.set(s, s * 0.92, s);
    _dummyObj.updateMatrix();
    rosetteInst.setMatrixAt(rIdx++, _dummyObj.matrix);
  }
  // Mid tier seam ring
  for (let i = 0; i < midRosettes; i++) {
    const a = (i / midRosettes) * Math.PI * 2 + 0.12;
    _dummyObj.position.set(Math.cos(a) * 1.11, tier1H + 0.002, Math.sin(a) * 1.11);
    _dummyObj.rotation.set(0, -a + Math.PI * 0.5, 0);
    _dummyObj.rotateX(0.22);
    const s = 0.82 + (i % 2) * 0.04;
    _dummyObj.scale.set(s, s * 0.88, s);
    _dummyObj.updateMatrix();
    rosetteInst.setMatrixAt(rIdx++, _dummyObj.matrix);
  }
  // Crown accent meringue swirls nestled on top glaze
  for (let i = 0; i < topRosettes; i++) {
    const a = (i / topRosettes) * Math.PI * 2 + 0.38;
    _dummyObj.position.set(Math.cos(a) * 0.81, tier2TopY + 0.025, Math.sin(a) * 0.81);
    _dummyObj.rotation.set(0, -a, 0);
    _dummyObj.scale.set(0.76, 0.84, 0.76);
    _dummyObj.updateMatrix();
    rosetteInst.setMatrixAt(rIdx++, _dummyObj.matrix);
  }
  rosetteInst.instanceMatrix.needsUpdate = true;
  cakeContent.add(rosetteInst);

  // --- 4. Curved Dark-Chocolate & Gold-Foil "12 · 25" Embossed Plaque ---
  const plaqueGeo = createCurvedPlaqueGeometry(THREE, 1.535, 0.058, 0.52, 0.39);
  const plaqueMesh = new THREE.Mesh(plaqueGeo, [plaqueSideMat, plaqueFaceMat]);
  plaqueMesh.position.y = tier1H * 0.52;
  plaqueMesh.castShadow = true;
  cakeContent.add(plaqueMesh);

  // --- 5. Glossy Valrhona Dark-Chocolate Mirror Ganache Cap + Seamless Gravity Drip Skirt ---
  const ganacheCap = new THREE.Mesh(createGanacheCapGeometry(THREE, 1.08, tier2TopY - 0.005), mirrorGlazeMat);
  ganacheCap.castShadow = true;
  ganacheCap.receiveShadow = true;
  cakeContent.add(ganacheCap);

  const dripSkirt = new THREE.Mesh(createChocolateDripSkirtGeometry(THREE, 1.084, tier2TopY - 0.002), mirrorGlazeMat);
  dripSkirt.castShadow = true;
  cakeContent.add(dripSkirt);

  // Delicate curved Valrhona chocolate decorative curls/shards on top
  const curlGeo = createChocolateCurlGeometry(THREE, 0.42, 0.145);
  const curlSpecs = [
    { a: 0.78, r: 0.62, y: tier2TopY + 0.11, tiltX: -0.42, tiltZ: 0.35, s: 1.0, gold: true },
    { a: 2.32, r: 0.64, y: tier2TopY + 0.12, tiltX: -0.38, tiltZ: -0.32, s: 0.94, gold: false },
    { a: 3.92, r: 0.61, y: tier2TopY + 0.11, tiltX: -0.45, tiltZ: 0.28, s: 1.02, gold: true },
    { a: 5.42, r: 0.63, y: tier2TopY + 0.10, tiltX: -0.36, tiltZ: -0.3, s: 0.88, gold: false },
  ];
  curlSpecs.forEach((sp) => {
    const curl = new THREE.Mesh(curlGeo, sp.gold ? chocoCurlMat : chocoPlainCurlMat);
    curl.position.set(Math.cos(sp.a) * sp.r, sp.y, Math.sin(sp.a) * sp.r);
    curl.rotation.set(sp.tiltX, -sp.a + Math.PI * 0.5, sp.tiltZ);
    curl.scale.setScalar(sp.s);
    curl.castShadow = true;
    cakeContent.add(curl);
  });

  // --- 6. Plump Sculptural Strawberries + Multi-Pointed Calyxes (InstancedMesh) ---
  const berryGeo = createStrawberryGeometry(THREE);
  const calyxGeo = createStrawberryCalyxGeometry(THREE);

  const berryPlacements = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const radius = 0.78 + (i % 2) * 0.04;
    const scale = 0.94 + hash1(i * 19.1) * 0.2;
    const tiltOut = i % 2 === 0 ? 0.34 : 0.62;
    berryPlacements.push({
      x: Math.cos(a) * radius,
      y: tier2TopY + 0.036 + (i % 2 === 0 ? 0.0 : 0.042),
      z: Math.sin(a) * radius,
      yaw: -a + Math.PI * 0.5 + (hash1(i * 7.3) - 0.5) * 0.4,
      tiltX: tiltOut,
      scale,
    });
  }
  [
    { a: 0.72, s: 0.92 },
    { a: -0.76 + Math.PI * 2, s: 0.88 },
  ].forEach((acc, j) => {
    berryPlacements.push({
      x: Math.cos(acc.a) * 1.34,
      y: tier1H + 0.045,
      z: Math.sin(acc.a) * 1.34,
      yaw: -acc.a + Math.PI * 0.5,
      tiltX: 0.52 + j * 0.06,
      scale: acc.s,
    });
  });

  const berryInst = new THREE.InstancedMesh(berryGeo, berryMat, berryPlacements.length);
  const calyxInst = new THREE.InstancedMesh(calyxGeo, calyxMat, berryPlacements.length);
  berryInst.castShadow = true;
  berryInst.receiveShadow = true;
  calyxInst.castShadow = true;

  berryPlacements.forEach((bp, i) => {
    _dummyObj.position.set(bp.x, bp.y, bp.z);
    _dummyObj.rotation.set(0, bp.yaw, 0);
    _dummyObj.rotateX(bp.tiltX);
    _dummyObj.scale.setScalar(bp.scale);
    _dummyObj.updateMatrix();
    berryInst.setMatrixAt(i, _dummyObj.matrix);
    calyxInst.setMatrixAt(i, _dummyObj.matrix);
  });
  berryInst.instanceMatrix.needsUpdate = true;
  calyxInst.instanceMatrix.needsUpdate = true;
  cakeContent.add(berryInst);
  cakeContent.add(calyxInst);

  // --- 7. Glossy Midnight Blueberries (Single InstancedMesh) ---
  const blueberryGeo = createBlueberryGeometry(THREE);
  const bbPositions = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.21;
    const r = 0.88;
    bbPositions.push({ x: Math.cos(a) * r, y: tier2TopY + 0.022, z: Math.sin(a) * r, s: 0.95 + (i % 3) * 0.12 });
    if (i % 2 === 0) {
      const a2 = a + 0.13;
      bbPositions.push({ x: Math.cos(a2) * 0.72, y: tier2TopY + 0.032, z: Math.sin(a2) * 0.72, s: 0.85 });
    }
  }
  bbPositions.push(
    { x: Math.cos(0.56) * 1.35, y: tier1H + 0.015, z: Math.sin(0.56) * 1.35, s: 1.05 },
    { x: Math.cos(-0.6) * 1.34, y: tier1H + 0.015, z: Math.sin(-0.6) * 1.34, s: 0.96 }
  );

  const blueberryInst = new THREE.InstancedMesh(blueberryGeo, blueberryMat, bbPositions.length);
  blueberryInst.castShadow = true;
  bbPositions.forEach((bp, i) => {
    _dummyObj.position.set(bp.x, bp.y, bp.z);
    _dummyObj.rotation.set(
      (hash1(i * 11.1) - 0.5) * 0.9,
      hash1(i * 17.3) * Math.PI * 2,
      (hash1(i * 23.7) - 0.5) * 0.9
    );
    _dummyObj.scale.setScalar(bp.s);
    _dummyObj.updateMatrix();
    blueberryInst.setMatrixAt(i, _dummyObj.matrix);
  });
  blueberryInst.instanceMatrix.needsUpdate = true;
  cakeContent.add(blueberryInst);

  // --- 8. Brushed Gold Dragee Pearls (Single InstancedMesh) ---
  const pearlGeo = new THREE.SphereGeometry(0.036, 12, 10);
  const pearlSpecs = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.16;
    const r = 0.65 + (i % 2) * 0.24;
    pearlSpecs.push({ x: Math.cos(a) * r, y: tier2TopY + 0.045, z: Math.sin(a) * r, s: 0.72 + (i % 3) * 0.26 });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.25;
    pearlSpecs.push({ x: Math.cos(a) * 1.24, y: tier1H + 0.022, z: Math.sin(a) * 1.24, s: 0.82 + (i % 2) * 0.22 });
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const distFromFront = Math.abs(Math.atan2(Math.sin(a - Math.PI * 0.5), Math.cos(a - Math.PI * 0.5)));
    if (distFromFront < 0.45) continue;
    const h = 0.30 + hash1(i * 13.7) * 0.54;
    pearlSpecs.push({ x: Math.cos(a) * 1.545, y: h, z: Math.sin(a) * 1.545, s: 0.58 + (i % 3) * 0.18 });
  }

  const pearlInst = new THREE.InstancedMesh(pearlGeo, goldMat, pearlSpecs.length);
  pearlSpecs.forEach((ps, i) => {
    _dummyObj.position.set(ps.x, ps.y, ps.z);
    _dummyObj.rotation.set(0, 0, 0);
    _dummyObj.scale.setScalar(ps.s);
    _dummyObj.updateMatrix();
    pearlInst.setMatrixAt(i, _dummyObj.matrix);
  });
  pearlInst.instanceMatrix.needsUpdate = true;
  cakeContent.add(pearlInst);

  // --- 9. Three Helical Twisted-Rib Taper Candles + Brass Cups + Flames + Desk PointLights ---
  const candleBaseY = tier2TopY + 0.025; // 1.965
  const candleSpecs = [
    { x: -0.32, z: 0.11, h: 0.90, waxBase: "#fbf1df", waxRib: "rgba(214, 154, 86, 0.28)", phase: 0.4, lightHex: 0xffa842, baseIntensity: 1.55 },
    { x: 0.0, z: -0.13, h: 1.16, waxBase: "#f7e6c4", waxRib: "rgba(205, 134, 62, 0.34)", phase: 2.3, lightHex: 0xffb452, baseIntensity: 1.75 },
    { x: 0.32, z: 0.11, h: 0.94, waxBase: "#f8eadb", waxRib: "rgba(196, 108, 86, 0.30)", phase: 4.1, lightHex: 0xffa23c, baseIntensity: 1.55 },
  ];

  const cupGeo = createBrassCandleCupGeometry(THREE);
  const waxDripGeo = createWaxDripGeometry(THREE);
  const flameGeo = createFlameGeometry(THREE);
  const wickCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.005, 0.045, 0.003),
    new THREE.Vector3(0.011, 0.092, -0.002),
  ]);
  const wickGeo = new THREE.TubeGeometry(wickCurve, 8, 0.0085, 7, false);
  const emberGeo = new THREE.SphereGeometry(0.013, 8, 8);
  const wickMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.95 });

  const candles = candleSpecs.map((spec, idx) => {
    const holder = new THREE.Group();
    holder.position.set(spec.x, candleBaseY, spec.z);
    cakeContent.add(holder);

    // Turned brass bobeche cup
    const cup = new THREE.Mesh(cupGeo, goldMat);
    cup.castShadow = true;
    holder.add(cup);

    // Helical spiral-ribbed beeswax body with subsurface glow
    const waxMat = new THREE.MeshPhysicalMaterial({
      map: createCandleWaxTexture(THREE, spec.waxBase, spec.waxRib, maxAniso),
      emissive: new THREE.Color(0xff7b1a),
      emissiveMap: waxGlowTex,
      emissiveIntensity: 0.78,
      roughness: 0.35,
      metalness: 0.0,
      clearcoat: 0.26,
      clearcoatRoughness: 0.3,
      sheen: 0.32,
      sheenColor: new THREE.Color(0xffd699),
      envMapIntensity: 0.75,
    });
    const wax = new THREE.Mesh(createSpiralTaperCandleGeometry(THREE, spec.h), waxMat);
    wax.position.y = 0.042;
    wax.castShadow = true;
    holder.add(wax);

    // 3 organic melted wax drips hugging candle top rim
    for (let d = 0; d < 3; d++) {
      const da = d * 2.1 + idx * 1.3;
      const drip = new THREE.Mesh(waxDripGeo, waxMat);
      const lenScale = 0.65 + hash1(idx * 17 + d * 11) * 0.75;
      drip.scale.set(0.85, lenScale, 0.85);
      drip.position.set(
        Math.cos(da) * 0.052,
        0.042 + spec.h - 0.132 * lenScale,
        Math.sin(da) * 0.052
      );
      holder.add(drip);
    }

    // Curved braided charred wick
    const wickBaseY = 0.042 + spec.h - 0.018;
    const wick = new THREE.Mesh(wickGeo, wickMat);
    wick.position.y = wickBaseY;
    holder.add(wick);

    // Glowing ember tip (visible right after extinguishment, cools organically)
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xff4e14,
      transparent: true,
      opacity: 0,
    });
    const emberMesh = new THREE.Mesh(emberGeo, emberMat);
    emberMesh.position.set(0.011, wickBaseY + 0.094, -0.002);
    emberMesh.visible = false;
    holder.add(emberMesh);

    // Layered lockstep GLSL shader flame pivoting smoothly at wick tip
    const flameGroup = new THREE.Group();
    flameGroup.position.set(0.011, wickBaseY + 0.082, -0.002);
    holder.add(flameGroup);

    const flameShaders = createFlameShaderMaterials(THREE, spec.phase);
    const outerFlame = new THREE.Mesh(flameGeo, flameShaders.outerMat);
    flameGroup.add(outerFlame);

    const innerFlame = new THREE.Mesh(flameGeo, flameShaders.innerMat);
    innerFlame.scale.set(0.48, 0.58, 0.48);
    innerFlame.position.y = 0.024;
    flameGroup.add(innerFlame);

    // Soft additive bokeh halo sprite
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      })
    );
    glowSprite.scale.set(0.88, 0.88, 1);
    glowSprite.position.y = 0.185;
    flameGroup.add(glowSprite);

    // Dynamic warm flickering PointLight illuminating Page 6, walnut desk & fax machine behind
    // Starts at intensity 0 (zero GPU cost when inactive) and scales smoothly by revealProgress
    const light = new THREE.PointLight(spec.lightHex, 0, 7.5, 1.65);
    light.position.set(0.011, wickBaseY + 0.30, 0);
    holder.add(light);

    // Generous invisible tap/hover hit cylinder encompassing candle + flame
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.20, spec.h + 0.72, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = (spec.h + 0.52) * 0.5;
    hitMesh.userData = { candleIdx: idx };
    holder.add(hitMesh);

    return {
      idx,
      lit: true,
      phase: spec.phase,
      baseIntensity: spec.baseIntensity,
      holder,
      waxMat,
      flameGroup,
      flameUniforms: flameShaders.uniforms,
      glowSprite,
      light,
      emberMesh,
      emberMat,
      emberHeat: 0,
      hoverAmount: 0,
      relightAlpha: 1.0,
      hitMesh,
      wickTipY: wickBaseY + 0.105,
    };
  });

  // --- 10. Pre-Allocated 42-Sprite Rising Smoke Curl Pool (Zero Runtime Allocations) ---
  const smokePool = [];
  const poolSize = 42;
  for (let i = 0; i < poolSize; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xe6dfd7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    cakeContent.add(sprite);
    smokePool.push({
      active: false,
      sprite,
      mat,
      baseX: 0,
      baseZ: 0,
      age: 0,
      delay: 0,
      maxAge: 2.0,
      vy: 0.35,
      swirlAmp: 0.05,
      swirlFreq: 2.2,
      phase: 0,
      startScale: 0.08,
      endScale: 0.42,
      rotSpeed: 0.5,
    });
  }

  // --- 11. Orbiting Golden Bokeh Motes ---
  const bokeh = createFloatingBokehMotes(THREE);
  group.add(bokeh.points);

  /* ------------------------------------------------------------------------
     INTERNAL RIG STATE
     ------------------------------------------------------------------------ */

  let targetActive = false;
  let revealProgress = 0;
  let internalElapsed = 0;
  let lastElapsed = 0;

  let blowIntensity = 0;
  let blowSmoothed = 0;
  let hoveredCandleIdx = null;

  let rotVelocity = 0;
  let turntableBlend = 0;
  let userDraggedDuringReveal = false;

  function applyInactiveState() {
    revealProgress = 0;
    revealRoot.scale.setScalar(0.01);
    revealRoot.position.y = 0;
    contactShadowMat.opacity = 0;
    bokeh.uniforms.uReveal.value = 0;
    bokeh.points.visible = false;
    for (let i = 0; i < candles.length; i++) {
      candles[i].light.intensity = 0;
      candles[i].hoverAmount = 0;
    }
    for (let i = 0; i < smokePool.length; i++) {
      smokePool[i].active = false;
      smokePool[i].sprite.visible = false;
    }
    group.visible = false;
  }

  function applyRevealTransform(p) {
    const ease = 1 - Math.pow(1 - p, 3.2);
    // Subtle organic bloom swell peaking gently near settle, landing cleanly at exact 1.000
    const bloom = 0.01 + 0.99 * ease + Math.sin(ease * Math.PI) * 0.022 * p;
    revealRoot.scale.set(bloom, bloom, bloom);
    revealRoot.position.y = 0;

    // Grounding contact shadow blooms smoothly beneath porcelain foot
    contactShadowMat.opacity = 0.78 * ease;
    const shadowScale = 0.62 + 0.38 * ease;
    contactShadow.scale.set(shadowScale, shadowScale, 1);

    bokeh.uniforms.uReveal.value = ease;
    bokeh.points.visible = p > 0.01;

    return ease;
  }

  function spawnSmokeCurls(candle) {
    let spawned = 0;
    const want = 13;
    const originX = candle.holder.position.x + 0.011;
    const originY = candle.holder.position.y + candle.wickTipY;
    const originZ = candle.holder.position.z - 0.002;

    for (let i = 0; i < smokePool.length && spawned < want; i++) {
      const p = smokePool[i];
      if (p.active) continue;

      p.active = true;
      p.delay = spawned * 0.065;
      p.age = -p.delay;
      p.maxAge = 1.9 + hash1(spawned * 19.3 + lastElapsed) * 0.65;
      p.baseX = originX + (hash1(spawned * 7.1 + lastElapsed) - 0.5) * 0.018;
      p.baseZ = originZ + (hash1(spawned * 13.7 + lastElapsed) - 0.5) * 0.018;
      p.sprite.position.set(p.baseX, originY, p.baseZ);
      p.vy = 0.30 + hash1(spawned * 23.1) * 0.14;
      p.swirlAmp = 0.032 + hash1(spawned * 29.7) * 0.048;
      p.swirlFreq = 1.8 + hash1(spawned * 37.3) * 1.4;
      p.phase = spawned * 0.65 + candle.phase;
      p.startScale = 0.068 + (spawned % 3) * 0.012;
      p.endScale = 0.36 + hash1(spawned * 43.1) * 0.18;
      p.rotSpeed = (spawned % 2 === 0 ? 1 : -1) * (0.45 + hash1(spawned * 11.9) * 0.6);
      p.mat.rotation = hash1(spawned * 5.3) * Math.PI * 2;
      p.mat.opacity = 0;
      p.sprite.visible = false;
      spawned++;
    }
  }

  /* ------------------------------------------------------------------------
     PUBLIC RIG API
     ------------------------------------------------------------------------ */

  function getLitCount() {
    let n = 0;
    for (let i = 0; i < candles.length; i++) {
      if (candles[i].lit) n++;
    }
    return n;
  }

  function setActive(bool) {
    const next = Boolean(bool);
    if (next) {
      const wasHidden = !group.visible || revealProgress <= 0.001;
      targetActive = true;
      group.visible = true;

      if (wasHidden) {
        rotVelocity = 0;
        turntableBlend = 0;
        userDraggedDuringReveal = false;
        hoveredCandleIdx = null;
        // Start slightly angled so embossed "12 · 25" plaque glides gracefully front-and-center on rise
        turntableGroup.rotation.y = prefersReducedMotion ? 0.02 : -0.36;
      }

      if (prefersReducedMotion) {
        revealProgress = 1;
        turntableBlend = 1;
        applyRevealTransform(1);
      }
    } else {
      targetActive = false;
      hoveredCandleIdx = null;
      if (prefersReducedMotion || !group.visible) {
        applyInactiveState();
      }
    }
  }

  function isActive() {
    return targetActive || revealProgress > 0;
  }

  function getCandleHitMeshes() {
    _litHitMeshes.length = 0;
    if (!group.visible) return _litHitMeshes;
    for (let i = 0; i < candles.length; i++) {
      if (candles[i].lit) _litHitMeshes.push(candles[i].hitMesh);
    }
    return _litHitMeshes;
  }

  function setHoveredCandle(idx) {
    if (idx === 0 || idx === 1 || idx === 2) {
      hoveredCandleIdx = idx;
    } else {
      hoveredCandleIdx = null;
    }
  }

  function extinguishCandle(idx) {
    const c = candles[idx];
    if (!c || !c.lit) return false;

    c.lit = false;
    c.flameGroup.visible = false;
    c.light.intensity = 0;
    c.emberHeat = 1.0;
    c.emberMesh.visible = true;
    c.emberMat.opacity = 1.0;
    c.hoverAmount = 0;

    if (hoveredCandleIdx === idx) {
      hoveredCandleIdx = null;
    }

    spawnSmokeCurls(c);

    if (typeof onExtinguish === "function") {
      onExtinguish(idx, getLitCount());
    }
    return true;
  }

  function extinguishNext() {
    for (let i = 0; i < candles.length; i++) {
      if (candles[i].lit) {
        return extinguishCandle(i);
      }
    }
    return false;
  }

  function relightAll() {
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      if (!c.lit) {
        c.lit = true;
        c.relightAlpha = prefersReducedMotion ? 1.0 : 0.05;
        c.flameGroup.visible = true;
        c.flameGroup.scale.setScalar(prefersReducedMotion ? 1.0 : 0.18);
      }
      c.emberHeat = 0;
      c.emberMesh.visible = false;
      c.emberMat.opacity = 0;
    }
  }

  function setBlowIntensity(val) {
    blowIntensity = clamp(Number(val) || 0, 0, 1);
  }

  function addDragRotation(dx) {
    const delta = Number(dx) || 0;
    if (delta === 0) return;
    userDraggedDuringReveal = true;
    turntableGroup.rotation.y += delta * 0.0085;
    rotVelocity = clamp(delta * 0.22, -6.5, 6.5);
  }

  function update(dt, elapsed) {
    if (!group.visible) return;

    const step = dt > 0 && dt < 0.1 ? dt : 0.016;
    internalElapsed += step;
    const t = typeof elapsed === "number" && Number.isFinite(elapsed) ? elapsed : internalElapsed;
    lastElapsed = t;

    // 1. Reveal Progress Easing (0->1 in ~1.1s, 1->0 in ~0.55s)
    if (targetActive) {
      if (revealProgress < 1) {
        revealProgress = Math.min(1, revealProgress + step / REVEAL_IN_DURATION);
      }
    } else {
      revealProgress = Math.max(0, revealProgress - step / REVEAL_OUT_DURATION);
      if (revealProgress <= 0) {
        applyInactiveState();
        return;
      }
    }

    const revealEase = applyRevealTransform(revealProgress);
    const lightRevealScale = Math.pow(revealEase, 1.25);

    // 2. Smoothly Damp Blow Intensity
    const blowDamp = 1 - Math.exp(-12 * step);
    blowSmoothed += (blowIntensity - blowSmoothed) * blowDamp;
    const blow = blowSmoothed;

    // 3. Gentle Showcase Turntable Rotation + Weighted Drag Inertia
    if (targetActive && revealProgress < 0.92 && !userDraggedDuringReveal) {
      const swingDamp = 1 - Math.exp(-3.6 * step);
      turntableGroup.rotation.y += (0.03 - turntableGroup.rotation.y) * swingDamp;
    } else {
      turntableBlend = Math.min(1, turntableBlend + step * 1.25);
      const idleSpeed = prefersReducedMotion ? 0 : 0.14 * turntableBlend;
      turntableGroup.rotation.y += (idleSpeed + rotVelocity) * step;
      rotVelocity *= Math.exp(-5.0 * step);
      if (Math.abs(rotVelocity) < 0.0004) rotVelocity = 0;
    }

    // 4. Candle Flames, Dynamic Desk PointLights, Hover Glow, Subsurface Wax & Cooling Embers
    let litCount = 0;
    const hoverDamp = 1 - Math.exp(-10 * step);

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const targetHover = c.lit && hoveredCandleIdx === i ? 1 : 0;
      c.hoverAmount += (targetHover - c.hoverAmount) * hoverDamp;

      if (c.lit) {
        litCount++;

        // Smooth relight bloom if freshly relit
        if (c.relightAlpha < 1) {
          c.relightAlpha = Math.min(1, c.relightAlpha + step * 3.6);
          const fScale = 0.15 + 0.85 * (1 - Math.pow(1 - c.relightAlpha, 2.5));
          c.flameGroup.scale.setScalar(fScale);
        }

        const flick =
          Math.sin(t * 13.4 + c.phase) * 0.055 +
          Math.sin(t * 22.8 + c.phase * 1.7) * 0.035 +
          Math.cos(t * 7.1 + c.phase * 0.6) * 0.025;

        c.flameUniforms.uTime.value = t;
        c.flameUniforms.uBlow.value = blow;
        c.flameUniforms.uHover.value = c.hoverAmount;

        // Soft additive flame halo gently enlarges & brightens on hover
        const glowScale = (0.86 + flick * 0.52 + c.hoverAmount * 0.22) * (1 - blow * 0.18);
        c.glowSprite.scale.set(glowScale, glowScale, 1);
        c.glowSprite.material.opacity =
          clamp(0.78 + flick * 1.35 + c.hoverAmount * 0.22 - blow * 0.24, 0.32, 1.0) *
          revealEase *
          c.relightAlpha;

        // Real warm flickering candlelight onto Page 6, walnut desk, and fax chassis (~1.4–1.8 * reveal)
        const flickIntensity = Math.max(
          0.55,
          c.baseIntensity + flick * 2.1 + c.hoverAmount * 0.35 - blow * 0.55
        );
        c.light.intensity = flickIntensity * lightRevealScale * c.relightAlpha;

        c.waxMat.emissiveIntensity = (0.76 + flick * 0.55 + c.hoverAmount * 0.16) * c.relightAlpha;
      } else {
        c.light.intensity = 0;

        if (c.waxMat.emissiveIntensity > 0.001) {
          c.waxMat.emissiveIntensity *= Math.exp(-5.5 * step);
          if (c.waxMat.emissiveIntensity < 0.002) c.waxMat.emissiveIntensity = 0;
        }
        if (c.emberHeat > 0) {
          c.emberHeat = Math.max(0, c.emberHeat - step * 0.42);
          const emberPulse = 0.82 + 0.18 * Math.sin(t * 16 + c.phase);
          c.emberMat.opacity = c.emberHeat * emberPulse * revealEase;
          c.emberMesh.scale.setScalar(0.75 + c.emberHeat * 0.45);
          if (c.emberHeat <= 0.001) {
            c.emberMesh.visible = false;
          }
        }
      }
    }

    // 5. Zero-Alloc Rising Translucent Smoke Curl Pool
    for (let i = 0; i < smokePool.length; i++) {
      const p = smokePool[i];
      if (!p.active) continue;

      p.age += step;
      if (p.age < 0) continue;

      if (p.age >= p.maxAge) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }

      p.sprite.visible = true;
      const progress = p.age / p.maxAge;
      p.sprite.position.y += p.vy * step * (1 - progress * 0.35);

      const drift = p.swirlAmp * Math.pow(progress, 0.75);
      p.sprite.position.x = p.baseX + Math.sin(p.age * p.swirlFreq + p.phase) * drift + progress * 0.06;
      p.sprite.position.z = p.baseZ + Math.cos(p.age * p.swirlFreq * 0.85 + p.phase) * drift;

      const scale = p.startScale + (p.endScale - p.startScale) * Math.pow(progress, 0.72);
      p.sprite.scale.set(scale, scale * 1.18, 1);
      p.mat.rotation += p.rotSpeed * step;

      const fadeIn = Math.min(1, progress * 6.5);
      const fadeOut = Math.pow(1 - progress, 1.55);
      p.mat.opacity = 0.48 * fadeIn * fadeOut * revealEase;
    }

    // 6. Orbiting Golden Bokeh Motes
    bokeh.uniforms.uTime.value = t;
    const targetWarmth = litCount > 0 ? 1.0 : 0.25;
    bokeh.uniforms.uWarmth.value +=
      (targetWarmth - bokeh.uniforms.uWarmth.value) * (1 - Math.exp(-2.2 * step));
  }

  return {
    group,
    setActive,
    isActive,
    update,
    getCandleHitMeshes,
    setHoveredCandle,
    extinguishCandle,
    extinguishNext,
    relightAll,
    setBlowIntensity,
    getLitCount,
    addDragRotation,
  };
}
