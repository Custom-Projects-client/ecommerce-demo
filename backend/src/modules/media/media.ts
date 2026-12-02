/**
 * Generates SVG jewellery illustrations so the demo needs no external image hosting.
 * URLs are deterministic: /media/product/<shape>/<metal>/<view>/<seed>.svg
 */
import { Router, type Response } from 'express';

export const SHAPES = [
  'ring', 'signet', 'earrings', 'necklace', 'pendant', 'bangle', 'kada', 'bracelet', 'chain',
  'mangalsutra', 'nosepin', 'anklet', 'tikka', 'coin', 'diya',
] as const;
export type Shape = (typeof SHAPES)[number];

export const METALS = ['yellow-gold', 'rose-gold', 'white-gold', 'silver'] as const;
export type Metal = (typeof METALS)[number];

const METAL_STOPS: Record<Metal, [string, string, string, string]> = {
  'yellow-gold': ['#FFF1B8', '#E8B931', '#B8860B', '#7A5A0A'],
  'rose-gold': ['#FFE1D6', '#E7A08A', '#B76E5A', '#7C4436'],
  'white-gold': ['#FFFFFF', '#DCE1E8', '#A9B2BF', '#6E7886'],
  silver: ['#FFFFFF', '#E3E6EA', '#AEB4BC', '#6B727B'],
};

const GEMS = [
  { name: 'diamond', stops: ['#FFFFFF', '#E6F4FF', '#A8C8E8'] },
  { name: 'ruby', stops: ['#FFB3C1', '#D7263D', '#7A0B1E'] },
  { name: 'emerald', stops: ['#B8F5D0', '#1F9D61', '#0B4F2F'] },
  { name: 'sapphire', stops: ['#B8D4FF', '#2753C9', '#0E2466'] },
  { name: 'pearl', stops: ['#FFFFFF', '#F4EEE6', '#D9CFC2'] },
] as const;

const BACKGROUNDS = ['#F8F1E7', '#F4E7EA', '#EAF1EC', '#EEF0F7', '#F7EEE2', '#F2ECF5'];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => n.toFixed(1);

function defs(metal: Metal, gemIdx: number, bg: string, dark: boolean) {
  const m = METAL_STOPS[metal];
  const g = GEMS[gemIdx].stops;
  return `<defs>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${m[0]}"/><stop offset="0.35" stop-color="${m[1]}"/>
      <stop offset="0.7" stop-color="${m[2]}"/><stop offset="1" stop-color="${m[3]}"/>
    </linearGradient>
    <linearGradient id="metalH" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${m[3]}"/><stop offset="0.3" stop-color="${m[1]}"/>
      <stop offset="0.5" stop-color="${m[0]}"/><stop offset="0.7" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[3]}"/>
    </linearGradient>
    <radialGradient id="gem" cx="0.35" cy="0.3" r="0.8">
      <stop offset="0" stop-color="${g[0]}"/><stop offset="0.5" stop-color="${g[1]}"/><stop offset="1" stop-color="${g[2]}"/>
    </radialGradient>
    <radialGradient id="pearl" cx="0.35" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset="0.6" stop-color="#F3ECE2"/><stop offset="1" stop-color="#CFC3B3"/>
    </radialGradient>
    <radialGradient id="bg" cx="0.5" cy="0.42" r="0.75">
      <stop offset="0" stop-color="${dark ? '#4A2233' : '#FFFFFF'}"/><stop offset="1" stop-color="${bg}"/>
    </radialGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>`;
}

function gem(cx: number, cy: number, r: number, fill = 'url(#gem)') {
  const pts = [
    [cx - r, cy - r * 0.25], [cx - r * 0.55, cy - r * 0.8], [cx + r * 0.55, cy - r * 0.8],
    [cx + r, cy - r * 0.25], [cx, cy + r],
  ].map((p) => p.map(f).join(',')).join(' ');
  return `<g><polygon points="${pts}" fill="${fill}" stroke="rgba(255,255,255,0.7)" stroke-width="2"/>
    <polyline points="${f(cx - r)},${f(cy - r * 0.25)} ${f(cx + r)},${f(cy - r * 0.25)}" stroke="rgba(255,255,255,0.6)" stroke-width="2" fill="none"/>
    <polyline points="${f(cx - r * 0.55)},${f(cy - r * 0.8)} ${f(cx - r * 0.25)},${f(cy - r * 0.25)} ${f(cx)},${f(cy + r)} ${f(cx + r * 0.25)},${f(cy - r * 0.25)} ${f(cx + r * 0.55)},${f(cy - r * 0.8)}" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" fill="none"/>
    <circle cx="${f(cx - r * 0.35)}" cy="${f(cy - r * 0.45)}" r="${f(r * 0.12)}" fill="#fff" opacity="0.9"/></g>`;
}

function roundGem(cx: number, cy: number, r: number, gemIdx: number) {
  const fill = GEMS[gemIdx].name === 'pearl' ? 'url(#pearl)' : 'url(#gem)';
  return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}" stroke="url(#metal)" stroke-width="${f(Math.max(2, r * 0.25))}"/>
    <circle cx="${f(cx - r * 0.35)}" cy="${f(cy - r * 0.35)}" r="${f(r * 0.22)}" fill="#fff" opacity="0.85"/>`;
}

function bezier(t: number, p0: number[], p1: number[], p2: number[], p3: number[]) {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
}

function along(n: number, p0: number[], p1: number[], p2: number[], p3: number[]) {
  return Array.from({ length: n }, (_, i) => bezier((i + 0.5) / n, p0, p1, p2, p3));
}

const NECK = { p0: [190, 150], p1: [200, 560], p2: [600, 560], p3: [610, 150] };

function chainLinks(points: number[][], rx: number, ry: number, stroke = 'url(#metal)', width = 6) {
  return points
    .map((p, i) => {
      const next = points[Math.min(i + 1, points.length - 1)];
      const prev = points[Math.max(i - 1, 0)];
      const angle = (Math.atan2(next[1] - prev[1], next[0] - prev[0]) * 180) / Math.PI;
      return `<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="${rx}" ry="${i % 2 ? ry * 0.55 : ry}" transform="rotate(${f(angle)} ${f(p[0])} ${f(p[1])})" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
    })
    .join('');
}

function drawShape(shape: Shape, rand: () => number, gemIdx: number): string {
  switch (shape) {
    case 'ring':
      return `<circle cx="400" cy="440" r="150" fill="none" stroke="url(#metalH)" stroke-width="38"/>
        <circle cx="400" cy="440" r="131" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="4"/>
        <path d="M352 300 L370 262 L430 262 L448 300 Z" fill="url(#metal)"/>
        ${gem(400, 245, 62)}
        ${rand() > 0.5 ? `${roundGem(318, 318, 14, gemIdx)}${roundGem(482, 318, 14, gemIdx)}` : ''}`;
    case 'signet':
      return `<circle cx="400" cy="450" r="150" fill="none" stroke="url(#metalH)" stroke-width="46"/>
        <rect x="310" y="235" width="180" height="120" rx="26" fill="url(#metal)" stroke="rgba(0,0,0,0.15)" stroke-width="3"/>
        <rect x="332" y="255" width="136" height="80" rx="16" fill="${rand() > 0.5 ? '#1D1B22' : 'url(#metalH)'}" opacity="0.92"/>
        <text x="400" y="310" text-anchor="middle" font-family="Georgia, serif" font-size="44" fill="url(#metal)" font-weight="bold">S</text>`;
    case 'earrings': {
      const drop = rand() > 0.4;
      const one = (x: number) =>
        drop
          ? `<path d="M${x} 200 q 22 30 0 60" fill="none" stroke="url(#metal)" stroke-width="7"/>
             ${roundGem(x, 270, 18, gemIdx)}
             <line x1="${x}" y1="290" x2="${x}" y2="340" stroke="url(#metal)" stroke-width="6"/>
             <path d="M${x} 340 C ${x - 70} 420, ${x - 50} 520, ${x} 540 C ${x + 50} 520, ${x + 70} 420, ${x} 340 Z" fill="url(#metal)"/>
             <path d="M${x} 372 C ${x - 42} 430, ${x - 30} 500, ${x} 512 C ${x + 30} 500, ${x + 42} 430, ${x} 372 Z" fill="url(#gem)" opacity="0.95"/>
             <circle cx="${x - 14}" cy="430" r="8" fill="#fff" opacity="0.8"/>`
          : `${roundGem(x, 400, 70, gemIdx)}
             ${Array.from({ length: 10 }, (_, i) => {
               const a = (i / 10) * Math.PI * 2;
               return `<circle cx="${f(x + Math.cos(a) * 92)}" cy="${f(400 + Math.sin(a) * 92)}" r="12" fill="url(#metal)"/>`;
             }).join('')}`;
      return one(270) + one(530);
    }
    case 'necklace': {
      const pts = along(26, NECK.p0, NECK.p1, NECK.p2, NECK.p3);
      return `<path d="M${NECK.p0} C ${NECK.p1} ${NECK.p2} ${NECK.p3}" fill="none" stroke="url(#metal)" stroke-width="10"/>
        ${pts.map((p, i) => (i % 2 ? roundGem(p[0], p[1] + 10, 13, gemIdx) : `<circle cx="${f(p[0])}" cy="${f(p[1] + 12)}" r="9" fill="url(#metal)"/>`)).join('')}
        <path d="M400 455 C 350 500, 345 590, 400 640 C 455 590, 450 500, 400 455 Z" fill="url(#metal)"/>
        ${gem(400, 545, 42)}`;
    }
    case 'pendant':
      return `<path d="M250 120 L400 390 L550 120" fill="none" stroke="url(#metal)" stroke-width="5"/>
        <circle cx="400" cy="398" r="16" fill="none" stroke="url(#metal)" stroke-width="8"/>
        <path d="M400 420 C 300 450, 290 600, 400 660 C 510 600, 500 450, 400 420 Z" fill="url(#metal)"/>
        <path d="M400 448 C 330 475, 325 585, 400 628 C 475 585, 470 475, 400 448 Z" fill="${rand() > 0.5 ? 'url(#gem)' : 'url(#metalH)'}"/>
        ${gem(400, 535, 40)}`;
    case 'bangle':
    case 'kada': {
      const w = shape === 'kada' ? 64 : 34;
      const dots = Array.from({ length: shape === 'kada' ? 0 : 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        return roundGem(400 + Math.cos(a) * 200, 400 + Math.sin(a) * 200, 9, gemIdx);
      }).join('');
      const grooves =
        shape === 'kada'
          ? `<circle cx="400" cy="400" r="222" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="3"/>
             <circle cx="400" cy="400" r="178" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="3"/>`
          : '';
      return `<circle cx="400" cy="400" r="200" fill="none" stroke="url(#metalH)" stroke-width="${w}"/>
        <circle cx="400" cy="400" r="${200 - w / 2 + 4}" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="3"/>
        ${grooves}${dots}`;
    }
    case 'bracelet':
    case 'chain':
    case 'anklet': {
      const p0 = [130, 300], p1 = [220, 620], p2 = [580, 620], p3 = [670, 300];
      const pts = along(shape === 'chain' ? 30 : 22, p0, p1, p2, p3);
      const links = chainLinks(pts, shape === 'chain' ? 15 : 20, shape === 'chain' ? 9 : 12, 'url(#metal)', shape === 'chain' ? 6 : 8);
      const charms =
        shape === 'anklet'
          ? pts.filter((_, i) => i % 3 === 1).map((p) => `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(p[0])}" y2="${f(p[1] + 28)}" stroke="url(#metal)" stroke-width="3"/><circle cx="${f(p[0])}" cy="${f(p[1] + 38)}" r="11" fill="url(#metal)"/>`).join('')
          : shape === 'bracelet'
            ? pts.filter((_, i) => i % 4 === 2).map((p) => roundGem(p[0], p[1], 16, gemIdx)).join('')
            : '';
      return links + charms;
    }
    case 'mangalsutra': {
      const pts = along(44, NECK.p0, NECK.p1, NECK.p2, NECK.p3);
      return `${pts.map((p, i) => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${i % 6 === 0 ? 10 : 8}" fill="${i % 6 === 0 ? 'url(#metal)' : '#1B1B1F'}"/>`).join('')}
        <path d="M400 450 L400 480" stroke="url(#metal)" stroke-width="6"/>
        <circle cx="362" cy="530" r="44" fill="url(#metal)"/><circle cx="438" cy="530" r="44" fill="url(#metal)"/>
        <circle cx="362" cy="530" r="26" fill="none" stroke="rgba(0,0,0,0.2)" stroke-width="3"/>
        <circle cx="438" cy="530" r="26" fill="none" stroke="rgba(0,0,0,0.2)" stroke-width="3"/>
        ${gem(400, 600, 22)}`;
    }
    case 'nosepin':
      return `<circle cx="400" cy="430" r="120" fill="none" stroke="url(#metalH)" stroke-width="18"/>
        ${roundGem(400, 300, 48, gemIdx)}
        ${Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return `<circle cx="${f(400 + Math.cos(a) * 66)}" cy="${f(300 + Math.sin(a) * 66)}" r="10" fill="url(#gem)"/>`;
        }).join('')}`;
    case 'tikka':
      return `<path d="M400 90 L400 330" stroke="url(#metal)" stroke-width="6" stroke-dasharray="14 6"/>
        <path d="M300 340 Q 400 300 500 340 Q 520 470 400 560 Q 280 470 300 340 Z" fill="url(#metal)"/>
        ${gem(400, 430, 50)}
        ${[330, 365, 400, 435, 470].map((x) => `<line x1="${x}" y1="${x === 400 ? 560 : 520}" x2="${x}" y2="${x === 400 ? 610 : 570}" stroke="url(#metal)" stroke-width="3"/><circle cx="${x}" cy="${x === 400 ? 625 : 585}" r="14" fill="url(#pearl)"/>`).join('')}`;
    case 'coin':
      return `<circle cx="400" cy="400" r="230" fill="url(#metal)" stroke="rgba(0,0,0,0.15)" stroke-width="4"/>
        <circle cx="400" cy="400" r="200" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="6"/>
        <circle cx="400" cy="400" r="185" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="2" stroke-dasharray="4 8"/>
        <text x="400" y="380" text-anchor="middle" font-family="Georgia, serif" font-size="88" font-weight="bold" fill="rgba(90,60,10,0.55)">${rand() > 0.5 ? '24K' : '22K'}</text>
        <text x="400" y="450" text-anchor="middle" font-family="Georgia, serif" font-size="34" letter-spacing="6" fill="rgba(90,60,10,0.55)">999.9 FINE</text>
        <text x="400" y="510" text-anchor="middle" font-family="Georgia, serif" font-size="26" letter-spacing="10" fill="rgba(90,60,10,0.45)">SWARNIKA</text>`;
    case 'diya':
      return `<path d="M200 420 Q 400 640 600 420 Q 520 470 400 470 Q 280 470 200 420 Z" fill="url(#metal)"/>
        <path d="M250 470 Q 400 560 550 470" fill="none" stroke="rgba(0,0,0,0.15)" stroke-width="4"/>
        <path d="M340 560 L300 650 L500 650 L460 560 Z" fill="url(#metal)"/>
        <ellipse cx="400" cy="655" rx="130" ry="18" fill="url(#metalH)"/>
        <path d="M560 405 C 600 330, 620 300, 600 250 C 650 310, 640 380, 580 420 Z" fill="#FFB020" opacity="0.9"/>
        <path d="M575 400 C 600 350, 610 330, 600 300 C 625 340, 620 380, 590 410 Z" fill="#FFF1A8"/>`;
  }
}

/** Lowest point of each drawing in its 800×800 art space, so pieces sit on their shadow/plinth. */
const ART_BOTTOM: Record<Shape, number> = {
  ring: 608, signet: 622, earrings: 540, necklace: 640, pendant: 660, bangle: 618, kada: 632, bracelet: 640,
  chain: 636, mangalsutra: 622, nosepin: 560, anklet: 664, tikka: 640, coin: 632, diya: 673,
};
const ART_TOP: Record<Shape, number> = {
  ring: 183, signet: 235, earrings: 200, necklace: 150, pendant: 120, bangle: 182, kada: 168, bracelet: 290,
  chain: 290, mangalsutra: 150, nosepin: 238, anklet: 290, tikka: 90, coin: 170, diya: 250,
};

/** Seamless studio sweep colours: [top, bottom]. Quiet, warm neutrals so the metal carries the colour. */
const STUDIO: [string, string][] = [
  ['#F6F4F0', '#E9E5DE'],
  ['#F5F3F1', '#E6E1DC'],
  ['#F3F4F1', '#E2E5DF'],
  ['#F6F2EF', '#EAE2DC'],
];
/** Coloured backdrops for the "styled" third view. */
const STYLED: [string, string][] = [
  ['#E7E9E3', '#D3D8CE'], // sage
  ['#EFE4E1', '#DEC9C4'], // blush clay
  ['#E5E7EC', '#CFD3DB'], // mist blue
  ['#EDE6DA', '#DACDB7'], // sand
];

function studioDefs(top: string, bottom: string, w: number, h: number) {
  return `<linearGradient id="sweep" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${top}"/><stop offset="0.62" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
    </linearGradient>
    <radialGradient id="key" cx="0.5" cy="0.32" r="0.6">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.75"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <mask id="reflMask" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#fade)"/></mask>
    <filter id="contact" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
    <filter id="ambient" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="28"/></filter>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.035 0"/></filter>`;
}

/** Specular sparkles on gems / polished edges. */
function sparkles(rand: () => number, n: number, box: [number, number, number, number]) {
  return Array.from({ length: n }, () => {
    const x = box[0] + rand() * box[2];
    const y = box[1] + rand() * box[3];
    const s = 5 + rand() * 9;
    return `<path d="M${f(x)} ${f(y - s)} L${f(x + s * 0.18)} ${f(y - s * 0.18)} L${f(x + s)} ${f(y)} L${f(x + s * 0.18)} ${f(y + s * 0.18)} L${f(x)} ${f(y + s)} L${f(x - s * 0.18)} ${f(y + s * 0.18)} L${f(x - s)} ${f(y)} L${f(x - s * 0.18)} ${f(y - s * 0.18)} Z" fill="#fff" opacity="${f(0.55 + rand() * 0.4)}"/>`;
  }).join('');
}

/**
 * Product "studio shot": seamless sweep, soft key light, floor reflection, contact shadow.
 * view 1 = hero front, 2 = macro detail, 3 = styled on a coloured backdrop with a display plinth.
 */
export function productSvg(shape: Shape, metal: Metal, view: number, seed: string) {
  const rand = rng(`${seed}:${shape}`);
  const gemIdx = Math.floor(rand() * GEMS.length);
  const [top, bottom] = view === 3 ? STYLED[hash(seed) % STYLED.length] : STUDIO[hash(seed) % STUDIO.length];
  const art = drawShape(shape, rand, gemIdx);
  const scale = view === 2 ? 1.55 : view === 3 ? 0.72 : 0.86;
  const dx = view === 2 ? 40 : 0;
  const mid = (ART_TOP[shape] + ART_BOTTOM[shape]) / 2;
  const dy = view === 2 ? 40 : (view === 3 ? 360 : 390) - (400 + (mid - 400) * scale) ;
  const floorY = Math.round(400 + dy + (ART_BOTTOM[shape] - 400) * scale + (view === 3 ? 6 : 14));
  const plinth =
    view === 3
      ? `<ellipse cx="400" cy="${floorY + 40}" rx="250" ry="34" fill="#000" opacity="0.10" filter="url(#ambient)"/>
         <rect x="170" y="${floorY - 10}" width="460" height="130" rx="6" fill="#FFFFFF" opacity="0.55"/>
         <ellipse cx="400" cy="${floorY - 10}" rx="230" ry="26" fill="#FFFFFF" opacity="0.85"/>`
      : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
    <defs>${studioDefs(top, bottom, 800, 800)}</defs>
    ${defs(metal, gemIdx, bottom, false).replace(/<radialGradient id="bg"[\s\S]*?<\/radialGradient>/, '')}
    <rect width="800" height="800" fill="url(#sweep)"/>
    <rect width="800" height="800" fill="url(#key)"/>
    ${plinth}
    <symbol id="art" viewBox="0 0 800 800" overflow="visible">
      <g transform="translate(${400 + dx} ${400 + dy}) scale(${scale}) translate(-400 -400)">${art}</g>
    </symbol>
    ${view === 2 ? '' : `<g mask="url(#reflMask)" opacity="0.55"><use href="#art" width="800" height="800" transform="translate(0 ${floorY * 2 - 8}) scale(1 -1)"/></g>`}
    ${view === 2 ? '' : `<ellipse cx="400" cy="${floorY}" rx="${f(150 * scale + 30)}" ry="10" fill="#1A1714" opacity="0.16" filter="url(#contact)"/>`}
    <use href="#art" width="800" height="800"/>
    ${sparkles(rand, view === 2 ? 5 : 3, [250 + dx, 200 + dy, 300, 260])}
    <rect width="800" height="800" filter="url(#grain)" opacity="1"/>
  </svg>`;
}

export function categorySvg(shape: Shape, metal: Metal, seed: string) {
  return productSvg(shape, metal, 1, `cat-${seed}`);
}

const BANNER_THEMES: Record<string, { wall: [string, string]; plinth: [string, string]; drape: string; accent: Metal; shape: Shape; gem: number }> = {
  bridal: { wall: ['#EBDDD6', '#D9C3B8'], plinth: ['#F4EEE8', '#D8CCC1'], drape: '#B9584F', accent: 'yellow-gold', shape: 'necklace', gem: 1 },
  diamonds: { wall: ['#E3E6EA', '#C9CFD7'], plinth: ['#F7F7F6', '#D6D9DD'], drape: '#9AA6B6', accent: 'white-gold', shape: 'ring', gem: 0 },
  festive: { wall: ['#EEDFC8', '#DCC39C'], plinth: ['#F6EFE4', '#DDCDB4'], drape: '#B7672E', accent: 'yellow-gold', shape: 'bangle', gem: 1 },
  everyday: { wall: ['#EEE2DC', '#DDC9C0'], plinth: ['#F7F1EE', '#DECFC8'], drape: '#C58F86', accent: 'rose-gold', shape: 'earrings', gem: 4 },
  silver: { wall: ['#DFE5E0', '#C5D0C7'], plinth: ['#F3F5F2', '#D3DAD4'], drape: '#7D9384', accent: 'silver', shape: 'anklet', gem: 0 },
  coins: { wall: ['#E9E1D2', '#D3C4A8'], plinth: ['#F5F0E7', '#D9CCB5'], drape: '#8E6E3A', accent: 'yellow-gold', shape: 'coin', gem: 0 },
  men: { wall: ['#D9D9D6', '#B9BAB6'], plinth: ['#EDEDEB', '#C9CAC6'], drape: '#3E4247', accent: 'yellow-gold', shape: 'kada', gem: 0 },
};

export type BannerLayout = 'portrait' | 'wide' | 'hero';
export type BannerTone = 'light' | 'dark';

/** Horizontal focal point of the hero composition (fraction of width). The frontend aligns object-position to it. */
export const HERO_FOCAL_X = 0.68;

/** Night palettes — the piece is spotlit on a deep wall, like a jeweller's vitrine. */
const DARK: Record<string, { wall: [string, string]; plinth: [string, string]; drape: string }> = {
  bridal: { wall: ['#2B1418', '#12080A'], plinth: ['#4A3F3B', '#211B19'], drape: '#6E1F2C' },
  diamonds: { wall: ['#161C25', '#07090D'], plinth: ['#41464E', '#1B1E23'], drape: '#2E3A4D' },
  festive: { wall: ['#2A1A0E', '#110A05'], plinth: ['#4B4038', '#221C17'], drape: '#7A3E14' },
  everyday: { wall: ['#2A1A1C', '#120A0B'], plinth: ['#4A403E', '#211C1B'], drape: '#6B3B3A' },
  silver: { wall: ['#16201D', '#080C0B'], plinth: ['#424A47', '#1C211F'], drape: '#2F4A40' },
  coins: { wall: ['#24200F', '#0F0D06'], plinth: ['#48443A', '#201E18'], drape: '#6B5420' },
  men: { wall: ['#18191B', '#070708'], plinth: ['#3E4044', '#1A1B1D'], drape: '#2A2C30' },
};

/**
 * Editorial still-life scenes. Portrait 1200×1400 (mobile, tiles, split hero) or wide 1920×1080 (desktop strips).
 * The subject (piece + plinth) is composed so its visual centre sits exactly at the image centre,
 * so `object-fit: cover; object-position: center` never crops it at any aspect ratio.
 */
export function bannerSvg(theme: string, layout: BannerLayout = 'portrait', tone: BannerTone = 'light') {
  const base = BANNER_THEMES[theme] ?? BANNER_THEMES.bridal;
  const dark = tone === 'dark';
  const t = dark ? { ...base, ...(DARK[theme] ?? DARK.bridal) } : base;
  const rand = rng(`banner-${theme}`);
  const hero = layout === 'hero';
  const wide = layout === 'wide' || hero;
  const W = hero ? 2400 : wide ? 1920 : 1200;
  const H = hero ? 1200 : wide ? 1080 : 1400;
  /** Focal point: centred, except the hero layout which reserves the left side for the headline. */
  const cx = hero ? Math.round(W * HERO_FOCAL_X) : W / 2;
  const scale = (t.shape === 'necklace' || t.shape === 'anklet' ? 1.05 : 0.95) * (wide ? 1.02 : 1);
  const plinthW = wide ? 600 : 620;
  const plinthH = wide ? 160 : 200;
  const rx = plinthW / 2;
  const ry = wide ? 36 : 44;
  const pieceH = (ART_BOTTOM[t.shape] - ART_TOP[t.shape]) * scale;
  // Centre the group [piece top … plinth base] on H/2
  const plinthTop = Math.round(H / 2 + (pieceH - plinthH - ry) / 2);
  const pieceY = plinthTop + 6 - (ART_BOTTOM[t.shape] - 400) * scale;
  const d = (y: number) => f(y * (H / 1400)); // scale vertical decoration with canvas height
  const x = (v: number) => f(v * (W / 1200));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">
    <defs>
      ${studioDefs(t.wall[0], t.wall[1], W, H)}
      <linearGradient id="beam" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="plinthSide" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${t.plinth[1]}"/><stop offset="0.35" stop-color="${t.plinth[0]}"/><stop offset="1" stop-color="${t.plinth[1]}"/>
      </linearGradient>
      <linearGradient id="drape" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${t.drape}" stop-opacity="0.95"/><stop offset="0.5" stop-color="${t.drape}" stop-opacity="0.7"/><stop offset="1" stop-color="${t.drape}" stop-opacity="0.9"/>
      </linearGradient>
      <linearGradient id="drapeShine" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${defs(t.accent, t.gem, t.wall[1], false).replace(/<radialGradient id="bg"[\s\S]*?<\/radialGradient>/, '')}
    <rect width="${W}" height="${H}" fill="url(#sweep)"/>
    ${dark ? `<radialGradient id="spot" cx="${f(cx / W)}" cy="0.42" r="0.42"><stop offset="0" stop-color="#FFF4E0" stop-opacity="0.26"/><stop offset="0.55" stop-color="#FFF4E0" stop-opacity="0.06"/><stop offset="1" stop-color="#FFF4E0" stop-opacity="0"/></radialGradient><rect width="${W}" height="${H}" fill="url(#spot)"/>` : ''}
    <polygon points="${x(760)},0 ${W},0 ${W},${d(420)} ${x(380)},${H} 0,${H} 0,${d(1180)}" fill="url(#beam)" opacity="${dark ? 0.08 : 0.55}"/>
    <path d="M-40 ${d(1150)} C ${x(180)} ${d(1010)}, ${x(260)} ${d(1230)}, ${x(520)} ${d(1130)} S ${x(900)} ${d(980)}, ${W + 40} ${d(1110)} L ${W + 40} ${H} L -40 ${H} Z" fill="url(#drape)"/>
    <path d="M-40 ${d(1150)} C ${x(180)} ${d(1010)}, ${x(260)} ${d(1230)}, ${x(520)} ${d(1130)} S ${x(900)} ${d(980)}, ${W + 40} ${d(1110)}" fill="none" stroke="url(#drapeShine)" stroke-width="26" opacity="0.8"/>
    <path d="M-40 ${d(1260)} C ${x(220)} ${d(1160)}, ${x(380)} ${d(1330)}, ${x(640)} ${d(1240)} S ${x(980)} ${d(1150)}, ${W + 40} ${d(1250)}" fill="none" stroke="#000" stroke-opacity="0.07" stroke-width="40"/>
    <ellipse cx="${cx}" cy="${plinthTop + plinthH}" rx="${rx + 50}" ry="${ry}" fill="#000" opacity="0.16" filter="url(#ambient)"/>
    <rect x="${cx - rx}" y="${plinthTop}" width="${plinthW}" height="${plinthH}" fill="url(#plinthSide)"/>
    <ellipse cx="${cx}" cy="${plinthTop + plinthH}" rx="${rx}" ry="${ry}" fill="${t.plinth[1]}"/>
    <ellipse cx="${cx}" cy="${plinthTop}" rx="${rx}" ry="${ry}" fill="${t.plinth[0]}"/>
    <ellipse cx="${cx}" cy="${plinthTop}" rx="${rx}" ry="${ry}" fill="url(#key)" opacity="0.6"/>
    <ellipse cx="${cx}" cy="${plinthTop - 4}" rx="${f(rx * 0.6)}" ry="14" fill="#1A1714" opacity="0.18" filter="url(#contact)"/>
    <g transform="translate(${cx} ${f(pieceY)}) scale(${f(scale)}) translate(-400 -400)">${drawShape(t.shape, rand, t.gem)}</g>
    ${sparkles(rand, 4, [cx - 180, plinthTop - pieceH, 360, pieceH])}
    <rect width="${W}" height="${H}" filter="url(#grain)"/>
  </svg>`;
}

export function brandSvg(name: string) {
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
    ${defs('yellow-gold', 0, '#F8F1E7', false)}
    <circle cx="100" cy="100" r="96" fill="#5B1A2E"/>
    <circle cx="100" cy="100" r="84" fill="none" stroke="url(#metal)" stroke-width="3"/>
    <text x="100" y="122" text-anchor="middle" font-family="Georgia, serif" font-size="62" fill="url(#metal)">${initials}</text>
  </svg>`;
}

function sendSvg(res: Response, svg: string) {
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  // Versioned URLs (?v=…) can be cached forever; unversioned ones only briefly, so artwork updates show up.
  const versioned = typeof res.req.query.v === 'string';
  res.setHeader('Cache-Control', versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
  res.send(svg);
}

const isShape = (s: string): s is Shape => (SHAPES as readonly string[]).includes(s);
const isMetal = (s: string): s is Metal => (METALS as readonly string[]).includes(s);
const clean = (s: string) => s.replace(/\.svg$/, '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 80);

export const mediaRoutes = Router()
  .get('/product/:shape/:metal/:view/:seed', (req, res) => {
    const { shape, metal } = req.params;
    const view = Number(req.params.view);
    if (!isShape(shape) || !isMetal(metal) || ![1, 2, 3].includes(view)) return res.status(404).end();
    sendSvg(res, productSvg(shape, metal, view, clean(req.params.seed)));
  })
  .get('/category/:shape/:metal/:seed', (req, res) => {
    const { shape, metal } = req.params;
    if (!isShape(shape) || !isMetal(metal)) return res.status(404).end();
    sendSvg(res, categorySvg(shape, metal, clean(req.params.seed)));
  })
  .get('/banner/:theme', (req, res) => {
    const layout = req.query.layout === 'wide' || req.query.layout === 'hero' ? req.query.layout : 'portrait';
    sendSvg(res, bannerSvg(clean(req.params.theme), layout, req.query.tone === 'dark' ? 'dark' : 'light'));
  })
  .get('/brand/:name', (req, res) => sendSvg(res, brandSvg(clean(req.params.name).replace(/-/g, ' '))));

export const mediaUrl = {
  product: (shape: Shape, metal: Metal, view: number, seed: string) => `/media/product/${shape}/${metal}/${view}/${seed}.svg`,
  category: (shape: Shape, metal: Metal, seed: string) => `/media/category/${shape}/${metal}/${seed}.svg`,
  banner: (theme: string) => `/media/banner/${theme}.svg`,
  bannerWide: (theme: string) => `/media/banner/${theme}.svg?layout=wide`,
  brand: (slug: string) => `/media/brand/${slug}.svg`,
};
