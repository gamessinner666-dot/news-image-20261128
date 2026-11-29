import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

interface Story {
  id: number;
  tier: 'hero' | 'medium' | 'brief';
  region: RegionCode;
  field: string;
  epistemic: 'OFFICIAL' | 'CONFIRMED' | 'REPORTED' | 'CLAIM';
  location?: string;
  dateline: string;
  coords: [number, number] | null;
  headline?: string;
  summary: string;
  why?: string;
}

type RegionCode = 'EU' | 'SA' | 'ME' | 'AF' | 'LA' | 'NA' | 'EA' | 'OC' | 'GL';

interface BroadsheetData {
  dateLabel: string;
  deck: string;
  kpis: { value: string; region: RegionCode; label: string }[];
  timeline: { time: string; event: string }[];
  dateCheck: { prevDay: string; nextDay: string };
  stories: Story[];
}

const REGION_META: Record<RegionCode, { bar: string; name: string; color: string }> = {
  EU: { bar: 'EUROPE', name: 'Europe', color: '#1D4ED8' },
  SA: { bar: 'S/SE ASIA', name: 'S/SE Asia', color: '#D9531E' },
  ME: { bar: 'MID EAST', name: 'Mid East', color: '#B91C1C' },
  AF: { bar: 'AFRICA', name: 'Africa', color: '#15803D' },
  LA: { bar: 'LATAM', name: 'LatAm', color: '#7E22CE' },
  NA: { bar: 'N. AMERICA', name: 'N. America', color: '#0F766E' },
  EA: { bar: 'E. ASIA', name: 'E. Asia', color: '#B45309' },
  OC: { bar: 'OCEANIA', name: 'Oceania', color: '#0369A1' },
  GL: { bar: 'WORLD', name: 'World', color: '#334155' },
};

const EPISTEMIC_STYLE: Record<Story['epistemic'], { fg: string; bg: string }> = {
  OFFICIAL: { fg: '#1E3A8A', bg: '#EFF6FF' },
  CONFIRMED: { fg: '#166534', bg: '#F0FDF4' },
  REPORTED: { fg: '#92400E', bg: '#FEF3C7' },
  CLAIM: { fg: '#991B1B', bg: '#FEE2E2' },
};

const REGION_ORDER: RegionCode[] = ['EU', 'SA', 'ME', 'AF', 'LA', 'NA', 'EA', 'OC', 'GL'];

const REPO_DIR = path.resolve(import.meta.dirname, '..');
const DATA_PATH = path.join(REPO_DIR, 'data', 'stories.json');
const OUT_PNG = path.join(REPO_DIR, 'entry.png');
const PREVIEW_PNG = path.resolve(REPO_DIR, '..', 'preview-300.png');
const BUILD_DIR = path.join(REPO_DIR, 'build');

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function project(lon: number, lat: number, w = 314, h = 198): [number, number] {
  const lonMin = -170;
  const lonMax = 185;
  const latMax = 76;
  const latMin = -58;
  const x = ((lon - lonMin) / (lonMax - lonMin)) * w;
  const y = ((latMax - lat) / (latMax - latMin)) * h;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function polyPath(coords: [number, number][], w = 314, h = 198): string {
  return (
    coords
      .map(([lon, lat], idx) => {
        const [x, y] = project(lon, lat, w, h);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ') + ' Z'
  );
}

function assertInvariants(data: BroadsheetData): {
  regionCounts: Record<RegionCode, number>;
  fieldCounts: [string, number][];
  heroes: Story[];
  mediums: Story[];
  briefs: Story[];
  mappedPins: Story[];
  mappedDots: Story[];
  globalStories: Story[];
} {
  const stories = data.stories;
  const n = stories.length;
  if (n !== 49) {
    throw new Error(`Expected 49 stories, got ${n}`);
  }

  for (let i = 0; i < n; i++) {
    if (stories[i].id !== i + 1) {
      throw new Error(`Sequential id mismatch at index ${i}: got ${stories[i].id}`);
    }
    const blob = `${stories[i].headline ?? ''} ${stories[i].summary} ${stories[i].why ?? ''}`;
    if (blob.includes('...')) {
      throw new Error(`Ellipsis found in story #${stories[i].id}`);
    }
  }

  const regionCounts = Object.fromEntries(REGION_ORDER.map((r) => [r, 0])) as Record<RegionCode, number>;
  const fieldMap = new Map<string, number>();

  for (const s of stories) {
    regionCounts[s.region] = (regionCounts[s.region] ?? 0) + 1;
    fieldMap.set(s.field, (fieldMap.get(s.field) ?? 0) + 1);
  }

  let regSum = 0;
  for (const r of REGION_ORDER) {
    if (regionCounts[r] < 1) {
      throw new Error(`Region ${r} has < 1 story`);
    }
    regSum += regionCounts[r];
  }
  if (regSum !== n) {
    throw new Error(`Region sum ${regSum} != ${n}`);
  }

  const fieldCounts = [...fieldMap.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (fieldCounts.length !== 18) {
    throw new Error(`Expected 18 distinct fields, got ${fieldCounts.length}`);
  }
  const fieldSum = fieldCounts.reduce((acc, [, c]) => acc + c, 0);
  if (fieldSum !== n) {
    throw new Error(`Field sum ${fieldSum} != ${n}`);
  }

  const heroes = stories.filter((s) => s.tier === 'hero');
  const mediums = stories.filter((s) => s.tier === 'medium');
  const briefs = stories.filter((s) => s.tier === 'brief');
  if (heroes.length !== 3 || mediums.length !== 10 || briefs.length !== 36) {
    throw new Error(`Tier counts invalid: hero=${heroes.length}, medium=${mediums.length}, brief=${briefs.length}`);
  }

  const mappedPins = [...heroes, ...mediums];
  for (const p of mappedPins) {
    if (!p.coords) throw new Error(`Pin #${p.id} missing coords`);
  }
  const mappedDots = briefs.filter((s) => s.coords !== null);
  const globalStories = stories.filter((s) => s.coords === null);
  if (mappedPins.length + mappedDots.length + globalStories.length !== n) {
    throw new Error(`Map count mismatch: pins(${mappedPins.length}) + dots(${mappedDots.length}) + global(${globalStories.length}) != ${n}`);
  }

  let minDist = Infinity;
  let minPair = '';
  for (let i = 0; i < mappedPins.length; i++) {
    for (let j = i + 1; j < mappedPins.length; j++) {
      const a = project(mappedPins[i].coords![0], mappedPins[i].coords![1]);
      const b = project(mappedPins[j].coords![0], mappedPins[j].coords![1]);
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d < minDist) {
        minDist = d;
        minPair = `#${mappedPins[i].id} vs #${mappedPins[j].id}`;
      }
    }
  }
  if (minDist < 14) {
    throw new Error(`Pin overlap detected (${minPair}: ${minDist.toFixed(1)}px < 14px)`);
  }

  const forbiddenTerms = ['United Fidelity Bank', 'Pacific Archer', 'bondi', 'USSF-380', 'Auburn', 'measles'];
  const allStoryText = stories.map((s) => `${s.headline ?? ''} ${s.summary} ${s.why ?? ''}`).join(' ').toLowerCase();
  for (const term of forbiddenTerms) {
    if (allStoryText.includes(term.toLowerCase())) {
      throw new Error(`DATE CHECK term leaked into story text: ${term}`);
    }
  }

  return { regionCounts, fieldCounts, heroes, mediums, briefs, mappedPins, mappedDots, globalStories };
}

function pinBadge(n: number, region: RegionCode, h: number, r = 9.5): string {
  const color = REGION_META[region].color;
  const cx = r + 5.5;
  const cy = h - r - 5.5;
  const fs = r > 8 ? 10.5 : 8.5;
  return `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="#FAF5EA" stroke-width="1.5"/>
    <text x="${cx}" y="${(cy + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Georgia,serif" font-size="${fs}" font-weight="700" fill="#FAF5EA">${n}</text>`;
}

function renderHeroScene(s: Story): string {
  const h = 112;
  if (s.id === 1) {
    // #1 Asadabad School & Mining-Depot Blast — warm dusk ochre-terracotta sky, Hindu Kush ridges, schoolhouse, 3-layer blast plume, ambulance
    return `<svg viewBox="0 0 320 112" width="100%" height="112" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g1sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D99B66"/>
          <stop offset="55%" stop-color="#F2D7B6"/>
          <stop offset="100%" stop-color="#F7EAD6"/>
        </linearGradient>
        <radialGradient id="g1core" cx="50%" cy="62%" r="52%">
          <stop offset="0%" stop-color="#FFFBEB"/>
          <stop offset="40%" stop-color="#F59E0B"/>
          <stop offset="78%" stop-color="#C64732"/>
          <stop offset="100%" stop-color="#7F1D1D" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="320" height="112" fill="url(#g1sky)"/>
      <!-- Far & mid Hindu Kush mountains -->
      <path d="M0,72 L38,44 L76,58 L124,32 L176,52 L228,28 L274,48 L320,35 L320,112 L0,112 Z" fill="#9BB3C2" opacity="0.55"/>
      <path d="M0,82 L54,60 L108,73 L162,55 L220,70 L282,56 L320,66 L320,112 L0,112 Z" fill="#5D7486" opacity="0.72"/>
      <rect x="0" y="90" width="320" height="22" fill="#C9B99B"/>
      <!-- Whitewashed Afghan schoolhouse (left) -->
      <rect x="28" y="51" width="96" height="40" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.6"/>
      <polygon points="21,52 76,27 131,52" fill="#1C3447"/>
      <path d="M66,91 L66,68 A10,10 0 0,1 86,68 L86,91 Z" fill="#376E6B"/>
      <rect x="37" y="60" width="17" height="15" fill="#2A455B" stroke="#1C3447" stroke-width="1.1"/>
      <rect x="98" y="60" width="17" height="15" fill="#2A455B" stroke="#1C3447" stroke-width="1.1"/>
      <line x1="76" y1="27" x2="76" y2="14" stroke="#1C3447" stroke-width="1.5"/>
      <polygon points="76,14 93,18 76,22" fill="#15803D"/>
      <!-- Collapsed mining-explosives depot + billowing dark smoke & fire core (right) -->
      <rect x="196" y="75" width="70" height="16" fill="#292524"/>
      <polygon points="196,75 212,68 238,75 266,70 266,75" fill="#44403C"/>
      <path d="M222,74 C205,60 198,38 214,26 C225,10 256,8 274,20 C294,24 300,48 282,62 C272,72 252,78 232,76 Z" fill="#334155" opacity="0.88"/>
      <path d="M228,74 C216,58 220,38 236,30 C252,22 274,30 274,48 C276,62 260,74 238,75 Z" fill="#57534E" opacity="0.72"/>
      <circle cx="242" cy="60" r="32" fill="url(#g1core)"/>
      <path d="M226,73 C224,56 236,44 246,42 C258,44 264,58 256,73 Z" fill="#FBBF24"/>
      <path d="M234,73 C234,62 242,54 248,55 C254,58 255,67 250,73 Z" fill="#FFFBEB"/>
      <!-- Flying debris arcs -->
      <path d="M230,45 Q204,22 180,32" fill="none" stroke="#1C3447" stroke-width="1.3" stroke-dasharray="3 3"/>
      <path d="M254,40 Q278,18 298,28" fill="none" stroke="#1C3447" stroke-width="1.3" stroke-dasharray="3 3"/>
      <!-- Foreground ambulance speeding left -->
      <rect x="136" y="74" width="38" height="16" rx="2" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.4"/>
      <rect x="166" y="79" width="11" height="11" rx="1" fill="#376E6B"/>
      <circle cx="145" cy="91" r="3.6" fill="#14181F"/>
      <circle cx="168" cy="91" r="3.6" fill="#14181F"/>
      <path d="M149,77 v8 M145,81 h8" stroke="#B91C1C" stroke-width="2.1"/>
      ${pinBadge(1, 'SA', h)}
    </svg>`;
  }

  if (s.id === 2) {
    // #2 Taiwan Local Elections — rich deep-slate gradient, Taipei 101 + ballot left, high-res partitioned Taiwan map center, crisp "10 vs 11" Economist callout right
    return `<svg viewBox="0 0 320 112" width="100%" height="112" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g2bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E3A5F"/>
          <stop offset="60%" stop-color="#2B4C73"/>
          <stop offset="100%" stop-color="#3B628A"/>
        </linearGradient>
      </defs>
      <rect width="320" height="112" fill="url(#g2bg)"/>
      <path d="M0,92 Q80,84 160,92 T320,90 L320,112 L0,112 Z" fill="#172B44"/>
      <!-- Taipei 101 silhouette + ballot box left -->
      <g opacity="0.32" fill="#D5E3EB">
        <rect x="20" y="24" width="12" height="68"/>
        <polygon points="22,24 26,8 30,24"/>
        <rect x="18" y="40" width="16" height="4"/>
        <rect x="18" y="54" width="16" height="4"/>
        <rect x="18" y="68" width="16" height="4"/>
      </g>
      <rect x="34" y="54" width="58" height="42" rx="2" fill="#FAF5EA" stroke="#14181F" stroke-width="1.6"/>
      <rect x="46" y="60" width="34" height="4.5" rx="1.5" fill="#14181F"/>
      <polygon points="52,24 76,24 76,62 52,62" fill="#FFFDF7" stroke="#14181F" stroke-width="1.4" transform="rotate(-7 64 43)"/>
      <circle cx="64" cy="39" r="5" fill="none" stroke="#B91C1C" stroke-width="2"/>
      <path d="M61,39 L64,42 L69,36" fill="none" stroke="#B91C1C" stroke-width="2"/>
      <!-- Crisp partitioned Taiwan island center -->
      <g transform="translate(132,7)">
        <!-- North KMT (Taipei/New Taipei/Taoyuan/Keelung) -->
        <path d="M36,4 L54,9 L60,21 L44,29 L26,24 L30,11 Z" fill="#1D4ED8" stroke="#FAF5EA" stroke-width="1.3"/>
        <!-- Central-West DPP flip (Taichung/Changhua/Yunlin) highlighted -->
        <path d="M26,24 L44,29 L40,54 L18,56 L15,37 Z" fill="#15803D" stroke="#FACC15" stroke-width="1.7"/>
        <!-- East KMT corridor (Hualien/Taitung) -->
        <path d="M44,29 L60,21 L54,58 L40,54 Z" fill="#1D4ED8" stroke="#FAF5EA" stroke-width="1.3"/>
        <!-- South DPP (Tainan/Kaohsiung/Pingtung) -->
        <path d="M18,56 L40,54 L54,58 L41,92 L31,94 L19,74 Z" fill="#15803D" stroke="#FAF5EA" stroke-width="1.3"/>
        <!-- Hsinchu Ind gold dot & Taipei white dot -->
        <circle cx="28" cy="22" r="4" fill="#FACC15" stroke="#14181F" stroke-width="0.9"/>
        <circle cx="46" cy="14" r="3.4" fill="#FAF5EA"/>
      </g>
      <!-- Economist-style sky scoreboard right (no boxes) -->
      <text x="234" y="45" font-family="Georgia,serif" font-size="25" font-weight="700" fill="#4ADE80">10</text>
      <text x="266" y="44" font-family="Segoe UI,Arial,sans-serif" font-size="10" font-weight="700" fill="#CBD5E1">vs</text>
      <text x="280" y="45" font-family="Georgia,serif" font-size="25" font-weight="700" fill="#93C5FD">11</text>
      <text x="234" y="59" font-family="Segoe UI,Arial,sans-serif" font-size="8.5" font-weight="700" fill="#86EFAC">DPP +5</text>
      <text x="278" y="59" font-family="Segoe UI,Arial,sans-serif" font-size="8.5" font-weight="700" fill="#BFDBFE">KMT -3</text>
      <!-- 22-seat hemicycle below scoreboard -->
      <g transform="translate(268,94)">
        <path d="M-32,0 A32,32 0 0,1 -2,-32" fill="none" stroke="#22C55E" stroke-width="7.5"/>
        <path d="M0,-32 A32,32 0 0,1 32,-4" fill="none" stroke="#60A5FA" stroke-width="7.5"/>
        <path d="M32,-2.5 A32,32 0 0,1 32,0" fill="none" stroke="#FACC15" stroke-width="7.5"/>
      </g>
      ${pinBadge(2, 'EA', h)}
    </svg>`;
  }

  // #3 Ukraine deep oil hub strikes & drone barrage — twilight navy sky, horizon glow, towering refinery fire + delta drones
  return `<svg viewBox="0 0 320 112" width="100%" height="112" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g3sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0F172A"/>
        <stop offset="65%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#451A1A"/>
      </linearGradient>
      <radialGradient id="g3fire" cx="50%" cy="62%" r="55%">
        <stop offset="0%" stop-color="#FEF08A"/>
        <stop offset="35%" stop-color="#F97316"/>
        <stop offset="72%" stop-color="#DC2626"/>
        <stop offset="100%" stop-color="#7F1D1D" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="320" height="112" fill="url(#g3sky)"/>
    <rect x="0" y="88" width="320" height="24" fill="#0B111A"/>
    <!-- Ukrainian city & substation pylon (left) -->
    <rect x="18" y="54" width="20" height="34" fill="#273B4F"/>
    <rect x="42" y="44" width="24" height="44" fill="#334E68"/>
    <rect x="70" y="60" width="18" height="28" fill="#273B4F"/>
    <rect x="23" y="60" width="4" height="5" fill="#FACC15"/>
    <rect x="48" y="50" width="4" height="5" fill="#FACC15"/>
    <rect x="56" y="62" width="4" height="5" fill="#FACC15"/>
    <path d="M104,88 L112,42 L120,88 M106,55 L118,55 M108,68 L116,68" fill="none" stroke="#94A3B8" stroke-width="1.4"/>
    <!-- Radar arcs + incoming delta drones -->
    <path d="M150,88 A60,60 0 0,1 210,28" fill="none" stroke="#38BDF8" stroke-width="1" stroke-dasharray="3 3" opacity="0.65"/>
    <path d="M150,88 A40,40 0 0,1 190,48" fill="none" stroke="#38BDF8" stroke-width="1" stroke-dasharray="3 3" opacity="0.65"/>
    <line x1="88" y1="36" x2="144" y2="26" stroke="#FBBF24" stroke-width="1.1" stroke-dasharray="3 2"/>
    <line x1="106" y1="22" x2="168" y2="18" stroke="#FBBF24" stroke-width="1.1" stroke-dasharray="3 2"/>
    <polygon points="142,21 160,26 145,32" fill="#F8FAFC"/>
    <polygon points="168,14 185,18 171,24" fill="#F8FAFC"/>
    <!-- Refinery complex & towering inferno (right) -->
    <rect x="202" y="45" width="9" height="43" fill="#475569"/>
    <rect x="215" y="38" width="11" height="50" fill="#64748B"/>
    <rect x="234" y="62" width="28" height="26" rx="4" fill="#CBD5E1"/>
    <rect x="266" y="64" width="26" height="24" rx="4" fill="#CBD5E1"/>
    <!-- Diagonal smoke & radial fire glow -->
    <path d="M214,52 C208,32 224,14 246,14 C264,4 294,10 296,30 C306,40 296,58 276,62 L214,62 Z" fill="#334155" opacity="0.9"/>
    <circle cx="250" cy="48" r="38" fill="url(#g3fire)"/>
    <path d="M224,62 C222,42 238,28 250,24 C264,28 272,44 264,62 Z" fill="#F97316"/>
    <path d="M235,62 C235,48 244,38 252,38 C260,42 260,54 254,62 Z" fill="#FEF08A"/>
    ${pinBadge(3, 'EU', h)}
  </svg>`;
}

function renderMediumScene(s: Story): string {
  const h = 64;
  switch (s.id) {
    case 4: // Victoria Coalition sweep
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g4" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="65%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g4)"/>
        <rect x="0" y="51" width="196" height="13" fill="#1E293B"/>
        <!-- Mini Australian flag canton hint top-left -->
        <rect x="8" y="7" width="22" height="12" fill="#1E3A8A" stroke="#FAF5EA" stroke-width="0.7"/>
        <path d="M8,7 L30,19 M30,7 L8,19" stroke="#FAF5EA" stroke-width="1.2"/>
        <path d="M19,7 V19 M8,13 H30" stroke="#DC2626" stroke-width="1.4"/>
        <!-- Parliament colonnade -->
        <polygon points="36,26 84,13 132,26" fill="#1E293B"/>
        <rect x="40" y="26" width="88" height="25" fill="#F4EBD7"/>
        <rect x="46" y="28" width="6" height="23" fill="#1E293B"/>
        <rect x="61" y="28" width="6" height="23" fill="#1E293B"/>
        <rect x="76" y="28" width="6" height="23" fill="#1E293B"/>
        <rect x="91" y="28" width="6" height="23" fill="#1E293B"/>
        <rect x="106" y="28" width="6" height="23" fill="#1E293B"/>
        <rect x="120" y="28" width="6" height="23" fill="#1E293B"/>
        <!-- Seat majority arc + 50+ callout -->
        <path d="M138,47 C148,29 164,22 186,21" fill="none" stroke="#1D4ED8" stroke-width="3.8" stroke-linecap="round"/>
        <polygon points="180,15 192,20 182,26" fill="#1D4ED8"/>
        <text x="163" y="18" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#FAF5EA">50+</text>
        ${pinBadge(4, 'OC', h, 7.5)}
      </svg>`;
    case 5: // ITLOS Falklands Sea Lion 18-3
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g5" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#94A3B8"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g5)"/>
        <path d="M0,43 Q24,38 48,43 T96,43 T144,43 T196,43 L196,64 L0,64 Z" fill="#0F766E"/>
        <!-- Judicial scales left -->
        <line x1="56" y1="14" x2="56" y2="39" stroke="#FAF5EA" stroke-width="2"/>
        <line x1="35" y1="18" x2="77" y2="18" stroke="#FAF5EA" stroke-width="1.8"/>
        <path d="M29,29 L35,18 L41,29 Z" fill="#FACC15"/>
        <path d="M71,29 L77,18 L83,29 Z" fill="#FACC15"/>
        <text x="98" y="21" text-anchor="middle" font-family="Georgia,serif" font-size="12.5" font-weight="700" fill="#FAF5EA">18–3</text>
        <!-- Offshore Sea Lion rig right -->
        <line x1="130" y1="45" x2="130" y2="29" stroke="#0F172A" stroke-width="2.6"/>
        <line x1="162" y1="45" x2="162" y2="29" stroke="#0F172A" stroke-width="2.6"/>
        <rect x="122" y="25" width="48" height="6" fill="#1E293B"/>
        <polygon points="141,25 146,8 151,25" fill="#DC2626"/>
        ${pinBadge(5, 'LA', h, 7.5)}
      </svg>`;
    case 6: // Myanmar wedding strike
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g6" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7F1D1D"/><stop offset="65%" stop-color="#C2410C"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g6)"/>
        <path d="M0,48 L48,32 L102,44 L154,28 L196,42 L196,64 L0,64 Z" fill="#451A03" opacity="0.55"/>
        <path d="M62,53 L62,36 Q98,19 134,36 L134,53" fill="none" stroke="#FACC15" stroke-width="2.6"/>
        <line x1="56" y1="53" x2="140" y2="53" stroke="#14181F" stroke-width="2.2"/>
        <!-- Banking twin-tail jet upper right -->
        <polygon points="144,14 166,10 156,18" fill="#0F172A"/>
        <line x1="166" y1="10" x2="190" y2="7" stroke="#FAF5EA" stroke-width="1" opacity="0.7"/>
        <!-- Smoke & blast plume -->
        <path d="M84,53 C78,38 92,27 104,29 C116,25 126,38 118,53 Z" fill="#1C1917" opacity="0.75"/>
        <path d="M90,53 C88,42 98,35 106,37 C112,39 114,47 110,53 Z" fill="#F97316"/>
        ${pinBadge(6, 'SA', h, 7.5)}
      </svg>`;
    case 7: // Netanyahu-Eisenkot rotation
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g7" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="70%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g7)"/>
        <!-- Subtle Israeli flag stripes top-left -->
        <rect x="8" y="7" width="20" height="12" fill="#FAF5EA" stroke="#1E3A8A" stroke-width="0.6"/>
        <rect x="8" y="9" width="20" height="2" fill="#1D4ED8"/>
        <rect x="8" y="15" width="20" height="2" fill="#1D4ED8"/>
        <!-- Knesset facade + podiums -->
        <rect x="34" y="34" width="128" height="16" fill="#E7DFCC" opacity="0.45"/>
        <rect x="0" y="50" width="196" height="14" fill="#1E293B"/>
        <rect x="44" y="32" width="22" height="18" fill="#1E3A8A"/>
        <rect x="130" y="32" width="22" height="18" fill="#0F766E"/>
        <path d="M68,21 A30,18 0 0,1 128,21" fill="none" stroke="#FAF5EA" stroke-width="2.4"/>
        <polygon points="124,16 133,22 123,25" fill="#FAF5EA"/>
        <path d="M128,40 A30,18 0 0,1 68,40" fill="none" stroke="#FACC15" stroke-width="2.4"/>
        <polygon points="72,45 63,39 73,36" fill="#FACC15"/>
        <polygon points="92,23 104,23 98,31" fill="#FAF5EA" stroke="#1E293B" stroke-width="1"/>
        <polygon points="92,39 104,39 98,31" fill="#FACC15" stroke="#1E293B" stroke-width="1"/>
        ${pinBadge(7, 'ME', h, 7.5)}
      </svg>`;
    case 8: // LA M5.0 Quake
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g8" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9A3412"/><stop offset="55%" stop-color="#F97316"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g8)"/>
        <rect x="0" y="43" width="196" height="21" fill="#0F766E"/>
        <!-- Palms left -->
        <path d="M18,43 Q20,30 22,22 M22,22 Q14,19 10,24 M22,22 Q29,18 33,24 M22,22 Q20,14 25,14" stroke="#14181F" stroke-width="1.6" fill="none"/>
        <!-- Manhattan Beach Pier + Roundhouse pavilion -->
        <line x1="28" y1="39" x2="112" y2="39" stroke="#1E293B" stroke-width="2.4"/>
        <polygon points="96,39 104,31 112,39" fill="#B91C1C"/>
        <line x1="42" y1="39" x2="42" y2="55" stroke="#1E293B" stroke-width="2"/>
        <line x1="64" y1="39" x2="64" y2="55" stroke="#1E293B" stroke-width="2"/>
        <line x1="86" y1="39" x2="86" y2="55" stroke="#1E293B" stroke-width="2"/>
        <line x1="104" y1="39" x2="104" y2="55" stroke="#1E293B" stroke-width="2"/>
        <!-- Epicenter rings + seismograph + M5.0 -->
        <circle cx="148" cy="46" r="8" fill="none" stroke="#FEF08A" stroke-width="1.8"/>
        <circle cx="148" cy="46" r="15" fill="none" stroke="#DC2626" stroke-width="1.5" stroke-dasharray="3 2"/>
        <polyline points="24,23 68,23 76,12 83,33 90,8 97,31 104,18 112,23 145,23" fill="none" stroke="#FAF5EA" stroke-width="1.9"/>
        <text x="168" y="21" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#FFFBEB">M5.0</text>
        ${pinBadge(8, 'NA', h, 7.5)}
      </svg>`;
    case 9: // UK DWP cyberattack
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><radialGradient id="g9" cx="55%" cy="50%" r="65%"><stop offset="0%" stop-color="#1E3A5F"/><stop offset="100%" stop-color="#0F172A"/></radialGradient></defs>
        <rect width="196" height="64" fill="url(#g9)"/>
        <!-- Faint circuit grid -->
        <path d="M12,16 H64 M12,48 H64 M134,18 H186 M134,46 H186" stroke="#38BDF8" stroke-width="0.6" opacity="0.25"/>
        <!-- Mini Union Jack top-left -->
        <rect x="8" y="7" width="20" height="11" fill="#1E3A8A" stroke="#FAF5EA" stroke-width="0.6"/>
        <path d="M8,7 L28,18 M28,7 L8,18" stroke="#FAF5EA" stroke-width="1.2"/>
        <path d="M18,7 V18 M8,12.5 H28" stroke="#EF4444" stroke-width="1.4"/>
        <!-- Elizabeth Tower (Big Ben) -->
        <rect x="34" y="22" width="15" height="42" fill="#334155"/>
        <polygon points="33,22 41.5,8 50,22" fill="#475569"/>
        <circle cx="41.5" cy="29" r="4.5" fill="#FDE68A"/>
        <!-- Luminous breached shield -->
        <path d="M100,10 L126,18 L124,38 C122,49 111,55 100,58 C89,55 78,49 76,38 L74,18 Z" fill="#0F766E" stroke="#38BDF8" stroke-width="1.5"/>
        <polygon points="106,14 93,34 103,34 96,52 114,30 103,30" fill="#EF4444"/>
        <circle cx="154" cy="24" r="4.2" fill="#FACC15"/>
        <circle cx="176" cy="40" r="4.2" fill="#EF4444"/>
        <line x1="128" y1="26" x2="149" y2="24" stroke="#38BDF8" stroke-width="1.3" stroke-dasharray="3 3"/>
        <line x1="158" y1="27" x2="172" y2="37" stroke="#EF4444" stroke-width="1.5"/>
        ${pinBadge(9, 'EU', h, 7.5)}
      </svg>`;
    case 10: // Japan H1 births rise
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g10" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FDBA74"/><stop offset="100%" stop-color="#FEF3C7"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g10)"/>
        <!-- Hinomaru sun + Mount Fuji -->
        <circle cx="148" cy="25" r="14" fill="#DC2626"/>
        <polygon points="84,58 132,21 180,58" fill="#1E3A5F"/>
        <polygon points="120,30 132,21 144,30 138,33 132,28 126,33" fill="#FAF5EA"/>
        <!-- 11-yr decline pivoting up +1,379 -->
        <polyline points="20,20 52,27 84,35 116,44 140,50 172,24" fill="none" stroke="#1E293B" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="140" y1="50" x2="172" y2="24" stroke="#15803D" stroke-width="3.2" stroke-linecap="round"/>
        <polygon points="165,21 177,20 173,31" fill="#15803D"/>
        <text x="58" y="16" font-family="Georgia,serif" font-size="12" font-weight="700" fill="#15803D">+1,379</text>
        ${pinBadge(10, 'EA', h, 7.5)}
      </svg>`;
    case 11: // Peru & Ecuador El Nino floods
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g11" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E293B"/><stop offset="100%" stop-color="#475569"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g11)"/>
        <!-- Lightning & layered rain -->
        <polygon points="122,4 114,18 121,18 116,30 129,15 121,15" fill="#FACC15"/>
        <line x1="30" y1="6" x2="22" y2="27" stroke="#CBD5E1" stroke-width="1.2" opacity="0.65"/>
        <line x1="62" y1="8" x2="54" y2="29" stroke="#CBD5E1" stroke-width="1.2" opacity="0.65"/>
        <line x1="94" y1="6" x2="86" y2="27" stroke="#CBD5E1" stroke-width="1.2" opacity="0.65"/>
        <line x1="158" y1="8" x2="150" y2="29" stroke="#CBD5E1" stroke-width="1.2" opacity="0.65"/>
        <!-- Submerged rooftops -->
        <polygon points="28,38 48,25 68,38" fill="#C64732"/>
        <rect x="34" y="38" width="28" height="14" fill="#F4EBD7"/>
        <polygon points="132,41 154,28 176,41" fill="#C64732"/>
        <path d="M0,43 Q24,38 48,43 T96,43 T144,43 T196,43 L196,64 L0,64 Z" fill="#0F766E"/>
        <!-- Orange rescue boat -->
        <polygon points="80,41 118,41 112,48 86,48" fill="#F97316" stroke="#FAF5EA" stroke-width="0.9"/>
        <circle cx="94" cy="38" r="2.3" fill="#FAF5EA"/>
        <circle cx="104" cy="38" r="2.3" fill="#FAF5EA"/>
        ${pinBadge(11, 'LA', h, 7.5)}
      </svg>`;
    case 12: // Marsa Virgo Gulf of Aden piracy
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g12" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9A3412"/><stop offset="65%" stop-color="#D97706"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g12)"/>
        <path d="M0,45 Q25,40 50,45 T100,45 T150,45 T196,45 L196,64 L0,64 Z" fill="#0F172A"/>
        <!-- Container ship -->
        <polygon points="50,34 156,34 146,47 58,47" fill="#1E293B" stroke="#94A3B8" stroke-width="0.7"/>
        <rect x="66" y="25" width="16" height="9" fill="#DC2626"/>
        <rect x="84" y="25" width="16" height="9" fill="#FACC15"/>
        <rect x="102" y="25" width="16" height="9" fill="#2563EB"/>
        <rect x="124" y="17" width="16" height="17" fill="#FAF5EA" stroke="#1E293B" stroke-width="1.2"/>
        <!-- SOS radar arcs -->
        <path d="M132,12 A7,7 0 0,1 142,12 M129,8 A11,11 0 0,1 145,8" fill="none" stroke="#FEE2E2" stroke-width="1.4"/>
        <!-- Pirate skiff astern -->
        <polygon points="14,43 38,43 33,48 18,48" fill="#DC2626"/>
        <line x1="36" y1="43" x2="54" y2="34" stroke="#FAF5EA" stroke-width="1" stroke-dasharray="2 2"/>
        ${pinBadge(12, 'AF', h, 7.5)}
      </svg>`;
    default: // #13 100th Macy's Parade under clear skies
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g13" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#BAE6FD"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g13)"/>
        <!-- Manhattan Art Deco skyline -->
        <rect x="18" y="36" width="16" height="28" fill="#1E293B"/>
        <rect x="42" y="25" width="18" height="39" fill="#334155"/>
        <rect x="74" y="32" width="16" height="32" fill="#1E293B"/>
        <rect x="112" y="21" width="20" height="43" fill="#334155"/>
        <polygon points="118,21 122,8 126,21" fill="#334155"/>
        <rect x="148" y="30" width="22" height="34" fill="#1E293B"/>
        <!-- 3 vivid parade balloons -->
        <ellipse cx="64" cy="22" rx="14" ry="9.5" fill="#DC2626"/>
        <line x1="58" y1="31" x2="54" y2="58" stroke="#FAF5EA" stroke-width="1"/>
        <line x1="70" y1="31" x2="74" y2="58" stroke="#FAF5EA" stroke-width="1"/>
        <circle cx="102" cy="18" r="10" fill="#FACC15"/>
        <line x1="102" y1="28" x2="100" y2="58" stroke="#FAF5EA" stroke-width="1"/>
        <ellipse cx="148" cy="20" rx="13" ry="8.5" fill="#1D4ED8"/>
        <line x1="148" y1="28" x2="148" y2="58" stroke="#FAF5EA" stroke-width="1"/>
        <text x="176" y="16" text-anchor="middle" font-family="Georgia,serif" font-size="11" font-weight="700" fill="#FFFBEB">100th</text>
        ${pinBadge(13, 'NA', h, 7.5)}
      </svg>`;
  }
}

function renderWorldMap(mappedPins: Story[], mappedDots: Story[], globalCount: number): string {
  const W = 314;
  const H = 198;
  // Sharper archival cartographic polygons (Iberia, Italy, Greece, Scandinavia, UK/Ireland, Japan, SE Asia, NZ, Falklands)
  const landPolys: [number, number][][] = [
    // North America + Central America
    [[-166,66],[-156,71],[-132,70],[-112,72],[-88,69],[-80,62],[-65,60],[-55,51],[-64,44],[-71,41],[-76,35],[-81,25],[-83,29],[-90,29],[-97,26],[-96,19],[-88,21],[-84,15],[-78,8],[-82,8],[-92,14],[-105,20],[-112,28],[-117,32],[-124,41],[-125,49],[-136,58],[-152,60],[-162,55]],
    // Cuba & Hispaniola
    [[-85,22],[-75,20],[-78,22]],
    // Greenland
    [[-52,60],[-42,60],[-20,70],[-18,75],[-48,75],[-62,72]],
    // South America
    [[-78,9],[-72,12],[-62,10],[-50,1],[-35,-6],[-38,-14],[-42,-22],[-52,-33],[-62,-40],[-68,-54],[-74,-52],[-74,-40],[-71,-30],[-70,-18],[-81,-5],[-79,2]],
    // Falkland Islands
    [[-61,-51],[-58,-51],[-58,-52.5],[-61,-52.5]],
    // UK + Ireland
    [[-6,50],[1.5,51],[1,55],[-3,59],[-6,57]],
    [[-10,52],[-6,52],[-6,55],[-10,54]],
    // Continental Europe + Scandinavia + Italy + Balkans + Eurasia + India + SE Asia + China + Russia
    [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[8,58],[5,61],[11,65],[18,70],[28,71],[44,68],[68,72],[105,75],[140,72],[172,66],[164,60],[156,51],[141,53],[134,43],[129,35],[126,38],[121,40],[118,38],[122,31],[114,22],[108,21],[109,12],[103,2],[100,14],[96,16],[90,22],[80,12],[77,8],[72,20],[66,24],[58,25],[56,26],[52,25],[51,26],[50,29],[48,24],[59,22],[53,16],[44,13],[39,21],[34,29],[36,36],[27,40],[24,38],[22,37],[19,40],[16,44],[18,40],[16,38],[12,42],[9,44],[4,43],[0,39],[-5,36]],
    // Africa
    [[-17,15],[-13,28],[-6,36],[3,37],[10,37],[12,33],[32,31],[43,12],[51,12],[41,-2],[40,-12],[34,-25],[28,-33],[18,-34],[14,-22],[12,-12],[9,4],[2,6],[-8,4],[-15,11]],
    // Madagascar
    [[44,-25],[47,-25],[50,-14],[47,-12]],
    // Sri Lanka
    [[79.8,9.5],[81.8,7.5],[80.5,6],[79.7,7.5]],
    // Japan
    [[130,31],[136,34],[141,38],[145,44],[140,42],[136,37],[131,34]],
    // Taiwan & Philippines & Indonesia
    [[120,22],[122,25],[121,25],[120,23]],
    [[120,18],[123,14],[126,7],[122,6],[120,14]],
    [[96,5],[105,-6],[115,-8],[118,-2],[110,1],[104,0]],
    // Australia
    [[114,-22],[122,-17],[130,-12],[136,-12],[142,-11],[150,-22],[153,-28],[150,-37],[145,-38.5],[141,-38],[136,-35],[129,-32],[115,-34],[113,-26]],
    // New Zealand
    [[167,-46],[172,-43],[178,-37],[174,-35],[171,-41]]
  ];

  const pinPts = mappedPins.map((p) => {
    const [x, y] = project(p.coords![0], p.coords![1], W, H);
    return { x, y, r: p.tier === 'hero' ? 6.6 : 5.4 };
  });
  const placedDots: { s: Story; x: number; y: number }[] = [];
  for (const s of mappedDots) {
    let [x, y] = project(s.coords![0], s.coords![1], W, H);
    for (let step = 0; step < 14; step++) {
      let collided = false;
      for (const pp of pinPts) {
        const dx = x - pp.x;
        const dy = y - pp.y;
        const dist = Math.hypot(dx, dy);
        if (dist < pp.r + 3.4) {
          const ang = dist > 0.1 ? Math.atan2(dy, dx) : (s.id % 8) * (Math.PI / 4);
          x = Math.max(4, Math.min(W - 4, x + Math.cos(ang) * 4.5));
          y = Math.max(4, Math.min(H - 14, y + Math.sin(ang) * 4.5));
          collided = true;
        }
      }
      for (const od of placedDots) {
        const dx = x - od.x;
        const dy = y - od.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 5.6) {
          const ang = dist > 0.1 ? Math.atan2(dy, dx) : (s.id % 6) * (Math.PI / 3);
          x = Math.max(4, Math.min(W - 4, x + Math.cos(ang) * 3.6));
          y = Math.max(4, Math.min(H - 14, y + Math.sin(ang) * 3.6));
          collided = true;
        }
      }
      if (!collided) break;
    }
    placedDots.push({ s, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
  }

  const dotsSvg = placedDots
    .map(({ s, x, y }) => {
      const color = REGION_META[s.region].color;
      return `<circle cx="${x}" cy="${y}" r="2.7" fill="${color}" stroke="#FAF5EA" stroke-width="0.65" opacity="0.94"/>`;
    })
    .join('\n');

  const pinsSvg = mappedPins
    .map((s) => {
      const [x, y] = project(s.coords![0], s.coords![1], W, H);
      const color = REGION_META[s.region].color;
      const r = s.tier === 'hero' ? 6.6 : 5.4;
      const fs = s.tier === 'hero' ? 7.2 : 6.0;
      return `<g>
        <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#FAF5EA" stroke-width="1.1"/>
        <text x="${x}" y="${(y + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="${fs}" font-weight="700" fill="#FAF5EA">${s.id}</text>
      </g>`;
    })
    .join('\n');

  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;border:0.75px solid #C8BEA8;background:#E8F0F7;">
    <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#CFE0EA" stroke-width="0.6" stroke-dasharray="2 2"/>
    <line x1="${W / 2}" y1="0" x2="${W / 2}" y2="${H}" stroke="#CFE0EA" stroke-width="0.6" stroke-dasharray="2 2"/>
    ${landPolys.map((p) => `<path d="${polyPath(p, W, H)}" fill="#DDD6C7" stroke="#B8B0A0" stroke-width="0.65"/>`).join('\n')}
    ${dotsSvg}
    ${pinsSvg}
    <rect x="0" y="${H - 13}" width="${W}" height="13" fill="#E8F0F7" opacity="0.88"/>
    <text x="5" y="${H - 4}" font-family="Segoe UI,Arial,sans-serif" font-size="6.4" font-weight="700" fill="#475569">${mappedPins.length} PINS (#1–#13) · ${mappedDots.length} BRIEF DOTS · ${globalCount} GLOBAL</text>
    <text x="${W - 5}" y="${H - 4}" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="6.6" font-weight="700" fill="#0F172A">49 STORIES</text>
  </svg>`;
}

function renderHtml(data: BroadsheetData): string {
  const { regionCounts, fieldCounts, heroes, mediums, briefs, mappedPins, mappedDots, globalStories } =
    assertInvariants(data);

  const regionBarHtml = REGION_ORDER.map((r) => {
    const count = regionCounts[r];
    const meta = REGION_META[r];
    return `<div style="flex:${count} 0 64px;background:${meta.color};color:#FAF5EA;font-size:7.4px;font-weight:700;padding:2px 4px;white-space:nowrap;overflow:hidden;text-align:center;border-right:1px solid #FAF5EA;">${meta.bar} ${count}</div>`;
  }).join('');

  const fieldStripHtml = fieldCounts
    .map(([name, c]) => `<span style="white-space:nowrap;"><b style="color:#1C1917;">${esc(name)}</b> <span style="color:#57534E;">${c}</span></span>`)
    .join('<span style="color:#B8AE9A;"> · </span>');

  const kpisHtml = data.kpis
    .map((k, idx) => {
      const color = REGION_META[k.region].color;
      const border = idx > 0 ? 'border-left:0.75px solid #D5CBB8;' : '';
      return `<div style="flex:1;display:flex;align-items:center;gap:6px;padding:1px 7px;${border}">
        <div style="font-family:Georgia,serif;font-size:21px;font-weight:700;line-height:1;color:${color};white-space:nowrap;">${esc(k.value)}</div>
        <div style="font-size:7.2px;line-height:1.14;color:#1F2937;">${esc(k.label)}</div>
      </div>`;
    })
    .join('');

  const timelineHtml = data.timeline
    .map(
      (t) =>
        `<span style="white-space:nowrap;"><b style="color:#FACC15;">${esc(t.time)}</b> <span style="color:#F1F5F9;">${esc(t.event)}</span></span>`
    )
    .join('<span style="color:#475569;"> · </span>');

  const heroesHtml = heroes
    .map((h, idx) => {
      const color = REGION_META[h.region].color;
      const ep = EPISTEMIC_STYLE[h.epistemic];
      const border = idx > 0 ? 'border-left:0.75px solid #DCD2BE;padding-left:9px;' : '';
      return `<div style="flex:1;${border}min-width:0;display:flex;flex-direction:column;">
        <div style="outline:0.7px solid #C8BEA8;outline-offset:-0.7px;height:112px;overflow:hidden;">
          ${renderHeroScene(h)}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:3.5px;gap:4px;">
          <span style="font-size:7.0px;font-weight:700;letter-spacing:0.25px;color:${color};white-space:nowrap;overflow:hidden;">${esc(h.location ?? h.dateline)} · ${esc(h.field.toUpperCase())}</span>
          <span style="font-size:6.3px;font-weight:700;padding:0.5px 4px;background:${ep.bg};border:0.7px solid ${ep.fg};color:${ep.fg};border-radius:2px;white-space:nowrap;">${h.epistemic}</span>
        </div>
        <div style="font-family:Georgia,serif;font-size:14.2px;font-weight:700;line-height:1.11;color:#111;margin-top:2px;">${esc(h.headline ?? '')}</div>
        <div style="font-size:7.95px;line-height:1.21;color:#262626;margin-top:2px;">${esc(h.summary)}</div>
        <div style="font-size:7.2px;line-height:1.15;color:#1F2937;margin-top:3px;padding-top:2px;border-top:0.5px solid #E2D9C7;white-space:nowrap;overflow:hidden;"><b style="color:#991B1B;">WHY IT MATTERS:</b> ${esc(h.why ?? '')}</div>
      </div>`;
    })
    .join('');

  const renderMediumRow = (row: Story[], rowIdx: number) =>
    `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;${rowIdx === 1 ? 'border-top:0.7px solid #E2D9C7;padding-top:4px;margin-top:4px;' : ''}">
      ${row
        .map((m, idx) => {
          const color = REGION_META[m.region].color;
          const ep = EPISTEMIC_STYLE[m.epistemic];
          const border = idx > 0 ? 'border-left:0.7px solid #DCD2BE;padding-left:7px;' : '';
          return `<div style="${border}min-width:0;">
            <div style="outline:0.7px solid #C8BEA8;outline-offset:-0.7px;height:64px;overflow:hidden;">
              ${renderMediumScene(m)}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px;gap:2px;">
              <span style="font-size:6.3px;font-weight:700;color:${color};white-space:nowrap;overflow:hidden;">${esc(m.dateline)} · ${esc(m.field.toUpperCase())}</span>
              <span style="font-size:5.7px;font-weight:700;padding:0 3px;background:${ep.bg};border:0.65px solid ${ep.fg};color:${ep.fg};border-radius:2px;white-space:nowrap;">${m.epistemic}</span>
            </div>
            <div style="font-family:Georgia,serif;font-size:10.1px;font-weight:700;line-height:1.11;color:#111;margin-top:1.5px;">${esc(m.headline ?? '')}</div>
            <div style="font-size:7.25px;line-height:1.18;color:#2D2D2D;margin-top:1.5px;">${esc(m.summary)}</div>
          </div>`;
        })
        .join('')}
    </div>`;

  const renderBriefLine = (b: Story) => {
    const color = REGION_META[b.region].color;
    const tag =
      b.epistemic === 'CLAIM'
        ? `<span style="margin-left:auto;flex-shrink:0;font-size:5.4px;font-weight:700;padding:0 3px;background:#FEE2E2;color:#991B1B;border:0.6px solid #B91C1C;border-radius:2px;">CLAIM</span>`
        : b.epistemic === 'REPORTED'
          ? `<span style="margin-left:auto;flex-shrink:0;font-size:5.4px;font-weight:700;padding:0 3px;background:#FEF3C7;color:#92400E;border:0.6px solid #B45309;border-radius:2px;">REPORTED</span>`
          : '';
    return `<div style="display:flex;align-items:center;gap:3.5px;font-size:6.95px;line-height:1.12;color:#1E242B;white-space:nowrap;overflow:hidden;">
      <span style="flex:0 0 11px;height:11px;border-radius:50%;background:${color};color:#FAF5EA;font-size:5.9px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">${b.id}</span>
      <span style="overflow:hidden;text-overflow:clip;min-width:0;"><b>${esc(b.dateline)}</b> ${esc(b.summary)}</span>${tag}
    </div>`;
  };

  const leftBriefs = briefs.slice(0, 18).map(renderBriefLine).join('');
  const rightBriefs = briefs.slice(18, 36).map(renderBriefLine).join('');

  const chipLabels: Record<number, string> = {
    47: '#47 Global · WLFI >50%',
    48: '#48 ISS · Cygnus XL',
    49: '#49 Orbit · Tiangong',
  };
  const globalChipsHtml = globalStories
    .map(
      (g) =>
        `<span style="font-size:6.65px;background:#EAE3D2;border:0.6px solid #C8BEA8;padding:1.5px 6px;border-radius:2px;color:#1E293B;font-weight:700;white-space:nowrap;">${esc(chipLabels[g.id] ?? `#${g.id} ${g.dateline}`)}</span>`
    )
    .join('');

  const legendHtml = REGION_ORDER.map(
    (r) => `<div style="display:flex;align-items:center;gap:3.5px;font-size:6.9px;color:#1F2937;">
      <span style="width:7px;height:7px;border-radius:50%;background:${REGION_META[r].color};display:inline-block;flex-shrink:0;"></span>
      <span><b>${esc(REGION_META[r].name)}</b> (${regionCounts[r]})</span>
    </div>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1024px;
    height: 1024px;
    overflow: hidden;
    background: #FAF5EA;
    color: #111111;
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
</style>
</head>
<body>
<div style="width:1024px;height:1024px;padding:0 16px 5px 16px;display:flex;flex-direction:column;justify-content:space-between;">
  <!-- 1. Top Dark Ribbon -->
  <div style="margin:0 -16px;background:#14181F;color:#FAF5EA;padding:3.5px 16px;display:flex;justify-content:space-between;align-items:center;font-size:7.6px;font-weight:700;letter-spacing:0.6px;">
    <span>THE WORLD IN ONE DAY</span>
    <span>49 VERIFIED STORIES · 9 REGIONS · 18 FIELDS · ALL FIRST REPORTED ON SATURDAY 28 NOVEMBER 2026</span>
  </div>

  <!-- 2. Masthead -->
  <div style="text-align:center;border-bottom:1.5px solid #111111;padding:2px 0 3px 0;">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:56px;font-weight:700;line-height:0.95;letter-spacing:-0.8px;color:#111111;">${esc(data.dateLabel)}</div>
    <div style="font-family:Georgia,serif;font-style:italic;font-size:10.6px;color:#991B1B;margin-top:2px;font-weight:700;">${esc(data.deck)}</div>
  </div>

  <!-- 3. 9-Region Bar + 18-Field Strip -->
  <div>
    <div style="display:flex;width:100%;border-radius:1px;overflow:hidden;">${regionBarHtml}</div>
    <div style="font-size:7.2px;color:#374151;text-align:center;padding:2px 0;border-bottom:0.75px solid #D5CBB8;">
      <b style="color:#111;letter-spacing:0.3px;">18 FIELDS ·</b> ${fieldStripHtml}
    </div>
  </div>

  <!-- 4. Compact Horizontal 5 Key Numbers -->
  <div style="display:flex;align-items:center;padding:1.5px 0;">
    ${kpisHtml}
  </div>

  <!-- 5. Dark UTC Timeline -->
  <div style="background:#1B2330;color:#FAF5EA;padding:3px 8px;font-size:7.15px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
    <span style="color:#FACC15;font-weight:700;letter-spacing:0.4px;white-space:nowrap;">THE DAY IN UTC</span>
    <div style="display:flex;flex-wrap:nowrap;justify-content:space-between;flex:1;overflow:hidden;gap:4px;">${timelineHtml}</div>
  </div>

  <!-- 6. 3 Hero Leads -->
  <div style="display:flex;gap:10px;border-bottom:1px solid #C8BEA8;padding-bottom:4px;">
    ${heroesHtml}
  </div>

  <!-- 7. 10 Medium Cards (2 x 5) -->
  <div style="border-bottom:1px solid #C8BEA8;padding-bottom:4px;">
    ${renderMediumRow(mediums.slice(0, 5), 0)}
    ${renderMediumRow(mediums.slice(5, 10), 1)}
  </div>

  <!-- 8. Bottom Split Headers + Map + 36 Digest Briefs -->
  <div>
    <div style="display:flex;gap:10px;align-items:baseline;margin-bottom:2.5px;">
      <div style="width:314px;flex-shrink:0;display:flex;justify-content:space-between;align-items:baseline;">
        <span style="font-size:7.8px;font-weight:700;letter-spacing:0.4px;color:#111;">WHERE IT HAPPENED</span>
        <span style="font-size:6.6px;color:#57534E;">${mappedPins.length} pins · ${mappedDots.length} dots · ${globalStories.length} global/orbit</span>
      </div>
      <div style="flex:1;display:flex;justify-content:space-between;align-items:baseline;border-left:0.75px solid #D5CBB8;padding-left:9px;">
        <span style="font-size:7.8px;font-weight:700;letter-spacing:0.4px;color:#111;">ALSO ON SATURDAY 28 NOVEMBER</span>
        <span style="font-size:6.6px;color:#57534E;">36 single-story briefs · 18 + 18 across all 9 regions</span>
      </div>
    </div>

    <div style="display:flex;gap:10px;align-items:stretch;">
      <div style="width:314px;flex-shrink:0;display:flex;flex-direction:column;justify-content:space-between;">
        ${renderWorldMap(mappedPins, mappedDots, globalStories.length)}
        <div style="display:flex;justify-content:space-between;gap:4px;margin-top:3px;">
          ${globalChipsHtml}
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2px 6px;margin-top:3px;">
          ${legendHtml}
        </div>
      </div>

      <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;border-left:0.75px solid #D5CBB8;padding-left:9px;min-width:0;">
        <div style="display:flex;flex-direction:column;justify-content:space-between;">${leftBriefs}</div>
        <div style="display:flex;flex-direction:column;justify-content:space-between;">${rightBriefs}</div>
      </div>
    </div>
  </div>

  <!-- 9. Crimson DATE CHECK Pill Banner -->
  <div style="background:#FFF5F5;border:1.4px solid #B91C1C;padding:2.5px 6px;display:flex;align-items:center;gap:7px;font-size:6.85px;line-height:1.18;color:#7F1D1D;">
    <span style="background:#B91C1C;color:#FAF5EA;font-size:6.4px;font-weight:700;padding:2px 5px;border-radius:2px;white-space:nowrap;flex-shrink:0;letter-spacing:0.3px;">DATE CHECK · 28 NOV ONLY</span>
    <div style="min-width:0;">
      <div>${esc(data.dateCheck.prevDay)}</div>
      <div>${esc(data.dateCheck.nextDay)}</div>
    </div>
  </div>

  <!-- 10. Editorial Footer -->
  <div style="display:flex;justify-content:space-between;align-items:center;font-size:6.4px;color:#4B5563;border-top:0.7px solid #C8BEA8;padding-top:2px;">
    <span><b style="color:#1E3A8A;">OFFICIAL</b> authority act · <b style="color:#166534;">CONFIRMED</b> 2+ wires · <b style="color:#92400E;">REPORTED</b> press/leak · <b style="color:#991B1B;">CLAIM</b> unverified single-side account</span>
    <span>Maps &amp; drawings original in code, not photographs · Reuters, AP, BBC, Guardian, FT, Al Jazeera, CNA, USGS, ITLOS, NASA, WHO, FIFA</span>
  </div>
</div>
</body>
</html>`;
}

function findChrome(): string {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Headless Chrome/Edge binary not found');
}

function main(): void {
  const raw = fs.readFileSync(DATA_PATH, 'utf8');
  const data = JSON.parse(raw) as BroadsheetData;
  const html = renderHtml(data);

  fs.mkdirSync(BUILD_DIR, { recursive: true });
  const htmlPath = path.join(BUILD_DIR, 'broadsheet.html');
  fs.writeFileSync(htmlPath, html, 'utf8');

  const chrome = findChrome();
  const userDataDir = path.join(BUILD_DIR, 'chrome-profile');
  fs.mkdirSync(userDataDir, { recursive: true });

  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1024,1024',
    `--user-data-dir=${userDataDir}`,
    `--screenshot=${OUT_PNG}`,
    `file:///${htmlPath.replaceAll('\\', '/')}`,
  ]);

  const previewHtmlPath = path.join(BUILD_DIR, 'preview-300.html');
  const previewHtml = `<!DOCTYPE html><html><body style="margin:0;padding:0;overflow:hidden;"><img src="file:///${OUT_PNG.replaceAll('\\', '/')}" width="300" height="300" style="display:block;"/></body></html>`;
  fs.writeFileSync(previewHtmlPath, previewHtml, 'utf8');

  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=300,300',
    `--user-data-dir=${userDataDir}`,
    `--screenshot=${PREVIEW_PNG}`,
    `file:///${previewHtmlPath.replaceAll('\\', '/')}`,
  ]);

  const stat = fs.statSync(OUT_PNG);
  console.log(`Generated ${OUT_PNG} (${stat.size} bytes) and ${PREVIEW_PNG}`);
}

main();
