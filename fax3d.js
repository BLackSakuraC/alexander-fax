/* ==========================================================================
   EVIL MI MI HQ · MODEL EMM-26X · PURE-3D NOCTURNAL EDITORIAL STUDIO SCENE
   1989 Braun / Dieter Rams precision desktop thermal fax machine, procedural
   studio PMREM reflections, walnut & stitched-leather desk, architect lamp,
   helical coiled handset, live backlit olive-amber LCD, 100% diegetic 3D
   hardware controls, zero-Z-fight monotonic sheet stacking, 1440x1920
   editorial paper textures with live golden HD-decode scanlines & UV
   hotspots, silky 3D camera zoom-in reading, and unified desk-mounted 3D
   Birthday Cake ritual on Page 6.
   ========================================================================== */

import * as THREE from "three";
import { createBirthdayCakeRig } from "./cake3d.js";

const TOTAL_PAGES = 7;

// Paper canvas resolution (exact 3:4 aspect matching PAPER_W / PAPER_L)
const CANVAS_W = 1440;
const CANVAS_H = 1920;

// Fax group placement & key geometry anchors (all derived mathematically)
const FAX_POS = { x: -0.22, y: 0.034, z: -0.95 };
const CONSOLE_CENTER_X = 0.64; // Main right console center in fax-local space
const CONSOLE_WIDTH = 3.56;
const SLOT_LOCAL_X = CONSOLE_CENTER_X;
const SLOT_LOCAL_Y = 0.455;
const SLOT_LOCAL_Z = 1.42;

// World coordinates of paper exit roller lip & output catch tray
const SLOT_X = FAX_POS.x + SLOT_LOCAL_X; // +0.42
const SLOT_Y = FAX_POS.y + SLOT_LOCAL_Y; // +0.489
const SLOT_Z = FAX_POS.z + SLOT_LOCAL_Z; // +0.47
const TRAY_Y = FAX_POS.y + 0.058;        // +0.092

// Strict 3:4 physical paper proportions & monotonic zero-Z-fight spacing
const PAPER_W = 2.16;
const PAPER_L = 2.88;
const STACK_STEP_Y = 0.028;
const INSPECT_LIFT_CLEARANCE = 0.095;
const INSPECT_Z_SHIFT = 0.08;

// Console sloped deck parameters
const DECK_FRONT_Z = 1.32;
const DECK_FRONT_Y = 0.72;
const DECK_BACK_Z = -0.82;
const DECK_BACK_Y = 1.26;
const SLOPE_ANGLE = Math.atan2(DECK_BACK_Y - DECK_FRONT_Y, DECK_FRONT_Z - DECK_BACK_Z);
const CHASSIS_BEVEL = 0.042;
const DECK_MID_Z = (DECK_FRONT_Z + DECK_BACK_Z) * 0.5;
const DECK_MID_Y = (DECK_FRONT_Y + DECK_BACK_Y) * 0.5;

// Camera mode presets (desktop 16:10 base; smoothly adapted for portrait mobile in computeScaledModePose)
const CAMERA_PRESETS = {
  hero: {
    pos: new THREE.Vector3(-2.68, 6.85, 11.15),
    target: new THREE.Vector3(-0.02, 0.42, 0.84),
  },
  printing: {
    pos: new THREE.Vector3(-1.58, 5.76, 9.58),
    target: new THREE.Vector3(0.18, 0.36, 1.12),
  },
  inspecting: {
    pos: new THREE.Vector3(-3.25, 7.20, 11.85),
    target: new THREE.Vector3(0.08, 0.52, 0.68),
  },
  complete: {
    pos: new THREE.Vector3(1.92, 6.95, 11.15),
    target: new THREE.Vector3(0.06, 0.44, 0.86),
  },
};

// Opening cinematic sweep control points (cubic Bezier crane move)
const INTRO_DURATION = 3.05;
const INTRO_TAKEOVER_MIN_TIME = 0.35;
const INTRO_POS_P0 = new THREE.Vector3(-2.55, 1.86, 1.48); // Intimate low 3/4 macro near LCD, LEDs & handset
const INTRO_POS_P1 = new THREE.Vector3(-4.05, 2.85, 4.10);
const INTRO_POS_P2 = new THREE.Vector3(-3.65, 5.35, 8.05);
const INTRO_TGT_P0 = new THREE.Vector3(-0.32, 0.98, -0.96);
const INTRO_TGT_P1 = new THREE.Vector3(-0.42, 0.82, -0.35);
const INTRO_TGT_P2 = new THREE.Vector3(-0.08, 0.56, 0.38);

// Reusable scratch objects (zero per-frame allocations)
const _tmpPos = new THREE.Vector3();
const _tmpTgt = new THREE.Vector3();
const _tmpOffset = new THREE.Vector3();
const _tmpEndPos = new THREE.Vector3();
const _tmpCurPos = new THREE.Vector3();
const _tmpCurTgt = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _hitTargets = [];

const state = {
  initialized: false,
  paused: false,
  rafId: null,
  lastFrameTime: 0,
  elapsed: 0,

  renderer: null,
  scene: null,
  camera: null,
  canvas: null,
  container: null,
  maxAnisotropy: 8,

  worldGroup: null,
  rollerMesh: null,

  // Studio lights (smoothly dimmed for Page 6 candlelight & brightened slightly for paper reading)
  lights: {
    hemi: null,
    keySpot: null,
    lampFill: null,
    rimLight: null,
    frontBounce: null,
    inspectLight: null,
  },
  cakeDimBlend: 0,
  paperReadBlend: 0,

  // Tactile interactive hardware controls
  startKey: { group: null, mat: null, hitMesh: null, baseY: 0, press: 0, hover: 0 },
  feedKey: { group: null, mat: null, hitMesh: null, baseY: 0, press: 0, hover: 0 },
  toneKey: { group: null, ledMat: null, hitMesh: null, baseY: 0, press: 0, hover: 0 },
  numKeys: {}, // pageNum (1..7) -> { group, capMat, dotMat, hitMesh, baseY, press, hover }
  machineHitMeshes: [],

  // Machine highlight state synced from controller
  machineHighlights: {
    startPulse: true,
    receivedCount: 0,
    soundEnabled: true,
  },

  // LCD & LEDs
  lcdCanvas: null,
  lcdCtx: null,
  lcdTexture: null,
  lcdLight: null,
  ledPwrMat: null,
  ledLineMat: null,
  ledRxMat: null,
  ledPwrGlow: null,
  ledLineGlow: null,
  ledRxGlow: null,
  lineMode: "blink", // blink | on | off
  rxMode: "off",     // off | active | done

  // Dust motes
  dustPoints: null,
  dustBase: null,
  dustPhases: null,

  // Paper sheets & cached 1440x1920 records
  sheets: [], // { pageNum, mesh, geo, mat, basePositions, progress, settled, stackOrder, baseTargetY, microYaw, offsetX, offsetZ, settleBounce, hoverLift, isHovered, curPosY, curPosX, curPosZ, curYaw }
  activeSheet: null,
  sheetRecords: {}, // pageNum -> { pageNum, canvas, ctx, texture, decoded, decodeAnim, decodeTarget, faxImg, colorImg, hotspots, hoveredHotspot }
  voucherClaimed: false,

  // Unified 3D inspection & desk-mounted 3D cake (Page 6)
  inspectedPage: null, // null | 1..7
  cakeActive: false, // true only while 3D cake is raised over Page 6
  cakeWished: false, // true once all 3 candles have been blown out
  inspectPanZ: 0,
  inspectPanZTarget: 0,
  inspectZoom: 1.0,
  inspectZoomTarget: 1.0,
  cakeRig: null,

  // Hover state
  hoveredTarget: { type: null, action: null, pageNum: undefined, hotspotId: null, label: null },
  lastClientX: 0,
  lastClientY: 0,
  lastPointerType: "mouse",

  // Camera director & orbit state
  cameraMode: "hero",
  distScale: 1.0,
  portraitFactor: 0.0,
  introActive: false,
  introElapsed: 0,
  introCompletedOnce: false,

  camPos: new THREE.Vector3().copy(CAMERA_PRESETS.hero.pos),
  camTarget: new THREE.Vector3().copy(CAMERA_PRESETS.hero.target),
  orbitYaw: 0,
  orbitYawTarget: 0,
  orbitPitch: 0,
  orbitPitchTarget: 0,

  // Idle pointer parallax (-1..1)
  pointerX: 0,
  pointerY: 0,
  parallaxX: 0,
  parallaxY: 0,

  // Pointer drag state
  isDragging: false,
  downOriginX: 0,
  downOriginY: 0,
  dragLastX: 0,
  dragLastY: 0,
  dragMoved: false,
  lastHoverCheckTime: 0,

  // Callbacks
  onMachineActionCbs: [],
  onSheetActionCbs: [],
  onHoverChangeCbs: [],
  onIntroCompleteCbs: [],
  onCakeExtinguishCbs: [],
};

/* ==========================================================================
   MATH & GEOMETRY HELPERS
   ========================================================================== */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function dampAlpha(lambda, dt) {
  return 1 - Math.exp(-lambda * dt);
}

function evalCubicBezierVec3(out, p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const a = mt2 * mt;
  const b = 3 * mt2 * t;
  const c = 3 * mt * t2;
  const d = t2 * t;
  out.set(
    a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    a * p0.y + b * p1.y + c * p2.y + d * p3.y,
    a * p0.z + b * p1.z + c * p2.z + d * p3.z
  );
  return out;
}

function introEase(t) {
  const u = Math.pow(clamp(t, 0, 1), 0.86);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

function getTopStackY() {
  return TRAY_Y + Math.max(0, state.sheets.length - 1) * STACK_STEP_Y;
}

function createRoundedRectShape(w, h, r) {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.95, hh * 0.95);
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return shape;
}

function createBeveledPanelGeometry(w, d, thickness, cornerRadius, bevelSize = 0.014, bevelSegments = 3) {
  const shape = createRoundedRectShape(w - bevelSize * 2, d - bevelSize * 2, Math.max(0.005, cornerRadius - bevelSize));
  const depth = Math.max(0.004, thickness - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevelSize, 0);
  return geo;
}

function createSideExtrudedGeometry(profilePtsZY, width, bevelSize = CHASSIS_BEVEL, bevelSegments = 4) {
  const shape = new THREE.Shape();
  profilePtsZY.forEach(([z, y], idx) => {
    const x2d = -z;
    if (idx === 0) shape.moveTo(x2d, y);
    else shape.lineTo(x2d, y);
  });
  shape.closePath();

  const innerW = Math.max(0.05, width - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments,
    curveSegments: 12,
  });
  geo.translate(0, 0, -innerW * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function mergeSimpleGeometries(geometries) {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    positions.set(pos.array, vOffset * 3);
    if (norm) normals.set(norm.array, vOffset * 3);
    if (uv) uvs.set(uv.array, vOffset * 2);
    vOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));

  nonIndexed.forEach((g, i) => {
    if (g !== geometries[i]) g.dispose();
  });
  return merged;
}

/* ==========================================================================
   PROCEDURAL STUDIO PMREM ENVIRONMENT MAP (ZERO EXTERNAL ADDON IMPORTS)
   ========================================================================== */

function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x13100e);

  const domeGeo = new THREE.SphereGeometry(20, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({ color: 0x161210, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const panels = [
    { pos: [-7.5, 7.2, 4.8], rot: [0.55, 0.72, 0], size: [8.5, 5.2], color: 0xffdfad, intensity: 3.1 },
    { pos: [6.8, 5.4, 6.2], rot: [0.42, -0.78, 0], size: [6.4, 3.8], color: 0xe8c493, intensity: 1.35 },
    { pos: [7.8, 4.6, -7.2], rot: [0.22, -2.35, 0], size: [9.5, 4.4], color: 0x6c8ec4, intensity: 2.0 },
    { pos: [0, 11.5, -1.5], rot: [Math.PI / 2, 0, 0], size: [11, 3.2], color: 0xffe9ca, intensity: 1.05 },
    { pos: [0, -8.5, 0], rot: [-Math.PI / 2, 0, 0], size: [22, 22], color: 0x3b2618, intensity: 0.75 },
  ];

  const disposables = [domeGeo, domeMat];
  for (const p of panels) {
    const g = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const c = new THREE.Color(p.color).multiplyScalar(p.intensity);
    const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
    envScene.add(mesh);
    disposables.push(g, m);
  }

  const envRT = pmrem.fromScene(envScene, 0.04);
  disposables.forEach((d) => d.dispose());
  pmrem.dispose();
  return envRT.texture;
}

/* ==========================================================================
   PROCEDURAL PBR MATERIAL TEXTURES (WALNUT, LEATHER, ANODIZED METAL, SILKSCREEN)
   ========================================================================== */

function createGlowTexture(innerRgba = "rgba(255,255,255,1)", midRgba = "rgba(255,240,210,0.45)") {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.32, midRgba);
  g.addColorStop(0.7, "rgba(255,255,255,0.06)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWalnutTextures() {
  const W = 1024;
  const H = 1024;
  const diffC = document.createElement("canvas");
  diffC.width = W;
  diffC.height = H;
  const dCtx = diffC.getContext("2d");

  const roughC = document.createElement("canvas");
  roughC.width = W;
  roughC.height = H;
  const rCtx = roughC.getContext("2d");

  const baseGrad = dCtx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, "#312015");
  baseGrad.addColorStop(0.35, "#3e291b");
  baseGrad.addColorStop(0.7, "#2f1e13");
  baseGrad.addColorStop(1, "#392518");
  dCtx.fillStyle = baseGrad;
  dCtx.fillRect(0, 0, W, H);

  rCtx.fillStyle = "rgb(112, 112, 112)";
  rCtx.fillRect(0, 0, W, H);

  const plankYs = [0, 215, 455, 690, 910, H];
  for (let p = 0; p < plankYs.length - 1; p++) {
    const y0 = plankYs[p];
    const y1 = plankYs[p + 1];
    const toneShift = (p % 2 === 0 ? 1 : -1) * 7;
    dCtx.fillStyle = `rgba(${toneShift > 0 ? "95,62,38" : "18,10,6"}, 0.14)`;
    dCtx.fillRect(0, y0, W, y1 - y0);

    if (p > 0) {
      dCtx.fillStyle = "rgba(12, 7, 4, 0.42)";
      dCtx.fillRect(0, y0, W, 2);
      rCtx.fillStyle = "rgb(195, 195, 195)";
      rCtx.fillRect(0, y0, W, 2);
    }

    const phase = p * 2.13 + 0.7;
    for (let y = y0 + 2; y < y1; y += 2.5) {
      const n = Math.sin((y - y0) * 0.055 + phase) + 0.5 * Math.sin((y - y0) * 0.13 + phase * 1.9);
      const dark = n > 0.25;
      dCtx.strokeStyle = dark
        ? `rgba(20, 11, 6, ${0.12 + Math.abs(n) * 0.11})`
        : `rgba(116, 76, 46, ${0.08 + Math.abs(n) * 0.08})`;
      dCtx.lineWidth = 1.4 + Math.abs(n) * 1.2;
      dCtx.beginPath();
      for (let x = 0; x <= W; x += 32) {
        const wave = Math.sin(x * 0.006 + phase + y * 0.012) * 9 + Math.cos(x * 0.014 - y * 0.02) * 3.5;
        const py = clamp(y + wave, y0 + 1, y1 - 1);
        if (x === 0) dCtx.moveTo(x, py);
        else dCtx.lineTo(x, py);
      }
      dCtx.stroke();

      if (dark) {
        rCtx.strokeStyle = "rgba(150, 150, 150, 0.16)";
        rCtx.lineWidth = 1.5;
        rCtx.beginPath();
        rCtx.moveTo(0, y);
        rCtx.lineTo(W, y);
        rCtx.stroke();
      }
    }
  }

  let seed = 19891225;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  dCtx.fillStyle = "rgba(14, 8, 4, 0.28)";
  rCtx.fillStyle = "rgba(175, 175, 175, 0.35)";
  for (let i = 0; i < 4200; i++) {
    const px = rand() * W;
    const py = rand() * H;
    const len = 6 + rand() * 24;
    dCtx.fillRect(px, py, len, 1.1);
    rCtx.fillRect(px, py, len, 1.1);
  }

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 1.8);
  map.anisotropy = state.maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.2, 1.8);
  roughnessMap.anisotropy = state.maxAnisotropy;

  return { map, roughnessMap };
}

function createLeatherMatTextures() {
  const W = 1024;
  const H = 1024;
  const diffC = document.createElement("canvas");
  diffC.width = W;
  diffC.height = H;
  const dCtx = diffC.getContext("2d");

  const roughC = document.createElement("canvas");
  roughC.width = W;
  roughC.height = H;
  const rCtx = roughC.getContext("2d");

  const bg = dCtx.createRadialGradient(W * 0.48, H * 0.44, 60, W * 0.5, H * 0.5, W * 0.72);
  bg.addColorStop(0, "#231e1b");
  bg.addColorStop(0.65, "#1b1715");
  bg.addColorStop(1, "#141110");
  dCtx.fillStyle = bg;
  dCtx.fillRect(0, 0, W, H);

  rCtx.fillStyle = "rgb(198, 198, 198)";
  rCtx.fillRect(0, 0, W, H);

  let seed = 884211;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 24000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.8 + rand() * 1.9;
    const bright = rand() > 0.48;
    dCtx.fillStyle = bright ? "rgba(62, 52, 44, 0.14)" : "rgba(8, 6, 5, 0.22)";
    dCtx.fillRect(x, y, r, r);
    rCtx.fillStyle = bright ? "rgba(170, 170, 170, 0.16)" : "rgba(225, 225, 225, 0.18)";
    rCtx.fillRect(x, y, r, r);
  }

  const pad = 34;
  dCtx.strokeStyle = "rgba(196, 152, 86, 0.46)";
  dCtx.lineWidth = 2.5;
  dCtx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  rCtx.strokeStyle = "rgb(72, 72, 72)";
  rCtx.lineWidth = 3;
  rCtx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  const stitchPad = 48;
  dCtx.save();
  dCtx.strokeStyle = "rgba(158, 126, 84, 0.42)";
  dCtx.lineWidth = 2.0;
  dCtx.setLineDash([8, 7]);
  dCtx.strokeRect(stitchPad, stitchPad, W - stitchPad * 2, H - stitchPad * 2);
  dCtx.restore();

  dCtx.fillStyle = "rgba(198, 158, 96, 0.28)";
  dCtx.font = "600 16px 'IBM Plex Mono', monospace";
  dCtx.textAlign = "right";
  dCtx.fillText("EMM // STUDIO DESK · 1989", W - 66, H - 64);

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = state.maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.anisotropy = state.maxAnisotropy;

  return { map, roughnessMap };
}

function createAnodizedBumpTexture() {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(S, S);
  let seed = 424219;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 112 + ((seed >>> 24) & 31);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

function createBrushedMetalTexture() {
  const W = 512;
  const H = 128;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#52565c";
  ctx.fillRect(0, 0, W, H);
  let seed = 77312;
  for (let y = 0; y < H; y++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 72 + ((seed >>> 24) % 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(0, y, W, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = state.maxAnisotropy;
  return tex;
}

function createFasciaSilkscreenTexture(fasciaW, fasciaD, layout) {
  const CW = 1536;
  const CH = 896;
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = CH;
  const ctx = c.getContext("2d");

  const xToPx = (lx) => ((lx / fasciaW) + 0.5) * CW;
  const zToPy = (lz) => ((lz / fasciaD) + 0.5) * CH;

  const grad = ctx.createLinearGradient(0, 0, 0, CH);
  grad.addColorStop(0, "#e5ded1");
  grad.addColorStop(0.5, "#ddd5c6");
  grad.addColorStop(1, "#d5ccbc");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CW, CH);

  let seed = 99125;
  for (let i = 0; i < 6500; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = ((seed >>> 16) / 65536) * CW;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const y = ((seed >>> 16) / 65536) * CH;
    ctx.fillStyle = (i & 1) ? "rgba(255,252,245,0.22)" : "rgba(70,62,52,0.06)";
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = "rgba(38, 35, 31, 0.24)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 22, CW - 48, CH - 44);

  const headerRuleY = zToPy(-0.62);
  ctx.beginPath();
  ctx.moveTo(42, headerRuleY);
  ctx.lineTo(CW - 42, headerRuleY);
  ctx.stroke();

  const divX = xToPx(0.28);
  ctx.beginPath();
  ctx.moveTo(divX, headerRuleY + 14);
  ctx.lineTo(divX, CH - 38);
  ctx.stroke();

  ctx.fillStyle = "#1f1d1a";
  ctx.textAlign = "left";
  ctx.font = "700 32px 'IBM Plex Mono', monospace";
  ctx.fillText("EVIL MI MI HQ", 48, headerRuleY - 24);

  ctx.fillStyle = "#262421";
  ctx.fillRect(344, headerRuleY - 52, 168, 36);
  ctx.fillStyle = "#e8e0d2";
  ctx.font = "700 22px 'IBM Plex Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText("EMM-26X", 344 + 84, headerRuleY - 26);

  ctx.fillStyle = "#4d473f";
  ctx.textAlign = "right";
  ctx.font = "600 18px 'IBM Plex Mono', monospace";
  ctx.fillText("THERMAL TRANSFER FACSIMILE · 14.4K BPS", CW - 48, headerRuleY - 28);

  ctx.fillStyle = "#c96a21";
  ctx.beginPath();
  ctx.arc(536, headerRuleY - 34, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#26231f";
  ctx.textAlign = "center";
  ctx.font = "700 21px 'IBM Plex Mono', monospace";
  layout.leds.forEach((led) => {
    const px = xToPx(led.x);
    const py = zToPy(led.z) + 52;
    ctx.fillText(led.label, px, py);
    ctx.fillStyle = "rgba(38, 35, 31, 0.35)";
    ctx.fillRect(px - 18, py - 24, 36, 2);
    ctx.fillStyle = "#26231f";
  });

  ctx.textAlign = "left";
  ctx.fillStyle = "#554e45";
  ctx.font = "600 16px 'IBM Plex Mono', monospace";
  ctx.fillText("STATUS MONITOR", xToPx(-1.42), zToPy(0.18));
  ctx.fillText("MODE // AUDIO", xToPx(-1.42), zToPy(0.50));

  ctx.textAlign = "center";
  ctx.font = "700 16px 'IBM Plex Mono', monospace";
  ctx.fillStyle = "#2a2723";
  layout.fnKeys.forEach((fk) => {
    ctx.fillText(fk.label, xToPx(fk.x), zToPy(fk.z) + 48);
  });

  ctx.textAlign = "left";
  ctx.fillStyle = "#554e45";
  ctx.font = "600 16px 'IBM Plex Mono', monospace";
  ctx.fillText("PAGE SELECT · 1–7", xToPx(0.38), zToPy(-0.46));

  ctx.textAlign = "center";
  ctx.fillStyle = "#3a352e";
  ctx.font = "700 16px 'IBM Plex Mono', monospace";
  ctx.fillText("FEED / ALL", xToPx(layout.feedKey.x), zToPy(layout.feedKey.z) + 74);
  ctx.fillStyle = "#186b3e";
  ctx.fillText("START / RX", xToPx(layout.startKey.x), zToPy(layout.startKey.z) + 74);

  ctx.fillStyle = "#1e854d";
  const sx = xToPx(layout.startKey.x) - 64;
  const sy = zToPy(layout.startKey.z) + 68;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 6);
  ctx.lineTo(sx + 10, sy);
  ctx.lineTo(sx, sy + 6);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(45, 40, 35, 0.55)";
  ctx.font = "500 14px 'IBM Plex Mono', monospace";
  ctx.fillText("TRANS-PACIFIC PRIORITY · SER. 1225-89", 48, CH - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = state.maxAnisotropy;
  return tex;
}

function createKeypadAtlasTexture() {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#222427";
  ctx.fillRect(0, 0, S, S);

  const labels = [
    ["1", "P1"], ["2", "P2"], ["3", "P3"], ["", ""],
    ["4", "P4"], ["5", "P5"], ["6", "CAKE"], ["", ""],
    ["7", "VIP"], ["8", "TUV"], ["9", "WXYZ"], ["", ""],
    ["*", "TONE"], ["0", "OPER"], ["#", "MEM"], ["", ""],
  ];

  const cell = S / 4;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      const [main, sub] = labels[r * 4 + col];
      const cx = col * cell + cell * 0.5;
      const cy = r * cell + cell * 0.5;

      const g = ctx.createRadialGradient(cx, cy - 6, 4, cx, cy, cell * 0.44);
      g.addColorStop(0, "#2d3034");
      g.addColorStop(1, "#1e2023");
      ctx.fillStyle = g;
      ctx.fillRect(col * cell + 4, r * cell + 4, cell - 8, cell - 8);

      ctx.textAlign = "center";
      ctx.fillStyle = "#eae4d8";
      ctx.font = "700 44px 'IBM Plex Mono', monospace";
      ctx.fillText(main, cx, cy + (sub ? 4 : 15));

      if (sub) {
        ctx.fillStyle = sub === "CAKE" || sub === "VIP" ? "rgba(235, 195, 118, 0.85)" : "rgba(218, 208, 192, 0.58)";
        ctx.font = "600 15px 'IBM Plex Mono', monospace";
        ctx.fillText(sub, cx, cy + 32);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = state.maxAnisotropy;
  return tex;
}

function createActionKeyTexture(bgTop, bgBot, label, sublabel, accentColor) {
  const W = 256;
  const H = 160;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, bgTop);
  g.addColorStop(1, bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = accentColor;
  ctx.fillRect(36, 20, W - 72, 8);

  ctx.textAlign = "center";
  ctx.fillStyle = "#f9f6ef";
  ctx.font = "700 40px 'IBM Plex Mono', monospace";
  ctx.fillText(label, W * 0.5, 92);

  if (sublabel) {
    ctx.fillStyle = "rgba(255, 250, 240, 0.82)";
    ctx.font = "600 20px 'IBM Plex Mono', monospace";
    ctx.fillText(sublabel, W * 0.5, 126);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = state.maxAnisotropy;
  return tex;
}

/* ==========================================================================
   LIVE BACKLIT VINTAGE OLIVE-AMBER LCD TEXTURE
   ========================================================================== */

function initLcdCanvas() {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 210;
  const ctx = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = state.maxAnisotropy;
  state.lcdCanvas = c;
  state.lcdCtx = ctx;
  state.lcdTexture = tex;
  update3DLcd("INCOMING FAX · CHINA → USA", "PRESS [START] TO RECEIVE", 0);
}

function update3DLcd(line1 = "", line2 = "", progress01 = 0) {
  if (!state.lcdCtx || !state.lcdTexture) return;
  const ctx = state.lcdCtx;
  const W = 768;
  const H = 210;

  const grad = ctx.createRadialGradient(W * 0.48, H * 0.46, 30, W * 0.5, H * 0.5, W * 0.65);
  grad.addColorStop(0, "#b6c782");
  grad.addColorStop(0.6, "#9cad6a");
  grad.addColorStop(1, "#7c8d50");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(22, 32, 12, 0.055)";
  for (let y = 0; y < H; y += 5) ctx.fillRect(0, y, W, 1.5);
  for (let x = 0; x < W; x += 6) ctx.fillRect(x, 0, 1, H);

  ctx.strokeStyle = "rgba(18, 26, 10, 0.35)";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = "rgba(22, 33, 12, 0.78)";
  ctx.font = "700 18px 'IBM Plex Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText("G3-FINE  14.4K", 30, 34);
  ctx.textAlign = "right";
  ctx.fillText("DEC-25 · RX", W - 30, 34);

  ctx.fillStyle = "rgba(22, 33, 12, 0.25)";
  ctx.fillRect(30, 44, W - 60, 2);

  const l1 = String(line1 || "").slice(0, 29);
  const l2 = String(line2 || "").slice(0, 35);

  ctx.textAlign = "left";
  ctx.font = "700 35px 'IBM Plex Mono', monospace";
  ctx.fillStyle = "rgba(20, 30, 10, 0.14)";
  ctx.fillText(l1, 32, 95);
  ctx.fillStyle = "#17230d";
  ctx.fillText(l1, 30, 92);

  ctx.font = "600 26px 'IBM Plex Mono', monospace";
  ctx.fillStyle = "rgba(20, 30, 10, 0.13)";
  ctx.fillText(l2, 32, 138);
  ctx.fillStyle = "#1b2910";
  ctx.fillText(l2, 30, 136);

  const barX = 30;
  const barY = 160;
  const barW = W - 60;
  const barH = 22;
  const segCount = 28;
  const segGap = 4;
  const segW = (barW - segGap * (segCount - 1)) / segCount;
  const filledSegs = Math.round(clamp(progress01, 0, 1) * segCount);

  for (let i = 0; i < segCount; i++) {
    ctx.fillStyle = i < filledSegs ? "#18240e" : "rgba(24, 36, 14, 0.16)";
    ctx.fillRect(barX + i * (segW + segGap), barY, segW, barH);
  }

  state.lcdTexture.needsUpdate = true;
}

/* ==========================================================================
   ULTRA-SHARP 1440x1920 3D PAPER TEXTURES, HOTSPOTS & LIVE GOLDEN SCANLINE
   ========================================================================== */

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const cr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxW) {
  const isCJK = /[\u4e00-\u9fff]/.test(text);
  const lines = [];
  if (isCJK) {
    let line = "";
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line.length > 0) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  const words = text.split(" ");
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWrappedText(ctx, text, x, y, maxW, lineH) {
  const lines = wrapTextLines(ctx, text, maxW);
  let curY = y;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, curY);
    curY += lineH;
  }
  return curY;
}

function drawPaperBase(ctx, rec, topLeft, topRight, footerLabel) {
  const W = CANVAS_W;
  const H = CANVAS_H;

  const paperGrad = ctx.createLinearGradient(0, 0, 0, H);
  paperGrad.addColorStop(0, "#fcf9f2");
  paperGrad.addColorStop(0.5, "#f8f4ea");
  paperGrad.addColorStop(1, "#f3ede0");
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, W, H);

  // Ultra-fine horizontal thermal printhead micro-scan texture
  ctx.fillStyle = "rgba(28, 22, 16, 0.014)";
  for (let y = 0; y < H; y += 6) {
    ctx.fillRect(0, y, W, 1.5);
  }

  // Top transmission metadata & crisp divider
  ctx.fillStyle = "#221f1c";
  ctx.font = "700 24px 'IBM Plex Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText(topLeft, 76, 72);
  ctx.textAlign = "right";
  ctx.fillText(topRight, W - 76, 72);

  ctx.fillStyle = "#161412";
  ctx.fillRect(76, 92, W - 152, 6);

  // Bottom footer rule & printed interactive navigation pills
  ctx.fillStyle = "#161412";
  ctx.fillRect(76, H - 154, W - 152, 5);

  const pageNum = rec.pageNum;
  const pillY = H - 130;
  const pillH = 76;

  // Previous page printed pill (Pages 2..7)
  if (pageNum > 1) {
    const px = 76;
    const pw = 374;
    const hovered = rec.hoveredHotspot === "prev";
    drawRoundedRectPath(ctx, px, pillY, pw, pillH, 10);
    ctx.fillStyle = hovered ? "#161412" : "#efe9dc";
    ctx.fill();
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = hovered ? "#faf6ee" : "#161412";
    ctx.textAlign = "center";
    ctx.font = "700 26px 'Noto Sans SC', 'IBM Plex Mono', sans-serif";
    ctx.fillText(`← 上一页 / PAGE ${pageNum - 1}`, px + pw * 0.5, pillY + 47);

    rec.hotspots.push({
      id: "prev",
      x: px - 12,
      y: pillY - 12,
      w: pw + 24,
      h: pillH + 24,
      label: `上一页 / Page ${pageNum - 1}`,
    });
  } else {
    ctx.fillStyle = "#3a352f";
    ctx.textAlign = "left";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText(footerLabel, 76, pillY + 46);
  }

  // Center page counter
  ctx.fillStyle = "#161412";
  ctx.textAlign = "center";
  ctx.font = "700 28px 'IBM Plex Mono', monospace";
  ctx.fillText(`PAGE ${pageNum} / ${TOTAL_PAGES}`, W * 0.5, pillY + 48);

  // Next / Feed printed pill (Pages 1..6)
  if (pageNum < TOTAL_PAGES) {
    const nextPage = pageNum + 1;
    const nextReceived = nextPage <= state.machineHighlights.receivedCount;
    const pw = nextReceived ? 396 : 476;
    const px = W - 76 - pw;
    const hovered = rec.hoveredHotspot === "next";

    drawRoundedRectPath(ctx, px, pillY, pw, pillH, 10);
    if (!nextReceived) {
      ctx.fillStyle = hovered ? "#2c2217" : "#161412";
      ctx.fill();
      ctx.strokeStyle = hovered ? "#e0b359" : "#161412";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = hovered ? "#f6d794" : "#faf6ee";
    } else {
      ctx.fillStyle = hovered ? "#161412" : "#efe9dc";
      ctx.fill();
      ctx.strokeStyle = "#161412";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = hovered ? "#faf6ee" : "#161412";
    }

    ctx.textAlign = "center";
    ctx.font = "700 26px 'Noto Sans SC', 'IBM Plex Mono', sans-serif";
    const text = nextReceived
      ? `下一页 / PAGE ${nextPage} →`
      : `吐出第 ${nextPage} 页 / FEED PAGE ${nextPage} →`;
    ctx.fillText(text, px + pw * 0.5, pillY + 47);

    rec.hotspots.push({
      id: "next",
      x: px - 12,
      y: pillY - 12,
      w: pw + 24,
      h: pillH + 24,
      label: nextReceived ? `下一页 / Page ${nextPage}` : `吐出第 ${nextPage} 页 / Feed Page ${nextPage}`,
    });
  } else {
    ctx.fillStyle = "#3a352f";
    ctx.textAlign = "right";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("END OF TRANSMISSION", W - 76, pillY + 46);
  }
}

function drawVerifiedCatStamp(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.08);
  const s = r / 60;
  ctx.scale(s, s);

  ctx.fillStyle = "rgba(248, 243, 232, 0.92)";
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#171513";
  ctx.lineWidth = 3.4;
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([4.5, 3.2]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Cat head + ears
  ctx.beginPath();
  ctx.moveTo(-22, -10);
  ctx.lineTo(-18, -31);
  ctx.lineTo(-5, -19);
  ctx.quadraticCurveTo(0, -21, 5, -19);
  ctx.lineTo(18, -31);
  ctx.lineTo(22, -10);
  ctx.quadraticCurveTo(26, 0, 20, 10);
  ctx.quadraticCurveTo(12, 19, 0, 19);
  ctx.quadraticCurveTo(-12, 19, -20, 10);
  ctx.quadraticCurveTo(-26, 0, -22, -10);
  ctx.closePath();
  ctx.lineWidth = 3.0;
  ctx.lineJoin = "round";
  ctx.stroke();

  // Cheeky > < eyes
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-14, -7);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-14, -1);
  ctx.moveTo(14, -7);
  ctx.lineTo(6, -4);
  ctx.lineTo(14, -1);
  ctx.stroke();

  // Cat w-mouth
  ctx.beginPath();
  ctx.moveTo(-8, 6);
  ctx.quadraticCurveTo(-4, 10, 0, 6);
  ctx.quadraticCurveTo(4, 10, 8, 6);
  ctx.stroke();

  // Whiskers
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-32, -2); ctx.lineTo(-21, 0);
  ctx.moveTo(-31, 5); ctx.lineTo(-21, 4);
  ctx.moveTo(32, -2); ctx.lineTo(21, 0);
  ctx.moveTo(31, 5); ctx.lineTo(21, 4);
  ctx.stroke();

  ctx.fillStyle = "#171513";
  ctx.textAlign = "center";
  ctx.font = "700 11px 'IBM Plex Mono', monospace";
  ctx.fillText("VERIFIED", 0, 36);
  ctx.restore();
}

function drawChefCatStamp(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = r / 75;
  ctx.scale(s, s);

  ctx.strokeStyle = "#171513";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 59, 0, Math.PI * 2);
  ctx.stroke();

  // Arched top & bottom stamp text
  const drawArcText = (str, radius, startAngle, stepAngle, flipBottom = false) => {
    ctx.save();
    ctx.fillStyle = "#171513";
    ctx.font = "700 10.5px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const total = (str.length - 1) * stepAngle;
    for (let i = 0; i < str.length; i++) {
      const a = startAngle - total * 0.5 + i * stepAngle;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(0, flipBottom ? radius : -radius);
      if (flipBottom) ctx.rotate(Math.PI);
      ctx.fillText(str[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };
  drawArcText("★ EVIL MI MI ★", 49.5, 0, 0.175, false);
  drawArcText("HEAD CHEF APPROVED", 50.5, Math.PI, -0.135, true);

  // Chef toque hat
  ctx.strokeStyle = "#171513";
  ctx.lineWidth = 2.6;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-20, -13);
  ctx.bezierCurveTo(-29, -16, -29, -29, -19, -30);
  ctx.bezierCurveTo(-16, -38, -3, -40, 0, -34);
  ctx.bezierCurveTo(3, -40, 16, -38, 19, -30);
  ctx.bezierCurveTo(29, -29, 29, -16, 20, -13);
  ctx.closePath();
  ctx.stroke();

  ctx.lineWidth = 2.2;
  ctx.strokeRect(-20, -14, 40, 7);

  // Cat face beneath toque
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.lineTo(-25, 11);
  ctx.quadraticCurveTo(-25, 25, 0, 25);
  ctx.quadraticCurveTo(25, 25, 25, 11);
  ctx.lineTo(22, -6);
  ctx.stroke();

  // Cheeky eyes + mouth + whiskers
  ctx.lineCap = "round";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-15, 5); ctx.lineTo(-8, 8); ctx.lineTo(-15, 11);
  ctx.moveTo(15, 5); ctx.lineTo(8, 8); ctx.lineTo(15, 11);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-7, 16);
  ctx.quadraticCurveTo(-3.5, 20, 0, 16);
  ctx.quadraticCurveTo(3.5, 20, 7, 16);
  ctx.stroke();

  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-35, 8); ctx.lineTo(-24, 10);
  ctx.moveTo(-34, 15); ctx.lineTo(-24, 14);
  ctx.moveTo(35, 8); ctx.lineTo(24, 10);
  ctx.moveTo(34, 15); ctx.lineTo(24, 14);
  ctx.stroke();

  ctx.restore();
}

function drawAspectContainedImage(ctx, img, vx, vy, vw, vh) {
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = vw / vh;
  let dw = vw;
  let dh = vh;
  let dx = vx;
  let dy = vy;
  if (imgAspect > boxAspect) {
    dh = vw / imgAspect;
    dy = vy + (vh - dh) * 0.5;
  } else {
    dw = vh * imgAspect;
    dx = vx + (vw - dw) * 0.5;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
  return { dx, dy, dw, dh };
}

function renderSheetCanvas(pageNum) {
  const rec = state.sheetRecords[pageNum];
  if (!rec) return;
  const ctx = rec.ctx;
  const W = CANVAS_W;
  const H = CANVAS_H;

  rec.hotspots.length = 0;

  if (pageNum === 1) {
    drawPaperBase(
      ctx,
      rec,
      "FAX ID: EMM-2026-1225-US",
      "TRANS-PACIFIC PRIORITY LINE // CHINA → USA",
      "EVIL MI MI HQ · CLASSIFIED FAX"
    );

    // Bold obsidian Cover Banner
    ctx.fillStyle = "#161412";
    ctx.fillRect(86, 134, W - 172, 268);
    ctx.strokeStyle = "rgba(224, 185, 106, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(102, 150, W - 204, 236);

    ctx.fillStyle = "#faf6ee";
    ctx.textAlign = "center";
    ctx.font = "700 58px 'IBM Plex Mono', monospace";
    ctx.fillText("TOP SECRET // URGENT BIRTHDAY", W * 0.5, 236);
    ctx.fillText("TRANSMISSION", W * 0.5, 308);
    ctx.font = "600 24px 'IBM Plex Mono', monospace";
    ctx.fillStyle = "#dec69b";
    ctx.fillText("CLASSIFIED TELEGRAPH DISPATCH · EVIL MI MI HQ", W * 0.5, 366);

    // ATTN Alexander Box
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 6;
    ctx.strokeRect(86, 438, W - 172, 114);
    ctx.lineWidth = 2;
    ctx.strokeRect(98, 450, W - 196, 90);
    ctx.fillStyle = "#161412";
    ctx.font = "700 37px 'IBM Plex Mono', monospace";
    ctx.fillText("ATTN: Alexander (Personal — Birthday Surprise!)", W * 0.5, 509);

    // Complete 5-row bilingual metadata table
    const tx = 86;
    const ty = 590;
    const tw = W - 172;
    const splitX = 486;
    const rowHeights = [154, 138, 132, 140, 178];
    const totalTableH = rowHeights.reduce((a, b) => a + b, 0);

    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 5;
    ctx.strokeRect(tx, ty, tw, totalTableH);

    // Left column warm stone tint
    ctx.fillStyle = "rgba(22, 20, 18, 0.045)";
    ctx.fillRect(tx + 3, ty + 3, splitX - tx - 3, totalTableH - 6);

    ctx.beginPath();
    ctx.moveTo(splitX, ty);
    ctx.lineTo(splitX, ty + totalTableH);
    ctx.stroke();

    const rows = [
      { k: "发件人 / FROM", v1: "邪恶咪咪", v2: "Evil Mi Mi", strong: true },
      { k: "收件人 / TO", v1: "12月25日唯一主角 Alexander", strong: true },
      { k: "发送日期 / DATE", v1: "2026-12-25", mono: true },
      { k: "总页数 / PAGES", v1: "7 PAGES（含本封面页 / Including Cover）" },
      { k: "机密等级 / PRIORITY", v1: "最高级（请立刻暂停过圣诞，先专心过生日）", strong: true, wrap: true },
    ];

    let curY = ty;
    ctx.textAlign = "left";
    rows.forEach((row, idx) => {
      const rh = rowHeights[idx];
      if (idx > 0) {
        ctx.strokeStyle = "#161412";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(tx, curY);
        ctx.lineTo(tx + tw, curY);
        ctx.stroke();
      }
      ctx.fillStyle = "#2b2722";
      ctx.font = "700 29px 'Noto Sans SC', 'IBM Plex Mono', sans-serif";
      ctx.fillText(row.k, tx + 32, curY + rh * 0.5 + 10);

      ctx.fillStyle = "#161412";
      if (row.v2) {
        ctx.font = "700 42px 'Noto Serif SC', serif";
        ctx.fillText(row.v1, splitX + 36, curY + 68);
        ctx.fillStyle = "#4d473f";
        ctx.font = "600 28px 'IBM Plex Mono', monospace";
        ctx.fillText(row.v2, splitX + 36, curY + 114);
      } else if (row.wrap) {
        ctx.font = "700 35px 'Noto Serif SC', serif";
        drawWrappedText(ctx, row.v1, splitX + 36, curY + 72, tw - (splitX - tx) - 64, 52);
      } else if (row.mono) {
        ctx.font = "700 38px 'IBM Plex Mono', monospace";
        ctx.fillText(row.v1, splitX + 36, curY + rh * 0.5 + 12);
      } else {
        ctx.font = row.strong
          ? "700 37px 'Noto Serif SC', serif"
          : "600 33px 'Noto Sans SC', sans-serif";
        ctx.fillText(row.v1, splitX + 36, curY + rh * 0.5 + 12);
      }
      curY += rh;
    });

    // Two authentic rotated rubber stamps
    ctx.save();
    ctx.translate(412, 1524);
    ctx.rotate(-0.045);
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 5;
    ctx.strokeRect(-270, -48, 540, 96);
    ctx.lineWidth = 2;
    ctx.strokeRect(-260, -38, 520, 76);
    ctx.fillStyle = "#161412";
    ctx.textAlign = "center";
    ctx.font = "700 31px 'IBM Plex Mono', monospace";
    ctx.fillText("[ EYES ONLY // ALEXANDER ]", 0, 11);
    ctx.restore();

    ctx.save();
    ctx.translate(1014, 1538);
    ctx.rotate(0.032);
    ctx.strokeStyle = "#9d2c24";
    ctx.fillStyle = "#9d2c24";
    ctx.lineWidth = 5;
    ctx.strokeRect(-322, -48, 644, 96);
    ctx.lineWidth = 2;
    ctx.strokeRect(-312, -38, 624, 76);
    ctx.textAlign = "center";
    ctx.font = "700 25px 'IBM Plex Mono', monospace";
    ctx.fillText("[ HANDLE WITH CARE // DO NOT DISCARD ]", 0, 9);
    ctx.restore();

    ctx.fillStyle = "rgba(45, 40, 35, 0.55)";
    ctx.textAlign = "center";
    ctx.font = "500 22px 'Noto Sans SC', 'IBM Plex Mono', sans-serif";
    ctx.fillText("轻点纸张外桌面返回全景 · CLICK OUTSIDE PAPER TO ZOOM OUT", W * 0.5, 1712);
  } else if (pageNum >= 2 && pageNum <= 4) {
    const sheetIdx = pageNum - 1;
    drawPaperBase(
      ctx,
      rec,
      `TOP SECRET // HANDWRITTEN DISPATCH (${sheetIdx}/3)`,
      "ATTN: ALEXANDER · 2026-12-25",
      "EVIL MI MI HQ · ORIGINAL MANUSCRIPT SCAN"
    );

    const fx = 80;
    const fy = 124;
    const fw = W - 160;
    const fh = 1608;

    // Outer manuscript border
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 5;
    ctx.strokeRect(fx, fy, fw, fh);

    // 4 crisp technical registration corners
    const cornerLen = 36;
    ctx.lineWidth = 9;
    const corners = [
      [fx - 4, fy - 4, 1, 1],
      [fx + fw + 4, fy - 4, -1, 1],
      [fx - 4, fy + fh + 4, 1, -1],
      [fx + fw + 4, fy + fh + 4, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * cornerLen, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * cornerLen);
      ctx.stroke();
    }

    // Header bar
    ctx.fillStyle = "#161412";
    ctx.fillRect(106, 148, 496, 66);
    ctx.fillStyle = "#faf6ee";
    ctx.textAlign = "left";
    ctx.font = "700 28px 'IBM Plex Mono', monospace";
    ctx.fillText(`EXHIBIT A-0${sheetIdx} // MANUSCRIPT`, 128, 191);

    ctx.fillStyle = "#524c44";
    ctx.textAlign = "right";
    ctx.font = "600 22px 'IBM Plex Mono', monospace";
    ctx.fillText(`INK SCAN · 0${sheetIdx}/03`, 928, 189);

    // Clickable printed top-right pill: [ ● DECODE HD COLOR ] / [ ✓ HD COLOR ON ]
    const dpX = 948;
    const dpY = 146;
    const dpW = 386;
    const dpH = 70;
    const isHoverDecode = rec.hoveredHotspot === "decode";

    drawRoundedRectPath(ctx, dpX, dpY, dpW, dpH, 35);
    if (rec.decoded) {
      ctx.fillStyle = isHoverDecode ? "#195c37" : "#15492c";
      ctx.fill();
      ctx.strokeStyle = "#48d483";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = "#e8fff0";
    } else {
      ctx.fillStyle = isHoverDecode ? "#2b2116" : "#181512";
      ctx.fill();
      ctx.strokeStyle = isHoverDecode ? "#f0c164" : "#c69946";
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = isHoverDecode ? "#ffe19e" : "#faf4e6";
    }

    ctx.textAlign = "center";
    ctx.font = "700 25px 'IBM Plex Mono', monospace";
    ctx.fillText(rec.decoded ? "✓ HD COLOR ON" : "● DECODE HD COLOR", dpX + dpW * 0.5, dpY + 44);

    // Register pill hotspot FIRST (higher priority)
    rec.hotspots.push({
      id: "decode",
      x: dpX - 10,
      y: dpY - 10,
      w: dpW + 20,
      h: dpH + 20,
      label: rec.decoded ? "切回黑白传真 / Switch to Fax B&W" : "解码高清彩色手写 / Decode HD Color",
    });

    // Manuscript Viewport
    const vx = 104;
    const vy = 234;
    const vw = W - 208;
    const vh = 1416;

    ctx.fillStyle = "#f2ede2";
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = "rgba(22, 20, 18, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(vx, vy, vw, vh);

    if (rec.faxImg && rec.faxImg.complete && rec.faxImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();
      drawAspectContainedImage(ctx, rec.faxImg, vx, vy, vw, vh);
      ctx.restore();
    } else {
      ctx.fillStyle = "#6b645a";
      ctx.textAlign = "center";
      ctx.font = "600 26px 'IBM Plex Mono', monospace";
      ctx.fillText("LOADING ARCHIVE SCAN...", vx + vw * 0.5, vy + vh * 0.5);
    }

    // Live 60fps animated golden scanline reveal of full-color HD original!
    const anim = clamp(rec.decodeAnim, 0, 1);
    if (anim > 0.001 && rec.colorImg && rec.colorImg.complete && rec.colorImg.naturalWidth > 0) {
      const revealH = vh * anim;
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, revealH);
      ctx.clip();
      drawAspectContainedImage(ctx, rec.colorImg, vx, vy, vw, vh);
      ctx.restore();

      if (anim > 0.005 && anim < 0.995) {
        const beamY = vy + revealH;
        const glowGrad = ctx.createLinearGradient(0, beamY - 64, 0, beamY + 34);
        glowGrad.addColorStop(0, "rgba(255, 198, 92, 0)");
        glowGrad.addColorStop(0.58, "rgba(255, 208, 110, 0.42)");
        glowGrad.addColorStop(0.84, "rgba(255, 245, 205, 0.96)");
        glowGrad.addColorStop(1, "rgba(255, 190, 74, 0)");
        ctx.fillStyle = glowGrad;
        ctx.fillRect(vx, beamY - 64, vw, 98);

        ctx.fillStyle = "#fff9dc";
        ctx.fillRect(vx, beamY - 3, vw, 6);

        // Live scanning telemetry badge riding the beam
        const badgeW = 368;
        const badgeH = 42;
        const badgeX = vx + vw - badgeW - 18;
        const badgeY = clamp(beamY - 54, vy + 12, vy + vh - 56);
        ctx.fillStyle = "rgba(20, 16, 12, 0.86)";
        ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
        ctx.strokeStyle = "#f2c66d";
        ctx.lineWidth = 2;
        ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);
        ctx.fillStyle = "#ffe5a3";
        ctx.textAlign = "center";
        ctx.font = "700 21px 'IBM Plex Mono', monospace";
        ctx.fillText(`DECODING HD · ${Math.round(anim * 100)}%`, badgeX + badgeW * 0.5, badgeY + 28);
      }
    }

    // Also allow clicking directly on the manuscript viewport to toggle HD Color decode!
    rec.hotspots.push({
      id: "decode",
      x: vx,
      y: vy,
      w: vw,
      h: vh,
      label: rec.decoded ? "切回黑白传真 / Switch to Fax B&W" : "点击手写纸解码高清彩色 / Click to Decode HD Color",
    });

    // Crisp circular Evil Mi Mi VERIFIED cat stamp on Page 4
    if (pageNum === 4) {
      drawVerifiedCatStamp(ctx, vx + vw - 122, vy + vh - 120, 102);
    }

    // Manuscript bottom bar
    ctx.fillStyle = "#3a352f";
    ctx.textAlign = "left";
    ctx.font = "600 22px 'IBM Plex Mono', monospace";
    ctx.fillText(
      sheetIdx === 3
        ? "FILE: XMAS-CARD-2026-P3 // SIGNED: EVIL MI MI"
        : `FILE: XMAS-CARD-2026-P${sheetIdx} // VERIFIED AUTHENTIC`,
      106,
      1702
    );
    ctx.fillStyle = "#161412";
    ctx.textAlign = "right";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText(
      sheetIdx === 3 ? "★ END OF LETTER · SEE PAGE 5 →" : `CONTINUED ON PAGE ${pageNum + 1} →`,
      W - 106,
      1702
    );
  } else if (pageNum === 5) {
    drawPaperBase(
      ctx,
      rec,
      "ADDENDUM // CLASSIFIED BIRTHDAY DIRECTIVE",
      "PRIORITY: MAXIMUM · 2026-12-25",
      "EVIL MI MI HQ · CLASSIFIED BIRTHDAY DIRECTIVE"
    );

    // Double editorial frame
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 6;
    ctx.strokeRect(80, 124, W - 160, 1608);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(96, 140, W - 192, 1576);

    // Header pill
    ctx.fillStyle = "#161412";
    ctx.fillRect(390, 174, 660, 62);
    ctx.fillStyle = "#faf6ee";
    ctx.textAlign = "center";
    ctx.font = "700 28px 'IBM Plex Mono', monospace";
    ctx.fillText("EYES ONLY // OPERATION: DEC-25", W * 0.5, 215);

    // Title
    ctx.fillStyle = "#161412";
    ctx.font = "700 58px 'IBM Plex Mono', monospace";
    ctx.fillText("HAPPY BIRTHDAY, ALEXANDER!", W * 0.5, 304);

    ctx.fillStyle = "#5a534a";
    ctx.font = "600 22px 'IBM Plex Mono', monospace";
    ctx.fillText("[ DECLASSIFIED BIRTHDAY DISPATCH // EVIL MI MI HQ ]", W * 0.5, 348);

    // Dispatch Meta Block
    ctx.textAlign = "left";
    const metaRows = [
      ["TO", "AGENT ALEXANDER (SOLE VIP OF DECEMBER 25)", false],
      ["FROM", "EVIL MI MI (HEADQUARTERS)", false],
      ["DATE", "2026-12-25", false],
      ["SUBJECT", "CHRISTMAS OFFICIALLY DOWNGRADED TO OPENING ACT", true],
    ];
    let my = 404;
    for (const [k, v, bold] of metaRows) {
      ctx.fillStyle = "#4d4740";
      ctx.font = "700 23px 'IBM Plex Mono', monospace";
      ctx.fillText(k, 136, my);
      ctx.fillText(":", 268, my);
      ctx.fillStyle = "#161412";
      ctx.font = bold ? "700 23px 'IBM Plex Mono', monospace" : "500 23px 'IBM Plex Mono', monospace";
      ctx.fillText(v, 294, my);
      my += 36;
    }

    // Dashed horizontal rule
    ctx.save();
    ctx.strokeStyle = "rgba(22, 20, 18, 0.4)";
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(134, 548);
    ctx.lineTo(W - 134, 548);
    ctx.stroke();
    ctx.restore();

    const bodyX = 136;
    const bodyW = W - 272;
    let cy = 592;

    // [01 // SITUATION REPORT]
    ctx.fillStyle = "#161412";
    ctx.font = "700 25px 'IBM Plex Mono', monospace";
    ctx.fillText("[01 // SITUATION REPORT]", bodyX, cy);
    cy += 38;
    ctx.fillStyle = "#26231f";
    ctx.font = "500 26px 'IBM Plex Mono', monospace";
    cy = drawWrappedText(
      ctx,
      "Attention, Agent Alexander. Intelligence confirms the rest of the world is currently distracted by Christmas. HQ hereby overrides that schedule. Effective 00:00 hours on December 25, all festive operations are redirected to a far more critical event: YOUR BIRTHDAY.",
      bodyX,
      cy,
      bodyW,
      36
    );

    cy += 22;
    // [02 // ANNUAL FIELD REVIEW]
    ctx.fillStyle = "#161412";
    ctx.font = "700 25px 'IBM Plex Mono', monospace";
    ctx.fillText("[02 // ANNUAL FIELD REVIEW]", bodyX, cy);
    cy += 38;
    ctx.fillStyle = "#26231f";
    ctx.font = "500 26px 'IBM Plex Mono', monospace";
    cy = drawWrappedText(
      ctx,
      "Over the past twelve months, you have shown heroic composure under extreme chaos — surviving lethal duo queues, wandering aimlessly without complaint, and delivering elite backseat tactical briefings during streams without once deserting your post. Frankly, HQ would have collapsed by March without you.",
      bodyX,
      cy,
      bodyW,
      36
    );

    cy += 18;
    // [03 // DIRECTIVE FOR THE NEW YEAR] — Dynamically-sized Highlighted Box
    const dir3Text =
      "You are hereby ordered to eat absurd amounts of good food, enjoy zero lag, claim ridiculous wins both in-game and offline, and have the best year yet. Non-compliance is not an option.";
    ctx.font = "600 26px 'IBM Plex Mono', monospace";
    const dir3Lines = wrapTextLines(ctx, dir3Text, bodyW - 12);
    const boxY = cy - 12;
    const boxH = 88 + dir3Lines.length * 37 + 22;
    ctx.fillStyle = "#efe8da";
    ctx.fillRect(bodyX - 18, boxY, bodyW + 36, boxH);
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 4;
    ctx.strokeRect(bodyX - 18, boxY, bodyW + 36, boxH);

    ctx.fillStyle = "#161412";
    ctx.font = "700 25px 'IBM Plex Mono', monospace";
    ctx.fillText("[03 // DIRECTIVE FOR THE NEW YEAR]", bodyX + 6, boxY + 46);
    ctx.fillStyle = "#1b1815";
    ctx.font = "600 26px 'IBM Plex Mono', monospace";
    let d3y = boxY + 88;
    for (let i = 0; i < dir3Lines.length; i++) {
      ctx.fillText(dir3Lines[i], bodyX + 6, d3y);
      d3y += 37;
    }

    cy = boxY + boxH + 46;
    // [04 // NEXT STEP]
    ctx.fillStyle = "#161412";
    ctx.font = "700 25px 'IBM Plex Mono', monospace";
    ctx.fillText("[04 // NEXT STEP]", bodyX, cy);
    cy += 38;
    ctx.fillStyle = "#26231f";
    ctx.font = "500 26px 'IBM Plex Mono', monospace";
    cy = drawWrappedText(
      ctx,
      "Proceed immediately to Page 6 to make a birthday wish and blow out the candles, then continue to Page 7 to claim your permanent Head Chef Voucher. Happy Birthday, Alexander. Truly glad you're on my squad.",
      bodyX,
      cy,
      bodyW,
      36
    );

    // Signoff cleanly anchored inside inner double frame (bottom 1716)
    const sigY = clamp(cy + 42, 1510, 1585);
    ctx.fillStyle = "#3a352f";
    ctx.textAlign = "right";
    ctx.font = "600 24px 'IBM Plex Mono', monospace";
    ctx.fillText("END OF DISPATCH // OVER AND OUT,", W - 138, sigY);
    ctx.fillStyle = "#161412";
    ctx.font = "700 italic 46px 'Noto Serif SC', Georgia, serif";
    ctx.fillText("— Evil Mi Mi", W - 138, sigY + 56);
    ctx.fillStyle = "#5a534a";
    ctx.font = "600 20px 'IBM Plex Mono', monospace";
    ctx.fillText("EVIL MI MI HQ · 2026-12-25", W - 138, sigY + 92);
  } else if (pageNum === 6) {
    drawPaperBase(
      ctx,
      rec,
      "ATTACHMENT B // 3D BIRTHDAY RITUAL · VOICE CHANNEL OPEN",
      "ATTN: ALEXANDER · 2026-12-25",
      "EVIL MI MI HQ · 3D CAKE INVITATION"
    );

    // Luxurious gold-foil-on-obsidian invitation card (also serves as luxury mat under the physical 3D cake!)
    const bx = 80;
    const by = 124;
    const bw = W - 160;
    const bh = 1608;

    const bgGrad = ctx.createRadialGradient(W * 0.5, by + bh * 0.48, 80, W * 0.5, by + bh * 0.5, 860);
    bgGrad.addColorStop(0, "#2c2218");
    bgGrad.addColorStop(0.55, "#16120f");
    bgGrad.addColorStop(1, "#0d0a08");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(bx, by, bw, bh);

    // Double gold Art Deco filigree border
    ctx.strokeStyle = "#e2b65d";
    ctx.lineWidth = 6;
    ctx.strokeRect(bx + 26, by + 26, bw - 52, bh - 52);
    ctx.strokeStyle = "rgba(226, 182, 93, 0.48)";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 44, by + 44, bw - 88, bh - 88);

    // Corner gold diamonds
    const cd = [
      [bx + 44, by + 44],
      [bx + bw - 44, by + 44],
      [bx + 44, by + bh - 44],
      [bx + bw - 44, by + bh - 44],
    ];
    ctx.fillStyle = "#f2cb79";
    for (const [dx, dy] of cd) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-10, -10, 20, 20);
      ctx.restore();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#f2cb79";
    ctx.font = "700 36px 'IBM Plex Mono', monospace";
    ctx.fillText("EXHIBIT B-01 // 3D BIRTHDAY CAKE", W * 0.5, by + 132);

    ctx.strokeStyle = "rgba(242, 203, 121, 0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W * 0.5 - 320, by + 162);
    ctx.lineTo(W * 0.5 + 320, by + 162);
    ctx.stroke();

    // Concentric gold foil coaster crest centered right where the 3D porcelain pedestal rests!
    const crestY = by + bh * 0.49;
    const halo = ctx.createRadialGradient(W * 0.5, crestY, 20, W * 0.5, crestY, 470);
    halo.addColorStop(0, "rgba(255, 202, 102, 0.28)");
    halo.addColorStop(0.55, "rgba(255, 168, 66, 0.08)");
    halo.addColorStop(1, "rgba(255, 150, 50, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(W * 0.5, crestY, 470, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(226, 182, 93, 0.52)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W * 0.5, crestY, 430, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = "rgba(226, 182, 93, 0.34)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W * 0.5, crestY, 396, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Sculpted gold-foil cake emblem inside crest
    ctx.fillStyle = "#dfb564";
    ctx.fillRect(W * 0.5 - 220, crestY + 188, 440, 18);
    ctx.fillRect(W * 0.5 - 56, crestY + 206, 112, 42);
    ctx.fillRect(W * 0.5 - 134, crestY + 246, 268, 18);

    ctx.fillStyle = "#fbf2e2";
    ctx.fillRect(W * 0.5 - 178, crestY + 18, 356, 168);
    ctx.fillRect(W * 0.5 - 124, crestY - 114, 248, 132);
    ctx.fillStyle = "#3a1f15";
    ctx.fillRect(W * 0.5 - 124, crestY - 114, 248, 36);
    ctx.fillRect(W * 0.5 - 178, crestY + 18, 356, 26);

    // 12·25 Plaque
    ctx.fillStyle = "#23140e";
    ctx.fillRect(W * 0.5 - 76, crestY + 72, 152, 62);
    ctx.strokeStyle = "#e6bc66";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(W * 0.5 - 76, crestY + 72, 152, 62);
    ctx.fillStyle = "#f7d78f";
    ctx.font = "700 32px 'IBM Plex Mono', monospace";
    ctx.fillText("12·25", W * 0.5, crestY + 114);

    // 3 Candles + warm flames
    [-64, 0, 64].forEach((dx) => {
      ctx.fillStyle = "#f7f0e2";
      ctx.fillRect(W * 0.5 + dx - 11, crestY - 224, 22, 110);
      const fg = ctx.createRadialGradient(W * 0.5 + dx, crestY - 254, 4, W * 0.5 + dx, crestY - 254, 44);
      fg.addColorStop(0, "#fff9dc");
      fg.addColorStop(0.42, "#ffae36");
      fg.addColorStop(1, "rgba(255, 130, 30, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(W * 0.5 + dx, crestY - 254, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe392";
      ctx.beginPath();
      ctx.ellipse(W * 0.5 + dx, crestY - 252, 13, 25, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#f6d287";
    ctx.font = "700 54px 'IBM Plex Mono', monospace";
    ctx.fillText("MAKE A WISH · 12·25", W * 0.5, by + bh - 230);

    ctx.fillStyle = "rgba(248, 228, 188, 0.94)";
    ctx.font = "600 35px 'Noto Serif SC', 'Noto Sans SC', serif";
    ctx.fillText(
      state.cakeWished ? "★ 愿望已签收 · 点击再次点亮 3D 蛋糕 ★" : "点击唤出 3D 生日蛋糕 & 吹蜡烛",
      W * 0.5,
      by + bh - 150
    );

    ctx.fillStyle = "rgba(224, 186, 118, 0.72)";
    ctx.font = "600 22px 'IBM Plex Mono', monospace";
    ctx.fillText(
      state.cakeWished ? "WISH SEALED · TAP CARD TO RELIGHT CAKE" : "TAP CARD TO SUMMON 3D CAKE ON DESK",
      W * 0.5,
      by + bh - 98
    );

    if (!state.cakeActive) {
      rec.hotspots.push({
        id: "summonCake",
        x: bx,
        y: by,
        w: bw,
        h: bh,
        label: state.cakeWished
          ? "点击再次点亮 3D 生日蛋糕 / Click to Relight 3D Cake"
          : "点击唤出 3D 生日蛋糕 / Click to Summon 3D Cake",
      });
    }
  } else if (pageNum === 7) {
    drawPaperBase(
      ctx,
      rec,
      "TOP SECRET // REDEEMABLE VIP VOUCHER & DECODER",
      "ATTN: ALEXANDER · 2026-12-25",
      "EVIL MI MI HQ · END OF TRANSMISSION"
    );

    // ---- 1. VIP HEAD CHEF VOUCHER CARD ----
    const vx = 80;
    const vy = 128;
    const vw = W - 160;
    const vh = 816;

    ctx.fillStyle = "#fcf9f1";
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 7;
    ctx.strokeRect(vx, vy, vw, vh);
    ctx.lineWidth = 2;
    ctx.strokeRect(vx + 14, vy + 14, vw - 28, vh - 28);

    // Header banner
    ctx.fillStyle = "#161412";
    ctx.fillRect(vx + 24, vy + 24, vw - 48, 174);
    ctx.fillStyle = "#faf6ee";
    ctx.textAlign = "center";
    ctx.font = "700 50px 'Noto Serif SC', 'Noto Sans SC', serif";
    ctx.fillText("【VIP 餐券 · 邪恶咪咪当主厨一天】", W * 0.5, vy + 108);
    ctx.fillStyle = "#e3cca0";
    ctx.font = "700 26px 'IBM Plex Mono', monospace";
    ctx.fillText("EVIL MI MI HEAD CHEF — ONE-DAY VOUCHER", W * 0.5, vy + 164);

    // Left voucher body
    ctx.textAlign = "left";
    ctx.fillStyle = "#161412";
    ctx.font = "700 40px 'Noto Serif SC', serif";
    ctx.fillText("持券人：", vx + 48, vy + 278);
    ctx.font = "700 42px 'IBM Plex Mono', monospace";
    ctx.fillText("Alexander", vx + 206, vy + 278);
    ctx.fillRect(vx + 204, vy + 290, 232, 4);

    ctx.fillStyle = "#221e1b";
    ctx.font = "500 29px 'Noto Sans SC', sans-serif";
    let ty = drawWrappedText(
      ctx,
      "特权内容：凭本传真原件，可随时召唤“邪恶咪咪”担任专属主厨一天，全权负责买菜、备菜、掌勺与投喂。",
      vx + 48,
      vy + 356,
      834,
      44
    );

    ty += 16;
    ctx.fillStyle = "#161412";
    ctx.font = "700 29px 'Noto Sans SC', sans-serif";
    ctx.fillText("厨房条款：", vx + 48, ty);
    ty += 44;

    ctx.fillStyle = "#2b2722";
    ctx.font = "500 26px 'Noto Sans SC', sans-serif";
    const terms = [
      "• 有效期：永久有效（下次见面随时核销）",
      "• 点单权限：可提前指定想吃的菜，也可开启主厨盲盒菜单",
      "• 免责声明：吃撑概不负责；洗碗归属权可现场商议；本券禁止转赠",
    ];
    for (const term of terms) {
      ty = drawWrappedText(ctx, term, vx + 48, ty, 834, 39) + 6;
    }

    // Right circular cat chef stamp + serial
    drawChefCatStamp(ctx, vx + vw - 178, vy + 516, 134);
    ctx.fillStyle = "#161412";
    ctx.textAlign = "center";
    ctx.font = "700 22px 'IBM Plex Mono', monospace";
    ctx.fillText("NO. EMM-2026-1225", vx + vw - 178, vy + 706);

    // Bold rotated crimson CLAIMED rubber stamp (cleanly placed in whitespace beside holder line!)
    if (state.voucherClaimed) {
      ctx.save();
      ctx.translate(vx + 728, vy + 266);
      ctx.rotate(-0.12);
      ctx.fillStyle = "rgba(252, 248, 240, 0.88)";
      ctx.fillRect(-194, -54, 388, 108);
      ctx.strokeStyle = "#b82622";
      ctx.lineWidth = 6;
      ctx.strokeRect(-194, -54, 388, 108);
      ctx.lineWidth = 2;
      ctx.strokeRect(-184, -44, 368, 88);
      ctx.fillStyle = "#b82622";
      ctx.textAlign = "center";
      ctx.font = "700 27px 'IBM Plex Mono', monospace";
      ctx.fillText("CLAIMED · ALEXANDER", 0, -4);
      ctx.font = "700 21px 'IBM Plex Mono', monospace";
      ctx.fillText("VALID FOREVER", 0, 30);
      ctx.restore();
    }

    // ---- 2. INTERACTIVE SCISSOR TEAR LINE / SAVE PNG BUTTON ----
    if (!state.voucherClaimed) {
      const hoverClaim = rec.hoveredHotspot === "claim";
      const tbX = 80;
      const tbY = 984;
      const tbW = W - 160;
      const tbH = 118;

      drawRoundedRectPath(ctx, tbX, tbY, tbW, tbH, 12);
      ctx.fillStyle = hoverClaim ? "#f2e6cf" : "#f7f1e4";
      ctx.fill();
      ctx.save();
      ctx.strokeStyle = hoverClaim ? "#a83328" : "#161412";
      ctx.lineWidth = 4;
      ctx.setLineDash([18, 12]);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = hoverClaim ? "#9c2820" : "#161412";
      ctx.textAlign = "center";
      ctx.font = "700 31px 'Noto Sans SC', 'IBM Plex Mono', sans-serif";
      ctx.fillText("✂  点击沿虚线裁下领取餐券 // CLICK TO TEAR & CLAIM  ✂", W * 0.5, tbY + 70);

      rec.hotspots.push({
        id: "claim",
        x: tbX - 8,
        y: tbY - 10,
        w: tbW + 16,
        h: tbH + 20,
        label: "沿虚线裁下领取餐券 / Click to Tear & Claim",
      });
      rec.hotspots.push({
        id: "claim",
        x: vx,
        y: vy,
        w: vw,
        h: vh,
        label: "点击领取 VIP 主厨餐券 / Click to Claim Voucher",
      });
    } else {
      // Torn perforation trace + prominent clickable Save Voucher PNG button
      ctx.save();
      ctx.strokeStyle = "rgba(22, 20, 18, 0.36)";
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.moveTo(80, 976);
      ctx.lineTo(W - 80, 976);
      ctx.stroke();
      ctx.restore();

      const hoverDl = rec.hoveredHotspot === "downloadVoucher";
      const dlX = 310;
      const dlY = 1006;
      const dlW = 820;
      const dlH = 108;

      drawRoundedRectPath(ctx, dlX, dlY, dlW, dlH, 14);
      ctx.fillStyle = hoverDl ? "#2c2216" : "#161412";
      ctx.fill();
      ctx.strokeStyle = hoverDl ? "#f0c268" : "#c89d4e";
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = hoverDl ? "#ffe3a3" : "#faf6ee";
      ctx.textAlign = "center";
      ctx.font = "700 34px 'Noto Sans SC', 'IBM Plex Mono', sans-serif";
      ctx.fillText("⬇  保存餐券图片 / Save Voucher PNG", W * 0.5, dlY + 67);

      rec.hotspots.push({
        id: "downloadVoucher",
        x: dlX - 12,
        y: dlY - 12,
        w: dlW + 24,
        h: dlH + 24,
        label: "保存高清 VIP 餐券图片 / Save Voucher PNG",
      });
    }

    // ---- 3. HD COLOR ARCHIVE DECODER BOX ----
    const dx = 80;
    const dy = 1166;
    const dw = W - 160;
    const dh = 562;

    ctx.fillStyle = "#faf6ee";
    ctx.fillRect(dx, dy, dw, dh);
    ctx.strokeStyle = "#161412";
    ctx.lineWidth = 6;
    ctx.strokeRect(dx, dy, dw, dh);

    // Left text block
    ctx.fillStyle = "#161412";
    ctx.fillRect(dx + 44, dy + 42, 434, 68);
    ctx.fillStyle = "#faf6ee";
    ctx.textAlign = "left";
    ctx.font = "700 32px 'Noto Sans SC', sans-serif";
    ctx.fillText("【彩蛋：解码手写原件】", dx + 64, dy + 88);

    ctx.fillStyle = "#221e1b";
    ctx.font = "500 29px 'Noto Sans SC', sans-serif";
    drawWrappedText(
      ctx,
      "传真机吞掉了所有颜色和细节——点击右侧解码器，即可查看并保存这封手写信的高清彩色完整原档。",
      dx + 44,
      dy + 162,
      714,
      46
    );

    ctx.fillStyle = "#4d4740";
    ctx.font = "600 23px 'IBM Plex Mono', monospace";
    ctx.fillText("ARCHIVE FORMAT: FULL-COLOR HD SCAN", dx + 44, dy + 382);
    ctx.fillText("ACCESS: INSTANT WEB DECODER", dx + 44, dy + 424);
    ctx.fillStyle = "#1b7a45";
    ctx.font = "700 24px 'IBM Plex Mono', monospace";
    ctx.fillText("● SIGNAL LOCKED · READY TO DECODE", dx + 44, dy + 474);

    // Right clickable HD preview thumbnail & CTA
    const hoverLb = rec.hoveredHotspot === "openLightbox";
    const px = dx + dw - 486;
    const py = dy + 34;
    const pw = 450;
    const ph = dh - 68;

    drawRoundedRectPath(ctx, px, py, pw, ph, 12);
    ctx.fillStyle = hoverLb ? "#231c15" : "#161412";
    ctx.fill();
    ctx.strokeStyle = hoverLb ? "#f0c268" : "#161412";
    ctx.lineWidth = 4.5;
    ctx.stroke();

    const txBox = px + 18;
    const tyBox = py + 18;
    const twBox = pw - 36;
    const thBox = 342;
    ctx.fillStyle = "#2a2520";
    ctx.fillRect(txBox, tyBox, twBox, thBox);

    if (rec.colorImg && rec.colorImg.complete && rec.colorImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(txBox, tyBox, twBox, thBox);
      ctx.clip();
      // Center-cover thumbnail cleanly
      const ia = rec.colorImg.naturalWidth / Math.max(1, rec.colorImg.naturalHeight);
      const ba = twBox / thBox;
      let sw = twBox;
      let sh = thBox;
      let sx = txBox;
      let sy = tyBox;
      if (ia > ba) {
        sw = thBox * ia;
        sx = txBox - (sw - twBox) * 0.5;
      } else {
        sh = twBox / ia;
        sy = tyBox - (sh - thBox) * 0.3;
      }
      ctx.drawImage(rec.colorImg, sx, sy, sw, sh);
      ctx.restore();
    }

    // HD COLOR corner badge on thumbnail
    ctx.fillStyle = "rgba(18, 15, 12, 0.86)";
    ctx.fillRect(txBox + twBox - 164, tyBox + 14, 150, 40);
    ctx.strokeStyle = "#e6bc66";
    ctx.lineWidth = 2;
    ctx.strokeRect(txBox + twBox - 164, tyBox + 14, 150, 40);
    ctx.fillStyle = "#f7d996";
    ctx.textAlign = "center";
    ctx.font = "700 21px 'IBM Plex Mono', monospace";
    ctx.fillText("HD COLOR", txBox + twBox - 89, tyBox + 41);

    // CTA caption inside decoder button
    ctx.fillStyle = hoverLb ? "#ffe3a3" : "#faf6ee";
    ctx.font = "700 30px 'Noto Sans SC', sans-serif";
    ctx.fillText("查看完整高清原图", px + pw * 0.5, py + 414);
    ctx.fillStyle = "#dfb564";
    ctx.font = "700 20px 'IBM Plex Mono', monospace";
    ctx.fillText("OPEN HD ARCHIVE →", px + pw * 0.5, py + 454);

    rec.hotspots.push({
      id: "openLightbox",
      x: px - 10,
      y: py - 10,
      w: pw + 20,
      h: ph + 20,
      label: "打开全屏高清彩色原件 / Open HD Archive",
    });
  }

  rec.texture.needsUpdate = true;
}

function getOrCreateSheetRecord(pageNum) {
  if (state.sheetRecords[pageNum]) {
    renderSheetCanvas(pageNum);
    return state.sheetRecords[pageNum];
  }

  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = state.maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;

  const rec = {
    pageNum,
    canvas,
    ctx,
    texture,
    decoded: false,
    decodeAnim: 0,
    decodeTarget: 0,
    faxImg: null,
    colorImg: null,
    hotspots: [],
    hoveredHotspot: null,
  };
  state.sheetRecords[pageNum] = rec;

  if (pageNum >= 2 && pageNum <= 4) {
    const idx = pageNum - 1;
    const faxImg = new Image();
    faxImg.crossOrigin = "anonymous";
    faxImg.onload = () => renderSheetCanvas(pageNum);
    faxImg.src = `assets/sheet-${idx}-fax.jpg`;
    rec.faxImg = faxImg;

    const colorImg = new Image();
    colorImg.crossOrigin = "anonymous";
    colorImg.onload = () => {
      if (rec.decodeAnim > 0 || rec.decoded) renderSheetCanvas(pageNum);
    };
    colorImg.src = `assets/sheet-${idx}-color.jpg`;
    rec.colorImg = colorImg;
  } else if (pageNum === 7) {
    const thumbImg = new Image();
    thumbImg.crossOrigin = "anonymous";
    thumbImg.onload = () => renderSheetCanvas(7);
    thumbImg.src = "assets/sheet-1-color.jpg";
    rec.colorImg = thumbImg;
  }

  renderSheetCanvas(pageNum);
  return rec;
}

function redrawAllSheetRecords() {
  for (const key of Object.keys(state.sheetRecords)) {
    renderSheetCanvas(Number(key));
  }
}

/* ==========================================================================
   BUILD SCULPTED 3D NOCTURNAL STUDIO DESK + EMM-26X FAX MACHINE + PROPS
   ========================================================================== */

function buildFaxMachineScene(scene) {
  const world = new THREE.Group();
  scene.add(world);
  state.worldGroup = world;

  const walnut = createWalnutTextures();
  const leather = createLeatherMatTextures();
  const anodizedBump = createAnodizedBumpTexture();
  const brushedMetalTex = createBrushedMetalTexture();
  const glowTex = createGlowTexture();

  // ---- 1. RICH WALNUT ARCHITECTURAL STUDIO DESK ----
  const deskMat = new THREE.MeshStandardMaterial({
    map: walnut.map,
    roughnessMap: walnut.roughnessMap,
    bumpMap: walnut.roughnessMap,
    bumpScale: 0.008,
    roughness: 0.62,
    metalness: 0.04,
  });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(30, 0.45, 24), deskMat);
  desk.position.set(0, -0.225, 1.4);
  desk.receiveShadow = true;
  world.add(desk);

  // ---- 2. STITCHED ESPRESSO-CHARCOAL SADDLE-LEATHER DESK MAT ----
  const leatherMatGeo = createBeveledPanelGeometry(8.8, 7.9, 0.034, 0.16, 0.008, 3);
  {
    const pos = leatherMatGeo.attributes.position;
    const uv = leatherMatGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) / 8.8) + 0.5, 0.5 - (pos.getZ(i) / 7.9));
    }
    uv.needsUpdate = true;
  }
  const leatherMat = new THREE.MeshStandardMaterial({
    map: leather.map,
    roughnessMap: leather.roughnessMap,
    bumpMap: leather.roughnessMap,
    bumpScale: 0.006,
    roughness: 0.85,
    metalness: 0.06,
  });
  const deskPad = new THREE.Mesh(leatherMatGeo, leatherMat);
  deskPad.position.set(0.08, 0.0, 1.02);
  deskPad.receiveShadow = true;
  world.add(deskPad);

  // ---- 3. SHARED INDUSTRIAL MATERIALS FOR MODEL EMM-26X ----
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x26282b,
    roughness: 0.44,
    metalness: 0.24,
    bumpMap: anodizedBump,
    bumpScale: 0.003,
  });
  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x191b1d,
    roughness: 0.52,
    metalness: 0.22,
    bumpMap: anodizedBump,
    bumpScale: 0.0025,
  });
  const brushedAluminumMat = new THREE.MeshStandardMaterial({
    color: 0x4b4f56,
    map: brushedMetalTex,
    roughness: 0.30,
    metalness: 0.78,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xbec3ca,
    map: brushedMetalTex,
    roughness: 0.22,
    metalness: 0.92,
  });
  const matteRecessMat = new THREE.MeshStandardMaterial({
    color: 0x0c0d0e,
    roughness: 0.86,
    metalness: 0.08,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x141516,
    roughness: 0.78,
    metalness: 0.04,
  });
  const cordRubberMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e21,
    roughness: 0.34,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c52,
    roughness: 0.26,
    metalness: 0.92,
  });

  // ---- 4. SCULPTED FAX MACHINE (MODEL EMM-26X) ----
  const fax = new THREE.Group();
  fax.position.set(FAX_POS.x, FAX_POS.y, FAX_POS.z);
  world.add(fax);

  // 4a. Molded rubber isolation feet with brass collar rings
  const footProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.19, 0.025),
    new THREE.Vector2(0.16, 0.07),
    new THREE.Vector2(0.0, 0.07),
  ];
  const footGeo = new THREE.LatheGeometry(footProfile, 18);
  const footRingGeo = new THREE.TorusGeometry(0.168, 0.01, 8, 20);
  footRingGeo.rotateX(Math.PI / 2);
  const footCoords = [
    [-2.06, -1.16],
    [2.06, -1.16],
    [-2.06, 0.94],
    [2.06, 0.94],
  ];
  for (const [fx, fz] of footCoords) {
    const foot = new THREE.Mesh(footGeo, rubberMat);
    foot.position.set(fx, 0, fz);
    foot.castShadow = true;
    fax.add(foot);
    const ring = new THREE.Mesh(footRingGeo, brassMat);
    ring.position.set(fx, 0.055, fz);
    fax.add(ring);
  }

  // 4b. Main Right Console Wedge Chassis
  const mainProfileZY = [
    [-1.44, 0.07],
    [-1.48, 1.18],
    [-1.36, 1.26],
    [DECK_BACK_Z, DECK_BACK_Y],
    [DECK_FRONT_Z, DECK_FRONT_Y],
    [1.42, 0.62],
    [1.26, 0.56],
    [1.26, 0.34],
    [1.38, 0.31],
    [1.38, 0.22],
    [1.22, 0.13],
    [1.00, 0.07],
  ];
  const mainBodyGeo = createSideExtrudedGeometry(mainProfileZY, CONSOLE_WIDTH, CHASSIS_BEVEL, 4);
  const mainBody = new THREE.Mesh(mainBodyGeo, chassisMat);
  mainBody.position.set(CONSOLE_CENTER_X, 0, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  fax.add(mainBody);

  // 4c. Left Handset Bay Wing
  const leftBayWidth = 1.24;
  const leftBayX = -1.78;
  const leftProfileZY = [
    [-1.44, 0.07],
    [-1.46, 0.96],
    [-1.34, 1.02],
    [1.16, 0.80],
    [1.34, 0.68],
    [1.36, 0.24],
    [1.20, 0.14],
    [1.00, 0.07],
  ];
  const leftBayGeo = createSideExtrudedGeometry(leftProfileZY, leftBayWidth, 0.036, 4);
  const leftBay = new THREE.Mesh(leftBayGeo, chassisDarkMat);
  leftBay.position.set(leftBayX, 0, 0);
  leftBay.castShadow = true;
  leftBay.receiveShadow = true;
  fax.add(leftBay);

  const partingBand = new THREE.Mesh(
    createBeveledPanelGeometry(0.055, 2.58, 0.036, 0.015, 0.008, 2),
    brushedAluminumMat
  );
  partingBand.position.set(-1.15, 0.935, -0.06);
  partingBand.rotation.x = 0.088;
  fax.add(partingBand);

  const frontTrim = new THREE.Mesh(
    createBeveledPanelGeometry(CONSOLE_WIDTH - 0.12, 0.085, 0.042, 0.02, 0.008, 2),
    brushedAluminumMat
  );
  frontTrim.position.set(CONSOLE_CENTER_X, 0.605, 1.448);
  frontTrim.castShadow = true;
  fax.add(frontTrim);

  const rightAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.032, 2.52),
    brushedAluminumMat
  );
  rightAccent.position.set(CONSOLE_CENTER_X + CONSOLE_WIDTH * 0.5 + 0.004, 0.34, -0.06);
  fax.add(rightAccent);

  // 4d. Recessed Cooling Louver Slats
  const ventRecessTop = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.024, 0.34), matteRecessMat);
  ventRecessTop.position.set(CONSOLE_CENTER_X, 1.296, -1.12);
  fax.add(ventRecessTop);

  const ventRecessSide = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.34, 1.15), matteRecessMat);
  ventRecessSide.position.set(CONSOLE_CENTER_X + CONSOLE_WIDTH * 0.5 + 0.003, 0.62, -0.45);
  fax.add(ventRecessSide);

  const louverGeo = new THREE.BoxGeometry(0.036, 0.024, 0.28);
  const topLouverCount = 26;
  const sideLouverCount = 12;
  const louverMesh = new THREE.InstancedMesh(louverGeo, chassisDarkMat, topLouverCount + sideLouverCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < topLouverCount; i++) {
    const t = i / (topLouverCount - 1);
    dummy.position.set(CONSOLE_CENTER_X - 1.35 + t * 2.70, 1.312, -1.12);
    dummy.rotation.set(0, 0, -0.22);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    louverMesh.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < sideLouverCount; i++) {
    const t = i / (sideLouverCount - 1);
    dummy.position.set(CONSOLE_CENTER_X + CONSOLE_WIDTH * 0.5 + 0.012, 0.62, -0.96 + t * 1.02);
    dummy.rotation.set(0.28, Math.PI / 2, 0);
    dummy.scale.set(0.9, 1.0, 1.1);
    dummy.updateMatrix();
    louverMesh.setMatrixAt(topLouverCount + i, dummy.matrix);
  }
  louverMesh.instanceMatrix.needsUpdate = true;
  louverMesh.castShadow = true;
  louverMesh.receiveShadow = true;
  fax.add(louverMesh);

  // ---- 5. SLOPED CONTROL CONSOLE DECK (FASCIA + LCD + LEDS + ALL INTERACTIVE KEYS) ----
  const consoleDeck = new THREE.Group();
  consoleDeck.position.set(
    CONSOLE_CENTER_X,
    DECK_MID_Y + CHASSIS_BEVEL * Math.cos(SLOPE_ANGLE),
    DECK_MID_Z + CHASSIS_BEVEL * Math.sin(SLOPE_ANGLE)
  );
  consoleDeck.rotation.x = SLOPE_ANGLE;
  fax.add(consoleDeck);

  const FASCIA_W = 3.24;
  const FASCIA_D = 1.88;
  const FASCIA_H = 0.036;

  const deckLayout = {
    lcd: { x: -0.62, z: -0.22, w: 1.56, d: 0.50 },
    leds: [
      { label: "PWR", x: -1.18, z: 0.30 },
      { label: "LINE", x: -0.84, z: 0.30 },
      { label: "RX", x: -0.50, z: 0.30 },
    ],
    fnKeys: [
      { label: "FINE", x: -1.18, z: 0.64 },
      { label: "STD", x: -0.80, z: 0.64 },
      { label: "TONE", x: -0.42, z: 0.64 },
    ],
    keypad: { startX: 0.58, startZ: -0.32, stepX: 0.31, stepZ: 0.215 },
    feedKey: { x: 0.62, z: 0.60, w: 0.42, d: 0.24 },
    startKey: { x: 1.18, z: 0.60, w: 0.56, d: 0.26 },
  };

  const fasciaBodyGeo = createBeveledPanelGeometry(FASCIA_W, FASCIA_D, FASCIA_H, 0.08, 0.012, 3);
  const fasciaBodyMat = new THREE.MeshStandardMaterial({
    color: 0xdad2c4,
    roughness: 0.62,
    metalness: 0.04,
    bumpMap: anodizedBump,
    bumpScale: 0.002,
  });
  const fasciaBody = new THREE.Mesh(fasciaBodyGeo, fasciaBodyMat);
  fasciaBody.receiveShadow = true;
  consoleDeck.add(fasciaBody);

  const fasciaTex = createFasciaSilkscreenTexture(FASCIA_W - 0.04, FASCIA_D - 0.04, deckLayout);
  const fasciaPrint = new THREE.Mesh(
    new THREE.PlaneGeometry(FASCIA_W - 0.04, FASCIA_D - 0.04),
    new THREE.MeshStandardMaterial({
      map: fasciaTex,
      roughness: 0.58,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  fasciaPrint.rotation.x = -Math.PI / 2;
  fasciaPrint.position.y = FASCIA_H + 0.0015;
  fasciaPrint.receiveShadow = true;
  consoleDeck.add(fasciaPrint);

  // 5a. Backlit Vintage Olive-Amber LCD Assembly
  initLcdCanvas();
  const { lcd } = deckLayout;
  const lcdBezelOuter = new THREE.Mesh(
    createBeveledPanelGeometry(lcd.w + 0.14, lcd.d + 0.12, 0.056, 0.045, 0.012, 3),
    chassisDarkMat
  );
  lcdBezelOuter.position.set(lcd.x, FASCIA_H - 0.008, lcd.z);
  lcdBezelOuter.castShadow = true;
  consoleDeck.add(lcdBezelOuter);

  const lcdInnerWell = new THREE.Mesh(
    new THREE.BoxGeometry(lcd.w + 0.03, 0.016, lcd.d + 0.03),
    matteRecessMat
  );
  lcdInnerWell.position.set(lcd.x, FASCIA_H + 0.042, lcd.z);
  consoleDeck.add(lcdInnerWell);

  const lcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(lcd.w, lcd.d),
    new THREE.MeshStandardMaterial({
      map: state.lcdTexture,
      emissiveMap: state.lcdTexture,
      emissive: new THREE.Color(0xc5d98c),
      emissiveIntensity: 0.88,
      roughness: 0.32,
      metalness: 0.0,
    })
  );
  lcdScreen.rotation.x = -Math.PI / 2;
  lcdScreen.position.set(lcd.x, FASCIA_H + 0.052, lcd.z);
  consoleDeck.add(lcdScreen);

  const lcdGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(lcd.w + 0.02, lcd.d + 0.02),
    new THREE.MeshPhysicalMaterial({
      color: 0xe6f0d8,
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    })
  );
  lcdGlass.rotation.x = -Math.PI / 2;
  lcdGlass.position.set(lcd.x, FASCIA_H + 0.061, lcd.z);
  consoleDeck.add(lcdGlass);

  const lcdLight = new THREE.PointLight(0xadc974, 0.28, 1.9, 2.0);
  lcdLight.position.set(lcd.x, FASCIA_H + 0.24, lcd.z);
  consoleDeck.add(lcdLight);
  state.lcdLight = lcdLight;

  // 5b. Crisp 3D Status LEDs (PWR, LINE, RX)
  state.ledPwrMat = new THREE.MeshStandardMaterial({
    color: 0x35d678,
    emissive: 0x35d678,
    emissiveIntensity: 1.8,
    roughness: 0.18,
  });
  state.ledLineMat = new THREE.MeshStandardMaterial({
    color: 0xf29a35,
    emissive: 0xf29a35,
    emissiveIntensity: 1.9,
    roughness: 0.18,
  });
  state.ledRxMat = new THREE.MeshStandardMaterial({
    color: 0x2d2a28,
    emissive: 0xe04038,
    emissiveIntensity: 0.0,
    roughness: 0.18,
  });

  const ledBezelGeo = new THREE.TorusGeometry(0.052, 0.012, 10, 20);
  ledBezelGeo.rotateX(Math.PI / 2);
  const ledDomeGeo = new THREE.SphereGeometry(0.042, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);

  const ledConfigs = [
    { key: "pwr", mat: state.ledPwrMat, color: 0x45eb8a, pos: deckLayout.leds[0] },
    { key: "line", mat: state.ledLineMat, color: 0xffa83e, pos: deckLayout.leds[1] },
    { key: "rx", mat: state.ledRxMat, color: 0xff4c40, pos: deckLayout.leds[2] },
  ];

  for (const cfg of ledConfigs) {
    const bezel = new THREE.Mesh(ledBezelGeo, brushedAluminumMat);
    bezel.position.set(cfg.pos.x, FASCIA_H + 0.01, cfg.pos.z);
    consoleDeck.add(bezel);

    const dome = new THREE.Mesh(ledDomeGeo, cfg.mat);
    dome.position.set(cfg.pos.x, FASCIA_H + 0.008, cfg.pos.z);
    consoleDeck.add(dome);

    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: cfg.color,
      transparent: true,
      opacity: cfg.key === "rx" ? 0.0 : 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(cfg.pos.x, FASCIA_H + 0.042, cfg.pos.z);
    sprite.scale.set(0.24, 0.24, 1);
    consoleDeck.add(sprite);

    if (cfg.key === "pwr") state.ledPwrGlow = sprite;
    if (cfg.key === "line") state.ledLineGlow = sprite;
    if (cfg.key === "rx") state.ledRxGlow = sprite;
  }

  // 5c. Micro Function Pill Keys (FINE / STD static + interactive TONE with ON/OFF indicator dot!)
  const fnKeyGeo = createBeveledPanelGeometry(0.24, 0.11, 0.038, 0.045, 0.01, 2);
  const invisHitMat = new THREE.MeshBasicMaterial({ visible: false });
  state.machineHitMeshes = [];

  for (const fk of deckLayout.fnKeys) {
    if (fk.label === "TONE") {
      const toneGroup = new THREE.Group();
      const baseY = FASCIA_H - 0.002;
      toneGroup.position.set(fk.x, baseY, fk.z);
      consoleDeck.add(toneGroup);

      const toneBtn = new THREE.Mesh(fnKeyGeo, chassisDarkMat);
      toneBtn.castShadow = true;
      toneGroup.add(toneBtn);

      // Tiny recessed indicator dot showing audio ON/OFF cleanly
      const toneLedMat = new THREE.MeshStandardMaterial({
        color: 0x3ce080,
        emissive: 0x3ce080,
        emissiveIntensity: 1.7,
        roughness: 0.2,
      });
      const toneLed = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), toneLedMat);
      toneLed.position.set(0.072, 0.039, 0.0);
      toneGroup.add(toneLed);

      const toneHit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), invisHitMat);
      toneHit.position.y = 0.036;
      toneHit.userData = { hitType: "machine", action: "tone" };
      toneGroup.add(toneHit);

      state.toneKey = { group: toneGroup, ledMat: toneLedMat, hitMesh: toneHit, baseY, press: 0, hover: 0 };
      state.machineHitMeshes.push(toneHit);
    } else {
      const btn = new THREE.Mesh(fnKeyGeo, chassisDarkMat);
      btn.position.set(fk.x, FASCIA_H - 0.002, fk.z);
      btn.castShadow = true;
      consoleDeck.add(btn);
    }
  }

  // 5d. Sculpted 3x4 Tactile Numeric Keypad (Keys 1..7 individually interactive + amber received dots!)
  const { keypad } = deckLayout;
  const kpWell = new THREE.Mesh(
    createBeveledPanelGeometry(1.06, 0.96, 0.018, 0.04, 0.006, 2),
    matteRecessMat
  );
  kpWell.position.set(keypad.startX + keypad.stepX, FASCIA_H - 0.006, keypad.startZ + keypad.stepZ * 1.5);
  consoleDeck.add(kpWell);

  const keypadAtlas = createKeypadAtlasTexture();
  const baseKeyGeo = createBeveledPanelGeometry(0.22, 0.155, 0.056, 0.032, 0.012, 2);
  const dotGeo = new THREE.SphereGeometry(0.014, 8, 6);
  const numHitGeo = new THREE.BoxGeometry(0.26, 0.12, 0.19);

  const staticKeyGeos = [];
  const staticLegendGeos = [];
  state.numKeys = {};

  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      const kx = keypad.startX + col * keypad.stepX;
      const kz = keypad.startZ + r * keypad.stepZ;
      const keyNumber = r * 3 + col + 1; // 1..9 for top 3 rows

      const lg = new THREE.PlaneGeometry(0.185, 0.125);
      lg.rotateX(-Math.PI / 2);
      const uv = lg.attributes.uv;
      const u0 = col * 0.25 + 0.016;
      const u1 = (col + 1) * 0.25 - 0.016;
      const v1 = 1 - (r * 0.25 + 0.016);
      const v0 = 1 - ((r + 1) * 0.25 - 0.016);
      uv.setXY(0, u0, v1);
      uv.setXY(1, u1, v1);
      uv.setXY(2, u0, v0);
      uv.setXY(3, u1, v0);

      if (keyNumber >= 1 && keyNumber <= TOTAL_PAGES) {
        // Interactive numeric key 1..7 with spring press + amber received indicator dot
        const kGroup = new THREE.Group();
        const baseY = FASCIA_H + 0.004;
        kGroup.position.set(kx, baseY, kz);
        consoleDeck.add(kGroup);

        const capMat = chassisDarkMat.clone();
        const capMesh = new THREE.Mesh(baseKeyGeo, capMat);
        capMesh.castShadow = true;
        capMesh.receiveShadow = true;
        kGroup.add(capMesh);

        const legendMesh = new THREE.Mesh(
          lg,
          new THREE.MeshStandardMaterial({
            map: keypadAtlas,
            roughness: 0.42,
            metalness: 0.08,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          })
        );
        legendMesh.position.y = 0.058;
        kGroup.add(legendMesh);

        // Subtle illuminated amber status dot at upper-right corner of keycap for received pages
        const dotMat = new THREE.MeshStandardMaterial({
          color: 0x26282a,
          emissive: 0xf5ab42,
          emissiveIntensity: 0.0,
          roughness: 0.22,
        });
        const dotMesh = new THREE.Mesh(dotGeo, dotMat);
        dotMesh.position.set(0.072, 0.059, -0.044);
        kGroup.add(dotMesh);

        const hitMesh = new THREE.Mesh(numHitGeo, invisHitMat);
        hitMesh.position.y = 0.045;
        hitMesh.userData = { hitType: "machine", action: "page", pageNum: keyNumber };
        kGroup.add(hitMesh);

        state.numKeys[keyNumber] = {
          group: kGroup,
          capMat,
          dotMat,
          hitMesh,
          baseY,
          press: 0,
          hover: 0,
        };
        state.machineHitMeshes.push(hitMesh);
      } else {
        const kg = baseKeyGeo.clone();
        kg.translate(kx, FASCIA_H + 0.004, kz);
        staticKeyGeos.push(kg);

        lg.translate(kx, FASCIA_H + 0.062, kz);
        staticLegendGeos.push(lg);
      }
    }
  }

  const mergedStaticKeys = new THREE.Mesh(mergeSimpleGeometries(staticKeyGeos), chassisDarkMat);
  mergedStaticKeys.castShadow = true;
  mergedStaticKeys.receiveShadow = true;
  consoleDeck.add(mergedStaticKeys);
  staticKeyGeos.forEach((g) => g.dispose());

  const mergedStaticLegends = new THREE.Mesh(
    mergeSimpleGeometries(staticLegendGeos),
    new THREE.MeshStandardMaterial({
      map: keypadAtlas,
      roughness: 0.42,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  consoleDeck.add(mergedStaticLegends);
  staticLegendGeos.forEach((g) => g.dispose());

  // 5e. Interactive Warm Amber "FEED / STOP" Hardware Key
  const { feedKey, startKey } = deckLayout;
  const feedWell = new THREE.Mesh(
    createBeveledPanelGeometry(feedKey.w + 0.06, feedKey.d + 0.06, 0.016, 0.04, 0.005, 2),
    matteRecessMat
  );
  feedWell.position.set(feedKey.x, FASCIA_H - 0.004, feedKey.z);
  consoleDeck.add(feedWell);

  const feedKeyGroup = new THREE.Group();
  const feedBaseY = FASCIA_H + 0.004;
  feedKeyGroup.position.set(feedKey.x, feedBaseY, feedKey.z);
  consoleDeck.add(feedKeyGroup);

  const feedCapMat = new THREE.MeshStandardMaterial({
    color: 0xd97324,
    emissive: 0xd97324,
    emissiveIntensity: 0.18,
    roughness: 0.32,
    metalness: 0.08,
  });
  const feedCap = new THREE.Mesh(
    createBeveledPanelGeometry(feedKey.w, feedKey.d, 0.072, 0.04, 0.014, 3),
    feedCapMat
  );
  feedCap.castShadow = true;
  feedKeyGroup.add(feedCap);

  const feedTex = createActionKeyTexture("#e27e2c", "#c66118", "FEED", "STOP", "#ffcf99");
  const feedLegend = new THREE.Mesh(
    new THREE.PlaneGeometry(feedKey.w - 0.045, feedKey.d - 0.045),
    new THREE.MeshStandardMaterial({
      map: feedTex,
      emissiveMap: feedTex,
      emissive: new THREE.Color(0xff9e44),
      emissiveIntensity: 0.16,
      roughness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  feedLegend.rotation.x = -Math.PI / 2;
  feedLegend.position.y = 0.074;
  feedKeyGroup.add(feedLegend);

  const feedHit = new THREE.Mesh(
    new THREE.BoxGeometry(feedKey.w + 0.08, 0.14, feedKey.d + 0.08),
    invisHitMat
  );
  feedHit.position.y = 0.05;
  feedHit.userData = { hitType: "machine", action: "feed" };
  feedKeyGroup.add(feedHit);

  state.feedKey = { group: feedKeyGroup, mat: feedCapMat, hitMesh: feedHit, baseY: feedBaseY, press: 0, hover: 0 };
  state.machineHitMeshes.push(feedHit);

  // 5f. Glowing Tactile Emerald-Green "START / RX" Interactive Hardware Key
  const startWell = new THREE.Mesh(
    createBeveledPanelGeometry(startKey.w + 0.07, startKey.d + 0.07, 0.018, 0.045, 0.005, 2),
    matteRecessMat
  );
  startWell.position.set(startKey.x, FASCIA_H - 0.004, startKey.z);
  consoleDeck.add(startWell);

  const startKeyGroup = new THREE.Group();
  const startBaseY = FASCIA_H + 0.005;
  startKeyGroup.position.set(startKey.x, startBaseY, startKey.z);
  consoleDeck.add(startKeyGroup);

  const startKeyMat = new THREE.MeshStandardMaterial({
    color: 0x229958,
    emissive: 0x25cc6c,
    emissiveIntensity: 0.42,
    roughness: 0.28,
    metalness: 0.08,
  });

  const startCap = new THREE.Mesh(
    createBeveledPanelGeometry(startKey.w, startKey.d, 0.082, 0.045, 0.015, 3),
    startKeyMat
  );
  startCap.castShadow = true;
  startKeyGroup.add(startCap);

  const startTex = createActionKeyTexture("#27a960", "#197f46", "START", "RX", "#9dffca");
  const startLegend = new THREE.Mesh(
    new THREE.PlaneGeometry(startKey.w - 0.045, startKey.d - 0.045),
    new THREE.MeshStandardMaterial({
      map: startTex,
      emissiveMap: startTex,
      emissive: new THREE.Color(0x52ff9b),
      emissiveIntensity: 0.28,
      roughness: 0.30,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  startLegend.rotation.x = -Math.PI / 2;
  startLegend.position.y = 0.084;
  startKeyGroup.add(startLegend);

  const startHit = new THREE.Mesh(
    new THREE.BoxGeometry(startKey.w + 0.10, 0.14, startKey.d + 0.10),
    invisHitMat
  );
  startHit.position.y = 0.055;
  startHit.userData = { hitType: "machine", action: "start" };
  startKeyGroup.add(startHit);

  state.startKey = { group: startKeyGroup, mat: startKeyMat, hitMesh: startHit, baseY: startBaseY, press: 0, hover: 0 };
  state.machineHitMeshes.push(startHit);

  // ---- 6. SCULPTED TELEPHONE HANDSET + CONTOURED CRADLE + HELICAL COILED CORD ----
  const cradleDeck = new THREE.Group();
  cradleDeck.position.set(leftBayX, 0.94, -0.04);
  cradleDeck.rotation.x = 0.086;
  fax.add(cradleDeck);

  const cradleWell = new THREE.Mesh(
    createBeveledPanelGeometry(0.88, 2.24, 0.028, 0.18, 0.008, 3),
    matteRecessMat
  );
  cradleWell.position.y = -0.005;
  cradleDeck.add(cradleWell);

  const plungerGeo = new THREE.BoxGeometry(0.08, 0.04, 0.12);
  [-0.12, 0.12].forEach((px) => {
    const pl = new THREE.Mesh(plungerGeo, brushedAluminumMat);
    pl.position.set(px, 0.025, -0.42);
    cradleDeck.add(pl);
  });

  const handset = new THREE.Group();
  handset.position.set(leftBayX, 0.99, -0.02);
  handset.rotation.x = 0.075;
  fax.add(handset);

  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.09, -0.86),
    new THREE.Vector3(0, 0.25, -0.50),
    new THREE.Vector3(0, 0.31, 0.0),
    new THREE.Vector3(0, 0.25, 0.50),
    new THREE.Vector3(0, 0.09, 0.86),
  ]);
  const bridgeGeo = new THREE.TubeGeometry(bridgeCurve, 32, 0.128, 16, false);
  bridgeGeo.scale(1.18, 0.72, 1.0);
  const bridgeMesh = new THREE.Mesh(bridgeGeo, chassisMat);
  bridgeMesh.castShadow = true;
  bridgeMesh.receiveShadow = true;
  handset.add(bridgeMesh);

  const spineGeo = new THREE.TubeGeometry(bridgeCurve, 28, 0.026, 8, false);
  spineGeo.scale(1.2, 0.4, 1.0);
  const spineMesh = new THREE.Mesh(spineGeo, brushedAluminumMat);
  spineMesh.position.y = 0.086;
  handset.add(spineMesh);

  const cupProfile = [
    new THREE.Vector2(0.0, -0.09),
    new THREE.Vector2(0.22, -0.09),
    new THREE.Vector2(0.27, -0.04),
    new THREE.Vector2(0.28, 0.06),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.17, 0.18),
    new THREE.Vector2(0.0, 0.19),
  ];
  const cupGeo = new THREE.LatheGeometry(cupProfile, 26);
  const earCup = new THREE.Mesh(cupGeo, chassisMat);
  earCup.position.set(0, 0.05, -0.86);
  earCup.rotation.x = 0.14;
  earCup.castShadow = true;
  earCup.receiveShadow = true;
  handset.add(earCup);

  const mouthCup = new THREE.Mesh(cupGeo, chassisMat);
  mouthCup.position.set(0, 0.05, 0.86);
  mouthCup.rotation.x = -0.14;
  mouthCup.castShadow = true;
  mouthCup.receiveShadow = true;
  handset.add(mouthCup);

  const cordMacro = new THREE.CatmullRomCurve3([
    new THREE.Vector3(leftBayX - 0.02, 0.90, 0.96),
    new THREE.Vector3(leftBayX - 0.28, 0.54, 1.24),
    new THREE.Vector3(leftBayX - 0.78, 0.125, 1.02),
    new THREE.Vector3(leftBayX - 0.98, 0.115, 0.42),
    new THREE.Vector3(leftBayX - 0.96, 0.125, -0.22),
    new THREE.Vector3(leftBayX - 0.78, 0.20, -0.62),
    new THREE.Vector3(leftBayX - 0.62, 0.34, -0.58),
  ]);

  const helixPts = [];
  const totalSamples = 250;
  const totalCoils = 25;
  const frames = cordMacro.computeFrenetFrames(totalSamples, false);
  for (let i = 0; i <= totalSamples; i++) {
    const t = i / totalSamples;
    const basePt = cordMacro.getPointAt(t);
    const endEnv = Math.min(1, t / 0.08) * Math.min(1, (1 - t) / 0.08);
    const coilR = 0.052 * endEnv;
    const angle = t * totalCoils * Math.PI * 2;
    const cosA = Math.cos(angle) * coilR;
    const sinA = Math.sin(angle) * coilR;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const py = Math.max(0.032, basePt.y + N.y * cosA + B.y * sinA);
    helixPts.push(new THREE.Vector3(
      basePt.x + N.x * cosA + B.x * sinA,
      py,
      basePt.z + N.z * cosA + B.z * sinA
    ));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const cordGeo = new THREE.TubeGeometry(helixCurve, 260, 0.0175, 7, false);
  const cordMesh = new THREE.Mesh(cordGeo, cordRubberMat);
  cordMesh.castShadow = true;
  cordMesh.receiveShadow = true;
  fax.add(cordMesh);

  const jackCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.09, 14), rubberMat);
  jackCollar.rotation.z = Math.PI / 2;
  jackCollar.position.set(leftBayX - 0.61, 0.34, -0.58);
  fax.add(jackCollar);

  // ---- 7. REAR SMOKED-TRANSLUCENT ACRYLIC PAPER GUIDE & BLANK THERMAL STACK ----
  const feederGroup = new THREE.Group();
  feederGroup.position.set(SLOT_LOCAL_X, 1.24, -1.24);
  feederGroup.rotation.x = -0.25;
  fax.add(feederGroup);

  const smokedAcrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0x26221e,
    roughness: 0.11,
    metalness: 0.06,
    transparent: true,
    opacity: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.92,
  });

  const acrylicPlateGeo = createBeveledPanelGeometry(2.64, 1.38, 0.042, 0.12, 0.01, 3);
  acrylicPlateGeo.rotateX(Math.PI / 2);
  const acrylicPlate = new THREE.Mesh(acrylicPlateGeo, smokedAcrylicMat);
  acrylicPlate.position.set(0, 0.54, -0.075);
  acrylicPlate.castShadow = true;
  feederGroup.add(acrylicPlate);

  const edgeGuideGeo = createBeveledPanelGeometry(0.07, 1.12, 0.16, 0.025, 0.008, 2);
  edgeGuideGeo.rotateX(Math.PI / 2);
  [-1.16, 1.16].forEach((gx) => {
    const guide = new THREE.Mesh(edgeGuideGeo, chassisDarkMat);
    guide.position.set(gx, 0.44, -0.065);
    guide.castShadow = true;
    feederGroup.add(guide);
  });

  const blankPaperMat = new THREE.MeshStandardMaterial({
    color: 0xf5f0e4,
    roughness: 0.82,
    metalness: 0.01,
  });
  const blankStack = new THREE.Mesh(new THREE.BoxGeometry(2.18, 1.18, 0.075), blankPaperMat);
  blankStack.position.set(0, 0.52, 0.02);
  blankStack.castShadow = true;
  blankStack.receiveShadow = true;
  feederGroup.add(blankStack);

  // ---- 8. FRONT RECESSED PAPER THROAT, STAINLESS ROLLER, TEAR-BAR & CATCH TRAY ----
  const throatCavity = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.18, 0.14), matteRecessMat);
  throatCavity.position.set(SLOT_LOCAL_X, SLOT_LOCAL_Y, 1.315);
  fax.add(throatCavity);

  const rollerGroup = new THREE.Group();
  rollerGroup.position.set(SLOT_LOCAL_X, SLOT_LOCAL_Y + 0.018, 1.375);
  fax.add(rollerGroup);
  state.rollerMesh = rollerGroup;

  const rollerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.40, 22), stainlessMat);
  rollerShaft.rotation.z = Math.PI / 2;
  rollerGroup.add(rollerShaft);

  const ringGeo = new THREE.CylinderGeometry(0.047, 0.047, 0.08, 18);
  ringGeo.rotateZ(Math.PI / 2);
  const ringOffsets = [-0.90, -0.45, 0.0, 0.45, 0.90];
  const rollerRings = new THREE.InstancedMesh(ringGeo, rubberMat, ringOffsets.length);
  ringOffsets.forEach((rx, idx) => {
    dummy.position.set(rx, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rollerRings.setMatrixAt(idx, dummy.matrix);
  });
  rollerRings.instanceMatrix.needsUpdate = true;
  rollerGroup.add(rollerRings);

  const tearBar = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.014, 0.055), stainlessMat);
  tearBar.position.set(SLOT_LOCAL_X, SLOT_LOCAL_Y + 0.095, 1.445);
  tearBar.rotation.x = 0.22;
  fax.add(tearBar);

  // Sized cleanly for 2.16 x 2.88 paper sheets with generous framing margin
  const trayFrameGeo = createBeveledPanelGeometry(2.66, 3.22, 0.048, 0.10, 0.012, 3);
  const trayFrame = new THREE.Mesh(trayFrameGeo, chassisDarkMat);
  trayFrame.position.set(SLOT_LOCAL_X, 0.002, 2.94);
  trayFrame.receiveShadow = true;
  trayFrame.castShadow = true;
  fax.add(trayFrame);

  const trayBed = new THREE.Mesh(
    new THREE.BoxGeometry(2.42, 0.012, 3.00),
    new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.88, metalness: 0.05 })
  );
  trayBed.position.set(SLOT_LOCAL_X, 0.048, 2.94);
  trayBed.receiveShadow = true;
  fax.add(trayBed);

  const trayFrontLip = new THREE.Mesh(
    createBeveledPanelGeometry(2.34, 0.045, 0.085, 0.015, 0.008, 2),
    brushedAluminumMat
  );
  trayFrontLip.position.set(SLOT_LOCAL_X, 0.036, 4.52);
  trayFrontLip.rotation.x = -0.32;
  trayFrontLip.castShadow = true;
  fax.add(trayFrontLip);

  // ---- 9. CURATED MINIMALIST STUDIO DESK PROPS ----
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-3.72, 0.0, -1.72);
  lampGroup.rotation.y = -0.56;
  world.add(lampGroup);

  const lampBaseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.54, 0.08),
    new THREE.Vector2(0.45, 0.13),
    new THREE.Vector2(0.16, 0.16),
    new THREE.Vector2(0.0, 0.16),
  ];
  const lampBase = new THREE.Mesh(new THREE.LatheGeometry(lampBaseProfile, 28), chassisDarkMat);
  lampBase.castShadow = true;
  lampBase.receiveShadow = true;
  lampGroup.add(lampBase);

  const knuckleGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.13, 16);
  knuckleGeo.rotateX(Math.PI / 2);
  const lowerKnuckle = new THREE.Mesh(knuckleGeo, brassMat);
  lowerKnuckle.position.set(0, 0.21, 0);
  lampGroup.add(lowerKnuckle);

  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.92, 14), chassisMat);
  arm1.position.set(-0.247, 1.14, 0);
  arm1.rotation.z = 0.26;
  arm1.castShadow = true;
  lampGroup.add(arm1);

  const midKnuckle = new THREE.Mesh(knuckleGeo, brassMat);
  midKnuckle.position.set(-0.494, 2.067, 0);
  lampGroup.add(midKnuckle);

  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 2.08, 14), chassisMat);
  arm2.position.set(0.413, 2.576, 0);
  arm2.rotation.z = -1.06;
  arm2.castShadow = true;
  lampGroup.add(arm2);

  const topKnuckle = new THREE.Mesh(knuckleGeo, brassMat);
  topKnuckle.position.set(1.32, 3.085, 0);
  lampGroup.add(topKnuckle);

  const shadeGroup = new THREE.Group();
  shadeGroup.position.set(1.44, 2.86, 0);
  shadeGroup.rotation.z = 0.52;
  lampGroup.add(shadeGroup);

  const shadeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.20, 20), brassMat);
  shadeCap.position.y = 0.24;
  shadeGroup.add(shadeCap);

  const shadeProfile = [
    new THREE.Vector2(0.125, 0.20),
    new THREE.Vector2(0.18, 0.10),
    new THREE.Vector2(0.39, -0.16),
    new THREE.Vector2(0.49, -0.32),
    new THREE.Vector2(0.47, -0.33),
    new THREE.Vector2(0.36, -0.17),
    new THREE.Vector2(0.15, 0.10),
  ];
  const shadeOuter = new THREE.Mesh(new THREE.LatheGeometry(shadeProfile, 30), chassisDarkMat);
  shadeOuter.castShadow = true;
  shadeGroup.add(shadeOuter);

  const shadeInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.39, 24, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xe6b56c,
      emissive: 0xffc878,
      emissiveIntensity: 0.48,
      roughness: 0.32,
      metalness: 0.65,
      side: THREE.BackSide,
    })
  );
  shadeInner.position.y = -0.12;
  shadeGroup.add(shadeInner);

  const bulbMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffebd0 })
  );
  bulbMesh.position.y = -0.05;
  shadeGroup.add(bulbMesh);

  // Turned Brass Fountain Pen on Right Leather Mat Margin
  const penGroup = new THREE.Group();
  penGroup.position.set(3.26, 0.082, 1.48);
  penGroup.rotation.y = -0.44;
  world.add(penGroup);

  const penProfile = [
    new THREE.Vector2(0.0, -0.82),
    new THREE.Vector2(0.036, -0.80),
    new THREE.Vector2(0.056, -0.62),
    new THREE.Vector2(0.064, -0.10),
    new THREE.Vector2(0.066, 0.16),
    new THREE.Vector2(0.072, 0.18),
    new THREE.Vector2(0.070, 0.72),
    new THREE.Vector2(0.052, 0.80),
    new THREE.Vector2(0.0, 0.81),
  ];
  const penBodyGeo = new THREE.LatheGeometry(penProfile, 20);
  penBodyGeo.rotateX(Math.PI / 2);
  const penBody = new THREE.Mesh(penBodyGeo, brassMat);
  penBody.castShadow = true;
  penBody.receiveShadow = true;
  penGroup.add(penBody);

  const penBand = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.073, 0.045, 20), chassisDarkMat);
  penBand.rotation.x = Math.PI / 2;
  penBand.position.z = 0.18;
  penGroup.add(penBand);

  const penClip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.48), brassMat);
  penClip.position.set(0, 0.082, 0.48);
  penGroup.add(penClip);

  // ---- 10. WARM FLOATING DUST MOTES IN ARCHITECT LAMP BEAM ----
  const moteCount = 46;
  const dustPos = new Float32Array(moteCount * 3);
  const dustBase = new Float32Array(moteCount * 3);
  const dustPhases = new Float32Array(moteCount * 3);
  let seed = 20261225;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < moteCount; i++) {
    const x = -3.8 + rand() * 6.8;
    const y = 0.48 + rand() * 3.5;
    const z = -1.9 + rand() * 5.0;
    dustBase[i * 3] = dustPos[i * 3] = x;
    dustBase[i * 3 + 1] = dustPos[i * 3 + 1] = y;
    dustBase[i * 3 + 2] = dustPos[i * 3 + 2] = z;
    dustPhases[i * 3] = rand() * Math.PI * 2;
    dustPhases[i * 3 + 1] = 0.22 + rand() * 0.35;
    dustPhases[i * 3 + 2] = 0.08 + rand() * 0.16;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffdfad,
    size: 0.085,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  world.add(dustPoints);
  state.dustPoints = dustPoints;
  state.dustBase = dustBase;
  state.dustPhases = dustPhases;

  // ---- 11. UNIFIED DESK-MOUNTED 3D BIRTHDAY CAKE RIG (PAGE 6!) ----
  state.cakeRig = createBirthdayCakeRig(THREE, {
    onExtinguish: (idx, remainingLit) => {
      for (const cb of state.onCakeExtinguishCbs) {
        try {
          cb(idx, remainingLit);
        } catch {
          // isolate listener errors
        }
      }
    },
  });
  state.cakeRig.group.position.set(SLOT_X, TRAY_Y + 0.11, SLOT_Z + PAPER_L * 0.5 + INSPECT_Z_SHIFT);
  world.add(state.cakeRig.group);
}

/* ==========================================================================
   ZERO-Z-FIGHT 3D CURVED THERMAL PAPER EJECTION & MONOTONIC STACKING
   ========================================================================== */

function applyPaperCurve(sheetObj, progress01) {
  const { geo, basePositions, baseTargetY } = sheetObj;
  const pos = geo.attributes.position;
  const p = clamp(progress01, 0, 1);
  const ejectedLen = p * PAPER_L;
  const halfW = PAPER_W * 0.5;
  const halfL = PAPER_L * 0.5;

  // Smoothly release trailing edge off the roller lip onto the flat stack between p = 0.86..1.0
  const cutRelease = smoothstep((p - 0.86) / 0.14);
  const effectiveSlotY = lerp(SLOT_Y, baseTargetY, cutRelease);

  for (let i = 0; i < pos.count; i++) {
    const bx = basePositions[i * 3];     // -PAPER_W/2 .. +PAPER_W/2
    const by = basePositions[i * 3 + 1]; // +PAPER_L/2 (top header) -> -PAPER_L/2 (leading bottom edge)
    const distFromLead = by + halfL;     // 0 at leading bottom edge .. PAPER_L at trailing top edge
    const s = ejectedLen - distFromLead;

    // Identical smooth convex resting camber for EVERY settled sheet (max 0.008 << STACK_STEP_Y 0.028!)
    const normX = bx / halfW;
    const normY = by / halfL;
    const restArch = (1 - normX * normX) * 0.004 + (1 - normY * normY) * 0.004;

    let y;
    let zLocal;

    if (s <= 0) {
      // Tucked flat inside the dark paper throat cavity
      y = lerp(SLOT_Y - 0.012, baseTargetY + restArch, cutRelease);
      zLocal = -halfL + s * 0.56;
    } else {
      // Smooth gravity S-curve drape from roller lip onto catch tray
      const dropSpan = 1.04;
      const t = Math.min(1, s / dropSpan);
      const ease = t * t * (3 - 2 * t);
      y = effectiveSlotY + (baseTargetY - effectiveSlotY) * ease;

      // Subtle leading curl ONLY while emerging — decays strictly to 0.0 once settled!
      const leadFactor = Math.max(0, 1 - distFromLead / 0.52);
      const emergingCurl = (1 - cutRelease) * (1 - p * 0.65) * leadFactor * leadFactor * 0.055;
      y += emergingCurl + restArch * smoothstep(t);

      // Local Z centered on sheet center (at p=1: top by=+halfL -> -halfL, bottom by=-halfL -> +halfL)
      zLocal = s - halfL;
    }

    pos.setXYZ(i, bx, y, zLocal);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
}

function startSheetEjection(pageNum) {
  const existingIdx = state.sheets.findIndex((s) => s.pageNum === pageNum);
  if (existingIdx !== -1) {
    const old = state.sheets[existingIdx];
    state.worldGroup.remove(old.mesh);
    old.geo.dispose();
    old.mat.dispose();
    state.sheets.splice(existingIdx, 1);
  }

  const stackOrder = state.sheets.length;
  const baseTargetY = TRAY_Y + stackOrder * STACK_STEP_Y;

  const geo = new THREE.PlaneGeometry(PAPER_W, PAPER_L, 14, 36);
  const basePositions = new Float32Array(geo.attributes.position.array);

  const rec = getOrCreateSheetRecord(pageNum);
  const mat = new THREE.MeshStandardMaterial({
    map: rec.texture,
    roughness: 0.78,
    metalness: 0.02,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -(stackOrder + 1),
    polygonOffsetUnits: -(stackOrder + 1),
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.renderOrder = 10 + stackOrder;
  mesh.userData = { pageNum, type: "sheet" };

  // Subtle organic per-sheet offset & micro-yaw centered around sheet's true midpoint
  const hash = ((pageNum * 17 + 3) % 7) - 3;
  const microYaw = hash * 0.0058;
  const offsetX = (((pageNum * 11) % 5) - 2) * 0.009;
  const offsetZ = (((pageNum * 7) % 5) - 2) * 0.009;

  const restCenterX = SLOT_X + offsetX;
  const restCenterZ = SLOT_Z + PAPER_L * 0.5 + offsetZ;
  mesh.position.set(SLOT_X, 0, SLOT_Z + PAPER_L * 0.5);
  mesh.rotation.y = 0;

  state.worldGroup.add(mesh);

  const sheetObj = {
    pageNum,
    mesh,
    geo,
    mat,
    basePositions,
    progress: 0,
    settled: false,
    stackOrder,
    baseTargetY,
    microYaw,
    offsetX,
    offsetZ,
    restCenterX,
    restCenterZ,
    settleBounce: 0,
    hoverLift: 0,
    isHovered: false,
    curPosX: SLOT_X,
    curPosY: 0,
    curPosZ: SLOT_Z + PAPER_L * 0.5,
    curYaw: 0,
  };
  applyPaperCurve(sheetObj, 0.006);
  state.sheets.push(sheetObj);
  state.activeSheet = sheetObj;
  return sheetObj;
}

function setSheetProgress(pageNum, progress01) {
  const s = state.sheets.find((x) => x.pageNum === pageNum);
  if (!s) return;
  const nextP = clamp(progress01, 0, 1);
  if (Math.abs(nextP - s.progress) < 1e-5 && s.settled) return;
  s.progress = nextP;
  applyPaperCurve(s, s.progress);

  // Gently blend micro-offset & micro-yaw only near final settle
  const driftBlend = smoothstep((nextP - 0.72) / 0.28);
  s.curPosX = SLOT_X + s.offsetX * driftBlend;
  s.curPosZ = SLOT_Z + PAPER_L * 0.5 + s.offsetZ * driftBlend;
  s.curYaw = s.microYaw * driftBlend;
  s.mesh.position.set(s.curPosX, s.curPosY, s.curPosZ);
  s.mesh.rotation.y = s.curYaw;

  if (s.progress >= 1 && !s.settled) {
    s.settled = true;
    s.settleBounce = 0.015;
  }
}

function finishSheetEjection(pageNum) {
  const s = state.sheets.find((x) => x.pageNum === pageNum);
  if (!s) return;
  s.progress = 1;
  s.settled = true;
  s.settleBounce = 0.018;
  applyPaperCurve(s, 1);
  s.curPosX = s.restCenterX;
  s.curPosZ = s.restCenterZ;
  s.curYaw = s.microYaw;
  s.mesh.position.set(s.curPosX, s.curPosY, s.curPosZ);
  s.mesh.rotation.y = s.curYaw;
  if (state.activeSheet === s) state.activeSheet = null;
}

function clearAllSheets() {
  state.cakeWished = false;
  exitInspect();
  for (const s of state.sheets) {
    state.worldGroup.remove(s.mesh);
    s.geo.dispose();
    s.mat.dispose();
  }
  state.sheets = [];
  state.activeSheet = null;
  // Reset per-sheet HD decode scanline state for crisp replay
  for (const key of Object.keys(state.sheetRecords)) {
    const rec = state.sheetRecords[key];
    rec.decoded = false;
    rec.decodeAnim = 0;
    rec.decodeTarget = 0;
    rec.hoveredHotspot = null;
    renderSheetCanvas(Number(key));
  }
  clearHover();
}

/* ==========================================================================
   3D SHEET ZOOM-IN INSPECTION & PAGE 6 CAKE ACTIVATION
   ========================================================================== */

function inspectSheet(pageNum, { showCake = true } = {}) {
  const s = state.sheets.find((x) => x.pageNum === pageNum && x.settled);
  if (!s) return false;

  if (state.introActive) {
    state.introActive = false;
    fireIntroComplete();
  }

  // Clear any stale hotspot hover on previous inspected page
  if (state.inspectedPage && state.inspectedPage !== pageNum) {
    const prevRec = state.sheetRecords[state.inspectedPage];
    if (prevRec && prevRec.hoveredHotspot) {
      prevRec.hoveredHotspot = null;
      renderSheetCanvas(state.inspectedPage);
    }
  }

  const wantCake = pageNum === 6 && Boolean(showCake);
  state.inspectedPage = pageNum;
  state.cakeActive = wantCake;
  state.inspectPanZ = 0;
  state.inspectPanZTarget = 0;
  state.inspectZoom = 1.0;
  state.inspectZoomTarget = 1.0;
  clearHover();

  // Refresh canvas so footer nav pills & Page 6 hotspots reflect latest state
  renderSheetCanvas(pageNum);

  if (state.cakeRig) {
    if (wantCake) {
      const liftSurfaceY = getTopStackY() + INSPECT_LIFT_CLEARANCE + 0.008;
      state.cakeRig.group.position.set(SLOT_X, liftSurfaceY, SLOT_Z + PAPER_L * 0.5 + INSPECT_Z_SHIFT);
      state.cakeRig.setActive(true);
    } else {
      state.cakeRig.setActive(false);
      state.cakeRig.setHoveredCandle(null);
    }
  }
  return true;
}

function dismissCakeToPaper({ wished } = {}) {
  if (typeof wished === "boolean") {
    state.cakeWished = wished;
  }
  state.cakeActive = false;
  state.inspectPanZTarget = 0;
  state.inspectZoomTarget = 1.0;
  if (state.cakeRig) {
    state.cakeRig.setActive(false);
    state.cakeRig.setHoveredCandle(null);
  }
  clearHover();
  if (state.sheetRecords[6]) {
    state.sheetRecords[6].hoveredHotspot = null;
    renderSheetCanvas(6);
  }
}

function summonCake() {
  if (state.inspectedPage !== 6) {
    return inspectSheet(6, { showCake: true });
  }
  state.cakeActive = true;
  state.inspectPanZTarget = 0;
  state.inspectZoomTarget = 1.0;
  clearHover();
  if (state.sheetRecords[6]) {
    state.sheetRecords[6].hoveredHotspot = null;
    renderSheetCanvas(6);
  }
  if (state.cakeRig) {
    const liftSurfaceY = getTopStackY() + INSPECT_LIFT_CLEARANCE + 0.008;
    state.cakeRig.group.position.set(SLOT_X, liftSurfaceY, SLOT_Z + PAPER_L * 0.5 + INSPECT_Z_SHIFT);
    state.cakeRig.setActive(true);
  }
  return true;
}

function isCakeActive() {
  return Boolean(state.inspectedPage === 6 && state.cakeActive);
}

function exitInspect() {
  if (state.inspectedPage !== null) {
    const prevRec = state.sheetRecords[state.inspectedPage];
    if (prevRec && prevRec.hoveredHotspot) {
      prevRec.hoveredHotspot = null;
      renderSheetCanvas(state.inspectedPage);
    }
  }
  state.inspectedPage = null;
  state.cakeActive = false;
  state.inspectPanZTarget = 0;
  state.inspectZoomTarget = 1.0;
  if (state.cakeRig) {
    state.cakeRig.setActive(false);
    state.cakeRig.setHoveredCandle(null);
  }
  clearHover();
}

function getInspectedPage() {
  return state.inspectedPage;
}

function toggleSheetDecode(pageNum) {
  if (pageNum < 2 || pageNum > 4) return false;
  const rec = getOrCreateSheetRecord(pageNum);
  rec.decoded = !rec.decoded;
  rec.decodeTarget = rec.decoded ? 1 : 0;
  renderSheetCanvas(pageNum);
  return rec.decoded;
}

function isSheetDecoded(pageNum) {
  const rec = state.sheetRecords[pageNum];
  return Boolean(rec && rec.decoded);
}

function setVoucherClaimed(claimed) {
  const next = Boolean(claimed);
  if (state.voucherClaimed === next && state.sheetRecords[7]) return;
  state.voucherClaimed = next;
  if (state.sheetRecords[7]) {
    state.sheetRecords[7].hoveredHotspot = null;
    renderSheetCanvas(7);
  }
}

/* ==========================================================================
   CAMERA DIRECTOR (HERO, INTRO SWEEP, PAPER ZOOM READING, CAKE PORTRAIT)
   ========================================================================== */

function computeScaledModePose(mode, outPos, outTarget) {
  const preset = CAMERA_PRESETS[mode] || CAMERA_PRESETS.hero;
  const pf = state.portraitFactor;
  outTarget.copy(preset.target);
  if (pf > 0) {
    outTarget.x -= 0.32 * pf;
    outTarget.y -= 0.10 * pf;
    outTarget.z += 0.08 * pf;
  }
  _tmpOffset.copy(preset.pos).sub(preset.target).multiplyScalar(state.distScale);
  if (pf > 0) {
    _tmpOffset.x *= 1 - 0.38 * pf;
  }
  outPos.copy(outTarget).add(_tmpOffset);
}

function computeOrbitPose(mode, yaw, pitch, parX, parY, breathY, outPos, outTarget) {
  computeScaledModePose(mode, _tmpCurPos, outTarget);
  _tmpOffset.copy(_tmpCurPos).sub(outTarget);

  const radius = _tmpOffset.length();
  const baseTheta = Math.atan2(_tmpOffset.x, _tmpOffset.z);
  const basePhi = Math.acos(clamp(_tmpOffset.y / Math.max(radius, 0.001), -0.99, 0.99));

  const theta = baseTheta + yaw + parX * 0.042;
  const phi = clamp(basePhi + pitch - parY * 0.022, 0.42, 1.32);

  outPos.set(
    outTarget.x + radius * Math.sin(phi) * Math.sin(theta),
    outTarget.y + radius * Math.cos(phi) + breathY,
    outTarget.z + radius * Math.sin(phi) * Math.cos(theta)
  );
}

function computeInspectPaperPose(parX, parY, outPos, outTarget) {
  const aspect = state.camera ? state.camera.aspect : 1.6;
  const fovDeg = state.camera ? state.camera.fov : 36;
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
  const tanHalfH = tanHalfV * aspect;

  // Size distance responsively so full sheet fits cleanly with ~5-8% breathing room on desktop & mobile
  const marginW = aspect < 0.85 ? 1.09 : 1.14;
  const marginH = aspect < 0.85 ? 1.12 : 1.10;
  const distW = (PAPER_W * 0.5 * marginW) / Math.max(tanHalfH, 0.12);
  const distH = (PAPER_L * 0.5 * marginH) / Math.max(tanHalfV, 0.12);
  const baseDist = Math.max(distW, distH);
  const dist = baseDist * state.inspectZoom;

  const sheetY = getTopStackY() + INSPECT_LIFT_CLEARANCE + 0.006;
  const sheetCenterZ = SLOT_Z + PAPER_L * 0.5 + INSPECT_Z_SHIFT;

  // Clamp pan cleanly so sheet stays framed
  const panZ = clamp(state.inspectPanZ, -0.82, 0.82);

  outTarget.set(SLOT_X, sheetY, sheetCenterZ + panZ);

  // Subtle ~8-degree tilt toward viewer so warm studio lighting & paper thickness stay tangibly 3D
  const tiltRad = 0.14;
  outPos.set(
    SLOT_X + parX * 0.06,
    sheetY + Math.cos(tiltRad) * dist,
    sheetCenterZ + panZ + Math.sin(tiltRad) * dist + parY * 0.04
  );
}

function computeInspectCakePose(parX, parY, breathY, outPos, outTarget) {
  const aspect = state.camera ? state.camera.aspect : 1.6;
  const cakeBaseY = getTopStackY() + INSPECT_LIFT_CLEARANCE + 0.008;
  const cakeCenterZ = SLOT_Z + PAPER_L * 0.5 + INSPECT_Z_SHIFT;

  // Slightly elevated target gives generous space above candle flames AND quiet room below stand for minimal prompt
  const portraitPull = aspect < 1.1 ? clamp(1.12 / Math.max(aspect, 0.44), 1.0, 1.56) : 1.0;

  outTarget.set(SLOT_X, cakeBaseY + 0.90, cakeCenterZ);
  outPos.set(
    SLOT_X + (0.44 + parX * 0.22) * portraitPull,
    cakeBaseY + 1.84 + parY * 0.08 + breathY,
    cakeCenterZ + 4.18 * portraitPull
  );
}

function fireIntroComplete() {
  state.introCompletedOnce = true;
  for (const cb of state.onIntroCompleteCbs) {
    try {
      cb();
    } catch {
      // isolate listener errors
    }
  }
}

function playIntro() {
  exitInspect();
  state.cameraMode = "hero";
  state.orbitYaw = 0;
  state.orbitYawTarget = 0;
  state.orbitPitch = 0;
  state.orbitPitchTarget = 0;
  state.introActive = true;
  state.introElapsed = 0;

  if (state.camera) {
    state.camPos.copy(INTRO_POS_P0);
    state.camTarget.copy(INTRO_TGT_P0);
    state.camera.position.copy(state.camPos);
    state.camera.lookAt(state.camTarget);
  }
}

function skipIntro() {
  if (!state.introActive) {
    if (!state.introCompletedOnce) fireIntroComplete();
    return;
  }
  state.introActive = false;
  state.orbitYaw = 0;
  state.orbitYawTarget = 0;
  state.orbitPitch = 0;
  state.orbitPitchTarget = 0;
  computeScaledModePose(state.cameraMode, state.camPos, state.camTarget);
  if (state.camera) {
    state.camera.position.copy(state.camPos);
    state.camera.lookAt(state.camTarget);
  }
  fireIntroComplete();
}

function yieldIntroToUser() {
  if (!state.introActive) return;
  computeScaledModePose("hero", _tmpEndPos, _tmpCurTgt);
  const baseOff = _tmpOffset.copy(_tmpEndPos).sub(_tmpCurTgt);
  const baseTheta = Math.atan2(baseOff.x, baseOff.z);
  const basePhi = Math.acos(clamp(baseOff.y / Math.max(baseOff.length(), 0.001), -0.99, 0.99));

  const curOff = _tmpPos.copy(state.camPos).sub(_tmpCurTgt);
  const curTheta = Math.atan2(curOff.x, curOff.z);
  const curPhi = Math.acos(clamp(curOff.y / Math.max(curOff.length(), 0.001), -0.99, 0.99));

  let dTheta = curTheta - baseTheta;
  while (dTheta > Math.PI) dTheta -= Math.PI * 2;
  while (dTheta < -Math.PI) dTheta += Math.PI * 2;

  state.orbitYaw = state.orbitYawTarget = clamp(dTheta, -0.78, 0.78);
  state.orbitPitch = state.orbitPitchTarget = clamp(curPhi - basePhi, -0.22, 0.24);
  state.introActive = false;
  fireIntroComplete();
}

function setCameraMode(mode) {
  if (!CAMERA_PRESETS[mode]) return;
  state.cameraMode = mode;
  state.orbitYawTarget = 0;
  state.orbitPitchTarget = 0;
}

/* ==========================================================================
   CALLBACK EMITTERS, UV HOTSPOT HIT-TESTING & DIEGETIC HOVER MANAGEMENT
   ========================================================================== */

function emitMachineAction(payload) {
  for (const cb of state.onMachineActionCbs) {
    try {
      cb(payload);
    } catch {
      // isolate listener errors
    }
  }
}

function emitSheetAction(payload) {
  for (const cb of state.onSheetActionCbs) {
    try {
      cb(payload);
    } catch {
      // isolate listener errors
    }
  }
}

function emitHoverChange(label, x, y, pointer, type, pageNum) {
  const payload = {
    label: label || null,
    x: x ?? state.lastClientX,
    y: y ?? state.lastClientY,
    pointer: Boolean(pointer),
    type: type || null,
    pageNum,
  };
  for (const cb of state.onHoverChangeCbs) {
    try {
      cb(payload);
    } catch {
      // isolate listener errors
    }
  }
}

function clearHover() {
  const hadLabel = state.hoveredTarget.label !== null || state.hoveredTarget.type !== null;
  if (state.inspectedPage && state.sheetRecords[state.inspectedPage]?.hoveredHotspot) {
    state.sheetRecords[state.inspectedPage].hoveredHotspot = null;
    renderSheetCanvas(state.inspectedPage);
  }
  state.hoveredTarget = { type: null, action: null, pageNum: undefined, hotspotId: null, label: null };
  for (const s of state.sheets) s.isHovered = false;
  if (state.cakeRig) state.cakeRig.setHoveredCandle(null);

  if (state.canvas) {
    if (state.isDragging) state.canvas.style.cursor = "grabbing";
    else state.canvas.style.cursor = state.inspectedPage ? "default" : "grab";
  }

  if (hadLabel) {
    emitHoverChange(null, state.lastClientX, state.lastClientY, false, null, undefined);
  }
}

function getMachineKeyHoverLabel(action, pageNum) {
  const rc = state.machineHighlights.receivedCount;
  if (action === "start") {
    if (state.rxMode === "active") return "正在接收传真 / Receiving...";
    if (rc === 0) return "按下 START 接收绝密传真 / Press START to Receive";
    if (rc < TOTAL_PAGES) return `按下 START 吐出第 ${rc + 1} 页 / Feed Page ${rc + 1}`;
    return "按下 START 阅读第 7 页 / Inspect Page 7";
  }
  if (action === "feed") {
    if (state.rxMode === "active") return "按下 STOP 暂停连续吐纸 / Stop Auto-Feed";
    if (rc === 0) return "按下 FEED 连续接收全部 7 页 / Auto-Feed All";
    if (rc < TOTAL_PAGES) return "按下 FEED 连续吐出剩余页 / Auto-Feed Remaining";
    return "按下 FEED 重新接收传真 / Replay Transmission";
  }
  if (action === "tone") {
    return state.machineHighlights.soundEnabled
      ? "TONE · 关闭传真音效 / Mute Audio"
      : "TONE · 开启传真音效 / Enable Audio";
  }
  if (action === "page") {
    if (pageNum > rc) return null;
    if (pageNum === 6) return "按键 6 · 唤出 3D 生日蛋糕 / Key 6 · 3D Cake";
    return `按键 ${pageNum} · 拉近阅读第 ${pageNum} 页 / Read Page ${pageNum}`;
  }
  return null;
}

function findSheetHotspotAtUV(pageNum, uv) {
  const rec = state.sheetRecords[pageNum];
  if (!rec || !uv) return null;
  const px = uv.x * CANVAS_W;
  const py = (1 - uv.y) * CANVAS_H;
  for (let i = 0; i < rec.hotspots.length; i++) {
    const h = rec.hotspots[i];
    if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
      return h;
    }
  }
  return null;
}

function setPointerRay(clientX, clientY) {
  if (!state.canvas || !state.camera) return false;
  const rect = state.canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  _raycaster.setFromCamera(_pointerNdc, state.camera);
  return true;
}

function updateHoverAt(clientX, clientY) {
  if (!setPointerRay(clientX, clientY)) return;

  // Mode A: Inspecting Page 6 (3D Birthday Cake actively raised on the desk)
  if (state.inspectedPage === 6 && state.cakeActive) {
    const candleMeshes = state.cakeRig ? state.cakeRig.getCandleHitMeshes() : [];
    if (candleMeshes.length > 0) {
      const candleHits = _raycaster.intersectObjects(candleMeshes, false);
      if (candleHits.length > 0) {
        const idx = candleHits[0].object.userData.candleIdx;
        state.cakeRig.setHoveredCandle(idx);
        const label = "轻点吹灭这根蜡烛 / Tap to Blow Out Candle";
        const changed = state.hoveredTarget.type !== "candle" || state.hoveredTarget.pageNum !== idx;
        state.hoveredTarget = { type: "candle", action: null, pageNum: idx, hotspotId: null, label };
        if (state.canvas) state.canvas.style.cursor = "pointer";
        if (changed) emitHoverChange(label, clientX, clientY, true, "candle", idx);
        return;
      }
    }
    if (state.cakeRig) state.cakeRig.setHoveredCandle(null);

    // Check Page 6 printed footer nav pills (prev / next)
    const p6 = state.sheets.find((x) => x.pageNum === 6);
    if (p6) {
      const pHits = _raycaster.intersectObject(p6.mesh, false);
      if (pHits.length > 0 && pHits[0].uv) {
        const hs = findSheetHotspotAtUV(6, pHits[0].uv);
        const rec = state.sheetRecords[6];
        const prevHs = rec ? rec.hoveredHotspot : null;
        if (hs) {
          if (rec && prevHs !== hs.id) {
            rec.hoveredHotspot = hs.id;
            renderSheetCanvas(6);
          }
          const changed = state.hoveredTarget.hotspotId !== hs.id;
          state.hoveredTarget = { type: "hotspot", action: null, pageNum: 6, hotspotId: hs.id, label: hs.label };
          if (state.canvas) state.canvas.style.cursor = "pointer";
          if (changed) emitHoverChange(hs.label, clientX, clientY, true, "hotspot", 6);
          return;
        } else if (rec && prevHs) {
          rec.hoveredHotspot = null;
          renderSheetCanvas(6);
        }
      }
    }

    // Check if hovering over cake body -> grab cursor (drag to rotate turntable)
    const cakeHits = state.cakeRig ? _raycaster.intersectObject(state.cakeRig.group, true) : [];
    if (cakeHits.length > 0) {
      if (state.canvas) state.canvas.style.cursor = "grab";
      if (state.hoveredTarget.label !== null || state.hoveredTarget.type !== "cake") {
        state.hoveredTarget = { type: "cake", action: null, pageNum: 6, hotspotId: null, label: null };
        emitHoverChange(null, clientX, clientY, false, "cake", 6);
      }
      return;
    }

    clearHover();
    return;
  }

  // Mode B: Zoomed-in 3D reading on Pages 1–5 & 7
  if (state.inspectedPage !== null) {
    const pageNum = state.inspectedPage;
    const sheetObj = state.sheets.find((x) => x.pageNum === pageNum);
    const rec = state.sheetRecords[pageNum];
    if (sheetObj && rec) {
      const hits = _raycaster.intersectObject(sheetObj.mesh, false);
      if (hits.length > 0 && hits[0].uv) {
        const hs = findSheetHotspotAtUV(pageNum, hits[0].uv);
        const nextHsId = hs ? hs.id : null;
        if (rec.hoveredHotspot !== nextHsId) {
          rec.hoveredHotspot = nextHsId;
          renderSheetCanvas(pageNum);
        }
        if (hs) {
          const changed = state.hoveredTarget.hotspotId !== hs.id || state.hoveredTarget.label !== hs.label;
          state.hoveredTarget = { type: "hotspot", action: null, pageNum, hotspotId: hs.id, label: hs.label };
          if (state.canvas) state.canvas.style.cursor = "pointer";
          if (changed) emitHoverChange(hs.label, clientX, clientY, true, "hotspot", pageNum);
          return;
        }
        // Hovering non-hotspot paper surface
        if (state.canvas) state.canvas.style.cursor = "default";
        if (state.hoveredTarget.label !== null || state.hoveredTarget.type !== "paper") {
          state.hoveredTarget = { type: "paper", action: null, pageNum, hotspotId: null, label: null };
          emitHoverChange(null, clientX, clientY, false, "paper", pageNum);
        }
        return;
      }
    }

    // Outside paper while inspecting: hint that clicking desk zooms back out
    if (rec && rec.hoveredHotspot) {
      rec.hoveredHotspot = null;
      renderSheetCanvas(pageNum);
    }
    const label = "点击桌面返回全景 / Click Desk to Zoom Out";
    const changed = state.hoveredTarget.type !== "outside";
    state.hoveredTarget = { type: "outside", action: null, pageNum: undefined, hotspotId: null, label };
    if (state.canvas) state.canvas.style.cursor = "zoom-out";
    if (changed) emitHoverChange(label, clientX, clientY, true, "outside", undefined);
    return;
  }

  // Mode C: Full 3D Desk Overview (Hardware Keys + Settled Paper Stack)
  _hitTargets.length = 0;
  for (let i = state.sheets.length - 1; i >= 0; i--) {
    if (state.sheets[i].settled) _hitTargets.push(state.sheets[i].mesh);
  }
  for (let i = 0; i < state.machineHitMeshes.length; i++) {
    _hitTargets.push(state.machineHitMeshes[i]);
  }

  if (_hitTargets.length === 0) {
    clearHover();
    return;
  }

  const hits = _raycaster.intersectObjects(_hitTargets, false);
  if (hits.length === 0) {
    clearHover();
    return;
  }

  const hitObj = hits[0].object;
  const ud = hitObj.userData || {};

  if (ud.hitType === "machine") {
    const label = getMachineKeyHoverLabel(ud.action, ud.pageNum);
    if (!label) {
      clearHover();
      return;
    }
    for (const s of state.sheets) s.isHovered = false;
    const changed =
      state.hoveredTarget.type !== "machine" ||
      state.hoveredTarget.action !== ud.action ||
      state.hoveredTarget.pageNum !== ud.pageNum ||
      state.hoveredTarget.label !== label;
    state.hoveredTarget = { type: "machine", action: ud.action, pageNum: ud.pageNum, hotspotId: null, label };
    if (state.canvas) state.canvas.style.cursor = "pointer";
    if (changed) emitHoverChange(label, clientX, clientY, true, "machine", ud.pageNum);
    return;
  }

  if (ud.type === "sheet" && typeof ud.pageNum === "number") {
    if (state.rxMode === "active") {
      clearHover();
      return;
    }
    const pageNum = ud.pageNum;
    for (const s of state.sheets) s.isHovered = s.pageNum === pageNum;
    const label =
      pageNum === 6
        ? "点击第 6 页 · 唤出 3D 生日蛋糕 / Click Page 6 · 3D Cake"
        : `点击拉近阅读第 ${pageNum} 页 / Click to Read Page ${pageNum}`;
    const changed = state.hoveredTarget.type !== "sheet" || state.hoveredTarget.pageNum !== pageNum;
    state.hoveredTarget = { type: "sheet", action: null, pageNum, hotspotId: null, label };
    if (state.canvas) state.canvas.style.cursor = "pointer";
    if (changed) emitHoverChange(label, clientX, clientY, true, "sheet", pageNum);
    return;
  }

  clearHover();
}

function handleClickAt(clientX, clientY) {
  if (!setPointerRay(clientX, clientY)) return;

  // Mode A: Page 6 (3D Birthday Cake actively raised on the desk)
  if (state.inspectedPage === 6 && state.cakeActive) {
    // 1. Check lit 3D candle flame hit targets first!
    if (state.cakeRig) {
      const candleMeshes = state.cakeRig.getCandleHitMeshes();
      if (candleMeshes.length > 0) {
        const candleHits = _raycaster.intersectObjects(candleMeshes, false);
        if (candleHits.length > 0) {
          state.cakeRig.extinguishCandle(candleHits[0].object.userData.candleIdx);
          return;
        }
      }
    }

    // 2. Check Page 6 footer nav pills (prev/next)
    const p6 = state.sheets.find((x) => x.pageNum === 6);
    if (p6) {
      const pHits = _raycaster.intersectObject(p6.mesh, false);
      if (pHits.length > 0 && pHits[0].uv) {
        const hs = findSheetHotspotAtUV(6, pHits[0].uv);
        if (hs) {
          emitSheetAction({ type: hs.id, pageNum: 6 });
          return;
        }
        // Clicked on Page 6 card itself — keep viewing cake
        return;
      }
    }

    // 3. Clicked on cake body itself — keep viewing cake
    if (state.cakeRig) {
      const cakeHits = _raycaster.intersectObject(state.cakeRig.group, true);
      if (cakeHits.length > 0) return;
    }

    // 4. Clicked outside cake & Page 6 on desk -> zoom smoothly back out
    emitSheetAction({ type: "exit", pageNum: 6 });
    return;
  }

  // Mode B: Zoomed-in 3D reading on Pages 1–5 & 7
  if (state.inspectedPage !== null) {
    const pageNum = state.inspectedPage;
    const sheetObj = state.sheets.find((x) => x.pageNum === pageNum);
    if (sheetObj) {
      const hits = _raycaster.intersectObject(sheetObj.mesh, false);
      if (hits.length > 0 && hits[0].uv) {
        const hs = findSheetHotspotAtUV(pageNum, hits[0].uv);
        if (hs) {
          emitSheetAction({ type: hs.id, pageNum });
        }
        return;
      }
    }
    // Clicked outside the 3D paper on the walnut desk/background -> exit smoothly!
    emitSheetAction({ type: "exit", pageNum });
    return;
  }

  // Mode C: Full 3D Desk Overview (Hardware Keys + Settled Paper Stack)
  _hitTargets.length = 0;
  for (let i = state.sheets.length - 1; i >= 0; i--) {
    if (state.sheets[i].settled) _hitTargets.push(state.sheets[i].mesh);
  }
  for (let i = 0; i < state.machineHitMeshes.length; i++) {
    _hitTargets.push(state.machineHitMeshes[i]);
  }
  if (_hitTargets.length === 0) return;

  const hits = _raycaster.intersectObjects(_hitTargets, false);
  if (hits.length === 0) return;

  const hitObj = hits[0].object;
  const ud = hitObj.userData || {};

  if (ud.hitType === "machine") {
    if (ud.action === "start") {
      state.startKey.press = 1.0;
      emitMachineAction({ action: "start" });
    } else if (ud.action === "feed") {
      state.feedKey.press = 1.0;
      emitMachineAction({ action: "feed" });
    } else if (ud.action === "tone") {
      state.toneKey.press = 1.0;
      emitMachineAction({ action: "tone" });
    } else if (ud.action === "page" && ud.pageNum <= state.machineHighlights.receivedCount) {
      if (state.numKeys[ud.pageNum]) state.numKeys[ud.pageNum].press = 1.0;
      emitMachineAction({ action: "page", pageNum: ud.pageNum });
    }
    return;
  }

  if (ud.type === "sheet" && typeof ud.pageNum === "number") {
    emitSheetAction({ type: "inspect", pageNum: ud.pageNum });
  }
}

/* ==========================================================================
   INIT, RESIZE, PAUSE/RESUME & MAIN RENDER LOOP
   ========================================================================== */

function init() {
  if (state.initialized) {
    resize();
    resume();
    return;
  }

  const canvas = document.getElementById("fax3dCanvas");
  const container = document.getElementById("fax3dStage");
  if (!canvas || !container) return;

  state.canvas = canvas;
  state.container = container;
  canvas.style.touchAction = "none";
  canvas.style.cursor = "grab";

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x110f0d, 1);

  state.maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x110f0d);
  scene.fog = new THREE.FogExp2(0x110f0d, 0.028);

  scene.environment = createStudioEnvironment(renderer);
  if ("environmentIntensity" in scene) {
    scene.environmentIntensity = 0.86;
  }

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  camera.position.copy(state.camPos);
  camera.lookAt(state.camTarget);

  // ---- NOCTURNAL WARM EDITORIAL STUDIO LIGHTING ----
  const hemi = new THREE.HemisphereLight(0xffe6c7, 0x1b140f, 0.44);
  scene.add(hemi);

  const keySpot = new THREE.SpotLight(0xffd7a3, 46, 22, Math.PI * 0.27, 0.64, 1.32);
  keySpot.position.set(-3.55, 4.95, 2.25);
  keySpot.target.position.set(0.28, 0.36, 0.56);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(2048, 2048);
  keySpot.shadow.camera.near = 1.4;
  keySpot.shadow.camera.far = 16.5;
  keySpot.shadow.bias = -0.00035;
  keySpot.shadow.normalBias = 0.014;
  scene.add(keySpot);
  scene.add(keySpot.target);

  const lampFill = new THREE.PointLight(0xffcfa0, 2.8, 9.5, 1.72);
  lampFill.position.set(-2.32, 2.48, -0.82);
  scene.add(lampFill);

  const rimLight = new THREE.DirectionalLight(0x6e8bb5, 1.18);
  rimLight.position.set(5.4, 4.2, -5.0);
  scene.add(rimLight);

  const frontBounce = new THREE.DirectionalLight(0xffdfb8, 0.28);
  frontBounce.position.set(1.2, 2.2, 6.2);
  scene.add(frontBounce);

  // Gentle overhead studio light-table fill activated smoothly ONLY during 3D paper reading
  const inspectLight = new THREE.PointLight(0xfff1dc, 0.0, 7.5, 1.6);
  inspectLight.position.set(SLOT_X, 2.65, SLOT_Z + PAPER_L * 0.5 + 0.3);
  scene.add(inspectLight);

  state.lights = { hemi, keySpot, lampFill, rimLight, frontBounce, inspectLight };

  buildFaxMachineScene(scene);

  state.renderer = renderer;
  state.scene = scene;
  state.camera = camera;
  state.initialized = true;

  resize();

  // Re-render paper textures once Google web fonts finish loading for razor-sharp typography
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      redrawAllSheetRecords();
    });
  }

  // ---- POINTER & WHEEL INTERACTION ----
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    state.isDragging = true;
    state.downOriginX = e.clientX;
    state.downOriginY = e.clientY;
    state.dragLastX = e.clientX;
    state.dragLastY = e.clientY;
    state.dragMoved = false;
    state.lastPointerType = e.pointerType || "mouse";
    if (!state.inspectedPage || (state.inspectedPage === 6 && state.cakeActive)) {
      canvas.style.cursor = "grabbing";
    }
  });

  window.addEventListener("pointermove", (e) => {
    state.lastClientX = e.clientX;
    state.lastClientY = e.clientY;
    state.lastPointerType = e.pointerType || "mouse";

    if (state.canvas) {
      const rect = state.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        state.pointerX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        state.pointerY = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      }
    }

    if (state.isDragging) {
      const dx = e.clientX - state.dragLastX;
      const dy = e.clientY - state.dragLastY;
      const totalDist = Math.hypot(e.clientX - state.downOriginX, e.clientY - state.downOriginY);
      if (totalDist > 6) {
        state.dragMoved = true;
        if (state.introActive && state.introElapsed >= INTRO_TAKEOVER_MIN_TIME) {
          yieldIntroToUser();
        }
      }
      state.dragLastX = e.clientX;
      state.dragLastY = e.clientY;

      if (!state.introActive && state.dragMoved) {
        if (state.inspectedPage === 6 && state.cakeActive && state.cakeRig) {
          // Horizontal drag rotates the 3D cake turntable smoothly!
          state.cakeRig.addDragRotation(dx);
        } else if (state.inspectedPage !== null) {
          // Vertical drag smoothly pans up/down along the 3D sheet while reading
          state.inspectPanZTarget = clamp(state.inspectPanZTarget - dy * 0.0042, -0.82, 0.82);
        } else {
          state.orbitYawTarget = clamp(state.orbitYawTarget - dx * 0.0048, -0.78, 0.78);
          state.orbitPitchTarget = clamp(state.orbitPitchTarget - dy * 0.0028, -0.24, 0.22);
        }
      }
      return;
    }

    if (state.paused || state.introActive || e.pointerType === "touch") return;

    // Keep cursor tooltip gliding at full pointer refresh rate while label is active
    if (state.hoveredTarget.label) {
      emitHoverChange(
        state.hoveredTarget.label,
        e.clientX,
        e.clientY,
        true,
        state.hoveredTarget.type,
        state.hoveredTarget.pageNum
      );
    }

    const now = performance.now();
    if (now - state.lastHoverCheckTime < 24) return;
    state.lastHoverCheckTime = now;

    if (e.target !== canvas) {
      clearHover();
      return;
    }

    updateHoverAt(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", () => {
    if (!state.isDragging) return;
    state.isDragging = false;
    if (state.canvas) {
      if (state.hoveredTarget.type === "outside") state.canvas.style.cursor = "zoom-out";
      else if (state.hoveredTarget.label) state.canvas.style.cursor = "pointer";
      else state.canvas.style.cursor = state.inspectedPage ? "default" : "grab";
    }
  });

  canvas.addEventListener("pointerleave", () => {
    if (!state.isDragging) clearHover();
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (state.paused || state.introActive) return;
      if (state.inspectedPage !== null && state.inspectedPage !== 6) {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
          state.inspectZoomTarget = clamp(state.inspectZoomTarget + e.deltaY * 0.0026, 0.56, 1.06);
        } else {
          // Smooth vertical reading glide along tall letters + subtle closeness boost when panning
          state.inspectPanZTarget = clamp(state.inspectPanZTarget + e.deltaY * 0.0017, -0.82, 0.82);
          const absPan = Math.abs(state.inspectPanZTarget);
          const autoZoom = lerp(1.0, 0.74, clamp(absPan / 0.42, 0, 1));
          if (state.inspectZoomTarget > autoZoom) {
            state.inspectZoomTarget = autoZoom;
          } else if (absPan < 0.03) {
            state.inspectZoomTarget = 1.0;
          }
        }
      }
    },
    { passive: false }
  );

  canvas.addEventListener("click", (e) => {
    if (state.dragMoved) return;
    if (state.introActive) {
      if (state.introElapsed >= INTRO_TAKEOVER_MIN_TIME) skipIntro();
      return;
    }
    handleClickAt(e.clientX, e.clientY);
  });

  window.addEventListener("resize", resize);

  state.paused = false;
  state.lastFrameTime = performance.now();
  state.rafId = requestAnimationFrame(animate);
}

function resize() {
  if (!state.initialized || !state.renderer || !state.camera || !state.container) return;
  const w = Math.max(state.container.clientWidth, 300);
  const h = Math.max(state.container.clientHeight, 320);
  const aspect = w / h;

  state.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  state.renderer.setSize(w, h, false);

  const targetFov = aspect < 0.82 ? 43 : aspect < 1.18 ? 39 : 36;
  state.camera.fov = targetFov;
  state.camera.aspect = aspect;
  state.camera.updateProjectionMatrix();

  state.portraitFactor = clamp((1.05 - aspect) / (1.05 - 0.46), 0, 1);

  if (aspect >= 1.35) {
    state.distScale = 1.0;
  } else {
    state.distScale = clamp(Math.pow(1.35 / Math.max(aspect, 0.42), 0.39), 1.0, 1.54);
  }

  if (state.scene && state.scene.fog && "density" in state.scene.fog) {
    state.scene.fog.density = 0.028 / state.distScale;
  }
}

function pause() {
  state.paused = true;
  if (state.rafId !== null) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
}

function resume() {
  if (!state.initialized) return;
  if (!state.paused && state.rafId !== null) return;
  state.paused = false;
  state.lastFrameTime = performance.now();
  state.rafId = requestAnimationFrame(animate);
}

function animate(now) {
  if (state.paused) {
    state.rafId = null;
    return;
  }
  state.rafId = requestAnimationFrame(animate);
  if (!state.renderer || !state.scene || !state.camera) return;

  const dt = Math.min(Math.max((now - state.lastFrameTime) * 0.001, 0.0001), 0.05);
  state.lastFrameTime = now;
  state.elapsed += dt;
  const t = state.elapsed;

  // ---- 1. CAMERA DIRECTOR (INTRO / PAPER ZOOM / CAKE PORTRAIT / DESK ORBIT) ----
  const parAlpha = dampAlpha(3.6, dt);
  const parScale = state.isDragging ? 0 : 1;
  state.parallaxX += (state.pointerX * parScale - state.parallaxX) * parAlpha;
  state.parallaxY += (state.pointerY * parScale - state.parallaxY) * parAlpha;

  if (state.introActive) {
    state.introElapsed += dt;
    const rawT = clamp(state.introElapsed / INTRO_DURATION, 0, 1);
    const easedT = introEase(rawT);

    computeScaledModePose("hero", _tmpEndPos, _tmpCurTgt);
    evalCubicBezierVec3(state.camPos, INTRO_POS_P0, INTRO_POS_P1, INTRO_POS_P2, _tmpEndPos, easedT);
    evalCubicBezierVec3(state.camTarget, INTRO_TGT_P0, INTRO_TGT_P1, INTRO_TGT_P2, _tmpCurTgt, easedT);

    state.camera.position.copy(state.camPos);
    state.camera.lookAt(state.camTarget);

    if (rawT >= 1) {
      state.introActive = false;
      fireIntroComplete();
    }
  } else if (state.inspectedPage === 6 && state.cakeActive) {
    const breathY = Math.sin(t * 0.85) * 0.012;
    computeInspectCakePose(state.parallaxX * 0.35, state.parallaxY * 0.35, breathY, _tmpPos, _tmpTgt);
    const camAlpha = dampAlpha(5.2, dt);
    state.camPos.lerp(_tmpPos, camAlpha);
    state.camTarget.lerp(_tmpTgt, camAlpha);
    state.camera.position.copy(state.camPos);
    state.camera.lookAt(state.camTarget);
  } else if (state.inspectedPage !== null) {
    const panAlpha = dampAlpha(9.5, dt);
    state.inspectPanZ += (state.inspectPanZTarget - state.inspectPanZ) * panAlpha;
    state.inspectZoom += (state.inspectZoomTarget - state.inspectZoom) * panAlpha;

    computeInspectPaperPose(state.parallaxX * 0.2, state.parallaxY * 0.2, _tmpPos, _tmpTgt);
    const camAlpha = dampAlpha(6.6, dt);
    state.camPos.lerp(_tmpPos, camAlpha);
    state.camTarget.lerp(_tmpTgt, camAlpha);
    state.camera.position.copy(state.camPos);
    state.camera.lookAt(state.camTarget);
  } else {
    const orbitAlpha = dampAlpha(8.5, dt);
    state.orbitYaw += (state.orbitYawTarget - state.orbitYaw) * orbitAlpha;
    state.orbitPitch += (state.orbitPitchTarget - state.orbitPitch) * orbitAlpha;

    const breathY = Math.sin(t * 0.72) * 0.018;
    computeOrbitPose(
      state.cameraMode,
      state.orbitYaw,
      state.orbitPitch,
      state.parallaxX,
      state.parallaxY,
      breathY,
      _tmpPos,
      _tmpTgt
    );

    const camAlpha = dampAlpha(5.4, dt);
    state.camPos.lerp(_tmpPos, camAlpha);
    state.camTarget.lerp(_tmpTgt, camAlpha);
    state.camera.position.copy(state.camPos);
    state.camera.lookAt(state.camTarget);
  }

  // ---- 2. ATMOSPHERIC LIGHTING BLENDS (PAGE 6 CANDLELIGHT DIMMING & PAPER LIGHT TABLE) ----
  const isCakePortrait = state.inspectedPage === 6 && state.cakeActive;
  const targetCakeDim = isCakePortrait ? 1 : 0;
  const targetPaperRead = state.inspectedPage !== null && !isCakePortrait ? 1 : 0;
  const lightAlpha = dampAlpha(4.4, dt);
  state.cakeDimBlend += (targetCakeDim - state.cakeDimBlend) * lightAlpha;
  state.paperReadBlend += (targetPaperRead - state.paperReadBlend) * lightAlpha;

  const L = state.lights;
  const cd = state.cakeDimBlend;
  const pr = state.paperReadBlend;
  if (L.keySpot) L.keySpot.intensity = lerp(46, 46 * 0.28, cd);
  if (L.lampFill) L.lampFill.intensity = lerp(2.8, 2.8 * 0.24, cd);
  if (L.hemi) L.hemi.intensity = lerp(0.44, 0.20, cd) + pr * 0.14;
  if (L.frontBounce) L.frontBounce.intensity = lerp(0.28, 0.08, cd) + pr * 0.12;
  if (L.rimLight) L.rimLight.intensity = lerp(1.18, 0.84, cd);
  if (L.inspectLight) L.inspectLight.intensity = pr * 1.45;
  if (state.scene && "environmentIntensity" in state.scene) {
    state.scene.environmentIntensity = lerp(0.86, 0.54, cd);
  }

  // ---- 3. STATUS LEDS & ALL DIEGETIC HARDWARE KEYS ----
  if (state.ledPwrMat && state.ledPwrGlow) {
    state.ledPwrMat.emissiveIntensity = 1.65 + Math.sin(t * 1.8) * 0.14;
    state.ledPwrGlow.material.opacity = 0.44 + Math.sin(t * 1.8) * 0.04;
  }

  if (state.ledLineMat && state.ledLineGlow) {
    if (state.lineMode === "blink") {
      const wave = 0.5 + 0.5 * Math.sin(t * 6.4);
      const sharp = wave * wave;
      state.ledLineMat.emissiveIntensity = 0.18 + sharp * 2.15;
      state.ledLineGlow.material.opacity = 0.06 + sharp * 0.62;
    } else if (state.lineMode === "on") {
      state.ledLineMat.emissiveIntensity = 1.6;
      state.ledLineGlow.material.opacity = 0.46;
    } else {
      state.ledLineMat.emissiveIntensity = 0.05;
      state.ledLineGlow.material.opacity = 0.0;
    }
  }

  if (state.ledRxMat && state.ledRxGlow) {
    if (state.rxMode === "active") {
      const rxPulse = Math.sin(t * 15.5) > -0.1 ? 1.0 : 0.15;
      state.ledRxMat.color.setHex(0xe04238);
      state.ledRxMat.emissive.setHex(0xe04238);
      state.ledRxMat.emissiveIntensity = 0.25 + rxPulse * 2.35;
      state.ledRxGlow.material.color.setHex(0xff5447);
      state.ledRxGlow.material.opacity = 0.1 + rxPulse * 0.64;
    } else if (state.rxMode === "done") {
      state.ledRxMat.color.setHex(0x35d678);
      state.ledRxMat.emissive.setHex(0x35d678);
      state.ledRxMat.emissiveIntensity = 1.65;
      state.ledRxGlow.material.color.setHex(0x45eb8a);
      state.ledRxGlow.material.opacity = 0.46;
    } else {
      state.ledRxMat.color.setHex(0x2d2a28);
      state.ledRxMat.emissiveIntensity = 0.0;
      state.ledRxGlow.material.opacity = 0.0;
    }
  }

  const keyHoverAlpha = dampAlpha(12, dt);
  const pressDecay = Math.exp(-14 * dt);

  // START / RX green key
  if (state.startKey.group && state.startKey.mat) {
    const sk = state.startKey;
    const hTgt = state.hoveredTarget.type === "machine" && state.hoveredTarget.action === "start" ? 1 : 0;
    sk.hover += (hTgt - sk.hover) * keyHoverAlpha;
    sk.press *= pressDecay;
    const pulse =
      state.machineHighlights.startPulse && state.rxMode !== "active"
        ? 0.40 + 0.34 * (0.5 + 0.5 * Math.sin(t * 3.1))
        : 0.20;
    sk.mat.emissiveIntensity = pulse + sk.hover * 0.55;
    sk.group.position.y = sk.baseY + sk.hover * 0.008 - sk.press * 0.028;
  }

  // FEED / STOP amber key
  if (state.feedKey.group && state.feedKey.mat) {
    const fk = state.feedKey;
    const hTgt = state.hoveredTarget.type === "machine" && state.hoveredTarget.action === "feed" ? 1 : 0;
    fk.hover += (hTgt - fk.hover) * keyHoverAlpha;
    fk.press *= pressDecay;
    fk.mat.emissiveIntensity = 0.16 + fk.hover * 0.46;
    fk.group.position.y = fk.baseY + fk.hover * 0.007 - fk.press * 0.026;
  }

  // TONE micro pill key + ON/OFF LED indicator
  if (state.toneKey.group && state.toneKey.ledMat) {
    const tk = state.toneKey;
    const hTgt = state.hoveredTarget.type === "machine" && state.hoveredTarget.action === "tone" ? 1 : 0;
    tk.hover += (hTgt - tk.hover) * keyHoverAlpha;
    tk.press *= pressDecay;
    tk.group.position.y = tk.baseY + tk.hover * 0.005 - tk.press * 0.016;
    if (state.machineHighlights.soundEnabled) {
      tk.ledMat.color.setHex(0x3ce080);
      tk.ledMat.emissive.setHex(0x3ce080);
      tk.ledMat.emissiveIntensity = 1.65 + tk.hover * 0.45;
    } else {
      tk.ledMat.color.setHex(0x2c2d30);
      tk.ledMat.emissive.setHex(0x000000);
      tk.ledMat.emissiveIntensity = 0.0;
    }
  }

  // Numeric keypad keys 1..7 (subtle amber status dot for received pages + spring depression!)
  const rc = state.machineHighlights.receivedCount;
  for (let n = 1; n <= TOTAL_PAGES; n++) {
    const nk = state.numKeys[n];
    if (!nk) continue;
    const isReceived = n <= rc;
    const isActiveInspect = state.inspectedPage === n;
    const hTgt =
      isReceived && state.hoveredTarget.type === "machine" && state.hoveredTarget.action === "page" && state.hoveredTarget.pageNum === n
        ? 1
        : 0;
    nk.hover += (hTgt - nk.hover) * keyHoverAlpha;
    nk.press *= pressDecay;
    nk.group.position.y = nk.baseY + nk.hover * 0.006 - nk.press * 0.022;

    if (isReceived) {
      nk.dotMat.color.setHex(isActiveInspect ? 0x62f09a : 0xf5ab42);
      nk.dotMat.emissive.setHex(isActiveInspect ? 0x62f09a : 0xf5ab42);
      nk.dotMat.emissiveIntensity = (isActiveInspect ? 2.1 : 1.15) + nk.hover * 0.85;
      nk.capMat.emissive.setHex(0x402a14);
      nk.capMat.emissiveIntensity = nk.hover * 0.45 + (isActiveInspect ? 0.2 : 0);
    } else {
      nk.dotMat.color.setHex(0x26282a);
      nk.dotMat.emissiveIntensity = 0.0;
      nk.capMat.emissiveIntensity = 0.0;
    }
  }

  // Spin stainless platen roller during active thermal feed
  if (state.rollerMesh && state.rxMode === "active") {
    state.rollerMesh.rotation.x += dt * 4.4;
  }

  // ---- 4. LIVE 60FPS GOLDEN HD-DECODE SCANLINE SWEEP ON PAGES 2-4 ----
  for (let p = 2; p <= 4; p++) {
    const rec = state.sheetRecords[p];
    if (!rec) continue;
    if (Math.abs(rec.decodeTarget - rec.decodeAnim) > 0.0005) {
      const speed = 1.18;
      const dir = rec.decodeTarget > rec.decodeAnim ? 1 : -1;
      rec.decodeAnim = clamp(rec.decodeAnim + dir * speed * dt, 0, 1);
      if ((dir > 0 && rec.decodeAnim >= rec.decodeTarget) || (dir < 0 && rec.decodeAnim <= rec.decodeTarget)) {
        rec.decodeAnim = rec.decodeTarget;
      }
      renderSheetCanvas(p);
    }
  }

  // ---- 5. SETTLED SHEET STACKING, LIFT-ON-INSPECT & ZERO-Z-FIGHT ----
  const sheetAnimAlpha = dampAlpha(9.5, dt);
  const topStackY = getTopStackY();

  for (let i = 0; i < state.sheets.length; i++) {
    const s = state.sheets[i];
    if (!s.settled) continue;

    const isInspected = state.inspectedPage === s.pageNum;
    const isAnyInspect = state.inspectedPage !== null;

    if (s.settleBounce > 0.0002) {
      s.settleBounce *= Math.exp(-9.5 * dt);
    } else {
      s.settleBounce = 0;
    }

    const hoverTarget = !isAnyInspect && s.isHovered ? 0.042 : 0.0;
    s.hoverLift += (hoverTarget - s.hoverLift) * sheetAnimAlpha;

    // When inspected, cleanly rise above entire stack (topStackY + 0.095) and square up to yaw = 0!
    const tgtY = isInspected
      ? topStackY + INSPECT_LIFT_CLEARANCE - s.baseTargetY
      : s.hoverLift + s.settleBounce;
    const tgtX = isInspected ? SLOT_X : s.restCenterX;
    const tgtZ = isInspected ? SLOT_Z + PAPER_L * 0.5 + INSPECT_Z_SHIFT : s.restCenterZ;
    const tgtYaw = isInspected ? 0 : s.microYaw;

    s.curPosY += (tgtY - s.curPosY) * sheetAnimAlpha;
    s.curPosX += (tgtX - s.curPosX) * sheetAnimAlpha;
    s.curPosZ += (tgtZ - s.curPosZ) * sheetAnimAlpha;
    s.curYaw += (tgtYaw - s.curYaw) * sheetAnimAlpha;

    s.mesh.position.set(s.curPosX, s.curPosY, s.curPosZ);
    s.mesh.rotation.y = s.curYaw;
    s.mesh.renderOrder = isInspected ? 35 : 10 + s.stackOrder;

    // Gentle tactile sheen only on desk hover (never wash out 1440x1920 reading contrast!)
    const targetEmissive = !isAnyInspect && s.isHovered ? 0.12 : 0.0;
    if (Math.abs(s.mat.emissiveIntensity - targetEmissive) > 0.002) {
      s.mat.emissive.setHex(0xffeed6);
      s.mat.emissiveIntensity += (targetEmissive - s.mat.emissiveIntensity) * sheetAnimAlpha;
    }
  }

  // ---- 6. DESK-MOUNTED 3D BIRTHDAY CAKE RIG UPDATE (PAGE 6) ----
  if (state.cakeRig) {
    if (state.cakeRig.isActive()) {
      const p6 = state.sheets.find((x) => x.pageNum === 6);
      if (p6) {
        const liveSurfaceY = p6.baseTargetY + p6.curPosY + 0.008;
        state.cakeRig.group.position.set(p6.curPosX, liveSurfaceY, p6.curPosZ);
      }
    }
    state.cakeRig.update(dt, t);
  }

  // ---- 7. SLOWLY DRIFTING WARM DUST MOTES ----
  if (state.dustPoints && state.dustBase && state.dustPhases) {
    const posAttr = state.dustPoints.geometry.attributes.position;
    const arr = posAttr.array;
    const base = state.dustBase;
    const ph = state.dustPhases;
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const p0 = ph[i3];
      const spd = ph[i3 + 1];
      const amp = ph[i3 + 2];
      arr[i3] = base[i3] + Math.sin(t * spd + p0) * amp;
      arr[i3 + 1] = base[i3 + 1] + Math.cos(t * spd * 0.8 + p0 * 1.3) * amp * 0.7;
      arr[i3 + 2] = base[i3 + 2] + Math.sin(t * spd * 0.6 + p0 * 2.1) * amp;
    }
    posAttr.needsUpdate = true;
  }

  state.renderer.render(state.scene, state.camera);
}

/* ==========================================================================
   PUBLIC API CONTRACT (window.FaxMachine3D + fax3d:ready EVENT)
   ========================================================================== */

window.FaxMachine3D = {
  init,
  resize,
  pause,
  resume,
  playIntro,
  skipIntro,
  setCameraMode,
  updateLcd: update3DLcd,
  setLedState({ line, rx } = {}) {
    if (line) state.lineMode = line;
    if (rx) state.rxMode = rx;
  },
  setMachineHighlights({ startPulse, receivedCount, soundEnabled } = {}) {
    const prevReceived = state.machineHighlights.receivedCount;
    if (typeof startPulse === "boolean") state.machineHighlights.startPulse = startPulse;
    if (typeof receivedCount === "number") state.machineHighlights.receivedCount = receivedCount;
    if (typeof soundEnabled === "boolean") state.machineHighlights.soundEnabled = soundEnabled;
    if (state.machineHighlights.receivedCount !== prevReceived) {
      // Automatically update printed bottom-right nav pills on all rendered sheets!
      redrawAllSheetRecords();
    }
  },
  startSheetEjection,
  setSheetProgress,
  finishSheetEjection,
  clearAllSheets,
  inspectSheet,
  dismissCakeToPaper,
  summonCake,
  isCakeActive,
  exitInspect,
  getInspectedPage,
  toggleSheetDecode,
  isSheetDecoded,
  setVoucherClaimed,
  setCakeBlowIntensity(val) {
    if (state.cakeRig) state.cakeRig.setBlowIntensity(val);
  },
  extinguishNextCandle() {
    if (state.cakeRig) state.cakeRig.extinguishNext();
  },
  relightAllCandles() {
    if (state.cakeRig) state.cakeRig.relightAll();
  },
  getLitCandleCount() {
    return state.cakeRig ? state.cakeRig.getLitCount() : 0;
  },
  onMachineAction(cb) {
    if (typeof cb === "function" && !state.onMachineActionCbs.includes(cb)) {
      state.onMachineActionCbs.push(cb);
    }
  },
  onSheetAction(cb) {
    if (typeof cb === "function" && !state.onSheetActionCbs.includes(cb)) {
      state.onSheetActionCbs.push(cb);
    }
  },
  onHoverChange(cb) {
    if (typeof cb === "function" && !state.onHoverChangeCbs.includes(cb)) {
      state.onHoverChangeCbs.push(cb);
    }
  },
  onIntroComplete(cb) {
    if (typeof cb === "function" && !state.onIntroCompleteCbs.includes(cb)) {
      state.onIntroCompleteCbs.push(cb);
    }
  },
  onCakeExtinguish(cb) {
    if (typeof cb === "function" && !state.onCakeExtinguishCbs.includes(cb)) {
      state.onCakeExtinguishCbs.push(cb);
    }
  },
};

window.dispatchEvent(new CustomEvent("fax3d:ready"));
