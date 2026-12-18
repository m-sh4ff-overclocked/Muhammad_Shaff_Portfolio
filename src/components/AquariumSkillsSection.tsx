import { RotateCcw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { INTEREST_TOPICS, SKILLS_TOPICS } from '../data/portfolioData';
import type { AquariumTopic } from '../types/portfolio';
import { CastleCornerBrackets } from './CastleCornerBrackets';

interface AquariumSkillsSectionProps {
  isDark: boolean;
}

const ALL_TOPICS: AquariumTopic[] = [...SKILLS_TOPICS, ...INTEREST_TOPICS];

// Pre-allocated math helpers outside the render loop (zero per-frame GC)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2(-99, -99);
const _colorOff = new THREE.Color('#0b1320');
const _colorTarget = new THREE.Color();

interface RingSim {
  topic: AquariumTopic;
  slotIndex: number;
  towerX: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  mainMat: THREE.MeshPhysicalMaterial;
  coreMat: THREE.MeshStandardMaterial;
  labelGroup: THREE.Group;
  labelFrontMat: THREE.MeshBasicMaterial;
  labelDepthMat: THREE.MeshBasicMaterial;
  labelPos: THREE.Vector3;
  scatterAnchor: THREE.Vector3;
  mode:
    | 'stacked'
    | 'floating'
    | 'scattered'
    | 'recalling'
    | 'spotlight'
    | 'aside'
    | 'displaced'
    | 'returning';
  hasClearedTower: boolean;
  spotlightDelay: number;
  waitingForRingId: string | null;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  phase: number;
  wanderSeed: number;
  recollectDelay: number;
  recallWait: number;
  launchWait: number;
  flipRemaining: number;
  waveHit: boolean;
  collisionPulse: number;
}

interface BubbleParticle {
  x: number;
  y: number;
  z: number;
  vy: number;
  radius: number;
  wobbleSeed: number;
  nozzleSide: 'left' | 'right' | 'ambient';
}

interface AtomFishRig {
  root: THREE.Group;
  tailPivot: THREE.Group;
  leftFin: THREE.Group;
  rightFin: THREE.Group;
  orbitRingA: THREE.Mesh;
  orbitRingB: THREE.Mesh;
  spineAtoms: { mesh: THREE.Mesh; basePos: THREE.Vector3 }[];
  puffAmount: number;
  baseScale: number;
  speed: number;
  phaseOffset: number;
  yBase: number;
}

function createCausticTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9e2ec';
    ctx.fillRect(0, 0, size, size);

    // Subtle procedural underwater caustic ripple rings (neutral white so seabedMat.color tints cleanly)
    for (let i = 0; i < 42; i++) {
      const cx = ((i * 73) % size);
      const cy = ((i * 137) % size);
      const r = 18 + (i % 5) * 10;
      const grad = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
      grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.28)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createEngravedBaseMaps(
  label: string,
  maxAnisotropy: number
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 256;

  // 1. Forged obsidian / charcoal-black brushed metal texture with crisp carved lettering
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d');

  // 2. Linear height/bump map for machined carbon weave, lathe grooves, and carved bevels
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  // 3. Roughness map: satin-matte forged obsidian metal, pure matte inside carved letters
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  if (ctx && bCtx && rCtx) {
    const metalGrad = ctx.createLinearGradient(0, 0, 0, h);
    metalGrad.addColorStop(0, '#171b24');
    metalGrad.addColorStop(0.28, '#1e2430');
    metalGrad.addColorStop(0.72, '#12161e');
    metalGrad.addColorStop(1, '#0b0d13');
    ctx.fillStyle = metalGrad;
    ctx.fillRect(0, 0, w, h);

    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(0, 0, w, h);

    // Fine seamless horizontal brushed-obsidian grain
    for (let y = 0; y < h; y += 2) {
      const wave = Math.sin(y * 1.45) * 0.5 + 0.5;
      ctx.fillStyle =
        y % 4 === 0
          ? `rgba(148, 163, 184, ${0.03 + wave * 0.035})`
          : `rgba(2, 4, 8, ${0.22 + wave * 0.14})`;
      ctx.fillRect(0, y, w, 1);

      const bVal = 204 + Math.round(Math.sin(y * 2.1) * 16);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(0, y, w, 1);
    }

    // Subtle forged-carbon micro-weave across the charcoal-obsidian cylinder
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    bCtx.fillStyle = '#c4c4c4';
    for (let x = 0; x < w; x += 16) {
      const yOff = (x / 16) % 2 === 0 ? 0 : 8;
      for (let y = yOff; y < h; y += 16) {
        ctx.fillRect(x, y, 7, 5);
        bCtx.fillRect(x, y, 7, 5);
      }
    }

    // Machined top & bottom chamfer rings
    ctx.fillStyle = '#05070b';
    ctx.fillRect(0, 12, w, 4);
    ctx.fillRect(0, h - 17, w, 4);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.fillRect(0, 16, w, 2);
    ctx.fillRect(0, h - 13, w, 2);

    bCtx.fillStyle = '#606060';
    bCtx.fillRect(0, 12, w, 5);
    bCtx.fillRect(0, h - 17, w, 5);

    // Deep charcoal/obsidian carved lettering centered at x = w / 2 (facing +Z)
    const drawCarvedText = (
      targetCtx: CanvasRenderingContext2D,
      pass: 'color' | 'bump' | 'roughness'
    ) => {
      targetCtx.save();
      targetCtx.translate(w * 0.5, h * 0.52);
      targetCtx.scale(0.56, 1.0);
      targetCtx.font = '800 150px "Plus Jakarta Sans", system-ui, sans-serif';
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.lineJoin = 'round';

      if (pass === 'color') {
        // Fine gunmetal-slate machined rim highlight so pure obsidian-black letters stay crisp in both light & dark themes
        targetCtx.lineWidth = 10;
        targetCtx.strokeStyle = '#64748b';
        targetCtx.strokeText(label, 0, -1.5);

        targetCtx.lineWidth = 5;
        targetCtx.strokeStyle = '#334155';
        targetCtx.strokeText(label, 0, 0);

        targetCtx.fillStyle = '#030508';
        targetCtx.fillText(label, 0, 0);
      } else if (pass === 'bump') {
        targetCtx.lineWidth = 8;
        targetCtx.strokeStyle = '#ffffff';
        targetCtx.strokeText(label, 0, -1);

        targetCtx.fillStyle = '#141414';
        targetCtx.fillText(label, 0, 0);
      } else {
        targetCtx.lineWidth = 12;
        targetCtx.strokeStyle = '#e5e5e5';
        targetCtx.strokeText(label, 0, 0);
        targetCtx.fillStyle = '#ffffff';
        targetCtx.fillText(label, 0, 0);
      }
      targetCtx.restore();
    };

    drawCarvedText(ctx, 'color');
    drawCarvedText(bCtx, 'bump');
    drawCarvedText(rCtx, 'roughness');
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

function create3DTextTexturePair(
  label: string,
  accentHex: string,
  maxAnisotropy: number
): { frontTex: THREE.CanvasTexture; depthTex: THREE.CanvasTexture } {
  const w = 768;
  const h = 256;
  const fontSize = label.length > 15 ? 74 : label.length > 9 ? 96 : 124;
  const fontSpec = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;

  // Front crisp specular face: bold dark obsidian outline + pure white top-lit fill (zero mist box)
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = w;
  frontCanvas.height = h;
  const fCtx = frontCanvas.getContext('2d');
  if (fCtx) {
    fCtx.clearRect(0, 0, w, h);
    fCtx.font = fontSpec;
    fCtx.textAlign = 'center';
    fCtx.textBaseline = 'middle';
    fCtx.lineJoin = 'round';
    fCtx.lineWidth = 12;
    fCtx.strokeStyle = '#020617';
    fCtx.strokeText(label, w * 0.5, h * 0.5);

    const grad = fCtx.createLinearGradient(0, h * 0.2, 0, h * 0.8);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.65, '#f1f5f9');
    grad.addColorStop(1, '#cbd5e1');
    fCtx.fillStyle = grad;
    fCtx.fillText(label, w * 0.5, h * 0.5);
  }

  // Extruded depth silhouette: solid dark slate/accent metallic body
  const depthCanvas = document.createElement('canvas');
  depthCanvas.width = w;
  depthCanvas.height = h;
  const dCtx = depthCanvas.getContext('2d');
  if (dCtx) {
    dCtx.clearRect(0, 0, w, h);
    dCtx.font = fontSpec;
    dCtx.textAlign = 'center';
    dCtx.textBaseline = 'middle';
    dCtx.lineJoin = 'round';
    dCtx.lineWidth = 13;
    dCtx.strokeStyle = '#020617';
    dCtx.strokeText(label, w * 0.5, h * 0.5);

    dCtx.fillStyle = accentHex;
    dCtx.fillText(label, w * 0.5, h * 0.5);
    dCtx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    dCtx.fillText(label, w * 0.5, h * 0.5);
  }

  const frontTex = new THREE.CanvasTexture(frontCanvas);
  frontTex.colorSpace = THREE.SRGBColorSpace;
  frontTex.anisotropy = maxAnisotropy;

  const depthTex = new THREE.CanvasTexture(depthCanvas);
  depthTex.colorSpace = THREE.SRGBColorSpace;
  depthTex.anisotropy = maxAnisotropy;

  return { frontTex, depthTex };
}

function createAnimeSteamWavesTexture(
  strokeHex: string,
  outlineHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // 3 crisp rising wavy noodle-style steam wisps (minimalist anime vapor lines)
    const offsets = [-46, 0, 46];
    const drawWisps = (color: string, lineWidth: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      offsets.forEach((ox, idx) => {
        const cx = size * 0.5 + ox;
        const flip = idx % 2 === 0 ? 1 : -1;
        const topY = idx === 1 ? 44 : 62;
        const botY = idx === 1 ? 212 : 198;
        const span = botY - topY;

        ctx.beginPath();
        ctx.moveTo(cx, botY);
        ctx.bezierCurveTo(
          cx + 22 * flip,
          botY - span * 0.32,
          cx - 22 * flip,
          botY - span * 0.66,
          cx + 8 * flip,
          topY
        );
        ctx.stroke();
      });
    };

    drawWisps(outlineHex, 14);
    drawWisps(strokeHex, 7.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createAnimeMagnetMarksTexture(
  strokeHex: string,
  outlineHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const c = size * 0.5;

    // Minimalist anime-style 4-prong curved tension glyph (clean crisp 2D lines, subtle scale)
    const drawFourArcs = (color: string, lineWidth: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let q = 0; q < 4; q++) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate((q * Math.PI) / 2 + Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(-42, -56);
        ctx.quadraticCurveTo(-8, -22, 42, -56);
        ctx.stroke();
        ctx.restore();
      }
    };

    drawFourArcs(outlineHex, 15);
    drawFourArcs(strokeHex, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}


function createBeamGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(128, 256);
    for (let y = 0; y < 256; y++) {
      // v=0 is top of cylinder (sky target), v=1 is bottom (lens)
      const v = y / 255;
      const alongBeam = Math.pow(v, 0.72) * (1 - Math.pow(1 - v, 4) * 0.15);
      const fadeTop = Math.min(1, v * 1.45);
      for (let x = 0; x < 128; x++) {
        const idx = (y * 128 + x) * 4;
        const alpha = Math.round(Math.min(255, alongBeam * fadeTop * 215));
        img.data[idx] = 255;
        img.data[idx + 1] = 255;
        img.data[idx + 2] = 255;
        img.data[idx + 3] = alpha;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawSkySignalCanvas(
  canvas: HTMLCanvasElement,
  label: string,
  accentHex: string
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!label) return;

  const cx = w * 0.5;
  const cy = h * 0.5;

  // Soft contrast aura so glowing letters read crisply in both dark and light water
  const beamMist = ctx.createRadialGradient(cx, cy, 24, cx, cy, 480);
  beamMist.addColorStop(0, 'rgba(15, 72, 66, 0.42)');
  beamMist.addColorStop(0.5, `${accentHex}30`);
  beamMist.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beamMist;
  ctx.fillRect(0, 0, w, h);

  const fontSize = label.length > 15 ? 104 : label.length > 9 ? 132 : 168;
  ctx.save();
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft drop shadow anchoring the 2.5D letters in underwater light
  ctx.save();
  ctx.shadowColor = 'rgba(2, 6, 23, 0.92)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = -14;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillText(label, cx, cy);
  ctx.restore();

  // 18-step 2.5D diagonal extrusion block depth
  const depthSteps = 18;
  for (let d = depthSteps; d >= 1; d--) {
    const t = 1 - d / depthSteps;
    const ox = cx - d * 1.35;
    const oy = cy + d * 1.45;
    const shade = Math.round(14 + t * 44);
    ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 22})`;
    ctx.fillText(label, ox, oy);
  }

  // Front lit face catching the upward spotlight cone
  const faceGrad = ctx.createLinearGradient(cx, cy - fontSize * 0.55, cx, cy + fontSize * 0.55);
  faceGrad.addColorStop(0, '#ffffff');
  faceGrad.addColorStop(0.6, '#e2e8f0');
  faceGrad.addColorStop(1, '#cbd5e1');

  ctx.shadowColor = 'rgba(224, 242, 254, 0.72)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = faceGrad;
  ctx.fillText(label, cx, cy);

  // Dark outer edge + crisp white bevel rim for universal contrast
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.strokeText(label, cx, cy);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.strokeText(label, cx, cy);
  ctx.restore();
}

function drawSkyGroupShowcaseCanvas(
  canvas: HTMLCanvasElement,
  heading: string,
  topics: AquariumTopic[],
  accentHex: string,
  alignSide: 'left' | 'right'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.5;

  // Soft teal-tinted underwater mist behind staircase letters so both dark and light water read clearly
  const beamMist = ctx.createRadialGradient(cx, cy, 40, cx, cy, 620);
  beamMist.addColorStop(0, 'rgba(15, 72, 66, 0.46)');
  beamMist.addColorStop(0.6, 'rgba(13, 94, 84, 0.24)');
  beamMist.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beamMist;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.textBaseline = 'middle';

  // Spotlight section heading at top of cone
  ctx.textAlign = 'center';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.shadowColor = 'rgba(2, 6, 23, 0.95)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#93c5fd';
  ctx.fillText(heading.toUpperCase(), cx, 84);

  // Subtle beam underline rule
  ctx.shadowBlur = 0;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 190, 122);
  ctx.lineTo(cx + 190, 122);
  ctx.stroke();

  // Top-to-bottom descending staircase order inside emitted spotlight
  topics.forEach((topic, idx) => {
    const y = 205 + idx * 136;
    const isLeft = alignSide === 'left';
    const x = isLeft ? 210 + idx * 132 : w - 210 - idx * 132;
    ctx.textAlign = isLeft ? 'left' : 'right';

    const fontSize = topic.label.length > 15 ? 70 : 82;
    ctx.font = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;

    // Clean staircase step accent marker beside each rung
    const markerX = isLeft ? x - 34 : x + 34;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(markerX, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(markerX, y, 4, 0, Math.PI * 2);
    ctx.fill();

    // 11-step 2.5D extrusion shadow
    for (let d = 11; d >= 1; d--) {
      const t = 1 - d / 11;
      const shade = Math.round(10 + t * 34);
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 22})`;
      ctx.fillText(topic.label, x - d * 1.15, y + d * 1.25);
    }

    // Crisp luminous front face with dark outline so letters never wash out in light mode
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.strokeText(topic.label, x, y);

    ctx.shadowColor = 'rgba(224, 242, 254, 0.65)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(topic.label, x, y);
    ctx.shadowBlur = 0;
  });

  ctx.restore();
}

function buildAtomFish(
  primaryHex: string,
  coreHex: string,
  accentHex: string,
  sharedSphereGeo: THREE.SphereGeometry,
  sharedOrbitGeo: THREE.TorusGeometry,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): AtomFishRig {
  const root = new THREE.Group();

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    roughness: 0.18,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.15,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: coreHex,
    emissive: coreHex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.2,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.72,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    roughness: 0.2,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#090D16',
    roughness: 0.15,
    metalness: 0.2,
  });
  const orbitMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.85,
    transparent: true,
    opacity: 0.75,
  });

  disposables.materials.push(shellMat, coreMat, accentMat, scleraMat, pupilMat, orbitMat);

  // 1. Primary Atomic Nucleus Cluster (blowfish body formed from clustered atoms)
  const coreAtom = new THREE.Mesh(sharedSphereGeo, coreMat);
  coreAtom.scale.setScalar(0.24);
  root.add(coreAtom);

  const nucleusOffsets: [number, number, number, number, boolean][] = [
    [0.14, 0.07, 0.10, 0.155, false],
    [0.14, -0.08, -0.10, 0.15, true],
    [-0.13, 0.09, -0.09, 0.16, false],
    [-0.14, -0.07, 0.11, 0.15, true],
    [0.02, 0.17, 0.02, 0.145, true],
    [0.01, -0.17, -0.02, 0.145, false],
    [0.24, -0.01, 0.0, 0.135, false], // snout atom
    [-0.22, 0.01, 0.0, 0.14, true],
  ];

  for (const [x, y, z, r, useAccent] of nucleusOffsets) {
    const atom = new THREE.Mesh(sharedSphereGeo, useAccent ? accentMat : shellMat);
    atom.position.set(x, y, z);
    atom.scale.setScalar(r);
    atom.castShadow = true;
    root.add(atom);
  }

  // 2. Blowfish radial spine atoms (puff subtly when swimming fast or startled)
  const spineAtoms: { mesh: THREE.Mesh; basePos: THREE.Vector3 }[] = [];
  const spineDirs: [number, number, number][] = [
    [0.06, 0.27, 0.14],
    [0.06, 0.27, -0.14],
    [-0.08, 0.26, 0.0],
    [0.04, -0.27, 0.13],
    [0.04, -0.27, -0.13],
    [0.16, 0.14, 0.24],
    [0.16, 0.14, -0.24],
  ];
  for (const [x, y, z] of spineDirs) {
    const spine = new THREE.Mesh(sharedSphereGeo, accentMat);
    const basePos = new THREE.Vector3(x, y, z);
    spine.position.copy(basePos);
    spine.scale.setScalar(0.052);
    root.add(spine);
    spineAtoms.push({ mesh: spine, basePos });
  }

  // 3. Expressive Atomic Eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(sharedSphereGeo, scleraMat);
    eye.position.set(0.24, 0.09, side * 0.155);
    eye.scale.setScalar(0.062);
    root.add(eye);

    const pupil = new THREE.Mesh(sharedSphereGeo, pupilMat);
    pupil.position.set(0.28, 0.095, side * 0.18);
    pupil.scale.setScalar(0.032);
    root.add(pupil);
  }

  // 4. Articulated Atomic Tail Fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.30, 0, 0);
  const tailCoords: [number, number, number, number][] = [
    [-0.10, 0.0, 0.0, 0.085],
    [-0.20, 0.10, 0.0, 0.072],
    [-0.20, -0.10, 0.0, 0.072],
    [-0.27, 0.0, 0.0, 0.058],
  ];
  for (const [x, y, z, r] of tailCoords) {
    const tAtom = new THREE.Mesh(sharedSphereGeo, shellMat);
    tAtom.position.set(x, y, z);
    tAtom.scale.setScalar(r);
    tailPivot.add(tAtom);
  }
  root.add(tailPivot);

  // 5. Left & Right Pectoral Atom Fins
  const makeFin = (side: number) => {
    const fin = new THREE.Group();
    fin.position.set(0.04, -0.06, side * 0.24);
    const f1 = new THREE.Mesh(sharedSphereGeo, accentMat);
    f1.position.set(-0.04, -0.02, side * 0.06);
    f1.scale.setScalar(0.062);
    const f2 = new THREE.Mesh(sharedSphereGeo, coreMat);
    f2.position.set(-0.10, -0.05, side * 0.11);
    f2.scale.setScalar(0.048);
    fin.add(f1, f2);
    return fin;
  };
  const leftFin = makeFin(1);
  const rightFin = makeFin(-1);
  root.add(leftFin, rightFin);

  // 6. Dual Tilted Bohr Electron Orbitals + Orbiting Electron Atoms
  const orbitRingA = new THREE.Mesh(sharedOrbitGeo, orbitMat);
  orbitRingA.rotation.set(Math.PI * 0.34, Math.PI * 0.18, 0);
  const electronA = new THREE.Mesh(sharedSphereGeo, coreMat);
  electronA.position.set(0.49, 0, 0);
  electronA.scale.setScalar(0.042);
  orbitRingA.add(electronA);
  root.add(orbitRingA);

  const orbitRingB = new THREE.Mesh(sharedOrbitGeo, orbitMat);
  orbitRingB.rotation.set(-Math.PI * 0.32, -Math.PI * 0.22, Math.PI * 0.45);
  const electronB = new THREE.Mesh(sharedSphereGeo, accentMat);
  electronB.position.set(-0.49, 0, 0);
  electronB.scale.setScalar(0.042);
  orbitRingB.add(electronB);
  root.add(orbitRingB);

  return {
    root,
    tailPivot,
    leftFin,
    rightFin,
    orbitRingA,
    orbitRingB,
    spineAtoms,
    puffAmount: 0,
    baseScale: 1,
    speed: 1,
    phaseOffset: 0,
    yBase: 0,
  };
}

export function AquariumSkillsSection({ isDark }: AquariumSkillsSectionProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const darkRef = useRef(isDark);
  darkRef.current = isDark;
  const syncThemeRef = useRef<((dark: boolean) => void) | null>(null);

  useEffect(() => {
    syncThemeRef.current?.(isDark);
  }, [isDark]);

  const [hoveredTopic, setHoveredTopic] = useState<AquariumTopic | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<AquariumTopic | null>(null);
  const [scattered, setScattered] = useState(false);
  const [towerNormals, setTowerNormals] = useState({ left: true, right: true });
  const [leftJetTriggered, setLeftJetTriggered] = useState(false);
  const [rightJetTriggered, setRightJetTriggered] = useState(false);

  const hoveredIdRef = useRef<string | null>(null);
  const hoveredTopicRef = useRef<AquariumTopic | null>(null);
  const apiRef = useRef<{
    triggerJet: (side: 'left' | 'right') => void;
    launchTopic: (topicId: string) => void;
    scatterAll: () => void;
    collectAll: () => void;
    recallTower: (side: 'left' | 'right') => void;
  } | null>(null);

  const handleHover = useCallback((topic: AquariumTopic | null) => {
    hoveredIdRef.current = topic ? topic.id : null;
    hoveredTopicRef.current = topic;
    setHoveredTopic(topic);
  }, []);

  const handleJetClick = useCallback((side: 'left' | 'right') => {
    if (side === 'left') {
      setLeftJetTriggered(true);
      setTowerNormals((prev) => ({ ...prev, left: false }));
    } else {
      setRightJetTriggered(true);
      setTowerNormals((prev) => ({ ...prev, right: false }));
    }
    apiRef.current?.triggerJet(side);
  }, []);

  const handleTopicClick = useCallback((topic: AquariumTopic) => {
    setSelectedTopic(topic);
    apiRef.current?.launchTopic(topic.id);
  }, []);

  // When rings are back in position on a tower, immediately reset its jet-triggered state
  useEffect(() => {
    if (towerNormals.left) setLeftJetTriggered(false);
  }, [towerNormals.left]);

  useEffect(() => {
    if (towerNormals.right) setRightJetTriggered(false);
  }, [towerNormals.right]);

  // Sub-recall buttons ONLY activate when their respective jet was pressed AND their rings are not in position
  const showLeftSubRecall = leftJetTriggered && !towerNormals.left;
  const showRightSubRecall = rightJetTriggered && !towerNormals.right;

  const allRingsNormal = towerNormals.left && towerNormals.right && !scattered;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const darkBg = new THREE.Color('#1a0709');
    const lightBg = new THREE.Color('#2f7d6f');
    const darkSeabed = new THREE.Color('#5e1414');
    const lightSeabed = new THREE.Color('#14584c');
    const darkPebbleTint = new THREE.Color('#8c3b36');
    const lightPebbleTint = new THREE.Color('#3da392');
    const darkHemiSky = new THREE.Color('#f87171');
    const lightHemiSky = new THREE.Color('#5eead4');
    const darkHemiGround = new THREE.Color('#240808');
    const lightHemiGround = new THREE.Color('#0c3b33');

    scene.background = (darkRef.current ? darkBg : lightBg).clone();
    scene.fog = new THREE.FogExp2(darkRef.current ? 0x1a0709 : 0x2f7d6f, 0.052);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 0.85, window.innerWidth < 640 ? 11.5 : 8.6);
    camera.lookAt(0, -0.2, 0);

    // Lighting rig: volcanic red (dark) / teal green (light) aquatic contrast
    const hemiLight = new THREE.HemisphereLight(
      darkRef.current ? darkHemiSky : lightHemiSky,
      darkRef.current ? darkHemiGround : lightHemiGround,
      darkRef.current ? 0.9 : 1.15
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e6', 2.0);
    keyLight.position.set(3.5, 6.5, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -5.5;
      keyLight.shadow.camera.right = 5.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const leftGlow = new THREE.PointLight('#38bdf8', 2.2, 10);
    leftGlow.position.set(-2.35, 1.9, 1.6);
    scene.add(leftGlow);

    const rightGlow = new THREE.PointLight('#a78bfa', 2.2, 10);
    rightGlow.position.set(2.35, 1.9, 1.6);
    scene.add(rightGlow);

    const disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
      geometries: [],
      materials: [],
    };

    const SEABED_Y = -2.05;
    const LEFT_TOWER_X = -2.25;
    const RIGHT_TOWER_X = 2.25;

    // 1. Caustic Aquarium Seabed & Subtle Glass Walls
    const causticTex = createCausticTexture();
    causticTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const seabedGeo = new THREE.BoxGeometry(11.5, 0.5, 5.8);
    const seabedMat = new THREE.MeshStandardMaterial({
      map: causticTex,
      color: (darkRef.current ? darkSeabed : lightSeabed).clone(),
      roughness: 0.85,
      metalness: 0.05,
    });
    const seabedMesh = new THREE.Mesh(seabedGeo, seabedMat);
    seabedMesh.position.set(0, SEABED_Y - 0.25, 0);
    seabedMesh.receiveShadow = true;
    scene.add(seabedMesh);
    disposables.geometries.push(seabedGeo);
    disposables.materials.push(seabedMat);

    // Seabed pebbles (InstancedMesh)
    const pebbleGeo = new THREE.DodecahedronGeometry(0.14, 1);
    const pebbleMat = new THREE.MeshStandardMaterial({
      color: (darkRef.current ? darkPebbleTint : lightPebbleTint).clone(),
      roughness: 0.78,
      metalness: 0.08,
    });
    const pebbleCount = 34;
    const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
    pebbles.receiveShadow = true;
    const pebblePalette = [new THREE.Color('#94a3b8'), new THREE.Color('#cbd5e1'), new THREE.Color('#64748b')];
    for (let i = 0; i < pebbleCount; i++) {
      let px = ((Math.sin(i * 19.3) * 0.5 + 0.5) - 0.5) * 8.6;
      let pz = ((Math.cos(i * 31.7) * 0.5 + 0.5) - 0.5) * 3.4;
      // Push any pebble overlapping the tower bases outward
      if (
        Math.hypot(px - LEFT_TOWER_X, pz) < 1.05 ||
        Math.hypot(px - RIGHT_TOWER_X, pz) < 1.05
      ) {
        pz = pz >= 0 ? 1.45 : -1.35;
        px *= 0.85;
      }
      const s = 0.7 + ((i * 17) % 10) * 0.07;
      _dummy.position.set(px, SEABED_Y + 0.03 * s, pz);
      _dummy.rotation.set(i * 0.5, i * 1.1, i * 0.3);
      _dummy.scale.set(s * 1.2, s * 0.65, s);
      _dummy.updateMatrix();
      pebbles.setMatrixAt(i, _dummy.matrix);
      pebbles.setColorAt(i, pebblePalette[i % pebblePalette.length]);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
    pebbles.computeBoundingSphere();
    scene.add(pebbles);
    disposables.geometries.push(pebbleGeo);
    disposables.materials.push(pebbleMat);

    // 2. Left & Right Ring-Toss Towers with Engraved Metallic Bases (SKILLS / INTERESTS milled directly into metal)
    const baseWallGeo = new THREE.CylinderGeometry(0.75, 0.92, 0.34, 64, 1, true, Math.PI, Math.PI * 2);
    const baseTopGeo = new THREE.CircleGeometry(0.75, 48);
    const baseBottomGeo = new THREE.CircleGeometry(0.92, 48);
    const collarGeo = new THREE.TorusGeometry(0.76, 0.062, 14, 40);
    const rodGeo = new THREE.CylinderGeometry(0.095, 0.13, 2.95, 24);
    const finialGeo = new THREE.SphereGeometry(0.16, 20, 20);
    disposables.geometries.push(baseWallGeo, baseTopGeo, baseBottomGeo, collarGeo, rodGeo, finialGeo);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const extraTextures: THREE.Texture[] = [];

    const magnetMarkGeo = new THREE.PlaneGeometry(0.38, 0.38);
    const steamMarkGeo = new THREE.PlaneGeometry(0.36, 0.44);
    disposables.geometries.push(magnetMarkGeo, steamMarkGeo);

    interface TowerMarkInstance {
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      baseScale: number;
      baseY: number;
      phaseOffset: number;
    }

    interface TowerMagnetRig {
      baseAccentColor: THREE.Color;
      plinthWallMat: THREE.MeshStandardMaterial;
      nozzleMat: THREE.MeshStandardMaterial;
      rodMat: THREE.MeshPhysicalMaterial;
      finialMat: THREE.MeshStandardMaterial;
      steamMarks: TowerMarkInstance[];
      angerMarks: TowerMarkInstance[];
    }

    const towerMagnetRigs: TowerMagnetRig[] = [];
    const _overloadRed = new THREE.Color('#EF4444');

    const buildTower = (xPos: number, accentHex: string, baseLabel: 'SKILLS' | 'INTERESTS') => {
      const tower = new THREE.Group();
      tower.position.set(xPos, SEABED_Y, 0);

      const {
        map: engravedColorMap,
        bumpMap: engravedBumpMap,
        roughnessMap: engravedRoughnessMap,
      } = createEngravedBaseMaps(baseLabel, maxAniso);
      extraTextures.push(
        engravedColorMap,
        engravedBumpMap,
        engravedRoughnessMap
      );

      // Forged charcoal-obsidian wall with zero bright emissive washout in both light & dark themes
      const plinthWallMat = new THREE.MeshStandardMaterial({
        map: engravedColorMap,
        bumpMap: engravedBumpMap,
        bumpScale: 0.06,
        roughnessMap: engravedRoughnessMap,
        roughness: 0.68,
        metalness: 0.28,
        envMapIntensity: 0.16,
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0,
      });
      const plinthCapMat = new THREE.MeshStandardMaterial({
        color: '#131720',
        roughness: 0.64,
        metalness: 0.28,
        envMapIntensity: 0.18,
      });
      const nozzleMat = new THREE.MeshStandardMaterial({
        color: '#1e2430',
        roughness: 0.42,
        metalness: 0.62,
        envMapIntensity: 0.32,
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0,
      });
      const rodMat = new THREE.MeshPhysicalMaterial({
        color: '#cbd5e1',
        roughness: 0.18,
        metalness: 0.86,
        clearcoat: 0.6,
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0,
      });
      const finialMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.55,
        roughness: 0.16,
        metalness: 0.3,
      });
      disposables.materials.push(plinthWallMat, plinthCapMat, nozzleMat, rodMat, finialMat);

      const plinthWall = new THREE.Mesh(baseWallGeo, plinthWallMat);
      plinthWall.position.y = 0.17;
      plinthWall.castShadow = true;
      plinthWall.receiveShadow = true;

      const plinthTop = new THREE.Mesh(baseTopGeo, plinthCapMat);
      plinthTop.rotation.x = -Math.PI / 2;
      plinthTop.position.y = 0.34;
      plinthTop.receiveShadow = true;

      const plinthBottom = new THREE.Mesh(baseBottomGeo, plinthCapMat);
      plinthBottom.rotation.x = Math.PI / 2;
      plinthBottom.position.y = 0.002;

      const nozzle = new THREE.Mesh(collarGeo, nozzleMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.y = 0.31;

      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.y = 1.71;
      rod.castShadow = true;

      const finial = new THREE.Mesh(finialGeo, finialMat);
      finial.position.y = 3.25;

      tower.add(plinthWall, plinthTop, plinthBottom, nozzle, rod, finial);

      // Stage 2 (Blue / Purple): 3 minimal rising anime "noodle" steam waves along metallic rims
      const steamTex = createAnimeSteamWavesTexture(
        xPos < 0 ? '#7dd3fc' : '#c4b5fd',
        xPos < 0 ? '#082f49' : '#1e1b4b',
        maxAniso
      );
      // Stage 3 (Red Overload): 3 crisp red anime tension/anger marks around the metallic rims
      const angerTex = createAnimeMagnetMarksTexture('#fca5a5', '#7f1d1d', maxAniso);
      extraTextures.push(steamTex, angerTex);

      const markPositions: [number, number, number, number][] = [
        [-0.78, 0.39, 0.28, 0.92],
        [0.78, 0.39, 0.28, 0.92],
        [xPos < 0 ? 0.34 : -0.34, 0.56, 0.34, 0.78],
      ];

      const steamMarks: TowerMarkInstance[] = markPositions.map(([mx, my, mz, baseScale], idx) => {
        const mat = new THREE.MeshBasicMaterial({
          map: steamTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: false,
        });
        disposables.materials.push(mat);

        const mesh = new THREE.Mesh(steamMarkGeo, mat);
        mesh.position.set(mx, my, mz);
        mesh.scale.setScalar(baseScale);
        mesh.renderOrder = 24;
        mesh.visible = false;
        tower.add(mesh);

        return { mesh, mat, baseScale, baseY: my, phaseOffset: idx * 0.33 + (xPos < 0 ? 0 : 0.17) };
      });

      const angerMarks: TowerMarkInstance[] = markPositions.map(([mx, my, mz, baseScale], idx) => {
        const mat = new THREE.MeshBasicMaterial({
          map: angerTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: false,
        });
        disposables.materials.push(mat);

        const mesh = new THREE.Mesh(magnetMarkGeo, mat);
        mesh.position.set(mx, my, mz);
        mesh.scale.setScalar(baseScale);
        mesh.renderOrder = 24;
        mesh.visible = false;
        tower.add(mesh);

        return { mesh, mat, baseScale, baseY: my, phaseOffset: idx * 1.4 + (xPos < 0 ? 0 : 0.7) };
      });

      towerMagnetRigs.push({
        baseAccentColor: new THREE.Color(accentHex),
        plinthWallMat,
        nozzleMat,
        rodMat,
        finialMat,
        steamMarks,
        angerMarks,
      });
      scene.add(tower);
      return { tower };
    };

    buildTower(LEFT_TOWER_X, '#3B82F6', 'SKILLS');
    buildTower(RIGHT_TOWER_X, '#8B5CF6', 'INTERESTS');

    // 2B. Dual Underwater Crossing Searchlights Between the Poles + Bat-Signal Sky Projections
    const beamGradTex = createBeamGradientTexture();
    extraTextures.push(beamGradTex);

    const projBaseGeo = new THREE.CylinderGeometry(0.18, 0.23, 0.14, 20);
    const projHousingGeo = new THREE.CylinderGeometry(0.13, 0.11, 0.32, 20);
    projHousingGeo.rotateX(Math.PI / 2); // align barrel along +Z for lookAt
    const projLensGeo = new THREE.CircleGeometry(0.11, 20);
    const skyPlaneGeo = new THREE.PlaneGeometry(3.6, 2.35);
    disposables.geometries.push(projBaseGeo, projHousingGeo, projLensGeo, skyPlaneGeo);

    interface SkyProjectorRig {
      lensMat: THREE.MeshBasicMaterial;
      beamMesh: THREE.Mesh;
      beamMat: THREE.MeshBasicMaterial;
      spotLight: THREE.SpotLight;
      skyMesh: THREE.Mesh;
      skyMat: THREE.MeshBasicMaterial;
      skyCanvas: HTMLCanvasElement;
      skyTex: THREE.CanvasTexture;
      lastKey: string;
      intensity: number;
      activeHex: string;
      defaultHex: string;
    }

    const createSkyProjector = (
      originPos: THREE.Vector3,
      skyPos: THREE.Vector3,
      defaultHex: string
    ): SkyProjectorRig => {
      const mountMat = new THREE.MeshStandardMaterial({
        color: '#222834',
        roughness: 0.45,
        metalness: 0.65,
      });
      const lensMat = new THREE.MeshBasicMaterial({
        color: defaultHex,
      });
      disposables.materials.push(mountMat, lensMat);

      const baseMesh = new THREE.Mesh(projBaseGeo, mountMat);
      baseMesh.position.set(originPos.x, SEABED_Y + 0.07, originPos.z);
      scene.add(baseMesh);

      const headGroup = new THREE.Group();
      headGroup.position.set(originPos.x, SEABED_Y + 0.22, originPos.z);
      headGroup.lookAt(skyPos);

      const barrel = new THREE.Mesh(projHousingGeo, mountMat);
      const lens = new THREE.Mesh(projLensGeo, lensMat);
      lens.position.z = 0.165;
      headGroup.add(barrel, lens);
      scene.add(headGroup);

      // Wide volumetric searchlight cone stretching from projector lens to upper opposite aquarium sky
      const lensWorld = new THREE.Vector3(0, 0, 0.17).applyMatrix4(headGroup.matrixWorld);
      headGroup.updateMatrixWorld(true);
      lensWorld.set(0, 0, 0.17).applyMatrix4(headGroup.matrixWorld);
      const dist = lensWorld.distanceTo(skyPos);

      const beamGeo = new THREE.CylinderGeometry(1.42, 0.12, dist, 28, 1, true);
      disposables.geometries.push(beamGeo);
      const beamMat = new THREE.MeshBasicMaterial({
        map: beamGradTex,
        color: defaultHex,
        transparent: true,
        opacity: 0.055,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposables.materials.push(beamMat);

      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.copy(lensWorld).lerp(skyPos, 0.5);
      beamMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        skyPos.clone().sub(lensWorld).normalize()
      );
      scene.add(beamMesh);

      // Real directional SpotLight adding underwater illumination along the extended cone
      const spotLight = new THREE.SpotLight(defaultHex, 0.35, 14, 0.52, 0.72, 1.1);
      spotLight.position.copy(lensWorld);
      spotLight.target.position.copy(skyPos);
      scene.add(spotLight, spotLight.target);

      // Sky staircase / signal canvas texture (depthTest: false guarantees zero obstruction by rings or fish)
      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 1400;
      skyCanvas.height = 900;
      const skyTex = new THREE.CanvasTexture(skyCanvas);
      skyTex.colorSpace = THREE.SRGBColorSpace;
      skyTex.anisotropy = maxAniso;
      extraTextures.push(skyTex);

      const skyMat = new THREE.MeshBasicMaterial({
        map: skyTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
      });
      disposables.materials.push(skyMat);

      const skyMesh = new THREE.Mesh(skyPlaneGeo, skyMat);
      skyMesh.position.copy(skyPos);
      skyMesh.lookAt(camera.position);
      skyMesh.renderOrder = 30;
      scene.add(skyMesh);

      return {
        lensMat,
        beamMesh,
        beamMat,
        spotLight,
        skyMesh,
        skyMat,
        skyCanvas,
        skyTex,
        lastKey: '',
        intensity: 0,
        activeHex: defaultHex,
        defaultHex,
      };
    };

    // Crossing projectors spaced wider on the floor so their beams intersect high in mid-water instead of clashing right above the seabed.
    const LEFT_SKY_POS = new THREE.Vector3(-1.05, 1.20, 0.26);
    const RIGHT_SKY_POS = new THREE.Vector3(1.05, 1.20, 0.26);
    const skillsProjector = createSkyProjector(
      new THREE.Vector3(0.88, SEABED_Y, 0.44),
      LEFT_SKY_POS,
      '#2563EB'
    );
    const interestsProjector = createSkyProjector(
      new THREE.Vector3(-0.88, SEABED_Y, 0.44),
      RIGHT_SKY_POS,
      '#6D28D9'
    );

    // 2c. Tangled Underwater Pressurized Conduit Cables Sprawled Across the Entire Seabed
    // Harry Potter wand spell color palette (cycles to a different spell color on every jet press)
    const WAND_SPELL_HEXES = [
      '#22c55e', // Avada Kedavra (emerald curse green)
      '#ef4444', // Expelliarmus (scarlet red disarming beam)
      '#38bdf8', // Stupefy (electric sapphire blue stunner)
      '#f59e0b', // Lumos Solem (radiant solar gold)
      '#a855f7', // Amethyst mystic purple spell
      '#f97316', // Incendio (fiery flame orange)
      '#06b6d4', // Glacius (frost crystal cyan)
      '#ec4899', // Reducto (concussive magenta spark)
      '#f43f5e', // Sectumsempra (deep crimson blade)
      '#f8fafc', // Expecto Patronum (pure silver-white corporeal glow)
    ];

    let leftWandIndex = 0;
    let rightWandIndex = 0;
    let nextPulseGlobalId = 1;

    const MAX_WIRE_PULSES = 6;

    interface WirePulse {
      id: number;
      progress: number;
      color: THREE.Color;
      fired: boolean;
      orbMesh: THREE.Mesh;
    }

    interface FloorWireRig {
      side: 'left' | 'right';
      curve: THREE.CatmullRomCurve3;
      mat: THREE.ShaderMaterial;
      orbPool: THREE.Mesh[];
      pulses: WirePulse[];
      pulseProgressArray: Float32Array;
      pulseColorsArray: Float32Array;
      addPulse: (hex: string) => void;
    }

    // Forward declaration of jet trigger so pulses can invoke it on arrival
    let fireTowerJetNow: (side: 'left' | 'right') => void = () => {};

    const leftWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.05, SEABED_Y + 0.045, 2.32),
      new THREE.Vector3(-2.30, SEABED_Y + 0.045, 1.72),
      new THREE.Vector3(-0.75, SEABED_Y + 0.045, 1.56),
      new THREE.Vector3(1.15, SEABED_Y + 0.045, 1.18),
      new THREE.Vector3(2.85, SEABED_Y + 0.045, 1.55),
      new THREE.Vector3(3.25, SEABED_Y + 0.045, 0.65),
      new THREE.Vector3(1.55, SEABED_Y + 0.045, -0.55),
      new THREE.Vector3(0.05, SEABED_Y + 0.045, 0.22),
      new THREE.Vector3(-1.35, SEABED_Y + 0.045, -0.78),
      new THREE.Vector3(-3.35, SEABED_Y + 0.045, -0.45),
      new THREE.Vector3(-3.18, SEABED_Y + 0.055, 0.68),
      new THREE.Vector3(LEFT_TOWER_X - 0.62, SEABED_Y + 0.12, 0.48),
      new THREE.Vector3(LEFT_TOWER_X - 0.12, SEABED_Y + 0.26, 0.10),
    ]);

    const rightWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.05, SEABED_Y + 0.045, 2.32),
      new THREE.Vector3(2.20, SEABED_Y + 0.09, 1.82),
      new THREE.Vector3(0.55, SEABED_Y + 0.092, 1.32),
      new THREE.Vector3(-1.25, SEABED_Y + 0.092, 1.15),
      new THREE.Vector3(-2.88, SEABED_Y + 0.045, 1.48),
      new THREE.Vector3(-3.20, SEABED_Y + 0.045, 0.25),
      new THREE.Vector3(-1.55, SEABED_Y + 0.092, -0.35),
      new THREE.Vector3(-0.08, SEABED_Y + 0.092, 0.55),
      new THREE.Vector3(1.25, SEABED_Y + 0.092, -0.68),
      new THREE.Vector3(3.38, SEABED_Y + 0.045, -0.38),
      new THREE.Vector3(3.15, SEABED_Y + 0.055, 0.72),
      new THREE.Vector3(RIGHT_TOWER_X + 0.62, SEABED_Y + 0.12, 0.48),
      new THREE.Vector3(RIGHT_TOWER_X + 0.12, SEABED_Y + 0.26, 0.10),
    ]);

    const wireOrbGeo = new THREE.SphereGeometry(0.085, 14, 14);
    disposables.geometries.push(wireOrbGeo);

    const floorWires: FloorWireRig[] = (
      [
        { side: 'left' as const, curve: leftWireCurve, hex: '#38bdf8' },
        { side: 'right' as const, curve: rightWireCurve, hex: '#a78bfa' },
      ] as const
    ).map(({ side, curve, hex }) => {
      const tubeGeo = new THREE.TubeGeometry(curve, 240, 0.042, 10, false);
      disposables.geometries.push(tubeGeo);

      const pulseProgressArray = new Float32Array(MAX_WIRE_PULSES);
      pulseProgressArray.fill(-1.0);
      const pulseColorsArray = new Float32Array(MAX_WIRE_PULSES * 3);

      const wireMat = new THREE.ShaderMaterial({
        uniforms: {
          uPulseCount: { value: 0 },
          uPulseProgress: { value: pulseProgressArray },
          uPulseColors: { value: pulseColorsArray },
          uTime: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalDir;
          void main() {
            vUv = uv;
            vNormalDir = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          #define MAX_WIRE_PULSES 6
          uniform int uPulseCount;
          uniform float uPulseProgress[MAX_WIRE_PULSES];
          uniform vec3 uPulseColors[MAX_WIRE_PULSES];
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vNormalDir;

          void main() {
            // Submersible insulated rubber jacket + subtle ribbed texture
            float rib = sin(vUv.x * 280.0) * 0.022;
            float topRim = max(0.0, vNormalDir.y) * 0.14 + max(0.0, vNormalDir.z) * 0.08;
            vec3 baseColor = vec3(0.09, 0.13, 0.19) + vec3(topRim + rib);

            // Accumulate multiple wand spell waves racing through the wire
            vec3 spellAccum = vec3(0.0);
            for (int i = 0; i < MAX_WIRE_PULSES; i++) {
              if (i >= uPulseCount) break;
              float p = uPulseProgress[i];
              float dist = vUv.x - p;
              float headGlow = exp(-dist * dist * 560.0);
              float behind = clamp(p - vUv.x, 0.0, 1.0);
              float inWake = step(vUv.x, p) * exp(-behind * 5.2);
              float streamRipple = 0.74 + 0.26 * sin((vUv.x - uTime * 4.2) * 58.0);

              float energy = headGlow * 1.55 + inWake * 0.72 * streamRipple;
              vec3 pCol = mix(uPulseColors[i], vec3(0.96, 0.99, 1.0), clamp(headGlow * 0.82, 0.0, 0.85));
              spellAccum += pCol * energy;
            }

            gl_FragColor = vec4(baseColor + spellAccum, 1.0);
          }
        `,
      });
      disposables.materials.push(wireMat);

      const tubeMesh = new THREE.Mesh(tubeGeo, wireMat);
      tubeMesh.castShadow = true;
      tubeMesh.receiveShadow = true;
      scene.add(tubeMesh);

      const orbPool: THREE.Mesh[] = [];
      for (let i = 0; i < MAX_WIRE_PULSES; i++) {
        const orbMat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.95,
        });
        disposables.materials.push(orbMat);

        const orbMesh = new THREE.Mesh(wireOrbGeo, orbMat);
        orbMesh.visible = false;
        orbMesh.renderOrder = 6;
        scene.add(orbMesh);
        orbPool.push(orbMesh);
      }

      const pulses: WirePulse[] = [];

      const addPulse = (colorHex: string) => {
        const activeOrbs = new Set(pulses.map((p) => p.orbMesh));
        let availableOrb = orbPool.find((o) => !activeOrbs.has(o));
        if (!availableOrb) {
          const oldest = pulses.shift();
          if (oldest) {
            if (!oldest.fired) {
              fireTowerJetNow(side);
            }
            availableOrb = oldest.orbMesh;
          }
        }
        if (!availableOrb) return;

        const pulseColor = new THREE.Color(colorHex);
        (availableOrb.material as THREE.MeshBasicMaterial).color.copy(pulseColor);
        availableOrb.visible = true;
        curve.getPointAt(0, _vecA);
        availableOrb.position.copy(_vecA);

        pulses.push({
          id: nextPulseGlobalId++,
          progress: 0,
          color: pulseColor,
          fired: false,
          orbMesh: availableOrb,
        });
      };

      return {
        side,
        curve,
        mat: wireMat,
        orbPool,
        pulses,
        pulseProgressArray,
        pulseColorsArray,
        addPulse,
      };
    });

    // 3. 10 Interactive Topic Rings (5 Skills on Left Tower, 5 Interests on Right Tower)
    const ringSims: RingSim[] = [];
    const clickableMeshes: THREE.Object3D[] = [];
    const hitGeo = new THREE.TorusGeometry(0.56, 0.2, 8, 18);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.geometries.push(hitGeo);
    disposables.materials.push(hitMat);

    const floatingLabelGeo = new THREE.PlaneGeometry(1.86, 0.62);
    disposables.geometries.push(floatingLabelGeo);

    // 10 clean, non-overlapping staggered sanctuary zones across the aquarium (5 Skills + 5 Interests)
    const scatterZones: THREE.Vector3[] = [
      new THREE.Vector3(-3.05, 1.24, -0.20),
      new THREE.Vector3(-1.52, 1.32, 0.24),
      new THREE.Vector3(0.0, 1.26, -0.18),
      new THREE.Vector3(1.52, 1.30, 0.24),
      new THREE.Vector3(3.05, 1.22, -0.20),
      new THREE.Vector3(-2.60, -0.26, 0.28),
      new THREE.Vector3(-1.28, -0.18, -0.22),
      new THREE.Vector3(0.0, -0.28, 0.26),
      new THREE.Vector3(1.28, -0.18, -0.22),
      new THREE.Vector3(2.60, -0.24, 0.28),
    ];

    const buildRingGroup = (
      topic: AquariumTopic,
      slotIndex: number,
      globalIdx: number,
      towerX: number
    ) => {
      const majorR = 0.58 - slotIndex * 0.032;
      const tubeR = 0.125;
      const mainGeo = new THREE.TorusGeometry(majorR, tubeR, 20, 44);
      const coreGeo = new THREE.TorusGeometry(majorR - 0.02, 0.04, 10, 36);
      disposables.geometries.push(mainGeo, coreGeo);

      const mainMat = new THREE.MeshPhysicalMaterial({
        color: topic.colorHex,
        emissive: topic.colorHex,
        emissiveIntensity: 0.08,
        roughness: 0.2,
        metalness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
        transparent: true,
        opacity: isSoftwareGl ? 0.92 : 0.96,
      });

      const coreMat = new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        emissive: topic.colorHex,
        emissiveIntensity: 0.14,
        roughness: 0.28,
        metalness: 0.85,
      });
      disposables.materials.push(mainMat, coreMat);

      const group = new THREE.Group();
      const mainMesh = new THREE.Mesh(mainGeo, mainMat);
      mainMesh.rotation.x = Math.PI / 2;
      mainMesh.castShadow = true;
      mainMesh.receiveShadow = true;

      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.rotation.x = Math.PI / 2;

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.rotation.x = Math.PI / 2;
      hitMesh.userData.topicId = topic.id;
      hitMesh.layers.set(1);

      group.add(mainMesh, coreMesh, hitMesh);
      clickableMeshes.push(hitMesh);

      const stackY = SEABED_Y + 0.48 + slotIndex * 0.30;
      const pos = new THREE.Vector3(towerX, stackY, 0);
      group.position.copy(pos);
      scene.add(group);

      // True multi-slice 3D extruded floating text assembly (crisp & readable even in bubbles)
      const { frontTex, depthTex } = create3DTextTexturePair(
        topic.label,
        topic.colorHex,
        maxAniso
      );
      extraTextures.push(frontTex, depthTex);

      const labelDepthMat = new THREE.MeshBasicMaterial({
        map: depthTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const labelFrontMat = new THREE.MeshBasicMaterial({
        map: frontTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposables.materials.push(labelDepthMat, labelFrontMat);

      const labelGroup = new THREE.Group();
      const depthSliceCount = 5;
      for (let d = depthSliceCount; d >= 1; d--) {
        const slice = new THREE.Mesh(floatingLabelGeo, labelDepthMat);
        slice.position.z = -d * 0.022;
        slice.renderOrder = 14 + (depthSliceCount - d);
        labelGroup.add(slice);
      }
      const frontFace = new THREE.Mesh(floatingLabelGeo, labelFrontMat);
      frontFace.position.z = 0;
      frontFace.renderOrder = 20;
      labelGroup.add(frontFace);

      labelGroup.visible = false;
      labelGroup.position.copy(pos);
      scene.add(labelGroup);

      ringSims.push({
        topic,
        slotIndex,
        towerX,
        group,
        hitMesh,
        mainMat,
        coreMat,
        labelGroup,
        labelFrontMat,
        labelDepthMat,
        labelPos: pos.clone(),
        scatterAnchor: scatterZones[globalIdx % scatterZones.length].clone(),
        mode: 'stacked',
        hasClearedTower: false,
        spotlightDelay: 0,
        waitingForRingId: null,
        pos,
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(0, slotIndex * 0.5, 0),
        rotVel: new THREE.Vector3(),
        phase: slotIndex * 1.15 + (towerX < 0 ? 0 : 2.1),
        wanderSeed: globalIdx * 1.73,
        recollectDelay: 0,
        recallWait: 0,
        launchWait: 0,
        flipRemaining: 0,
        waveHit: false,
        collisionPulse: 0,
      });
    };

    SKILLS_TOPICS.forEach((topic, idx) => buildRingGroup(topic, idx, idx, LEFT_TOWER_X));
    INTEREST_TOPICS.forEach((topic, idx) =>
      buildRingGroup(topic, idx, SKILLS_TOPICS.length + idx, RIGHT_TOWER_X)
    );

    // Full-Aquarium Propagating Water Wave & Ripple Plane (replaces halo shockwave)
    const WAVE_ORIGIN_X = 0.0;
    const WAVE_ORIGIN_Y = -0.85;
    const wavePlaneGeo = new THREE.PlaneGeometry(15.2, 8.8, 1, 1);
    const waveMat = new THREE.ShaderMaterial({
      uniforms: {
        uWaveRadius: { value: 0 },
        uWaveStrength: { value: 0 },
        uTime: { value: 0 },
        uOrigin: { value: new THREE.Vector2(WAVE_ORIGIN_X, WAVE_ORIGIN_Y) },
      },
      vertexShader: `
        varying vec2 vWorldXY;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldXY = worldPos.xy;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uWaveRadius;
        uniform float uWaveStrength;
        uniform float uTime;
        uniform vec2 uOrigin;
        varying vec2 vWorldXY;

        void main() {
          if (uWaveStrength <= 0.002) discard;

          vec2 rel = vWorldXY - uOrigin;
          float angle = atan(rel.y, rel.x);
          float organicWarp = sin(angle * 5.0 + uTime * 3.4) * 0.12 + cos(angle * 9.0 - uTime * 2.6) * 0.06;
          float dist = length(rel) + organicWarp;

          float behind = uWaveRadius - dist;
          if (behind < -0.35 || behind > 3.85) discard;

          // Leading crest envelope + trailing multi-wave wake across full aquarium
          float leadRamp = smoothstep(-0.35, 0.22, behind);
          float wakeDecay = exp(-max(0.0, behind) * 0.85);
          float envelope = leadRamp * wakeDecay;

          float primaryCrest = pow(max(0.0, sin(behind * 5.0)), 2.0);
          float secondaryRipple = pow(max(0.0, sin(behind * 11.2 + 1.0)), 2.8) * 0.45;
          float causticShimmer = 0.82 + 0.18 * sin(vWorldXY.x * 4.5 + vWorldXY.y * 3.5 - uTime * 4.0);

          float intensity = envelope * (primaryCrest * 0.42 + secondaryRipple * 0.22) * causticShimmer * uWaveStrength;
          vec3 waterColor = mix(vec3(0.18, 0.68, 0.96), vec3(0.86, 0.96, 1.0), primaryCrest);

          gl_FragColor = vec4(waterColor * intensity, intensity);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const waveMesh = new THREE.Mesh(wavePlaneGeo, waveMat);
    waveMesh.position.set(0, -0.1, 0.55);
    waveMesh.renderOrder = 3;
    waveMesh.visible = false;
    scene.add(waveMesh);
    disposables.geometries.push(wavePlaneGeo);
    disposables.materials.push(waveMat);

    // 4. Two Atomic Blowfish ("bliff fishes crafted from atoms") in deep obsidian/slate tones
    const sharedAtomSphere = new THREE.SphereGeometry(1, 18, 18);
    const sharedOrbitTorus = new THREE.TorusGeometry(0.49, 0.015, 10, 44);
    disposables.geometries.push(sharedAtomSphere, sharedOrbitTorus);

    const fishCyan = buildAtomFish('#1E293B', '#92400E', '#1D4ED8', sharedAtomSphere, sharedOrbitTorus, disposables);
    fishCyan.baseScale = 0.88;
    fishCyan.speed = 0.58;
    fishCyan.phaseOffset = 0.2;
    fishCyan.yBase = 0.95;
    fishCyan.root.scale.setScalar(fishCyan.baseScale);
    scene.add(fishCyan.root);

    const fishCoral = buildAtomFish('#3B0764', '#3730A3', '#0F766E', sharedAtomSphere, sharedOrbitTorus, disposables);
    fishCoral.baseScale = 0.78;
    fishCoral.speed = 0.46;
    fishCoral.phaseOffset = Math.PI * 1.1;
    fishCoral.yBase = -0.35;
    fishCoral.root.scale.setScalar(fishCoral.baseScale);
    scene.add(fishCoral.root);

    const fishes = [fishCyan, fishCoral];

    // 5. Fine Rising Aquarium Micro-Bubbles (InstancedMesh, kept behind floating 3D text)
    const bubbleCount = 85;
    const bubbleGeo = new THREE.SphereGeometry(1, 10, 10);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
    });
    const bubblesMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
    bubblesMesh.frustumCulled = false;
    bubblesMesh.renderOrder = 2;
    scene.add(bubblesMesh);
    disposables.geometries.push(bubbleGeo);
    disposables.materials.push(bubbleMat);

    const bubbles: BubbleParticle[] = [];
    for (let i = 0; i < bubbleCount; i++) {
      const mod = i % 5;
      const nozzleSide: BubbleParticle['nozzleSide'] =
        mod < 2 ? 'left' : mod < 4 ? 'right' : 'ambient';
      const baseX =
        nozzleSide === 'left'
          ? LEFT_TOWER_X + (Math.random() - 0.5) * 0.9
          : nozzleSide === 'right'
            ? RIGHT_TOWER_X + (Math.random() - 0.5) * 0.9
            : (Math.random() - 0.5) * 7.8;

      bubbles.push({
        x: baseX,
        y: SEABED_Y + 0.25 + Math.random() * 4.5,
        z: (Math.random() - 0.5) * 1.4,
        vy: 0.58 + Math.random() * 0.78,
        radius: 0.009 + Math.random() * 0.018,
        wobbleSeed: Math.random() * Math.PI * 2,
        nozzleSide,
      });
    }

    let leftJetBoost = 0;
    let rightJetBoost = 0;
    let leftJetShowcaseTimer = 0;
    let rightJetShowcaseTimer = 0;
    let projectorPower = 1;
    let waveActive = false;
    let waveRadius = 0;
    const WAVE_SPEED = 4.8;
    const SCREEN_CLEAR_RADIUS = 6.2;
    const WAVE_MAX_RADIUS = SCREEN_CLEAR_RADIUS + WAVE_SPEED * 1.05;
    const fishWaveHit = [false, false];

    const TOWER_CLEAR_Y = SEABED_Y + 3.46;

    // Background water pockets on left & right sides (keeps displaced upper rings clear of towers & spotlight beams)
    const displacedPocketsLeft: THREE.Vector3[] = [
      new THREE.Vector3(-3.15, 0.52, -0.56),
      new THREE.Vector3(-2.72, 1.32, -0.68),
      new THREE.Vector3(-1.62, 1.52, -0.78),
      new THREE.Vector3(-3.22, -0.32, -0.44),
      new THREE.Vector3(-1.82, 0.34, -0.64),
    ];
    const displacedPocketsRight: THREE.Vector3[] = [
      new THREE.Vector3(3.15, 0.52, -0.56),
      new THREE.Vector3(2.72, 1.32, -0.68),
      new THREE.Vector3(1.62, 1.52, -0.78),
      new THREE.Vector3(3.22, -0.32, -0.44),
      new THREE.Vector3(1.82, 0.34, -0.64),
    ];

    const displaceStackedAbove = (target: RingSim) => {
      for (const other of ringSims) {
        if (other === target) continue;
        if (other.towerX !== target.towerX) continue;
        if (other.slotIndex <= target.slotIndex) continue;
        if (
          other.mode === 'stacked' ||
          other.mode === 'returning' ||
          other.mode === 'recalling'
        ) {
          other.mode = 'displaced';
          other.hasClearedTower = false;
          other.waitingForRingId = null;
          other.labelGroup.visible = false;
          other.labelFrontMat.opacity = 0;
          other.labelDepthMat.opacity = 0;
          const outward = other.towerX < 0 ? -0.85 : 0.85;
          other.vel.set(
            outward + (Math.random() - 0.5) * 0.9,
            1.45 + (other.slotIndex - target.slotIndex) * 0.25,
            -0.45 + (Math.random() - 0.5) * 0.4
          );
          other.rotVel.set(
            (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 1.8,
            (Math.random() - 0.5) * 1.2
          );
        }
      }
    };

    let leftRecallStage: 0 | 1 | 2 | 3 = 0;
    let rightRecallStage: 0 | 1 | 2 | 3 = 0;
    const towerPowers = [
      { mag: 0, overload: 0 },
      { mag: 0, overload: 0 },
    ];

    const triggerTowerRecall = (side: 'left' | 'right') => {
      const targetGroup = side === 'left' ? 'skills' : 'interests';
      if (side === 'left') {
        leftJetBoost = Math.max(leftJetBoost, 0.85);
      } else {
        rightJetBoost = Math.max(rightJetBoost, 0.85);
      }

      const towerRings = ringSims.filter((r) => r.topic.group === targetGroup);
      const hasScattered = towerRings.some((r) => r.mode === 'scattered');
      const hasRecalling = towerRings.some((r) => r.mode === 'recalling');

      let stage = side === 'left' ? leftRecallStage : rightRecallStage;
      if (!hasScattered && hasRecalling) {
        stage = stage < 2 ? 2 : 3;
        if (side === 'left') {
          leftRecallStage = stage;
          leftJetBoost = Math.max(leftJetBoost, stage === 3 ? 1.85 : 1.35);
        } else {
          rightRecallStage = stage;
          rightJetBoost = Math.max(rightJetBoost, stage === 3 ? 1.85 : 1.35);
        }
        return;
      }

      stage = 1;
      if (side === 'left') leftRecallStage = 1;
      else rightRecallStage = 1;

      for (const r of towerRings) {
        r.waitingForRingId = null;
        r.hasClearedTower = false;
        r.spotlightDelay = 0;
        if (r.mode === 'stacked') continue;
        r.mode = 'recalling';
        r.recallWait = 0;
        r.launchWait = 0;
        r.flipRemaining = 0;
        r.vel.set(0, 0, 0);
        r.rotVel.set(0, 0, 0);
      }

      for (const r of towerRings) {
        if (r.mode !== 'stacked') continue;
        const hasLowerRecalling = towerRings.some(
          (other) =>
            other.slotIndex < r.slotIndex &&
            other.mode !== 'stacked'
        );
        if (hasLowerRecalling) {
          r.mode = 'recalling';
          r.recallWait = 0;
          r.vel.set((Math.random() - 0.5) * 1.2, 1.8, -0.5);
        }
      }
    };

    const triggerSmoothRecall = () => {
      leftJetBoost = Math.max(leftJetBoost, 0.85);
      rightJetBoost = Math.max(rightJetBoost, 0.85);

      const hasScattered = ringSims.some((r) => r.mode === 'scattered');
      const hasRecalling = ringSims.some((r) => r.mode === 'recalling');

      const maxStage = Math.max(leftRecallStage, rightRecallStage);
      if (!hasScattered && hasRecalling) {
        const nextStage = maxStage < 2 ? 2 : 3;
        leftRecallStage = nextStage;
        rightRecallStage = nextStage;
        leftJetBoost = Math.max(leftJetBoost, nextStage === 3 ? 1.85 : 1.35);
        rightJetBoost = Math.max(rightJetBoost, nextStage === 3 ? 1.85 : 1.35);
        return;
      }

      leftRecallStage = 1;
      rightRecallStage = 1;
      for (const r of ringSims) {
        r.waitingForRingId = null;
        r.hasClearedTower = false;
        r.spotlightDelay = 0;
        if (r.mode === 'stacked') continue;
        r.mode = 'recalling';
        r.recallWait = 0;
        r.launchWait = 0;
        r.flipRemaining = 0;
        r.vel.set(0, 0, 0);
        r.rotVel.set(0, 0, 0);
      }
      for (const r of ringSims) {
        if (r.mode !== 'stacked') continue;
        const hasLowerRecalling = ringSims.some(
          (other) =>
            other.towerX === r.towerX &&
            other.slotIndex < r.slotIndex &&
            other.mode !== 'stacked'
        );
        if (hasLowerRecalling) {
          r.mode = 'recalling';
          r.recallWait = 0;
          r.vel.set((Math.random() - 0.5) * 1.2, 1.8, -0.5);
        }
      }
    };

    fireTowerJetNow = (side: 'left' | 'right') => {
      if (side === 'left') {
        leftJetBoost = 1.55;
        leftJetShowcaseTimer = 3.6;
      } else {
        rightJetBoost = 1.55;
        rightJetShowcaseTimer = 3.6;
      }

      const targetGroup = side === 'left' ? 'skills' : 'interests';
      fishes.forEach((f) => {
        f.puffAmount = Math.max(f.puffAmount, 0.8);
      });

      for (const r of ringSims) {
        if (r.topic.group !== targetGroup) {
          if (r.mode === 'scattered') {
            r.mode = 'recalling';
            r.recallWait = 0;
            r.vel.set(0, 0, 0);
            r.rotVel.set(0, 0, 0);
          } else if (
            r.mode === 'spotlight' ||
            r.mode === 'aside' ||
            r.mode === 'displaced'
          ) {
            r.mode = 'returning';
            r.waitingForRingId = null;
          }
          continue;
        }
        const wasStacked = r.mode === 'stacked';
        r.mode = 'floating';
        r.waitingForRingId = null;
        r.hasClearedTower = false;
        // Launch sequentially from bottom to top (down -> up) in a compact lower arc below the spotlight staircase
        r.launchWait = wasStacked ? r.slotIndex * 0.11 : 0;
        r.flipRemaining = Math.PI * 2;
        r.recollectDelay = 2.65 + r.slotIndex * 0.12;
        r.labelGroup.visible = false;
        r.labelFrontMat.opacity = 0;
        r.labelDepthMat.opacity = 0;
        if (wasStacked) {
          r.vel.set(0, 0, 0);
        } else {
          r.vel.set(
            (r.towerX - r.pos.x) * 1.3,
            1.65 + r.slotIndex * 0.10,
            -r.pos.z * 1.2
          );
        }
        r.rotVel.set(0, 0, 0);
      }
    };

    // Interactive Controls API bound to ref
    apiRef.current = {
      triggerJet: (side) => {
        // Send energy/pressure surge cycling through the entire jumbled ground cable before firing the tower jet
        const wire = floorWires.find((w) => w.side === side);
        if (wire) {
          let hex: string;
          if (side === 'left') {
            hex = WAND_SPELL_HEXES[leftWandIndex % WAND_SPELL_HEXES.length];
            leftWandIndex++;
          } else {
            hex = WAND_SPELL_HEXES[rightWandIndex % WAND_SPELL_HEXES.length];
            rightWandIndex++;
          }
          wire.addPulse(hex);
        } else {
          fireTowerJetNow(side);
        }
      },
      launchTopic: (topicId) => {
        const ring = ringSims.find((r) => r.topic.id === topicId);
        if (!ring) return;
        if (ring.topic.group === 'skills') leftJetBoost = 1.05;
        else rightJetBoost = 1.05;

        // If rings are scattered, clicking one recalls only that ring smoothly back to its tower
        if (ring.mode === 'scattered' || ring.mode === 'recalling') {
          ring.mode = 'recalling';
          ring.recallWait = 0;
          ring.launchWait = 0;
          ring.flipRemaining = 0;
          ring.vel.set(0, 0, 0);
          ring.rotVel.set(0, 0, 0);
          return;
        }

        // Clicking the currently spotlighted ring sends it (and any displaced upper rings) cleanly back in stack order
        if (ring.mode === 'spotlight') {
          ring.mode = 'returning';
          ring.hasClearedTower = false;
          ring.waitingForRingId = null;
          for (const other of ringSims) {
            if (other.towerX === ring.towerX && other.mode === 'displaced') {
              other.mode = 'returning';
            }
          }
          return;
        }

        // Queue handoff: any existing spotlight ring steps aside and waits until this ring exits the tower
        const prevSpotlight = ringSims.find(
          (r) => r.mode === 'spotlight' && r !== ring
        );
        for (const r of ringSims) {
          if (r.mode === 'aside' && r !== ring) {
            r.waitingForRingId = null;
            r.mode = 'returning';
          }
        }
        if (prevSpotlight) {
          prevSpotlight.mode = 'aside';
          prevSpotlight.waitingForRingId = ring.topic.id;
          prevSpotlight.labelGroup.visible = false;
          prevSpotlight.labelFrontMat.opacity = 0;
          prevSpotlight.labelDepthMat.opacity = 0;
        }

        // If picking a ring from middle/bottom of a tower, lift any rings stacked above it into calm background motion
        displaceStackedAbove(ring);

        // Return displaced rings on any OTHER tower if nothing on that tower is spotlighted or aside
        for (const other of ringSims) {
          if (other === ring || other.towerX === ring.towerX) continue;
          if (other.mode === 'displaced') {
            const towerBusy = ringSims.some(
              (t) =>
                t.towerX === other.towerX &&
                (t === prevSpotlight || t.mode === 'spotlight' || t.mode === 'aside')
            );
            if (!towerBusy) {
              other.mode = 'returning';
            }
          }
        }

        // Enter spotlight mode
        const horizToTower = Math.hypot(ring.pos.x - ring.towerX, ring.pos.z);
        const onTower = horizToTower < 0.72 && ring.pos.y < TOWER_CLEAR_Y - 0.1;

        ring.mode = 'spotlight';
        ring.launchWait = 0;
        ring.flipRemaining = 0;
        ring.recallWait = 0;
        ring.waitingForRingId = null;
        ring.labelGroup.visible = false;
        ring.labelFrontMat.opacity = 0;
        ring.labelDepthMat.opacity = 0;
        ring.vel.set(0, 0, 0);
        ring.rotVel.set(0, 0, 0);

        if (onTower) {
          ring.hasClearedTower = false;
          ring.spotlightDelay = 0;
        } else {
          // Already off the tower in background water: brief handoff delay so previous spotlight visibly steps aside first
          ring.hasClearedTower = prevSpotlight ? false : true;
          ring.spotlightDelay = prevSpotlight ? 0.24 : 0;
        }
      },
      scatterAll: () => {
        // Trigger realistic expanding full-aquarium water wave ripples & turn off projector signals
        leftJetBoost = 1.75;
        rightJetBoost = 1.75;
        leftJetShowcaseTimer = 0;
        rightJetShowcaseTimer = 0;
        leftRecallStage = 0;
        rightRecallStage = 0;
        waveActive = true;
        waveRadius = 0.05;
        waveMesh.visible = true;
        fishWaveHit[0] = false;
        fishWaveHit[1] = false;

        // Shuffle non-overlapping scatter anchors so motion is fresh every click yet uncluttered
        const shuffledIndices = scatterZones.map((_, idx) => idx);
        for (let i = shuffledIndices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = shuffledIndices[i];
          shuffledIndices[i] = shuffledIndices[j];
          shuffledIndices[j] = tmp;
        }

        ringSims.forEach((r, idx) => {
          r.mode = 'scattered';
          r.recollectDelay = 0;
          r.recallWait = 0;
          r.launchWait = 0;
          r.flipRemaining = 0;
          r.hasClearedTower = false;
          r.spotlightDelay = 0;
          r.waitingForRingId = null;
          r.waveHit = false;
          r.collisionPulse = 0;
          r.scatterAnchor.copy(scatterZones[shuffledIndices[idx % shuffledIndices.length]]);
          r.wanderSeed = Math.random() * Math.PI * 2;

          // Gentle initial float release before the wave crest strikes each ring
          r.vel.set(
            (r.scatterAnchor.x - r.pos.x) * 1.1,
            1.4 + Math.random() * 0.7,
            (r.scatterAnchor.z - r.pos.z) * 1.1
          );
          r.rotVel.set(
            (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 1.1
          );

          r.labelPos.set(r.pos.x, r.pos.y + 0.44, r.pos.z + 0.14);
          r.labelGroup.position.copy(r.labelPos);
          r.labelGroup.scale.setScalar(0.08);
          r.labelGroup.visible = true;
          r.labelFrontMat.opacity = 0;
          r.labelDepthMat.opacity = 0;
        });
      },
      collectAll: () => {
        triggerSmoothRecall();
      },
      recallTower: (side) => {
        triggerTowerRecall(side);
      },
    };

    // Raycasting for direct 3D ring hover & click
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let lastRaycastMs = 0;

    const updateNdcFromPointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 40) return;
      lastRaycastMs = now;
      updateNdcFromPointer(e.clientX, e.clientY);

      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.topicId as string | undefined;
        const found = ALL_TOPICS.find((t) => t.id === hitId) ?? null;
        hoveredIdRef.current = found ? found.id : null;
        hoveredTopicRef.current = found;
        setHoveredTopic(found);
        renderer.domElement.style.cursor = 'pointer';
        return;
      }

      hoveredIdRef.current = null;
      hoveredTopicRef.current = null;
      setHoveredTopic(null);
      renderer.domElement.style.cursor = 'default';
    };

    const onPointerLeave = () => {
      _pointerNdc.set(-99, -99);
      hoveredIdRef.current = null;
      hoveredTopicRef.current = null;
      setHoveredTopic(null);
      renderer.domElement.style.cursor = 'default';
    };

    const onClick = (e: MouseEvent) => {
      updateNdcFromPointer(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.topicId as string | undefined;
        const found = ALL_TOPICS.find((t) => t.id === hitId);
        if (found) {
          setSelectedTopic(found);
          apiRef.current?.launchTopic(found.id);
        }
        return;
      }

      // Clicking open water gently nudges bubbles and puffs the atomic fish
      leftJetBoost = Math.max(leftJetBoost, 0.55);
      rightJetBoost = Math.max(rightJetBoost, 0.55);
      fishes.forEach((f) => {
        f.puffAmount = Math.max(f.puffAmount, 0.65);
      });
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let isInViewport = true;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    let lastLeftNormal = true;
    let lastRightNormal = true;

    const stepSimulation = (elapsed: number, delta: number) => {
      // Sync dark (volcanic red) / light (teal green) water & floor mood smoothly
      const moodAlpha = 1 - Math.exp(-delta * 6);
      const targetBg = darkRef.current ? darkBg : lightBg;
      (scene.background as THREE.Color).lerp(targetBg, moodAlpha);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }
      seabedMat.color.lerp(darkRef.current ? darkSeabed : lightSeabed, moodAlpha);
      pebbleMat.color.lerp(darkRef.current ? darkPebbleTint : lightPebbleTint, moodAlpha);
      hemiLight.color.lerp(darkRef.current ? darkHemiSky : lightHemiSky, moodAlpha);
      hemiLight.groundColor.lerp(darkRef.current ? darkHemiGround : lightHemiGround, moodAlpha);
      hemiLight.intensity = darkRef.current ? 0.9 : 1.15;

      leftJetBoost = THREE.MathUtils.damp(leftJetBoost, 0, 2.2, delta);
      rightJetBoost = THREE.MathUtils.damp(rightJetBoost, 0, 2.2, delta);
      if (leftJetShowcaseTimer > 0) leftJetShowcaseTimer = Math.max(0, leftJetShowcaseTimer - delta);
      if (rightJetShowcaseTimer > 0) rightJetShowcaseTimer = Math.max(0, rightJetShowcaseTimer - delta);

      const isScatterActive = ringSims.some(
        (r) => r.mode === 'scattered' || r.mode === 'recalling'
      );

      // Slowly fade off all projector emblem lights when Scatter is active, and restore once stacked
      const targetProjectorPower = isScatterActive ? 0 : 1;
      projectorPower = THREE.MathUtils.damp(
        projectorPower,
        targetProjectorPower,
        isScatterActive ? 1.5 : 2.6,
        delta
      );

      // Update Underwater Projectors (staircase list during Jet showcase; active spotlight or hovered signal)
      const activeHover = hoveredTopicRef.current;
      const activeSpotlight = ringSims.find((r) => r.mode === 'spotlight') ?? null;

      const updateProjector = (
        rig: SkyProjectorRig,
        groupName: 'skills' | 'interests',
        jetShowcaseTimer: number,
        groupTopics: AquariumTopic[],
        groupTitle: string
      ) => {
        const isJetShowcase = !isScatterActive && jetShowcaseTimer > 0;
        const spotlightForGroup =
          !isScatterActive && !isJetShowcase && activeSpotlight?.topic.group === groupName
            ? activeSpotlight.topic
            : null;
        const hoverForGroup =
          !isScatterActive && !isJetShowcase && activeHover?.group === groupName
            ? activeHover
            : null;
        const activeSingleTopic = hoverForGroup ?? spotlightForGroup;
        const isHoverTarget = Boolean(activeSingleTopic);
        const isTarget = isJetShowcase || isHoverTarget;

        const targetInt = isTarget ? 1 : 0;
        rig.intensity = THREE.MathUtils.damp(rig.intensity, targetInt, isScatterActive ? 2.4 : 8.0, delta);

        if (isJetShowcase) {
          const key = `group:${groupName}`;
          if (rig.lastKey !== key) {
            rig.lastKey = key;
            drawSkyGroupShowcaseCanvas(
              rig.skyCanvas,
              groupTitle,
              groupTopics,
              rig.defaultHex,
              groupName === 'skills' ? 'left' : 'right'
            );
            rig.skyTex.needsUpdate = true;
            rig.activeHex = rig.defaultHex;
            rig.beamMat.color.set(rig.defaultHex);
            rig.spotLight.color.set(rig.defaultHex);
          }
        } else if (activeSingleTopic) {
          const key = `topic:${activeSingleTopic.label}`;
          if (rig.lastKey !== key) {
            rig.lastKey = key;
            drawSkySignalCanvas(rig.skyCanvas, activeSingleTopic.label, activeSingleTopic.colorHex);
            rig.skyTex.needsUpdate = true;
            rig.activeHex = activeSingleTopic.colorHex;
            rig.beamMat.color.set(activeSingleTopic.colorHex);
            rig.spotLight.color.set(activeSingleTopic.colorHex);
          }
        } else if (!isTarget && rig.intensity < 0.05) {
          rig.activeHex = rig.defaultHex;
          rig.beamMat.color.set(rig.defaultHex);
          rig.spotLight.color.set(rig.defaultHex);
        }

        _colorTarget.set(rig.activeHex);
        rig.lensMat.color.copy(_colorOff).lerp(_colorTarget, projectorPower);

        rig.beamMat.opacity = (0.055 + rig.intensity * 0.44) * projectorPower;
        rig.beamMesh.visible = rig.beamMat.opacity > 0.002;
        rig.spotLight.intensity = (0.35 + rig.intensity * 8.2) * projectorPower;
        rig.skyMat.opacity = rig.intensity * 0.98 * projectorPower;
        rig.skyMesh.visible = rig.skyMat.opacity > 0.004;

        const s = 0.92 + rig.intensity * 0.1;
        rig.skyMesh.scale.setScalar(s);
        rig.skyMesh.lookAt(camera.position);
      };

      updateProjector(skillsProjector, 'skills', leftJetShowcaseTimer, SKILLS_TOPICS, 'Skills');
      updateProjector(
        interestsProjector,
        'interests',
        rightJetShowcaseTimer,
        INTEREST_TOPICS,
        'Areas of Interest'
      );

      // Update each wire's active pulses: cycle wand spell waves along the seabed wire and fire tower jet on arrival
      for (const wire of floorWires) {
        wire.mat.uniforms.uTime.value = elapsed;

        for (let i = wire.pulses.length - 1; i >= 0; i--) {
          const pulse = wire.pulses[i];
          pulse.progress += delta * 1.38; // ~0.72s journey cycling through all loops across the seabed

          if (pulse.progress <= 1.0) {
            wire.curve.getPointAt(THREE.MathUtils.clamp(pulse.progress, 0, 1), _vecA);
            pulse.orbMesh.position.copy(_vecA);
            pulse.orbMesh.visible = true;
            const orbPulse = 0.85 + Math.sin(elapsed * 24 + pulse.id * 1.5) * 0.25;
            pulse.orbMesh.scale.setScalar(orbPulse);
          } else {
            pulse.orbMesh.visible = false;
          }

          if (pulse.progress >= 1.0 && !pulse.fired) {
            pulse.fired = true;
            fireTowerJetNow(wire.side);
          }

          if (pulse.progress >= 1.28) {
            pulse.orbMesh.visible = false;
            wire.pulses.splice(i, 1);
          }
        }

        const count = Math.min(wire.pulses.length, MAX_WIRE_PULSES);
        wire.mat.uniforms.uPulseCount.value = count;
        for (let i = 0; i < MAX_WIRE_PULSES; i++) {
          if (i < count) {
            const p = wire.pulses[i];
            wire.pulseProgressArray[i] = p.progress;
            wire.pulseColorsArray[i * 3 + 0] = p.color.r;
            wire.pulseColorsArray[i * 3 + 1] = p.color.g;
            wire.pulseColorsArray[i * 3 + 2] = p.color.b;
          } else {
            wire.pulseProgressArray[i] = -1.0;
          }
        }
      }

      // Realistic full-aquarium expanding water ripple wave (~1s smooth trail-off after screen edges)
      if (waveActive) {
        waveRadius += WAVE_SPEED * delta;
        waveMat.uniforms.uWaveRadius.value = waveRadius;
        waveMat.uniforms.uTime.value = elapsed;

        const postEdgeProgress =
          waveRadius <= SCREEN_CLEAR_RADIUS
            ? 0
            : (waveRadius - SCREEN_CLEAR_RADIUS) / (WAVE_MAX_RADIUS - SCREEN_CLEAR_RADIUS);
        const fade = Math.max(0, 1 - Math.pow(postEdgeProgress, 1.35));
        waveMat.uniforms.uWaveStrength.value = fade;

        if (waveRadius >= WAVE_MAX_RADIUS) {
          waveActive = false;
          waveMesh.visible = false;
          waveMat.uniforms.uWaveStrength.value = 0;
        }
      }

      // Update rings & floating 3D labels physics
      const waterDrag = Math.exp(-delta * 1.85);

      for (const r of ringSims) {
        const stackY = SEABED_Y + 0.48 + r.slotIndex * 0.30;

        // Check collision with expanding aquarium water wave crest
        if (waveActive && r.mode === 'scattered' && !r.waveHit) {
          const dx = r.pos.x - WAVE_ORIGIN_X;
          const dy = r.pos.y - WAVE_ORIGIN_Y;
          const distFromWave = Math.hypot(dx, dy);
          if (waveRadius >= distFromWave) {
            r.waveHit = true;
            r.collisionPulse = 1.0;
            const inv = distFromWave > 0.01 ? 1 / distFromWave : 1;
            r.vel.x += dx * inv * 2.25;
            r.vel.y += dy * inv * 1.55 + 0.65;
            r.vel.z += (Math.random() - 0.5) * 1.35;
            r.rotVel.x += (Math.random() - 0.5) * 4.4;
            r.rotVel.z += (Math.random() - 0.5) * 4.4;
          }
        }
        if (r.collisionPulse > 0) {
          r.collisionPulse = THREE.MathUtils.damp(r.collisionPulse, 0, 5.2, delta);
          if (r.collisionPulse < 0.005) r.collisionPulse = 0;
        }

        const isHovered = hoveredIdRef.current === r.topic.id;
        const isSpotlighted = r.mode === 'spotlight';
        const towerStage = r.topic.group === 'skills' ? leftRecallStage : rightRecallStage;
        const isMagnetizedRing = towerStage >= 2 && r.mode === 'recalling';
        const isOverloadedRing = towerStage === 3 && r.mode === 'recalling';
        const targetScale =
          (isSpotlighted ? 1.12 : isHovered ? 1.09 : 1.0) + r.collisionPulse * 0.14;
        const nextScale = THREE.MathUtils.damp(r.group.scale.x, targetScale, 12, delta);
        r.group.scale.setScalar(nextScale);
        r.mainMat.emissiveIntensity = THREE.MathUtils.damp(
          r.mainMat.emissiveIntensity,
          (isSpotlighted ? 0.56 + Math.sin(elapsed * 3.0 + r.phase) * 0.12 : isHovered ? 0.52 : 0.08) +
            r.collisionPulse * 0.72,
          11,
          delta
        );
        _colorTarget.set(isOverloadedRing ? '#EF4444' : r.topic.colorHex);
        r.coreMat.emissive.lerp(_colorTarget, 1 - Math.exp(-delta * 10));
        r.coreMat.emissiveIntensity = THREE.MathUtils.damp(
          r.coreMat.emissiveIntensity,
          isOverloadedRing ? 0.95 : isMagnetizedRing ? 0.72 : 0.14,
          10,
          delta
        );

        const pocket =
          (r.towerX < 0 ? displacedPocketsLeft : displacedPocketsRight)[r.slotIndex % 5];

        if (r.mode === 'floating') {
          if (r.launchWait > 0) {
            r.launchWait -= delta;
            // Subtle pressure shiver before sequential down-to-up eruption
            r.pos.set(
              r.towerX + Math.sin(elapsed * 42 + r.phase) * 0.014,
              stackY + Math.cos(elapsed * 38 + r.phase) * 0.012,
              0
            );
            if (r.launchWait <= 0) {
              r.pos.set(r.towerX, stackY, 0);
              const isShowcaseHop =
                (r.topic.group === 'skills' && leftJetShowcaseTimer > 0) ||
                (r.topic.group === 'interests' && rightJetShowcaseTimer > 0);
              const outwardDir = r.towerX < 0 ? -0.45 : 0.45;
              r.vel.set(
                isShowcaseHop ? outwardDir + (Math.random() - 0.5) * 0.45 : (Math.random() - 0.5) * 1.15,
                isShowcaseHop ? 1.55 + r.slotIndex * 0.08 : 2.55 + r.slotIndex * 0.16 + Math.random() * 0.55,
                (Math.random() - 0.5) * 0.55
              );
              r.rotVel.set(0, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 1.6);
            }
          } else {
            r.recollectDelay -= delta;
            if (r.recollectDelay <= 0) {
              r.mode = 'returning';
            } else {
              const isShowcaseHop =
                (r.topic.group === 'skills' && leftJetShowcaseTimer > 0) ||
                (r.topic.group === 'interests' && rightJetShowcaseTimer > 0);
              const maxFloatY = isShowcaseHop ? 0.52 : 2.05;

              r.vel.y += Math.sin(elapsed * 2.4 + r.phase) * 0.45 * delta;
              r.vel.x += Math.cos(elapsed * 1.5 + r.phase) * 0.3 * delta;
              r.vel.multiplyScalar(waterDrag);
              r.pos.addScaledVector(r.vel, delta);

              if (r.pos.x < -3.8) { r.pos.x = -3.8; r.vel.x = Math.abs(r.vel.x) * 0.6; }
              if (r.pos.x > 3.8) { r.pos.x = 3.8; r.vel.x = -Math.abs(r.vel.x) * 0.6; }
              if (r.pos.y > maxFloatY) { r.pos.y = maxFloatY; r.vel.y = -Math.abs(r.vel.y) * 0.45; }
              if (r.pos.y < SEABED_Y + 0.45) { r.pos.y = SEABED_Y + 0.45; r.vel.y = Math.abs(r.vel.y) * 0.5; }
              if (r.pos.z < -1.1) { r.pos.z = -1.1; r.vel.z = Math.abs(r.vel.z) * 0.5; }
              if (r.pos.z > 1.1) { r.pos.z = 1.1; r.vel.z = -Math.abs(r.vel.z) * 0.5; }

              // Crisp 360-degree aerial barrel flip trick during jet launch
              if (r.flipRemaining > 0.01) {
                const stepFlip = Math.min(r.flipRemaining, delta * 9.5);
                r.rot.x += stepFlip;
                r.flipRemaining -= stepFlip;
              } else {
                r.rot.x += r.rotVel.x * delta;
              }
              r.rot.y += r.rotVel.y * delta;
              r.rot.z += r.rotVel.z * delta;
              r.rotVel.multiplyScalar(waterDrag);
            }
          }
        } else if (r.mode === 'spotlight') {
          const skyTarget = r.topic.group === 'skills' ? LEFT_SKY_POS : RIGHT_SKY_POS;

          if (!r.hasClearedTower) {
            if (r.spotlightDelay > 0) {
              // Brief handoff pause while sweeping from background water so the previous spotlight ring yields aside first
              r.spotlightDelay -= delta;
              const preX = skyTarget.x * 0.72 + Math.sin(elapsed * 1.4 + r.phase) * 0.25;
              const preY = skyTarget.y - 0.15;
              r.pos.x = THREE.MathUtils.damp(r.pos.x, preX, 5.2, delta);
              r.pos.y = THREE.MathUtils.damp(r.pos.y, preY, 5.2, delta);
              r.pos.z = THREE.MathUtils.damp(r.pos.z, skyTarget.z + 0.18, 5.2, delta);
              r.rot.x = THREE.MathUtils.damp(r.rot.x, -0.45, 5.0, delta);
              r.rot.y += 1.0 * delta;
              if (r.spotlightDelay <= 0) {
                r.hasClearedTower = true;
              }
            } else {
              // Rise straight up off the pole until clearing the tower tip before sweeping into the spotlight
              r.pos.x = THREE.MathUtils.damp(r.pos.x, r.towerX, 9.5, delta);
              r.pos.z = THREE.MathUtils.damp(r.pos.z, 0, 9.5, delta);
              r.pos.y = THREE.MathUtils.damp(r.pos.y, TOWER_CLEAR_Y + 0.18, 6.4, delta);
              r.rot.x = THREE.MathUtils.damp(r.rot.x, 0, 8.0, delta);
              r.rot.z = THREE.MathUtils.damp(r.rot.z, 0, 8.0, delta);
              r.rot.y += 1.7 * delta;
              if (r.pos.y >= TOWER_CLEAR_Y - 0.06) {
                r.hasClearedTower = true;
              }
            }
          } else {
            // Cradle & hover indefinitely around its illuminated spotlight text in the light beam
            const hoverX = skyTarget.x + Math.sin(elapsed * 1.45 + r.phase) * 0.36;
            const hoverY = skyTarget.y - 0.34 + Math.cos(elapsed * 1.85 + r.phase) * 0.12;
            const hoverZ = skyTarget.z + 0.26 + Math.sin(elapsed * 1.1 + r.phase) * 0.10;

            r.pos.x = THREE.MathUtils.damp(r.pos.x, hoverX, 4.8, delta);
            r.pos.y = THREE.MathUtils.damp(r.pos.y, hoverY, 4.8, delta);
            r.pos.z = THREE.MathUtils.damp(r.pos.z, hoverZ, 4.8, delta);

            r.rot.x = THREE.MathUtils.damp(
              r.rot.x,
              -0.68 + Math.sin(elapsed * 1.5 + r.phase) * 0.12,
              4.5,
              delta
            );
            r.rot.z = THREE.MathUtils.damp(
              r.rot.z,
              Math.cos(elapsed * 1.25 + r.phase) * 0.16,
              4.5,
              delta
            );
            r.rot.y += 0.9 * delta;
          }
        } else if (r.mode === 'aside') {
          // Queue handoff hold: step to outer front-side pocket and wait until the newly clicked ring exits its tower
          const asideX = r.towerX < 0 ? -3.22 : 3.22;
          const asideY = 0.85 + Math.cos(elapsed * 1.6 + r.phase) * 0.14;
          const asideZ = 0.52 + Math.sin(elapsed * 1.2 + r.phase) * 0.12;

          r.pos.x = THREE.MathUtils.damp(r.pos.x, asideX, 5.2, delta);
          r.pos.y = THREE.MathUtils.damp(r.pos.y, asideY, 5.2, delta);
          r.pos.z = THREE.MathUtils.damp(r.pos.z, asideZ, 5.2, delta);
          r.rot.x = THREE.MathUtils.damp(r.rot.x, -0.35 + Math.sin(elapsed * 1.4) * 0.08, 4.5, delta);
          r.rot.z = THREE.MathUtils.damp(r.rot.z, Math.cos(elapsed * 1.2) * 0.12, 4.5, delta);
          r.rot.y += 0.7 * delta;

          const nextRing = r.waitingForRingId
            ? ringSims.find((t) => t.topic.id === r.waitingForRingId)
            : null;
          if (!nextRing || nextRing.mode !== 'spotlight' || nextRing.hasClearedTower) {
            r.waitingForRingId = null;
            r.mode = 'returning';
            // Also release any displaced rings on the previous ring's tower if nothing else on it is active
            const ownTowerBusy = ringSims.some(
              (t) =>
                t !== r &&
                t.towerX === r.towerX &&
                (t.mode === 'spotlight' || t.mode === 'aside')
            );
            if (!ownTowerBusy) {
              for (const other of ringSims) {
                if (other.towerX === r.towerX && other.mode === 'displaced') {
                  other.mode = 'returning';
                }
              }
            }
          }
        } else if (r.mode === 'displaced') {
          // Smooth ambient background water float (NO floating text labels on screen)
          const targetX = pocket.x + Math.sin(elapsed * 1.15 + r.wanderSeed) * 0.28;
          const targetY = pocket.y + Math.cos(elapsed * 1.05 + r.phase) * 0.22;
          const targetZ = pocket.z + Math.sin(elapsed * 0.85 + r.wanderSeed * 1.3) * 0.16;

          r.vel.x += (targetX - r.pos.x) * 4.6 * delta;
          r.vel.y += (targetY - r.pos.y) * 4.6 * delta;
          r.vel.z += (targetZ - r.pos.z) * 4.2 * delta;
          r.vel.multiplyScalar(Math.exp(-delta * 2.6));
          r.pos.addScaledVector(r.vel, delta);

          r.rot.x = THREE.MathUtils.damp(r.rot.x, Math.sin(elapsed * 1.3 + r.phase) * 0.28, 4, delta);
          r.rot.z = THREE.MathUtils.damp(r.rot.z, Math.cos(elapsed * 1.15 + r.phase) * 0.26, 4, delta);
          r.rot.y += 0.65 * delta;
        } else if (r.mode === 'scattered') {
          // Indefinite, uncluttered organic float around each ring's assigned pocket until recalled
          const targetX = r.scatterAnchor.x + Math.sin(elapsed * 1.35 + r.wanderSeed) * 0.32;
          const targetY = r.scatterAnchor.y + Math.cos(elapsed * 1.15 + r.phase) * 0.24;
          const targetZ = r.scatterAnchor.z + Math.sin(elapsed * 0.95 + r.wanderSeed * 1.3) * 0.24;

          r.vel.x += (targetX - r.pos.x) * 5.8 * delta;
          r.vel.y += (targetY - r.pos.y) * 5.8 * delta;
          r.vel.z += (targetZ - r.pos.z) * 5.2 * delta;
          r.vel.multiplyScalar(Math.exp(-delta * 2.5));
          r.pos.addScaledVector(r.vel, delta);

          r.rot.x = THREE.MathUtils.damp(r.rot.x, Math.sin(elapsed * 1.45 + r.phase) * 0.32, 4, delta);
          r.rot.z = THREE.MathUtils.damp(r.rot.z, Math.cos(elapsed * 1.25 + r.phase) * 0.30, 4, delta);
          r.rot.x += r.rotVel.x * delta * 0.45;
          r.rot.z += r.rotVel.z * delta * 0.45;
          r.rot.y += (0.75 + r.rotVel.y * 0.25) * delta;
          r.rotVel.multiplyScalar(Math.exp(-delta * 1.9));

          // Pair each crisp 3D extruded label cleanly above its own ring
          _vecA.set(r.pos.x, r.pos.y + 0.44, r.pos.z + 0.16);
          r.labelPos.lerp(_vecA, 1 - Math.exp(-delta * 8.5));
          r.labelGroup.position.copy(r.labelPos);
          r.labelGroup.lookAt(camera.position);
          r.labelGroup.rotateY(Math.sin(elapsed * 1.65 + r.wanderSeed) * 0.24);
          r.labelGroup.rotateX(Math.cos(elapsed * 1.3 + r.phase) * 0.10);

          r.labelFrontMat.opacity = THREE.MathUtils.damp(r.labelFrontMat.opacity, 0.98, 10, delta);
          r.labelDepthMat.opacity = THREE.MathUtils.damp(r.labelDepthMat.opacity, 0.96, 10, delta);
          const lblScale = THREE.MathUtils.damp(r.labelGroup.scale.x, 1.0, 9.5, delta);
          r.labelGroup.scale.setScalar(lblScale);
        } else if (r.mode === 'recalling' || r.mode === 'returning') {
          // Smoothly retract and fade any scatter 3D text back down into its ring
          if (r.labelGroup.visible) {
            r.labelPos.lerp(r.pos, 1 - Math.exp(-delta * 7.0));
            r.labelGroup.position.copy(r.labelPos);
            r.labelGroup.lookAt(camera.position);

            const nextScale = THREE.MathUtils.damp(r.labelGroup.scale.x, 0.08, 6.5, delta);
            r.labelGroup.scale.setScalar(nextScale);
            r.labelFrontMat.opacity = THREE.MathUtils.damp(r.labelFrontMat.opacity, 0, 7.0, delta);
            r.labelDepthMat.opacity = THREE.MathUtils.damp(r.labelDepthMat.opacity, 0, 7.0, delta);

            if (r.labelFrontMat.opacity < 0.02) {
              r.labelGroup.visible = false;
              r.labelFrontMat.opacity = 0;
              r.labelDepthMat.opacity = 0;
            }
          }

          const towerStage = r.topic.group === 'skills' ? leftRecallStage : rightRecallStage;
          const magnetBoosted = towerStage >= 2 && r.mode === 'recalling';
          const overloadBoosted = towerStage === 3 && r.mode === 'recalling';

          // Strict original bottom-to-top tower order: wait calmly floating in background while any lower ring is unseated
          // When magnetized (Stage 2) or overloaded (Stage 3), rings converge into an aligned vertical queue directly above the pole
          const waitingForLower = ringSims.some((lower) => {
            if (lower.towerX !== r.towerX || lower.slotIndex >= r.slotIndex) return false;
            if (lower.mode === 'stacked' || lower.mode === 'scattered') return false;
            if (magnetBoosted) {
              const lowerAligned =
                Math.hypot(lower.pos.x - lower.towerX, lower.pos.z) < (overloadBoosted ? 0.24 : 0.18) &&
                lower.pos.y < TOWER_CLEAR_Y - (overloadBoosted ? 0.04 : 0.12);
              return !lowerAligned;
            }
            return true;
          });

          if (waitingForLower) {
            if (magnetBoosted) {
              const queueX = r.towerX + Math.sin(elapsed * 2.2 + r.phase) * 0.04;
              const queueY = TOWER_CLEAR_Y + 0.12 + r.slotIndex * 0.24;
              const queueZ = Math.cos(elapsed * 2.0 + r.phase) * 0.04;
              const qDist = Math.hypot(r.pos.x - queueX, r.pos.z - queueZ);
              const qRate = overloadBoosted
                ? THREE.MathUtils.lerp(8.5, 18.0, THREE.MathUtils.clamp(qDist / 2.2, 0, 1))
                : THREE.MathUtils.lerp(5.2, 11.5, THREE.MathUtils.clamp(qDist / 2.0, 0, 1));

              r.pos.x = THREE.MathUtils.damp(r.pos.x, queueX, qRate, delta);
              r.pos.z = THREE.MathUtils.damp(r.pos.z, queueZ, qRate, delta);
              r.pos.y = THREE.MathUtils.damp(r.pos.y, queueY, overloadBoosted ? 11.5 : 7.2, delta);
              r.rot.x = THREE.MathUtils.damp(r.rot.x, 0, overloadBoosted ? 11.0 : 7.0, delta);
              r.rot.z = THREE.MathUtils.damp(r.rot.z, 0, overloadBoosted ? 11.0 : 7.0, delta);
              r.rot.y += (overloadBoosted ? 1.8 : 1.2) * delta;
            } else {
              const targetX = pocket.x + Math.sin(elapsed * 1.2 + r.wanderSeed) * 0.28;
              const targetY = pocket.y + Math.cos(elapsed * 1.05 + r.phase) * 0.22;
              const targetZ = pocket.z + Math.sin(elapsed * 0.9 + r.phase) * 0.16;

              r.pos.x = THREE.MathUtils.damp(r.pos.x, targetX, 3.6, delta);
              r.pos.y = THREE.MathUtils.damp(r.pos.y, targetY, 3.6, delta);
              r.pos.z = THREE.MathUtils.damp(r.pos.z, targetZ, 3.6, delta);
              r.rot.x = THREE.MathUtils.damp(r.rot.x, Math.sin(elapsed * 1.25 + r.phase) * 0.26, 4, delta);
              r.rot.z = THREE.MathUtils.damp(r.rot.z, Math.cos(elapsed * 1.1 + r.phase) * 0.24, 4, delta);
              r.rot.y += 0.6 * delta;
            }
          } else {
            // Fast approach from afar, smoothly decreasing speed as it closes in on the tower and settles down onto stackY
            const horizDist = Math.hypot(r.pos.x - r.towerX, r.pos.z);
            const targetY = horizDist > 0.22 ? Math.max(stackY, TOWER_CLEAR_Y) : stackY;

            const farFactor = THREE.MathUtils.clamp(horizDist / 2.2, 0, 1);
            const horizRate = overloadBoosted
              ? THREE.MathUtils.lerp(9.0, 21.0, farFactor)
              : magnetBoosted
                ? THREE.MathUtils.lerp(5.4, 14.0, farFactor)
                : THREE.MathUtils.lerp(2.4, 7.6, farFactor * farFactor);
            const vertDist = Math.abs(targetY - r.pos.y);
            const vertFactor = THREE.MathUtils.clamp(vertDist / 1.8, 0, 1);
            const vertRate = overloadBoosted
              ? THREE.MathUtils.lerp(10.0, 17.5, vertFactor)
              : magnetBoosted
                ? THREE.MathUtils.lerp(6.4, 11.2, vertFactor)
                : horizDist > 0.22
                  ? THREE.MathUtils.lerp(3.2, 6.4, farFactor)
                  : THREE.MathUtils.lerp(2.4, 5.2, vertFactor);

            r.pos.x = THREE.MathUtils.damp(r.pos.x, r.towerX, horizRate, delta);
            r.pos.z = THREE.MathUtils.damp(r.pos.z, 0, horizRate, delta);
            r.pos.y = THREE.MathUtils.damp(r.pos.y, targetY, vertRate, delta);

            r.rot.x = THREE.MathUtils.damp(r.rot.x, 0, overloadBoosted ? 13.0 : magnetBoosted ? 9.0 : 5.2, delta);
            r.rot.z = THREE.MathUtils.damp(r.rot.z, 0, overloadBoosted ? 13.0 : magnetBoosted ? 9.0 : 5.2, delta);
            r.rot.y += (overloadBoosted ? 1.65 : magnetBoosted ? 1.05 : 0.55) * delta;

            if (horizDist < 0.035 && Math.abs(r.pos.y - stackY) < 0.03) {
              r.pos.set(r.towerX, stackY, 0);
              r.mode = 'stacked';
              r.labelGroup.visible = false;
              r.labelFrontMat.opacity = 0;
              r.labelDepthMat.opacity = 0;
            }
          }
        }

        if (r.mode === 'stacked') {
          const bobY = stackY + Math.sin(elapsed * 2.1 + r.phase) * 0.018;
          const horizDist = Math.hypot(r.pos.x - r.towerX, r.pos.z);
          const targetY = horizDist > 0.35 ? Math.max(bobY, SEABED_Y + 3.25) : bobY;

          r.pos.x = THREE.MathUtils.damp(r.pos.x, r.towerX, 5.5, delta);
          r.pos.z = THREE.MathUtils.damp(r.pos.z, 0, 5.5, delta);
          r.pos.y = THREE.MathUtils.damp(r.pos.y, targetY, horizDist > 0.35 ? 4.5 : 6.5, delta);

          r.rot.x = THREE.MathUtils.damp(r.rot.x, Math.sin(elapsed * 1.4 + r.phase) * 0.035, 6, delta);
          r.rot.z = THREE.MathUtils.damp(r.rot.z, Math.cos(elapsed * 1.2 + r.phase) * 0.035, 6, delta);
          r.rot.y += delta * 0.18;
        }

        r.group.position.copy(r.pos);
        r.group.rotation.copy(r.rot);
      }

      // Check whether rings on each tower are settled and normal
      let leftUnstacked = false;
      let rightUnstacked = false;
      for (const r of ringSims) {
        if (r.topic.group === 'skills') {
          if (r.mode !== 'stacked' || r.launchWait > 0 || r.flipRemaining > 0) {
            leftUnstacked = true;
          }
        } else {
          if (r.mode !== 'stacked' || r.launchWait > 0 || r.flipRemaining > 0) {
            rightUnstacked = true;
          }
        }
      }

      const leftWire = floorWires.find((w) => w.side === 'left');
      if (leftWire && leftWire.pulses.length > 0) leftUnstacked = true;
      const rightWire = floorWires.find((w) => w.side === 'right');
      if (rightWire && rightWire.pulses.length > 0) rightUnstacked = true;

      if (leftJetBoost > 0.05 || leftJetShowcaseTimer > 0) leftUnstacked = true;
      if (rightJetBoost > 0.05 || rightJetShowcaseTimer > 0) rightUnstacked = true;

      const anyUnstacked = leftUnstacked || rightUnstacked;
      const leftNormal = !leftUnstacked;
      const rightNormal = !rightUnstacked;

      if (leftNormal) leftRecallStage = 0;
      if (rightNormal) rightRecallStage = 0;

      if (leftNormal !== lastLeftNormal || rightNormal !== lastRightNormal) {
        lastLeftNormal = leftNormal;
        lastRightNormal = rightNormal;
        setTowerNormals({ left: leftNormal, right: rightNormal });
      }

      if (!anyUnstacked) {
        setScattered((prev) => (prev ? false : prev));
      }

      // Stage 2: Blue & Purple magnetization + rising noodle steam waves
      // Stage 3: Red system overload on tower + anime anger tension marks
      for (let i = 0; i < towerMagnetRigs.length; i++) {
        const rig = towerMagnetRigs[i];
        const sideStage = i === 0 ? leftRecallStage : rightRecallStage;
        const sideUnstacked = i === 0 ? leftUnstacked : rightUnstacked;
        const p = towerPowers[i];

        const targetMag = sideStage >= 2 && sideUnstacked ? 1 : 0;
        const targetOverload = sideStage === 3 && sideUnstacked ? 1 : 0;
        p.mag = THREE.MathUtils.damp(p.mag, targetMag, targetMag > 0 ? 11.0 : 5.0, delta);
        p.overload = THREE.MathUtils.damp(p.overload, targetOverload, targetOverload > 0 ? 13.0 : 5.5, delta);

        const steamMix = p.mag * (1 - p.overload);
        const angerMix = p.mag * p.overload;

        _colorTarget.copy(rig.baseAccentColor).lerp(_overloadRed, p.overload);
        rig.plinthWallMat.emissive.copy(_colorTarget);
        rig.nozzleMat.emissive.copy(_colorTarget);
        rig.rodMat.emissive.copy(_colorTarget);
        rig.finialMat.color.copy(_colorTarget);
        rig.finialMat.emissive.copy(_colorTarget);

        rig.plinthWallMat.emissiveIntensity = p.mag * (0.14 + p.overload * 0.16);
        rig.nozzleMat.emissiveIntensity = p.mag * (0.52 + p.overload * 0.45);
        rig.rodMat.emissiveIntensity = p.mag * (0.36 + p.overload * 0.40);
        rig.finialMat.emissiveIntensity = 0.55 + p.overload * 0.65;

        for (const s of rig.steamMarks) {
          if (steamMix <= 0.015) {
            s.mesh.visible = false;
            s.mat.opacity = 0;
          } else {
            s.mesh.visible = true;
            const cycle = (elapsed * 0.72 + s.phaseOffset) % 1;
            const fade = Math.sin(cycle * Math.PI);
            s.mesh.position.y = s.baseY + cycle * 0.16;
            s.mat.opacity = steamMix * fade * 0.88;
            s.mesh.scale.setScalar(s.baseScale * (0.9 + Math.sin(elapsed * 4.5 + s.phaseOffset) * 0.08));
            s.mesh.lookAt(camera.position);
          }
        }

        for (const a of rig.angerMarks) {
          if (angerMix <= 0.015) {
            a.mesh.visible = false;
            a.mat.opacity = 0;
          } else {
            a.mesh.visible = true;
            const pulse = Math.pow(0.5 + 0.5 * Math.sin(elapsed * 18 + a.phaseOffset), 1.5);
            a.mat.opacity = angerMix * (0.72 + pulse * 0.28);
            a.mesh.scale.setScalar(a.baseScale * (0.86 + pulse * 0.30));
            a.mesh.lookAt(camera.position);
          }
        }
      }

      // Update Two Atomic Blowfishes swimming smooth figure-eight loops (+ wave collision puff)
      fishes.forEach((fish, idx) => {
        const t = elapsed * fish.speed + fish.phaseOffset;
        const pathScaleX = idx === 0 ? 3.15 : 2.75;
        const pathScaleZ = idx === 0 ? 0.95 : 1.15;

        const nextX = Math.sin(t) * pathScaleX;
        const nextZ = Math.sin(t * 2.0) * pathScaleZ + (idx === 0 ? 0.25 : -0.2);
        const nextY = fish.yBase + Math.sin(t * 1.7) * 0.42;

        if (waveActive && !fishWaveHit[idx]) {
          const distToFish = Math.hypot(nextX - WAVE_ORIGIN_X, nextY - WAVE_ORIGIN_Y);
          if (waveRadius >= distToFish) {
            fishWaveHit[idx] = true;
            fish.puffAmount = 1.0;
          }
        }

        _vecA.copy(fish.root.position);
        _vecB.set(nextX, nextY, nextZ);
        fish.root.position.copy(_vecB);

        // Smooth heading orientation along swim tangent
        _vecB.sub(_vecA);
        if (_vecB.lengthSq() > 0.000001) {
          const yaw = Math.atan2(-_vecB.z, _vecB.x);
          const pitch = THREE.MathUtils.clamp(_vecB.y * 8.0, -0.35, 0.35);
          fish.root.rotation.y = yaw;
          fish.root.rotation.z = pitch;
        }

        // Tail & pectoral fin oscillation
        fish.tailPivot.rotation.y = Math.sin(elapsed * 7.5 + fish.phaseOffset) * 0.42;
        fish.leftFin.rotation.y = Math.sin(elapsed * 6.0 + fish.phaseOffset) * 0.35;
        fish.rightFin.rotation.y = -Math.sin(elapsed * 6.0 + fish.phaseOffset) * 0.35;

        // Spin atomic electron orbital rings
        fish.orbitRingA.rotation.z += delta * 1.9;
        fish.orbitRingB.rotation.z -= delta * 1.5;

        // Blowfish puff reaction
        fish.puffAmount = THREE.MathUtils.damp(fish.puffAmount, 0, 1.8, delta);
        const puffScale = fish.baseScale * (1 + fish.puffAmount * 0.16);
        fish.root.scale.setScalar(puffScale);
        for (const s of fish.spineAtoms) {
          s.mesh.position.copy(s.basePos).multiplyScalar(1 + fish.puffAmount * 0.28);
        }
      });

      // Update Instanced Aquarium Bubbles
      for (let i = 0; i < bubbleCount; i++) {
        const b = bubbles[i];
        const boost =
          b.nozzleSide === 'left' ? leftJetBoost : b.nozzleSide === 'right' ? rightJetBoost : 0;

        b.y += (b.vy + boost * 2.8) * delta;
        const wobbleX = Math.sin(elapsed * 3.1 + b.wobbleSeed) * 0.08;
        const wobbleZ = Math.cos(elapsed * 2.7 + b.wobbleSeed) * 0.08;

        if (b.y > 2.65) {
          b.y = SEABED_Y + 0.26;
          if (b.nozzleSide === 'left') {
            b.x = LEFT_TOWER_X + (Math.random() - 0.5) * 0.95;
            b.z = (Math.random() - 0.5) * 0.95;
          } else if (b.nozzleSide === 'right') {
            b.x = RIGHT_TOWER_X + (Math.random() - 0.5) * 0.95;
            b.z = (Math.random() - 0.5) * 0.95;
          } else {
            b.x = (Math.random() - 0.5) * 7.8;
            b.z = (Math.random() - 0.5) * 1.6;
          }
        }

        _dummy.position.set(b.x + wobbleX, b.y, b.z + wobbleZ);
        _dummy.scale.setScalar(b.radius * (1 + boost * 0.25));
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        bubblesMesh.setMatrixAt(i, _dummy.matrix);
      }
      bubblesMesh.instanceMatrix.needsUpdate = true;

      // Subtle camera breathing
      camera.position.x = Math.sin(elapsed * 0.28) * 0.16;
      camera.position.y = 0.85 + Math.cos(elapsed * 0.22) * 0.08;
      camera.lookAt(0, -0.2, 0);
    };

    const renderFrame = () => {
      renderer.render(scene, camera);
    };

    // Pause simulation when scrolled out of viewport to save GPU/CPU
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const wasVisible = isInViewport;
        isInViewport = entry.isIntersecting;
        if (!wasVisible && isInViewport && !prefersReducedMotion && !disposed) {
          clock.getDelta(); // reset delta jump
          scheduleNext();
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const scheduleNext = () => {
      if (disposed || !isInViewport || prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed || !isInViewport) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      stepSimulation(elapsed, delta);
      renderFrame();
      scheduleNext();
    };

    const applyThemeImmediate = (dark: boolean) => {
      (scene.background as THREE.Color).copy(dark ? darkBg : lightBg);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }
      seabedMat.color.copy(dark ? darkSeabed : lightSeabed);
      pebbleMat.color.copy(dark ? darkPebbleTint : lightPebbleTint);
      hemiLight.color.copy(dark ? darkHemiSky : lightHemiSky);
      hemiLight.groundColor.copy(dark ? darkHemiGround : lightHemiGround);
      hemiLight.intensity = dark ? 0.9 : 1.15;
      renderer.render(scene, camera);
    };
    syncThemeRef.current = applyThemeImmediate;

    if (prefersReducedMotion) {
      stepSimulation(0.8, 0.016);
      renderFrame();
    } else {
      tick();
    }

    return () => {
      syncThemeRef.current = null;
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('click', onClick);

      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
      causticTex.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section
      id="skills"
      className="relative z-10 max-w-6xl mx-auto px-6 py-20 md:py-24 border-t border-amber-600/25 dark:border-amber-400/30"
    >
      <div className="relative max-w-2xl mb-10 rounded-2xl p-5 sm:p-6 backdrop-blur-md bg-white/60 dark:bg-[#0c0915]/68 border border-amber-600/35 dark:border-amber-400/40 shadow-[0_4px_28px_rgba(0,0,0,0.06),0_0_18px_rgba(245,158,11,0.09)] dark:shadow-[0_4px_34px_rgba(0,0,0,0.7),0_0_22px_rgba(245,158,11,0.14)] overflow-hidden">
        <CastleCornerBrackets />
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141416] dark:text-[#F4F4F6] text-balance">
          Skills &amp; Areas of Interest
        </h2>
        <p className="mt-2 text-sm sm:text-base text-[#52525B] dark:text-[#A1A1AA]">
          Core skill stack on the left, rabbit holes on the right.
        </p>
        <p className="mt-1.5 text-xs sm:text-sm font-mono italic text-[#0066cc] dark:text-[#60a5fa]">
          // Hover on the rings or click from the tables
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[225px_1fr_225px] gap-5 items-stretch">
        {/* Left Column: Skills */}
        <div className="relative order-2 lg:order-1 rounded-2xl p-5 backdrop-blur-md bg-white/65 dark:bg-[#0c0915]/72 border border-amber-600/35 dark:border-amber-400/40 shadow-[0_4px_24px_rgba(0,0,0,0.06),0_0_15px_rgba(245,158,11,0.08)] dark:shadow-[0_4px_28px_rgba(0,0,0,0.65),0_0_18px_rgba(245,158,11,0.12)] flex flex-col justify-between overflow-hidden">
          <CastleCornerBrackets />
          <div>
            <h3 className="font-display text-xl font-bold tracking-tight rgb-gamer-text">
              Skills
            </h3>

            <ul className="mt-4 space-y-2">
              {SKILLS_TOPICS.map((topic) => {
                const isActive =
                  hoveredTopic?.id === topic.id || selectedTopic?.id === topic.id;
                return (
                  <li key={topic.id}>
                    <button
                      type="button"
                      onMouseEnter={() => handleHover(topic)}
                      onMouseLeave={() => handleHover(null)}
                      onClick={() => handleTopicClick(topic)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left text-sm font-medium transition-colors duration-150 ${
                        isActive
                          ? 'border-[#3B82F6] bg-[#3B82F6]/10 text-[#141416] dark:text-[#F4F4F6]'
                          : 'border-black/8 dark:border-white/8 bg-[#EFECE6]/45 dark:bg-[#13161E]/70 text-[#141416] dark:text-[#E4E4E7] hover:border-[#3B82F6]/50'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: topic.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{topic.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="mt-5 pt-4 border-t border-black/8 dark:border-white/10 text-xs text-[#52525B] dark:text-[#A1A1AA]">
            More tools &amp; languages still being added.
          </p>
        </div>

        {/* Center Column: Interactive 3D Aquarium Tank */}
        <div className="order-1 lg:order-2 relative h-[410px] sm:h-[460px] lg:h-[490px] rounded-2xl overflow-hidden border border-amber-600/35 dark:border-amber-400/40 bg-[#2f7d6f] dark:bg-[#1a0709] shadow-xl">
          <CastleCornerBrackets />
          {/* Isolated WebGL mount container */}
          <div ref={mountRef} className="absolute inset-0" />

          {/* Self-explanatory visual pointer cues (fade gently out during active hover, jet firing, unstacked rings, or scatter) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
              allRingsNormal && !hoveredTopic ? 'opacity-85' : 'opacity-0'
            } ${isDark ? 'text-amber-100/85' : 'text-teal-50/90'}`}
          >
            {/* Left rings callout + 90s bouncy arrow pointing closely at the Skills tower */}
            <div className="flex items-center gap-1 absolute left-2 sm:left-[6.5%] md:left-[8.5%] top-[36%] sm:top-[49%]">
              <span className="text-[11px] font-mono-tabular font-semibold tracking-tight">Click</span>
              <svg width="26" height="16" viewBox="0 0 26 16" fill="none" className="animate-retro-right">
                <path
                  d="M2 8H22"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M16 3L23 8L16 13"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Right rings callout + 90s bouncy arrow pointing closely at the Interests tower */}
            <div className="flex items-center gap-1 absolute right-2 sm:right-[6.5%] md:right-[8.5%] top-[36%] sm:top-[49%]">
              <svg width="26" height="16" viewBox="0 0 26 16" fill="none" className="animate-retro-left">
                <path
                  d="M24 8H4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M10 3L3 8L10 13"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-[11px] font-mono-tabular font-semibold tracking-tight">Click</span>
            </div>
          </div>

          {/* Integrated Bottom Control Dock: Left Jet • [Recall Skills -- Thread -- Scatter / Recall All -- Thread -- Recall Interests] • Right Jet */}
          <div className="absolute bottom-2.5 inset-x-2.5 sm:bottom-3 sm:inset-x-3.5 z-10 pointer-events-none h-10">
            {/* Left Jet Button: permanently pinned to bottom-left */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleJetClick('left');
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute left-0 bottom-0 pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-[#091422]/90 hover:bg-[#0f2238]/95 border border-white/15 px-3 py-2 text-xs font-semibold text-[#F4F4F6] shadow-md transition-all active:scale-95 whitespace-nowrap cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-[#38bdf8]" aria-hidden="true" />
              <span>Left Jet</span>
            </button>

            {/* Center Controls: Scatter Capsule is PERMANENTLY centered at dead-center; Sub-Recalls sprout outward via absolute offsets */}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-0 flex items-center justify-center pointer-events-none">
              <div className="relative flex items-center justify-center">
                {/* Left Tower Sub-Recall (Skills): anchored to the left of the Scatter capsule, leaving Scatter position 100% constant */}
                {showLeftSubRecall && (
                  <div className="absolute right-full top-1/2 -translate-y-1/2 flex items-center animate-in fade-in zoom-in-95 duration-150 pointer-events-none">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        apiRef.current?.recallTower('left');
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      title="Recall Skills tower rings (repeated clicks activate magnetic and overload recall)"
                      className="group/recall-left pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#091422]/95 hover:bg-[#0f2238] border border-sky-400/40 text-sky-200 text-xs font-semibold shadow-lg backdrop-blur-md transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-sky-400 group-hover/recall-left:-rotate-45 transition-transform" aria-hidden="true" />
                      <span className="font-mono-tabular">Recall</span>
                      <span className="text-[10px] text-sky-300/80 font-mono hidden sm:inline">Skills</span>
                    </button>

                    {/* Thin thread connecting Left Sub-Recall button to the central Scatter button with distance */}
                    <div className="flex items-center px-1.5" aria-hidden="true">
                      <div className="w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]" />
                      <div className="w-3 sm:w-5 h-[1.5px] bg-gradient-to-r from-sky-400 via-sky-300/70 to-white/40" />
                      <div className="w-1 h-1 rounded-full bg-white/60" />
                    </div>
                  </div>
                )}

                {/* Standalone Central Scatter / Recall All Button Capsule: position NEVER moves regardless of sub-buttons */}
                <div className="pointer-events-auto rounded-xl bg-[#091422]/95 border border-white/15 px-3 py-1.5 flex items-center shadow-lg backdrop-blur-md">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (scattered || (!towerNormals.left && !towerNormals.right)) {
                        apiRef.current?.collectAll();
                      } else {
                        setScattered(true);
                        setTowerNormals({ left: false, right: false });
                        apiRef.current?.scatterAll();
                      }
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 text-xs text-[#F4F4F6] font-medium transition-colors whitespace-nowrap cursor-pointer hover:text-white"
                  >
                    {scattered || (!towerNormals.left && !towerNormals.right) ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Recall All</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                        <span>Scatter</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Right Tower Sub-Recall (Interests): anchored to the right of the Scatter capsule, leaving Scatter position 100% constant */}
                {showRightSubRecall && (
                  <div className="absolute left-full top-1/2 -translate-y-1/2 flex items-center animate-in fade-in zoom-in-95 duration-150 pointer-events-none">
                    {/* Thin thread connecting from central Scatter button to Right Sub-Recall button with distance */}
                    <div className="flex items-center px-1.5" aria-hidden="true">
                      <div className="w-1 h-1 rounded-full bg-white/60" />
                      <div className="w-3 sm:w-5 h-[1.5px] bg-gradient-to-r from-white/40 via-violet-300/70 to-violet-400" />
                      <div className="w-1.5 h-1.5 rounded-full bg-violet-400 shadow-[0_0_6px_#a78bfa]" />
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        apiRef.current?.recallTower('right');
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      title="Recall Interests tower rings (repeated clicks activate magnetic and overload recall)"
                      className="group/recall-right pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#091422]/95 hover:bg-[#0f2238] border border-violet-400/40 text-violet-200 text-xs font-semibold shadow-lg backdrop-blur-md transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <span className="text-[10px] text-violet-300/80 font-mono hidden sm:inline">Interests</span>
                      <span className="font-mono-tabular">Recall</span>
                      <RotateCcw className="w-3.5 h-3.5 text-violet-400 group-hover/recall-right:rotate-45 transition-transform" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Jet Button: permanently pinned to bottom-right */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleJetClick('right');
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute right-0 bottom-0 pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-[#091422]/90 hover:bg-[#0f2238]/95 border border-white/15 px-3 py-2 text-xs font-semibold text-[#F4F4F6] shadow-md transition-all active:scale-95 whitespace-nowrap cursor-pointer"
            >
              <span>Right Jet</span>
              <span className="w-2 h-2 rounded-full bg-[#a78bfa]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Column: Areas of Interest */}
        <div className="relative order-3 rounded-2xl p-5 backdrop-blur-md bg-white/65 dark:bg-[#0c0915]/72 border border-amber-600/35 dark:border-amber-400/40 shadow-[0_4px_24px_rgba(0,0,0,0.06),0_0_15px_rgba(245,158,11,0.08)] dark:shadow-[0_4px_28px_rgba(0,0,0,0.65),0_0_18px_rgba(245,158,11,0.12)] flex flex-col justify-between overflow-hidden">
          <CastleCornerBrackets />
          <div>
            <h3 className="font-display text-xl font-bold tracking-tight rgb-gamer-text">
              Areas of Interest
            </h3>

            <ul className="mt-4 space-y-2">
              {INTEREST_TOPICS.map((topic) => {
                const isActive =
                  hoveredTopic?.id === topic.id || selectedTopic?.id === topic.id;
                return (
                  <li key={topic.id}>
                    <button
                      type="button"
                      onMouseEnter={() => handleHover(topic)}
                      onMouseLeave={() => handleHover(null)}
                      onClick={() => handleTopicClick(topic)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left text-sm font-medium transition-colors duration-150 ${
                        isActive
                          ? 'border-[#8B5CF6] bg-[#8B5CF6]/10 text-[#141416] dark:text-[#F4F4F6]'
                          : 'border-black/8 dark:border-white/8 bg-[#EFECE6]/45 dark:bg-[#13161E]/70 text-[#141416] dark:text-[#E4E4E7] hover:border-[#8B5CF6]/50'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: topic.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{topic.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="mt-5 pt-4 border-t border-black/8 dark:border-white/10 text-xs text-[#52525B] dark:text-[#A1A1AA]">
            Exploring deeper systems &amp; applied models.
          </p>
        </div>
      </div>
    </section>
  );
}
