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

function project(lon: number, lat: number, w = 332, h = 194): [number, number] {
  const lonMin = -170;
  const lonMax = 185;
  const latMax = 76;
  const latMin = -58;
  const x = ((lon - lonMin) / (lonMax - lonMin)) * w;
  const y = ((latMax - lat) / (latMax - latMin)) * h;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function polyPath(coords: [number, number][], w = 332, h = 194): string {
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
  if (n !== 35) {
    throw new Error(`Expected 35 stories, got ${n}`);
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
  if (fieldCounts.length !== 17) {
    throw new Error(`Expected 17 distinct fields, got ${fieldCounts.length}`);
  }
  const fieldSum = fieldCounts.reduce((acc, [, c]) => acc + c, 0);
  if (fieldSum !== n) {
    throw new Error(`Field sum ${fieldSum} != ${n}`);
  }

  const heroes = stories.filter((s) => s.tier === 'hero');
  const mediums = stories.filter((s) => s.tier === 'medium');
  const briefs = stories.filter((s) => s.tier === 'brief');
  if (heroes.length !== 3 || mediums.length !== 8 || briefs.length !== 24) {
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
  if (minDist < 16) {
    throw new Error(`Pin overlap detected (${minPair}: ${minDist.toFixed(1)}px < 16px)`);
  }

  const forbiddenTerms = ['United Fidelity Bank', 'Pacific Archer', 'bondi', 'USSF-380', 'measles', 'Senegal AFCON'];
  const allStoryText = stories.map((s) => `${s.headline ?? ''} ${s.summary} ${s.why ?? ''}`).join(' ').toLowerCase();
  for (const term of forbiddenTerms) {
    if (allStoryText.includes(term.toLowerCase())) {
      throw new Error(`DATE CHECK term leaked into story text: ${term}`);
    }
  }

  return { regionCounts, fieldCounts, heroes, mediums, briefs, mappedPins, mappedDots, globalStories };
}

function pinBadge(n: number, region: RegionCode, h: number, r = 10): string {
  const color = REGION_META[region].color;
  const cx = r + 6;
  const cy = h - r - 6;
  const fs = r > 9 ? 11 : 9.2;
  return `
    <circle cx="${(cx + 0.6).toFixed(1)}" cy="${(cy + 0.8).toFixed(1)}" r="${(r + 0.6).toFixed(1)}" fill="#0F172A" opacity="0.28"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="#FAF5EA" stroke-width="1.5"/>
    <text x="${cx}" y="${(cy + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Georgia,serif" font-size="${fs}" font-weight="700" fill="#FAF5EA">${n}</text>`;
}

function renderHeroScene(s: Story): string {
  const h = 122;
  if (s.id === 1) {
    return `<svg viewBox="0 0 324 122" width="100%" height="122" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g1sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#C9824D"/>
          <stop offset="55%" stop-color="#EFCFA8"/>
          <stop offset="100%" stop-color="#F7E8D2"/>
        </linearGradient>
      </defs>
      <rect width="324" height="122" fill="url(#g1sky)"/>
      <polygon points="0,80 44,44 82,68 128,31 178,61 228,26 276,52 324,36 324,122 0,122" fill="#7D95A6"/>
      <polygon points="44,44 82,68 60,85 24,85" fill="#4A6274"/>
      <polygon points="128,31 178,61 148,87 108,80" fill="#4A6274"/>
      <polygon points="228,26 276,52 252,82 208,78" fill="#4A6274"/>
      <polyline points="0,80 44,44 82,68 128,31 178,61 228,26 276,52 324,36" fill="none" stroke="#E2E8F0" stroke-width="0.9" opacity="0.72"/>
      <path d="M0,91 L58,70 L118,82 L178,63 L238,78 L324,68 L324,122 L0,122 Z" fill="#5D7486" opacity="0.65"/>
      <rect x="0" y="98" width="324" height="24" fill="#CBB999"/>
      <path d="M62,122 Q95,107 146,101 L166,101 Q120,110 92,122 Z" fill="#B8A37E"/>
      <!-- Arched-veranda Kunar schoolhouse -->
      <rect x="24" y="52" width="98" height="46" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.3"/>
      <rect x="122" y="55" width="9" height="43" fill="#E2D7C0" stroke="#1C3447" stroke-width="1.1"/>
      <polygon points="18,53 73,28 133,53" fill="#1C3447"/>
      <polygon points="24,53 73,31 122,53" fill="none" stroke="#C64732" stroke-width="1.1"/>
      <rect x="24" y="53" width="98" height="3.8" fill="#1E293B" opacity="0.22"/>
      <path d="M36,98 L36,75 Q42,64 48,75 L48,98 Z" fill="#263B4D"/>
      <path d="M67,98 L67,74 Q73,63 79,74 L79,98 Z" fill="#263B4D"/>
      <path d="M98,98 L98,75 Q104,64 110,75 L110,98 Z" fill="#263B4D"/>
      <rect x="33" y="59" width="14" height="10.5" fill="#D5E3EB" stroke="#1C3447" stroke-width="0.9"/>
      <path d="M40,59 V69.5 M33,64.2 H47" stroke="#1C3447" stroke-width="0.6"/>
      <rect x="99" y="59" width="14" height="10.5" fill="#263B4D" stroke="#1C3447" stroke-width="0.9"/>
      <path d="M100,60 L107,66.5 L112,61 M105,64.5 L111,68.5" stroke="#FAF5EA" stroke-width="0.7"/>
      <!-- Collapsed depot rubble + 3-tier bezier smoke + woodcut flames -->
      <polygon points="195,98 201,80 225,76 247,82 271,75 281,98" fill="#292524"/>
      <polygon points="207,98 217,84 239,87 261,80 269,98" fill="#44403C"/>
      <path d="M225,80 C201,61 199,33 223,20 C239,3 280,3 300,20 C320,31 316,61 290,74 C276,83 251,87 229,83 Z" fill="#1E293B"/>
      <path d="M231,78 C217,59 223,35 245,24 C267,16 294,28 292,52 C290,68 269,80 241,80 Z" fill="#475569"/>
      <path d="M239,57 C235,37 255,22 276,24 C288,26 296,37 288,50" fill="none" stroke="#94A3B8" stroke-width="1.6" stroke-linecap="round"/>
      <polygon points="217,83 209,57 227,65 231,35 245,59 257,28 265,59 283,44 275,70 289,65 275,85" fill="#B91C1C"/>
      <polygon points="225,83 221,61 235,69 241,44 251,64 261,42 266,65 277,57 269,83" fill="#EA580C"/>
      <polygon points="233,83 233,65 244,71 250,51 257,70 266,58 263,83" fill="#FBBF24"/>
      <polygon points="241,83 245,69 252,61 257,72 255,83" fill="#FFFBEB"/>
      <polygon points="187,41 193,37 195,43" fill="#292524"/>
      <polygon points="175,50 180,48 179,53" fill="#44403C"/>
      <polygon points="203,26 209,22 210,28" fill="#292524"/>
      <polygon points="286,22 293,20 290,27" fill="#292524"/>
      <polygon points="300,35 307,33 305,39" fill="#44403C"/>
      <!-- Ambulance -->
      <ellipse cx="160" cy="100" rx="22" ry="2.4" fill="#8C7B5E" opacity="0.6"/>
      <rect x="139" y="81" width="30" height="16" rx="1.5" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.2"/>
      <polygon points="169,84 177,84 182,91 182,97 169,97" fill="#376E6B" stroke="#1C3447" stroke-width="1.1"/>
      <polygon points="171,85.5 176,85.5 179.5,91 171,91" fill="#D5E3EB"/>
      <rect x="150" y="78" width="5.5" height="3" rx="1" fill="#DC2626"/>
      <circle cx="147" cy="98" r="3.8" fill="#14181F"/>
      <circle cx="147" cy="98" r="1.5" fill="#CBD5E1"/>
      <circle cx="174" cy="98" r="3.8" fill="#14181F"/>
      <circle cx="174" cy="98" r="1.5" fill="#CBD5E1"/>
      <path d="M152,85 v7.5 M148.2,88.8 h7.5" stroke="#B91C1C" stroke-width="2.1"/>
      ${pinBadge(1, 'SA', h, 10)}
    </svg>`;
  }

  if (s.id === 2) {
    return `<svg viewBox="0 0 324 122" width="100%" height="122" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g2bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#183254"/>
          <stop offset="60%" stop-color="#25476E"/>
          <stop offset="100%" stop-color="#335C85"/>
        </linearGradient>
      </defs>
      <rect width="324" height="122" fill="url(#g2bg)"/>
      <path d="M0,103 Q80,94 160,103 T324,101 L324,122 L0,122 Z" fill="#12243B"/>
      <!-- 8-tier Taipei 101 silhouette -->
      <g opacity="0.38" fill="#9CC0DE">
        <line x1="26" y1="6" x2="26" y2="21" stroke="#9CC0DE" stroke-width="1.3"/>
        <polygon points="22,21 30,21 28,28 24,28"/>
        <polygon points="19,28 33,28 31,35 21,35"/>
        <polygon points="19,35 33,35 31,42 21,42"/>
        <polygon points="18,42 34,42 32,49 20,49"/>
        <polygon points="18,49 34,49 32,56 20,56"/>
        <polygon points="17,56 35,56 33,64 19,64"/>
        <polygon points="17,64 35,64 33,72 19,72"/>
        <polygon points="16,72 36,72 37,103 15,103"/>
      </g>
      <!-- 3D ballot box -->
      <rect x="40" y="61" width="52" height="44" fill="#FAF5EA" stroke="#0F172A" stroke-width="1.4"/>
      <polygon points="92,61 100,56 100,100 92,105" fill="#D6CEBC" stroke="#0F172A" stroke-width="1.2"/>
      <polygon points="40,61 48,56 100,56 92,61" fill="#EAE2D0" stroke="#0F172A" stroke-width="1.2"/>
      <rect x="51" y="57.5" width="33" height="2.8" rx="1" fill="#0F172A"/>
      <polygon points="55,25 79,25 79,60 55,60" fill="#FFFDF7" stroke="#0F172A" stroke-width="1.3" transform="rotate(-8 67 42)"/>
      <circle cx="67" cy="39" r="5" fill="none" stroke="#B91C1C" stroke-width="2"/>
      <path d="M64,39 L67,42 L72,36" fill="none" stroke="#B91C1C" stroke-width="2"/>
      <!-- Organic Taiwan map -->
      <g transform="translate(126,8)">
        <path d="M41,4 C51,5 62,10 63,19 C57,26 50,30 43,31 C36,30 30,27 27,23 C30,15 35,7 41,4 Z" fill="#1D4ED8" stroke="#FAF5EA" stroke-width="1.2"/>
        <path d="M27,23 C34,27 40,30 43,31 C42,43 41,53 39,60 C30,61 21,61 16,60 C14,47 19,34 27,23 Z" fill="#15803D" stroke="#FACC15" stroke-width="1.7"/>
        <path d="M43,31 C50,30 57,25 63,19 C63,36 59,53 53,66 C47,64 42,61 39,60 C41,50 42,41 43,31 Z" fill="#1D4ED8" stroke="#FAF5EA" stroke-width="1.2"/>
        <path d="M16,60 C24,61 33,61 39,60 C43,62 48,65 53,66 C49,81 44,95 40,104 C35,104 32,97 28,88 C22,78 18,69 16,60 Z" fill="#15803D" stroke="#FAF5EA" stroke-width="1.2"/>
        <circle cx="30" cy="22" r="3.8" fill="#FACC15" stroke="#0F172A" stroke-width="0.9"/>
        <circle cx="47" cy="14" r="3.4" fill="#FAF5EA"/>
        <circle cx="6" cy="64" r="2.3" fill="#D5E3EB" opacity="0.85"/>
      </g>
      <!-- Scoreboard & exact 10:11:1 hemicycle -->
      <text x="236" y="36" font-family="Georgia,serif" font-size="25" font-weight="700" fill="#4ADE80">10</text>
      <text x="268" y="35" font-family="Segoe UI,Arial,sans-serif" font-size="10" font-weight="700" fill="#CBD5E1">vs</text>
      <text x="282" y="36" font-family="Georgia,serif" font-size="25" font-weight="700" fill="#93C5FD">11</text>
      <text x="236" y="50" font-family="Segoe UI,Arial,sans-serif" font-size="8.8" font-weight="700" fill="#86EFAC">DPP +5</text>
      <text x="279" y="50" font-family="Segoe UI,Arial,sans-serif" font-size="8.8" font-weight="700" fill="#BFDBFE">KMT −3</text>
      <path d="M238.0,107.0 A31,31 0 0,1 264.1,76.4" fill="none" stroke="#22C55E" stroke-width="7.8"/>
      <path d="M265.6,76.2 A31,31 0 0,1 299.6,101.9" fill="none" stroke="#60A5FA" stroke-width="7.8"/>
      <path d="M299.8,103.3 A31,31 0 0,1 300.0,107.0" fill="none" stroke="#FACC15" stroke-width="7.8"/>
      <text x="269" y="105" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="6.8" font-weight="700" fill="#CBD5E1" letter-spacing="0.4">22 SEATS</text>
      ${pinBadge(2, 'EA', h, 10)}
    </svg>`;
  }

  return `<svg viewBox="0 0 324 122" width="100%" height="122" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g3sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0B1220"/>
        <stop offset="68%" stop-color="#1B2940"/>
        <stop offset="100%" stop-color="#3E1818"/>
      </linearGradient>
    </defs>
    <rect width="324" height="122" fill="url(#g3sky)"/>
    <rect x="0" y="96" width="324" height="26" fill="#090E16"/>
    <!-- Left Ukrainian city & lattice pylon -->
    <rect x="14" y="59" width="21" height="37" fill="#223447"/>
    <rect x="39" y="46" width="24" height="50" fill="#2E4760"/>
    <rect x="67" y="64" width="19" height="32" fill="#223447"/>
    <rect x="19" y="65" width="3.8" height="5" fill="#FDE68A"/>
    <rect x="44" y="52" width="3.8" height="5" fill="#FDE68A"/>
    <rect x="53" y="61" width="3.8" height="5" fill="#FDE68A"/>
    <rect x="73" y="70" width="3.8" height="5" fill="#FDE68A"/>
    <path d="M99,96 L106,44 L113,96 M101,57 H111 M100,70 H112 M97,57 L115,57 M96,70 L116,70" fill="none" stroke="#94A3B8" stroke-width="1.2"/>
    <path d="M86,59 Q92,63 97,57 M116,57 Q124,62 130,58" fill="none" stroke="#64748B" stroke-width="0.75"/>
    <polygon points="115,56 120,50 118,57 123,54 116,60" fill="#FACC15"/>
    <!-- Center radar + delta drones -->
    <path d="M150,96 A64,64 0 0,1 214,32" fill="none" stroke="#38BDF8" stroke-width="0.95" stroke-dasharray="3 3" opacity="0.48"/>
    <path d="M150,96 A43,43 0 0,1 193,53" fill="none" stroke="#38BDF8" stroke-width="0.95" stroke-dasharray="3 3" opacity="0.48"/>
    <line x1="89" y1="38" x2="144" y2="27" stroke="#FBBF24" stroke-width="1.1" stroke-dasharray="3 2"/>
    <line x1="109" y1="22" x2="169" y2="18" stroke="#FBBF24" stroke-width="1.1" stroke-dasharray="3 2"/>
    <polygon points="142,22 161,27 144,32 147,27" fill="#F8FAFC"/>
    <polygon points="168,14 186,18 170,23 173,18" fill="#F8FAFC"/>
    <!-- Right refinery + woodcut inferno -->
    <rect x="200" y="47" width="9.5" height="49" fill="#475569"/>
    <line x1="199" y1="59" x2="210.5" y2="59" stroke="#94A3B8" stroke-width="0.8"/>
    <line x1="199" y1="74" x2="210.5" y2="74" stroke="#94A3B8" stroke-width="0.8"/>
    <rect x="215" y="39" width="11.5" height="57" fill="#64748B"/>
    <line x1="214" y1="52" x2="227.5" y2="52" stroke="#CBD5E1" stroke-width="0.8"/>
    <line x1="214" y1="68" x2="227.5" y2="68" stroke="#CBD5E1" stroke-width="0.8"/>
    <line x1="230" y1="96" x2="234" y2="26" stroke="#64748B" stroke-width="1.2"/>
    <path d="M231,68 C217,46 227,20 251,15 C269,2 306,7 312,30 C320,46 306,65 284,70 L231,70 Z" fill="#111827" opacity="0.94"/>
    <path d="M241,65 C233,46 245,26 267,22 C287,18 304,33 298,52 C294,61 278,68 255,68 Z" fill="#334155" opacity="0.8"/>
    <path d="M239,70 Q253,62 267,70 L267,96 L239,96 Z" fill="#CBD5E1" stroke="#F97316" stroke-width="1.15"/>
    <path d="M271,72 Q284,64 297,72 L297,96 L271,96 Z" fill="#94A3B8" stroke="#F97316" stroke-width="1.15"/>
    <line x1="239" y1="83" x2="267" y2="83" stroke="#64748B" stroke-width="0.7"/>
    <line x1="271" y1="84" x2="297" y2="84" stroke="#475569" stroke-width="0.7"/>
    <polygon points="225,70 221,44 237,54 243,22 255,48 265,19 272,50 287,35 281,61 293,57 283,72" fill="#B91C1C"/>
    <polygon points="231,70 230,49 242,57 249,31 258,54 267,31 272,57 282,47 275,70" fill="#F97316"/>
    <polygon points="239,70 241,54 250,60 256,39 263,60 271,49 268,70" fill="#FACC15"/>
    <polygon points="247,70 251,57 257,50 262,61 260,70" fill="#FFFBEB"/>
    <circle cx="281" cy="24" r="1.25" fill="#FACC15"/>
    <circle cx="298" cy="20" r="1.15" fill="#F97316"/>
    <circle cx="292" cy="31" r="1.05" fill="#FEF08A"/>
    ${pinBadge(3, 'EU', h, 10)}
  </svg>`;
}

function renderMediumScene(s: Story): string {
  const h = 74;
  switch (s.id) {
    case 4: // Victoria Coalition sweep (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g4" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="65%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g4)"/>
        <rect x="0" y="59" width="240" height="15" fill="#1E293B"/>
        <!-- Australian Blue Ensign -->
        <rect x="8" y="7" width="26" height="15" fill="#0A225C" stroke="#FAF5EA" stroke-width="0.7"/>
        <rect x="8" y="7" width="13" height="7.5" fill="#1E3A8A"/>
        <path d="M8,7 L21,14.5 M21,7 L8,14.5" stroke="#FAF5EA" stroke-width="1"/>
        <path d="M14.5,7 V14.5 M8,10.75 H21" stroke="#DC2626" stroke-width="1.1"/>
        <circle cx="14.5" cy="18.2" r="1.6" fill="#FAF5EA"/>
        <circle cx="27.5" cy="10.5" r="0.95" fill="#FAF5EA"/>
        <circle cx="30" cy="13.5" r="0.95" fill="#FAF5EA"/>
        <circle cx="25" cy="14" r="0.95" fill="#FAF5EA"/>
        <circle cx="28" cy="18" r="0.95" fill="#FAF5EA"/>
        <!-- Melbourne Parliament House -->
        <rect x="40" y="39" width="118" height="20" fill="#D6CEBC"/>
        <rect x="44" y="44" width="6" height="8" rx="3" fill="#1E293B"/>
        <rect x="148" y="44" width="6" height="8" rx="3" fill="#1E293B"/>
        <polygon points="54,30 99,14 144,30" fill="#1E293B"/>
        <rect x="57" y="30" width="84" height="3" fill="#0F172A"/>
        <rect x="59" y="33" width="80" height="26" fill="#273647"/>
        <rect x="63" y="33" width="6.5" height="26" fill="#FAF5EA"/>
        <rect x="76" y="33" width="6.5" height="26" fill="#FAF5EA"/>
        <rect x="89" y="33" width="6.5" height="26" fill="#FAF5EA"/>
        <rect x="102" y="33" width="6.5" height="26" fill="#FAF5EA"/>
        <rect x="115" y="33" width="6.5" height="26" fill="#FAF5EA"/>
        <rect x="128" y="33" width="6.5" height="26" fill="#FAF5EA"/>
        <rect x="54" y="57" width="90" height="3" fill="#CBD5E1"/>
        <!-- 50+ clear above arrow -->
        <text x="200" y="22" text-anchor="middle" font-family="Georgia,serif" font-size="16" font-weight="700" fill="#FAF5EA">50+</text>
        <line x1="168" y1="47" x2="228" y2="47" stroke="#FACC15" stroke-width="1" stroke-dasharray="3 2"/>
        <path d="M168,58 C180,46 196,37 224,33" fill="none" stroke="#1D4ED8" stroke-width="4.2" stroke-linecap="round"/>
        <polygon points="218,27 231,32.5 220,39" fill="#1D4ED8"/>
        ${pinBadge(4, 'OC', h, 8.2)}
      </svg>`;
    case 5: // ITLOS Falklands 18-3 (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g5" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#29384D"/><stop offset="100%" stop-color="#7C92A8"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g5)"/>
        <path d="M0,52 Q30,46 60,52 T120,52 T180,52 T240,52 L240,74 L0,74 Z" fill="#0D5C57"/>
        <path d="M0,57 Q30,51 60,57 T120,57 T180,57 T240,57 L240,74 L0,74 Z" fill="#0F766E"/>
        <rect x="52" y="44" width="22" height="4" fill="#EAB308"/>
        <line x1="63" y1="16" x2="63" y2="44" stroke="#EAB308" stroke-width="2.2"/>
        <path d="M38,21 Q63,17 88,21" fill="none" stroke="#FAF5EA" stroke-width="2"/>
        <path d="M32,33 L38,21 L44,33 M82,33 L88,21 L94,33" fill="none" stroke="#FAF5EA" stroke-width="0.9"/>
        <path d="M30,33 Q38,39 46,33 Z" fill="#EAB308"/>
        <path d="M80,33 Q88,39 96,33 Z" fill="#EAB308"/>
        <text x="122" y="25" text-anchor="middle" font-family="Georgia,serif" font-size="15.5" font-weight="700" fill="#FAF5EA">18–3</text>
        <line x1="162" y1="56" x2="162" y2="36" stroke="#0F172A" stroke-width="2.8"/>
        <line x1="198" y1="56" x2="198" y2="36" stroke="#0F172A" stroke-width="2.8"/>
        <path d="M162,40 L198,52 M198,40 L162,52" stroke="#1E293B" stroke-width="1"/>
        <rect x="152" y="29" width="56" height="7.5" fill="#1E293B"/>
        <rect x="142" y="30" width="10" height="2.4" fill="#94A3B8"/>
        <rect x="160" y="31.5" width="3.5" height="3" fill="#FDE68A"/>
        <rect x="167" y="31.5" width="3.5" height="3" fill="#FDE68A"/>
        <path d="M173,29 L180,8 L187,29 M175,22 H185 M177.5,15 H182.5" fill="none" stroke="#DC2626" stroke-width="1.5"/>
        <line x1="208" y1="30" x2="224" y2="20" stroke="#94A3B8" stroke-width="1.1"/>
        <polygon points="223,20 226.5,14 229,20" fill="#F97316"/>
        ${pinBadge(5, 'LA', h, 8.2)}
      </svg>`;
    case 6: // Myanmar wedding airstrike (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g6" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5C1717"/><stop offset="65%" stop-color="#B44118"/><stop offset="100%" stop-color="#F1C88B"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g6)"/>
        <path d="M0,57 L58,37 L124,51 L188,33 L240,49 L240,74 L0,74 Z" fill="#3B1508" opacity="0.65"/>
        <rect x="0" y="61" width="240" height="13" fill="#271006"/>
        <line x1="34" y1="42" x2="34" y2="61" stroke="#FAF5EA" stroke-width="1.4"/>
        <line x1="94" y1="42" x2="94" y2="61" stroke="#FAF5EA" stroke-width="1.4"/>
        <polygon points="27,43 64,25 101,43" fill="#FAF5EA" stroke="#D97706" stroke-width="1.3"/>
        <rect x="38" y="43" width="52" height="18" fill="#FAF5EA" opacity="0.22"/>
        <path d="M101,43 Q118,49 135,44" fill="none" stroke="#FAF5EA" stroke-width="0.8"/>
        <polygon points="106,44 109.5,44 107.8,49" fill="#FACC15"/>
        <polygon points="113,45.5 116.5,45.5 114.8,50.5" fill="#EF4444"/>
        <polygon points="120,45.5 123.5,45.5 121.8,50.5" fill="#FAF5EA"/>
        <polygon points="127,44 130.5,44 128.8,49" fill="#FACC15"/>
        <path d="M119,61 C112,44 124,28 139,25 C153,21 163,37 153,61 Z" fill="#1C1917" opacity="0.82"/>
        <path d="M153,61 C148,47 160,35 173,34 C185,34 192,46 182,61 Z" fill="#44403C" opacity="0.82"/>
        <polygon points="120,61 124,44 132,52 139,37 146,53 153,46 150,61" fill="#F97316"/>
        <polygon points="129,61 135,48 142,61" fill="#FEF08A"/>
        <polygon points="156,61 163,48 170,54 176,61" fill="#F97316"/>
        <polygon points="180,16 202,12.5 211,8 206,15 221,12.5 204,18.5 190,19.5" fill="#0F172A"/>
        <line x1="211" y1="12.5" x2="236" y2="9" stroke="#FAF5EA" stroke-width="0.9" opacity="0.75"/>
        <line x1="210" y1="15" x2="236" y2="11.5" stroke="#FAF5EA" stroke-width="0.9" opacity="0.65"/>
        ${pinBadge(6, 'SA', h, 8.2)}
      </svg>`;
    case 7: // Israel unity rotation (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g7" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="70%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g7)"/>
        <rect x="8" y="7" width="24" height="15" fill="#FAF5EA" stroke="#1E3A8A" stroke-width="0.7"/>
        <rect x="8" y="9.2" width="24" height="2.1" fill="#1D4ED8"/>
        <rect x="8" y="17.7" width="24" height="2.1" fill="#1D4ED8"/>
        <polygon points="20,11.6 22.6,16.2 17.4,16.2" fill="none" stroke="#1D4ED8" stroke-width="0.8"/>
        <polygon points="20,17.4 22.6,12.8 17.4,12.8" fill="none" stroke="#1D4ED8" stroke-width="0.8"/>
        <rect x="42" y="33" width="156" height="4" fill="#FAF5EA" opacity="0.62"/>
        <rect x="46" y="37" width="148" height="21" fill="#D6CCB8" opacity="0.35"/>
        <path d="M56,37 V58 M71,37 V58 M86,37 V58 M154,37 V58 M169,37 V58 M184,37 V58" stroke="#FAF5EA" stroke-width="1.6" opacity="0.45"/>
        <rect x="0" y="58" width="240" height="16" fill="#1E293B"/>
        <polygon points="48,38 74,40 72,58 50,58" fill="#1E3A8A" stroke="#FAF5EA" stroke-width="0.8"/>
        <polygon points="166,40 192,38 190,58 168,58" fill="#0F766E" stroke="#FAF5EA" stroke-width="0.8"/>
        <path d="M63,38 Q65,32 69,32 M177,38 Q175,32 171,32" fill="none" stroke="#FAF5EA" stroke-width="1"/>
        <path d="M83,23 A37,20 0 0,1 157,23" fill="none" stroke="#FAF5EA" stroke-width="2.8"/>
        <polygon points="152,17 163,24 151,28" fill="#FAF5EA"/>
        <path d="M157,47 A37,20 0 0,1 83,47" fill="none" stroke="#FACC15" stroke-width="2.8"/>
        <polygon points="88,53 77,46 89,42" fill="#FACC15"/>
        <rect x="112" y="24" width="16" height="2.4" fill="#1E293B"/>
        <rect x="112" y="44" width="16" height="2.4" fill="#1E293B"/>
        <polygon points="113.5,26.4 126.5,26.4 120,35.2" fill="#FAF5EA" stroke="#1E293B" stroke-width="0.85"/>
        <polygon points="113.5,44 126.5,44 120,35.2" fill="#F59E0B" stroke="#1E293B" stroke-width="0.85"/>
        ${pinBadge(7, 'ME', h, 8.2)}
      </svg>`;
    case 8: // LA M5.0 Quake (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g8" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8A2C0F"/><stop offset="55%" stop-color="#EA580C"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g8)"/>
        <rect x="0" y="50" width="240" height="24" fill="#0E6B66"/>
        <line x1="146" y1="54" x2="222" y2="54" stroke="#FDBA74" stroke-width="1.1" opacity="0.45"/>
        <line x1="160" y1="61" x2="212" y2="61" stroke="#FDBA74" stroke-width="1" opacity="0.35"/>
        <path d="M19,51 Q21,35 25,24" stroke="#14181F" stroke-width="2.2" fill="none"/>
        <path d="M25,24 Q15,21 10,27 M25,24 Q18,15 13,17 M25,24 Q32,15 37,18 M25,24 Q35,22 40,28" stroke="#14181F" stroke-width="1.4" fill="none"/>
        <line x1="33" y1="45" x2="140" y2="45" stroke="#1E293B" stroke-width="2.5"/>
        <line x1="33" y1="42.5" x2="117" y2="42.5" stroke="#1E293B" stroke-width="0.8"/>
        <path d="M48,45 V64 M73,45 V64 M98,45 V64 M127,45 V64" stroke="#1E293B" stroke-width="2"/>
        <path d="M48,49 L73,59 M73,49 L48,59 M73,49 L98,59 M98,49 L73,59" stroke="#1E293B" stroke-width="0.8" opacity="0.65"/>
        <rect x="119" y="38" width="18" height="7" fill="#FAF5EA" stroke="#1E293B" stroke-width="0.9"/>
        <polygon points="117,38 128,30.5 139,38" fill="#B91C1C"/>
        <circle cx="184" cy="56" r="2.6" fill="#FEF08A"/>
        <circle cx="184" cy="56" r="8.5" fill="none" stroke="#FEF08A" stroke-width="1.6"/>
        <circle cx="184" cy="56" r="15.5" fill="none" stroke="#DC2626" stroke-width="1.4" stroke-dasharray="3.5 2"/>
        <polyline points="34,25 88,25 95,14 103,36 111,9 119,35 127,20 136,25 166,25" fill="none" stroke="#FAF5EA" stroke-width="2"/>
        <text x="204" y="23" text-anchor="middle" font-family="Georgia,serif" font-size="16" font-weight="700" fill="#FFFBEB">M5.0</text>
        ${pinBadge(8, 'NA', h, 8.2)}
      </svg>`;
    case 9: // UK DWP cyberattack (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g9" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#183254"/><stop offset="100%" stop-color="#0B1220"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g9)"/>
        <path d="M14,20 H78 M14,55 H78 M164,18 H226 M164,55 H226" stroke="#38BDF8" stroke-width="0.6" opacity="0.22"/>
        <rect x="8" y="7" width="23" height="13" fill="#1E3A8A" stroke="#FAF5EA" stroke-width="0.7"/>
        <path d="M8,7 L31,20 M31,7 L8,20" stroke="#FAF5EA" stroke-width="1.3"/>
        <path d="M19.5,7 V20 M8,13.5 H31" stroke="#EF4444" stroke-width="1.4"/>
        <rect x="40" y="24" width="18" height="50" fill="#2C3E50"/>
        <rect x="49" y="24" width="9" height="50" fill="#3E556B"/>
        <polygon points="39,24 49,7 59,24" fill="#475569"/>
        <circle cx="49" cy="33" r="5.5" fill="#FEF3C7" stroke="#1E293B" stroke-width="0.9"/>
        <path d="M49,33 V36.5 M49,33 L46.5,30" stroke="#1E293B" stroke-width="0.9"/>
        <path d="M118,12 L92,21 L94,44 C96,55 107,62 118,66 Z" fill="#0F766E" stroke="#38BDF8" stroke-width="1.3"/>
        <path d="M123,12 L149,21 L147,44 C145,55 134,62 123,66 Z" fill="#0A4D48" stroke="#38BDF8" stroke-width="1.3"/>
        <polygon points="127,14 113,38 123,38 116,61 135,34 124,34" fill="#EF4444"/>
        <rect x="166" y="15" width="26" height="18" rx="1.8" fill="#1E293B" stroke="#38BDF8" stroke-width="1"/>
        <rect x="166" y="15" width="26" height="4.5" fill="#38BDF8"/>
        <rect x="200" y="39" width="26" height="18" rx="1.8" fill="#1E293B" stroke="#EF4444" stroke-width="1"/>
        <rect x="200" y="39" width="26" height="4.5" fill="#EF4444"/>
        <line x1="183" y1="33" x2="210" y2="39" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 2"/>
        <path d="M192,32 L199,39 M199,32 L192,39" stroke="#EF4444" stroke-width="2"/>
        ${pinBadge(9, 'EU', h, 8.2)}
      </svg>`;
    case 10: // Peru & Ecuador El Nino floods (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g10" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#162032"/><stop offset="100%" stop-color="#3D4E63"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g10)"/>
        <path d="M0,14 Q22,21 44,14 Q66,22 92,14 Q120,21 150,14 Q182,21 214,13 Q228,17 240,14 L240,0 L0,0 Z" fill="#0F172A" opacity="0.65"/>
        <polygon points="150,5 140,21 147,21 142,34 157,18 148,18" fill="#FACC15"/>
        <line x1="146" y1="25" x2="152" y2="32" stroke="#FACC15" stroke-width="1.1"/>
        <path d="M34,14 L26,34 M70,14 L62,34 M110,14 L102,34 M186,14 L178,34 M215,14 L207,34" stroke="#CBD5E1" stroke-width="1.2" opacity="0.6"/>
        <rect x="40" y="43" width="36" height="13" fill="#F2E7D3"/>
        <polygon points="33,43 58,29 83,43" fill="#B9432C"/>
        <line x1="41" y1="37" x2="75" y2="37" stroke="#8C2D1B" stroke-width="0.8"/>
        <rect x="54" y="44" width="7" height="6" fill="#1E293B"/>
        <rect x="169" y="45" width="34" height="12" fill="#F2E7D3"/>
        <polygon points="162,45 186,31 210,45" fill="#B9432C"/>
        <path d="M0,50 Q30,44 60,50 T120,50 T180,50 T240,50 L240,74 L0,74 Z" fill="#0E5B58"/>
        <path d="M0,59 Q30,54 60,59 T120,59 T180,59 T240,59 L240,74 L0,74 Z" fill="#0B4344"/>
        <rect x="96" y="46" width="50" height="9.5" rx="4.7" fill="#EA580C" stroke="#FAF5EA" stroke-width="1"/>
        <line x1="103" y1="48" x2="139" y2="48" stroke="#FDBA74" stroke-width="1.1"/>
        <circle cx="113" cy="43" r="2.5" fill="#FAF5EA"/>
        <circle cx="127" cy="43" r="2.5" fill="#FAF5EA"/>
        <line x1="127" y1="45" x2="144" y2="58" stroke="#FDE68A" stroke-width="1.4"/>
        ${pinBadge(10, 'LA', h, 8.2)}
      </svg>`;
    default: // #11 Marsa Virgo Gulf of Aden piracy (240x74)
      return `<svg viewBox="0 0 240 74" width="100%" height="74" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g11" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7C2D12"/><stop offset="65%" stop-color="#D97706"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="240" height="74" fill="url(#g11)"/>
        <path d="M0,52 Q30,46 60,52 T120,52 T180,52 T240,52 L240,74 L0,74 Z" fill="#0B1526"/>
        <polygon points="80,40 226,40 216,55 88,55" fill="#1E293B"/>
        <line x1="85" y1="51.5" x2="219" y2="51.5" stroke="#991B1B" stroke-width="2.2"/>
        <rect x="92" y="30.5" width="18" height="9.5" fill="#C8322B"/>
        <rect x="113" y="30.5" width="18" height="9.5" fill="#EAB308"/>
        <rect x="134" y="30.5" width="18" height="9.5" fill="#2563EB"/>
        <rect x="155" y="30.5" width="18" height="9.5" fill="#15803D"/>
        <rect x="102" y="22.5" width="18" height="8" fill="#475569"/>
        <rect x="123" y="22.5" width="18" height="8" fill="#C8322B"/>
        <rect x="178" y="20" width="20" height="20" fill="#FAF5EA" stroke="#1E293B" stroke-width="1.1"/>
        <rect x="180.5" y="23" width="15" height="3" fill="#1E293B"/>
        <line x1="188" y1="12" x2="188" y2="20" stroke="#FAF5EA" stroke-width="1.3"/>
        <path d="M183,13 A7,7 0 0,1 193,13 M179,9 A12,12 0 0,1 197,9" fill="none" stroke="#FEF08A" stroke-width="1.4"/>
        <!-- Approaching pirate skiff (x=34..66, clear of bottom-left pin 11!) -->
        <path d="M27,57 L39,53 M29,60 L43,55.5" stroke="#FAF5EA" stroke-width="1.1" opacity="0.8"/>
        <polygon points="34,50 66,50 60,55.5 39,55.5" fill="#B91C1C" stroke="#FAF5EA" stroke-width="0.7"/>
        <line x1="46" y1="44" x2="46" y2="50" stroke="#0F172A" stroke-width="1.7"/>
        <line x1="54" y1="45" x2="54" y2="50" stroke="#0F172A" stroke-width="1.7"/>
        <path d="M64,50 Q74,42 84,41" fill="none" stroke="#FAF5EA" stroke-width="1.1" stroke-dasharray="2.5 1.8"/>
        ${pinBadge(11, 'AF', h, 8.2)}
      </svg>`;
  }
}

function renderWorldMap(mappedPins: Story[], mappedDots: Story[], globalCount: number): string {
  const W = 332;
  const H = 194;
  const landPolys: [number, number][][] = [
    [[-166,66],[-156,71],[-132,70],[-112,72],[-95,62],[-92,57],[-79,52],[-78,61],[-65,60],[-55,51],[-64,44],[-71,41],[-76,35],[-81,25],[-83,29],[-90,29],[-97,26],[-96,19],[-88,21],[-84,15],[-78,8],[-82,8],[-92,14],[-105,20],[-112,28],[-110,23],[-111.5,24],[-114.5,31.5],[-117,32],[-124,41],[-125,49],[-136,58],[-152,60],[-162,55]],
    [[-85,22],[-75,20],[-78,22]],
    [[-52,60],[-42,60],[-20,70],[-18,75],[-48,75],[-62,72]],
    [[-24,64],[-14,64.8],[-15.5,66.4],[-23,66]],
    [[-78,9],[-72,12],[-62,10],[-50,1],[-35,-6],[-38,-14],[-42,-22],[-52,-33],[-62,-40],[-68,-54],[-74,-52],[-74,-40],[-71,-30],[-70,-18],[-81,-5],[-79,2]],
    [[-61,-51],[-58,-51],[-58,-52.5],[-61,-52.5]],
    [[-6,50],[1.5,51],[1,55],[-3,59],[-6,57]],
    [[-10,52],[-6,52],[-6,55],[-10,54]],
    [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8.5,54],[8.5,57],[10.6,57.6],[10.4,54.8],[12.5,55.5],[11,58.8],[5.2,61],[10.5,64.5],[18,70],[28,71],[32,69],[40,67],[44,68],[68,72],[105,75],[140,72],[172,66],[164,60],[156,51],[141,53],[134,43],[129,35],[126,38],[121,40],[118,38],[122,31],[114,22],[108,21],[109,12],[103,2],[100,14],[96,16],[90,22],[80,12],[77,8],[72,20],[66,24],[57,26],[52,27.5],[48.5,30],[48,29],[51,26],[51.5,24.2],[56.3,26.1],[59.8,22.5],[54,17],[44,12.6],[39,21],[35,28],[32.6,30],[34.8,31.5],[36,36],[27.2,36.8],[26.3,40],[29,41.2],[27.5,41.5],[23.8,40.5],[24,37.8],[22.4,36.5],[20.5,39.5],[19,42],[13.8,45.6],[12.5,44.2],[16.5,41.2],[18.4,40.1],[15.8,38.1],[14.2,40.8],[12,42],[9,44.4],[4,43],[0,39],[-5,36]],
    [[12.5,37.8],[15.6,38.2],[15.1,36.7]],
    [[8.3,41.2],[9.7,41],[9.5,39],[8.4,39.2]],
    [[23.5,35.5],[26.3,35.2],[25.5,34.9],[23.6,35.2]],
    [[-17,15],[-13,28],[-6,36],[3,37],[10,37],[12,33],[32,31],[43,12],[51,12],[41,-2],[40,-12],[34,-25],[28,-33],[18,-34],[14,-22],[12,-12],[9,4],[2,6],[-8,4],[-15,11]],
    [[44,-25],[47,-25],[50,-14],[47,-12]],
    [[79.8,9.5],[81.8,7.5],[80.5,6],[79.7,7.5]],
    [[130,31],[136,34],[141,38],[140,41],[136,37],[131,34]],
    [[140.2,41.6],[145.5,43.3],[144.2,44.6],[141.6,45.4],[140.1,43.2]],
    [[120,22],[122,25],[121,25],[120,23]],
    [[120,18],[123,14],[126,7],[122,6],[120,14]],
    [[95.3,5.5],[99.5,3.5],[105.8,-5.8],[103.5,-5.8],[97.5,1.5]],
    [[105.5,-6.2],[114.5,-7.8],[116.2,-8.6],[111,-8.2],[105.8,-6.9]],
    [[109,1.8],[117,6.8],[119,1.5],[116,-3.8],[110,-3.2]],
    [[119,1],[125,1.5],[122.5,-4.8],[119,-5.2]],
    [[131,-1.5],[141,-2.6],[150.5,-10.2],[145,-8],[138,-8.2],[133,-4]],
    [[114,-22],[122,-17],[130,-12],[136,-12],[136,-15.5],[141,-17.2],[142.5,-10.8],[150,-22],[153,-28],[150,-37],[145,-38.5],[141,-38],[136,-35],[129,-32],[115,-34],[113,-26]],
    [[144.8,-40.8],[148.3,-41.0],[147.2,-43.5],[145.3,-42.5]],
    [[172.7,-34.5],[178.5,-37.7],[175.3,-41.5],[173.8,-39.2]],
    [[172.8,-40.6],[174.2,-41.8],[168.5,-46.6],[166.5,-45.8],[170.5,-42.5]]
  ];

  const waterOverlays: [number, number][][] = [
    [[13.5,55.2],[18.5,54.6],[21.5,56.5],[24.5,59.5],[29.5,60.1],[21.5,60.6],[25,65.5],[21.5,65.2],[17.5,60.5],[16.5,56.5]],
    [[27.8,41.4],[30.5,46.4],[34,45.2],[39,44.4],[41.6,41.6],[36,41.8],[31,41.2]],
    [[47.5,46.8],[53,46.5],[53.8,37.3],[49.2,37.5],[48.8,41.5]],
    [[-92,46.8],[-84.5,46.5],[-82.5,43.5],[-87.5,41.8],[-87.5,45.5]]
  ];

  const pinPts = mappedPins.map((p) => {
    const [x, y] = project(p.coords![0], p.coords![1], W, H);
    return { x, y, r: p.tier === 'hero' ? 7.0 : 5.8 };
  });
  const placedDots: { s: Story; x: number; y: number }[] = [];
  for (const s of mappedDots) {
    let [x, y] = project(s.coords![0], s.coords![1], W, H);
    for (let step = 0; step < 18; step++) {
      let moved = false;
      for (const pp of pinPts) {
        const dx = x - pp.x;
        const dy = y - pp.y;
        const dist = Math.hypot(dx, dy);
        const minSep = pp.r + 3.0;
        if (dist < minSep) {
          const ang = dist > 0.3 ? Math.atan2(dy, dx) : (s.id % 8) * (Math.PI / 4);
          const push = minSep - dist + 0.5;
          x = Math.max(4, Math.min(W - 4, x + Math.cos(ang) * push));
          y = Math.max(4, Math.min(H - 15, y + Math.sin(ang) * push));
          moved = true;
        }
      }
      for (const od of placedDots) {
        const dx = x - od.x;
        const dy = y - od.y;
        const dist = Math.hypot(dx, dy);
        const minSep = 5.6;
        if (dist < minSep) {
          const ang = dist > 0.3 ? Math.atan2(dy, dx) : (s.id % 6) * (Math.PI / 3);
          const push = minSep - dist + 0.5;
          x = Math.max(4, Math.min(W - 4, x + Math.cos(ang) * push));
          y = Math.max(4, Math.min(H - 15, y + Math.sin(ang) * push));
          moved = true;
        }
      }
      if (!moved) break;
    }
    placedDots.push({ s, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
  }

  const dotsSvg = placedDots
    .map(({ s, x, y }) => {
      const color = REGION_META[s.region].color;
      return `<circle cx="${x}" cy="${y}" r="2.6" fill="${color}" stroke="#FAF5EA" stroke-width="0.65" opacity="0.95"/>`;
    })
    .join('\n');

  const pinsSvg = mappedPins
    .map((s) => {
      const [x, y] = project(s.coords![0], s.coords![1], W, H);
      const color = REGION_META[s.region].color;
      const r = s.tier === 'hero' ? 7.0 : 5.8;
      const fs = s.tier === 'hero' ? 7.5 : 6.4;
      return `<g>
        <circle cx="${(x + 0.6).toFixed(1)}" cy="${(y + 0.8).toFixed(1)}" r="${r}" fill="#0F172A" opacity="0.22"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#FAF5EA" stroke-width="1.15"/>
        <text x="${x}" y="${(y + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="${fs}" font-weight="700" fill="#FAF5EA">${s.id}</text>
      </g>`;
    })
    .join('\n');

  const eqY = Number((((76 - 0) / (76 - -58)) * H).toFixed(1));
  const trNY = Number((((76 - 23.5) / (76 - -58)) * H).toFixed(1));
  const trSY = Number((((76 - -23.5) / (76 - -58)) * H).toFixed(1));
  const pmX = Number((((0 - -170) / (185 - -170)) * W).toFixed(1));
  const m90W = Number((((-90 - -170) / (185 - -170)) * W).toFixed(1));
  const m90E = Number((((90 - -170) / (185 - -170)) * W).toFixed(1));

  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;border:0.75px solid #C8BEA8;">
    <defs>
      <linearGradient id="oceanGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#E2EDF5"/>
        <stop offset="100%" stop-color="#EEF5FA"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#oceanGrad)"/>
    <line x1="0" y1="${eqY}" x2="${W}" y2="${eqY}" stroke="#BDD2E0" stroke-width="0.65"/>
    <line x1="0" y1="${trNY}" x2="${W}" y2="${trNY}" stroke="#D0E0EC" stroke-width="0.45" stroke-dasharray="2 2"/>
    <line x1="0" y1="${trSY}" x2="${W}" y2="${trSY}" stroke="#D0E0EC" stroke-width="0.45" stroke-dasharray="2 2"/>
    <line x1="${pmX}" y1="0" x2="${pmX}" y2="${H}" stroke="#BDD2E0" stroke-width="0.55" stroke-dasharray="2 2"/>
    <line x1="${m90W}" y1="0" x2="${m90W}" y2="${H}" stroke="#D5E3EE" stroke-width="0.4" stroke-dasharray="1.5 2.5"/>
    <line x1="${m90E}" y1="0" x2="${m90E}" y2="${H}" stroke="#D5E3EE" stroke-width="0.4" stroke-dasharray="1.5 2.5"/>
    ${landPolys.map((p) => `<path d="${polyPath(p, W, H)}" fill="#DFD6C3" stroke="#A89F8D" stroke-width="0.6"/>`).join('\n')}
    ${waterOverlays.map((p) => `<path d="${polyPath(p, W, H)}" fill="#E5EFF7" stroke="#ADA390" stroke-width="0.5"/>`).join('\n')}
    ${dotsSvg}
    ${pinsSvg}
    <rect x="0" y="${H - 13.5}" width="${W}" height="13.5" fill="#FAF5EA" opacity="0.92"/>
    <line x1="0" y1="${H - 13.5}" x2="${W}" y2="${H - 13.5}" stroke="#C8BEA8" stroke-width="0.5"/>
    <text x="5" y="${H - 4}" font-family="Segoe UI,Arial,sans-serif" font-size="6.7" font-weight="700" fill="#475569">${mappedPins.length} PINS (#1–#11) · ${mappedDots.length} BRIEF DOTS · ${globalCount} GLOBAL</text>
    <text x="${W - 5}" y="${H - 4}" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="6.9" font-weight="700" fill="#0F172A">35 STORIES</text>
  </svg>`;
}

function renderHtml(data: BroadsheetData): string {
  const { regionCounts, fieldCounts, heroes, mediums, briefs, mappedPins, mappedDots, globalStories } =
    assertInvariants(data);

  const regionBarHtml = REGION_ORDER.map((r) => {
    const count = regionCounts[r];
    const meta = REGION_META[r];
    return `<div style="flex:${count} 0 64px;background:${meta.color};color:#FAF5EA;font-size:7.8px;font-weight:700;padding:2.5px 4px;white-space:nowrap;overflow:hidden;text-align:center;border-right:1px solid #FAF5EA;">${meta.bar} ${count}</div>`;
  }).join('');

  const fieldStripHtml = fieldCounts
    .map(([name, c]) => `<span style="white-space:nowrap;"><b style="color:#1C1917;">${esc(name)}</b> <span style="color:#57534E;">${c}</span></span>`)
    .join('<span style="color:#B8AE9A;"> · </span>');

  const kpiFlexWeights = [1.14, 1.0, 0.98, 0.94, 1.02];
  const kpisHtml = data.kpis
    .map((k, idx) => {
      const color = REGION_META[k.region].color;
      const border = idx > 0 ? 'border-left:0.75px solid #D5CBB8;' : '';
      const flex = kpiFlexWeights[idx] ?? 1;
      return `<div style="flex:${flex};display:flex;align-items:center;gap:7px;padding:1.5px 7px;${border}">
        <div style="font-family:Georgia,serif;font-size:23.5px;font-weight:700;line-height:1;letter-spacing:-0.6px;color:${color};white-space:nowrap;">${esc(k.value)}</div>
        <div style="font-size:7.8px;line-height:1.15;color:#1F2937;">${esc(k.label)}</div>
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
      const border = idx > 0 ? 'border-left:0.75px solid #DCD2BE;padding-left:10px;' : '';
      return `<div style="flex:1;${border}min-width:0;display:flex;flex-direction:column;">
        <div style="outline:0.7px solid #C8BEA8;outline-offset:-0.7px;height:122px;overflow:hidden;">
          ${renderHeroScene(h)}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:4px;">
          <span style="font-size:7.5px;font-weight:700;letter-spacing:0.25px;color:${color};white-space:nowrap;overflow:hidden;">${esc(h.location ?? h.dateline)} · ${esc(h.field.toUpperCase())}</span>
          <span style="font-size:6.8px;font-weight:700;padding:0.5px 4.5px;background:${ep.bg};border:0.7px solid ${ep.fg};color:${ep.fg};border-radius:2px;white-space:nowrap;">${h.epistemic}</span>
        </div>
        <div style="font-family:Georgia,serif;font-size:16.4px;font-weight:700;line-height:1.07;letter-spacing:-0.25px;color:#111;margin-top:2px;">${esc(h.headline ?? '')}</div>
        <div style="font-size:8.65px;line-height:1.2;color:#262626;margin-top:2.5px;">${esc(h.summary)}</div>
        <div style="font-size:7.75px;line-height:1.15;color:#1F2937;margin-top:3px;padding-top:2.5px;border-top:0.5px solid #E2D9C7;white-space:nowrap;overflow:hidden;"><b style="color:#991B1B;">WHY IT MATTERS:</b> ${esc(h.why ?? '')}</div>
      </div>`;
    })
    .join('');

  const renderMediumRow = (row: Story[], rowIdx: number) =>
    `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:9px;${rowIdx === 1 ? 'border-top:0.7px solid #E2D9C7;padding-top:4.5px;margin-top:4.5px;' : ''}">
      ${row
        .map((m, idx) => {
          const color = REGION_META[m.region].color;
          const ep = EPISTEMIC_STYLE[m.epistemic];
          const border = idx > 0 ? 'border-left:0.7px solid #DCD2BE;padding-left:8px;' : '';
          return `<div style="${border}min-width:0;">
            <div style="outline:0.7px solid #C8BEA8;outline-offset:-0.7px;height:74px;overflow:hidden;">
              ${renderMediumScene(m)}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2.5px;gap:3px;">
              <span style="font-size:6.9px;font-weight:700;color:${color};white-space:nowrap;overflow:hidden;">${esc(m.dateline)} · ${esc(m.field.toUpperCase())}</span>
              <span style="font-size:6.2px;font-weight:700;padding:0 3.5px;background:${ep.bg};border:0.65px solid ${ep.fg};color:${ep.fg};border-radius:2px;white-space:nowrap;">${m.epistemic}</span>
            </div>
            <div style="font-family:Georgia,serif;font-size:11.9px;font-weight:700;line-height:1.08;letter-spacing:-0.15px;color:#111;margin-top:2px;">${esc(m.headline ?? '')}</div>
            <div style="font-size:8.0px;line-height:1.18;color:#2D2D2D;margin-top:2px;">${esc(m.summary)}</div>
          </div>`;
        })
        .join('')}
    </div>`;

  const renderBriefLine = (b: Story, idx: number, total: number) => {
    const color = REGION_META[b.region].color;
    const tag =
      b.epistemic === 'CLAIM'
        ? `<span style="margin-left:auto;flex-shrink:0;font-size:6.0px;font-weight:700;padding:0.5px 3.5px;background:#FEE2E2;color:#991B1B;border:0.65px solid #B91C1C;border-radius:2px;">CLAIM</span>`
        : b.epistemic === 'REPORTED'
          ? `<span style="margin-left:auto;flex-shrink:0;font-size:6.0px;font-weight:700;padding:0.5px 3.5px;background:#FEF3C7;color:#92400E;border:0.65px solid #B45309;border-radius:2px;">REPORTED</span>`
          : '';
    const rowRule = idx < total - 1 ? 'border-bottom:0.45px dotted #E3DAC4;padding-bottom:2px;' : '';
    return `<div style="display:flex;align-items:center;gap:4px;font-size:7.9px;line-height:1.16;color:#1E242B;white-space:nowrap;overflow:hidden;${rowRule}">
      <span style="flex:0 0 12.5px;height:12.5px;border-radius:50%;background:${color};color:#FAF5EA;font-size:6.6px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">${b.id}</span>
      <span style="overflow:hidden;text-overflow:clip;min-width:0;"><b style="color:#111111;">${esc(b.dateline)}</b> ${esc(b.summary)}</span>${tag}
    </div>`;
  };

  const leftSlice = briefs.slice(0, 12);
  const rightSlice = briefs.slice(12, 24);
  const leftBriefs = leftSlice.map((b, i) => renderBriefLine(b, i, leftSlice.length)).join('');
  const rightBriefs = rightSlice.map((b, i) => renderBriefLine(b, i, rightSlice.length)).join('');

  const chipLabels: Record<number, string> = {
    34: '#34 Global · WLFI −50%+',
    35: '#35 Orbit · Tiangong',
  };
  const globalChipsHtml = globalStories
    .map(
      (g) =>
        `<span style="font-size:7.1px;background:#EAE3D2;border:0.65px solid #C8BEA8;padding:1.5px 7px;border-radius:2px;color:#1E293B;font-weight:700;white-space:nowrap;">${esc(chipLabels[g.id] ?? `#${g.id} ${g.dateline}`)}</span>`
    )
    .join('');

  const legendHtml = REGION_ORDER.map(
    (r) => `<div style="display:flex;align-items:center;gap:3.5px;font-size:7.2px;color:#1F2937;">
      <span style="width:7.5px;height:7.5px;border-radius:50%;background:${REGION_META[r].color};display:inline-block;flex-shrink:0;"></span>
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
<div style="width:1024px;height:1024px;padding:0 16px 4px 16px;display:flex;flex-direction:column;justify-content:space-between;">
  <!-- 1. Top Dark Ribbon -->
  <div style="margin:0 -16px;background:#14181F;color:#FAF5EA;padding:3px 16px;display:flex;justify-content:space-between;align-items:center;font-size:7.9px;font-weight:700;letter-spacing:0.65px;">
    <span>THE WORLD IN ONE DAY</span>
    <span>35 VERIFIED STORIES · 9 REGIONS · 17 FIELDS · ALL FIRST REPORTED ON SATURDAY 28 NOVEMBER 2026</span>
  </div>

  <!-- 2. Masthead -->
  <div style="text-align:center;border-bottom:3px double #111111;padding:2px 0 3px 0;">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:64px;font-weight:700;line-height:0.92;letter-spacing:-1.1px;color:#111111;">${esc(data.dateLabel)}</div>
    <div style="font-family:Georgia,serif;font-style:italic;font-size:11.6px;color:#991B1B;margin-top:2px;font-weight:700;">${esc(data.deck)}</div>
  </div>

  <!-- 3. 9-Region Bar + 17-Field Strip -->
  <div>
    <div style="display:flex;width:100%;border-radius:1px;overflow:hidden;">${regionBarHtml}</div>
    <div style="font-size:7.75px;color:#374151;text-align:center;padding:2px 0;border-bottom:0.75px solid #D5CBB8;">
      <b style="color:#111;letter-spacing:0.3px;">17 FIELDS ·</b> ${fieldStripHtml}
    </div>
  </div>

  <!-- 4. Compact Horizontal 5 Key Numbers -->
  <div style="display:flex;align-items:center;padding:1.5px 0 2.5px 0;border-bottom:0.6px solid #DDD3BF;">
    ${kpisHtml}
  </div>

  <!-- 5. Dark UTC Timeline -->
  <div style="background:#1B2330;color:#FAF5EA;padding:2.5px 9px;font-size:7.75px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
    <span style="color:#FACC15;font-weight:700;letter-spacing:0.4px;white-space:nowrap;">THE DAY IN UTC</span>
    <div style="display:flex;flex-wrap:nowrap;justify-content:space-between;flex:1;overflow:hidden;gap:5px;">${timelineHtml}</div>
  </div>

  <!-- 6. 3 Hero Leads -->
  <div style="display:flex;gap:10px;border-bottom:1px solid #C8BEA8;padding-bottom:4px;">
    ${heroesHtml}
  </div>

  <!-- 7. 8 Wide Medium Cards (2 x 4) -->
  <div style="border-bottom:1px solid #C8BEA8;padding-bottom:4px;">
    ${renderMediumRow(mediums.slice(0, 4), 0)}
    ${renderMediumRow(mediums.slice(4, 8), 1)}
  </div>

  <!-- 8. Bottom Split Headers + Map + 24 Larger Digest Briefs -->
  <div>
    <div style="display:flex;gap:10px;align-items:baseline;margin-bottom:2px;">
      <div style="width:332px;flex-shrink:0;display:flex;justify-content:space-between;align-items:baseline;">
        <span style="font-size:8.2px;font-weight:700;letter-spacing:0.4px;color:#111;">WHERE IT HAPPENED</span>
        <span style="font-size:6.9px;color:#57534E;">${mappedPins.length} pins · ${mappedDots.length} dots · ${globalStories.length} global</span>
      </div>
      <div style="flex:1;display:flex;justify-content:space-between;align-items:baseline;border-left:0.75px solid #D5CBB8;padding-left:9px;">
        <span style="font-size:8.2px;font-weight:700;letter-spacing:0.4px;color:#111;">ALSO ON SATURDAY 28 NOVEMBER</span>
        <span style="font-size:6.9px;color:#57534E;">24 single-story briefs · 12 + 12 across all 9 regions</span>
      </div>
    </div>

    <div style="display:flex;gap:10px;align-items:stretch;">
      <div style="width:332px;flex-shrink:0;display:flex;flex-direction:column;justify-content:space-between;">
        ${renderWorldMap(mappedPins, mappedDots, globalStories.length)}
        <div style="display:flex;justify-content:flex-start;gap:6px;margin-top:3px;">
          ${globalChipsHtml}
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2px 6px;margin-top:3px;">
          ${legendHtml}
        </div>
      </div>

      <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:9px;border-left:0.75px solid #D5CBB8;padding-left:9px;min-width:0;">
        <div style="display:flex;flex-direction:column;justify-content:space-between;">${leftBriefs}</div>
        <div style="display:flex;flex-direction:column;justify-content:space-between;">${rightBriefs}</div>
      </div>
    </div>
  </div>

  <!-- 9. Crimson DATE CHECK Pill Banner -->
  <div style="background:#FFF5F5;border:1.4px solid #B91C1C;padding:2px 6px;display:flex;align-items:center;gap:7px;font-size:7.15px;line-height:1.16;color:#7F1D1D;">
    <span style="background:#B91C1C;color:#FAF5EA;font-size:6.6px;font-weight:700;padding:2px 5px;border-radius:2px;white-space:nowrap;flex-shrink:0;letter-spacing:0.3px;">DATE CHECK · 28 NOV ONLY</span>
    <div style="min-width:0;">
      <div>${esc(data.dateCheck.prevDay)}</div>
      <div>${esc(data.dateCheck.nextDay)}</div>
    </div>
  </div>

  <!-- 10. Editorial Footer -->
  <div style="display:flex;justify-content:space-between;align-items:center;font-size:6.7px;color:#4B5563;border-top:0.7px solid #C8BEA8;padding-top:2px;">
    <span><b style="color:#1E3A8A;">OFFICIAL</b> authority act · <b style="color:#166534;">CONFIRMED</b> 2+ wires · <b style="color:#92400E;">REPORTED</b> press/leak · <b style="color:#991B1B;">CLAIM</b> unverified single-side account</span>
    <span>Maps &amp; drawings original in code, not photographs · Reuters, AP, AFP, Guardian, FT, WaPo, Al Jazeera, CNA, Japan Times, USGS, ITLOS, CONMEBOL</span>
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
