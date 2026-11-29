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

  const forbiddenTerms = ['United Fidelity Bank', 'Pacific Archer', 'bondi', 'USSF-380', 'measles', 'Senegal AFCON'];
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
    <circle cx="${(cx + 0.6).toFixed(1)}" cy="${(cy + 0.8).toFixed(1)}" r="${(r + 0.6).toFixed(1)}" fill="#0F172A" opacity="0.28"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="#FAF5EA" stroke-width="1.5"/>
    <text x="${cx}" y="${(cy + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Georgia,serif" font-size="${fs}" font-weight="700" fill="#FAF5EA">${n}</text>`;
}

function renderHeroScene(s: Story): string {
  const h = 112;
  if (s.id === 1) {
    // #1 Asadabad Afghan School & Mining-Depot Blast — woodcut flame crown, 3-tier billowing smoke, arched-veranda schoolhouse (NO wrong green flag)
    return `<svg viewBox="0 0 320 112" width="100%" height="112" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g1sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#C9824D"/>
          <stop offset="55%" stop-color="#EFCFA8"/>
          <stop offset="100%" stop-color="#F7E8D2"/>
        </linearGradient>
      </defs>
      <rect width="320" height="112" fill="url(#g1sky)"/>
      <!-- Faceted sunlit/shadow Hindu Kush ridges -->
      <polygon points="0,74 44,40 82,62 128,28 176,56 226,24 274,48 320,33 320,112 0,112" fill="#7D95A6"/>
      <polygon points="44,40 82,62 60,78 24,78" fill="#4A6274"/>
      <polygon points="128,28 176,56 146,80 108,74" fill="#4A6274"/>
      <polygon points="226,24 274,48 250,76 206,72" fill="#4A6274"/>
      <polyline points="0,74 44,40 82,62 128,28 176,56 226,24 274,48 320,33" fill="none" stroke="#E2E8F0" stroke-width="0.85" opacity="0.7"/>
      <path d="M0,84 L58,64 L118,75 L176,58 L236,72 L320,62 L320,112 L0,112 Z" fill="#5D7486" opacity="0.65"/>
      <!-- Kunar valley floor + curved track -->
      <rect x="0" y="90" width="320" height="22" fill="#CBB999"/>
      <path d="M62,112 Q95,98 145,93 L165,93 Q120,101 92,112 Z" fill="#B8A37E"/>
      <!-- Arched-veranda Kunar schoolhouse (left) -->
      <rect x="24" y="48" width="96" height="42" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.3"/>
      <rect x="120" y="51" width="9" height="39" fill="#E2D7C0" stroke="#1C3447" stroke-width="1.1"/>
      <polygon points="18,49 72,26 131,49" fill="#1C3447"/>
      <polygon points="24,49 72,29 120,49" fill="none" stroke="#C64732" stroke-width="1.1"/>
      <rect x="24" y="49" width="96" height="3.5" fill="#1E293B" opacity="0.22"/>
      <!-- Three recessed pointed arches -->
      <path d="M36,90 L36,69 Q42,59 48,69 L48,90 Z" fill="#263B4D"/>
      <path d="M66,90 L66,68 Q72,58 78,68 L78,90 Z" fill="#263B4D"/>
      <path d="M96,90 L96,69 Q102,59 108,69 L108,90 Z" fill="#263B4D"/>
      <!-- Mullioned windows + blast crack on right window -->
      <rect x="33" y="54" width="14" height="10" fill="#D5E3EB" stroke="#1C3447" stroke-width="0.9"/>
      <path d="M40,54 V64 M33,59 H47" stroke="#1C3447" stroke-width="0.6"/>
      <rect x="97" y="54" width="14" height="10" fill="#263B4D" stroke="#1C3447" stroke-width="0.9"/>
      <path d="M98,55 L105,61 L110,56 M103,59 L109,63" stroke="#FAF5EA" stroke-width="0.7"/>
      <!-- Collapsed depot rubble + 3-tier bezier smoke plume (right) -->
      <polygon points="192,90 198,74 222,70 244,76 268,69 278,90" fill="#292524"/>
      <polygon points="204,90 214,77 236,80 258,74 266,90" fill="#44403C"/>
      <path d="M222,74 C198,56 196,30 220,18 C236,2 276,2 296,18 C316,28 312,56 286,68 C272,76 248,80 226,76 Z" fill="#1E293B"/>
      <path d="M228,72 C214,54 220,32 242,22 C264,14 290,26 288,48 C286,62 266,74 238,74 Z" fill="#475569"/>
      <path d="M236,52 C232,34 252,20 272,22 C284,24 292,34 284,46" fill="none" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round"/>
      <!-- Layered jagged woodcut flame crown (NO radial egg) -->
      <polygon points="214,76 206,52 224,60 228,32 242,54 254,26 262,54 280,40 272,64 286,60 272,78" fill="#B91C1C"/>
      <polygon points="222,76 218,56 232,63 238,40 248,59 258,38 263,60 274,52 266,76" fill="#EA580C"/>
      <polygon points="230,76 230,60 241,65 247,47 254,64 263,53 260,76" fill="#FBBF24"/>
      <polygon points="238,76 242,63 249,56 254,66 252,76" fill="#FFFBEB"/>
      <!-- Angular flying stone/timber debris shards -->
      <polygon points="184,38 190,34 192,40" fill="#292524"/>
      <polygon points="172,46 177,44 176,49" fill="#44403C"/>
      <polygon points="200,24 206,20 207,26" fill="#292524"/>
      <polygon points="282,20 289,18 286,25" fill="#292524"/>
      <polygon points="296,32 303,30 301,36" fill="#44403C"/>
      <!-- Tapered ambulance + roof beacon -->
      <ellipse cx="158" cy="92" rx="22" ry="2.2" fill="#8C7B5E" opacity="0.6"/>
      <rect x="137" y="74" width="29" height="15" rx="1.5" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.2"/>
      <polygon points="166,77 174,77 179,83 179,89 166,89" fill="#376E6B" stroke="#1C3447" stroke-width="1.1"/>
      <polygon points="168,78.5 173,78.5 176.5,83 168,83" fill="#D5E3EB"/>
      <rect x="148" y="71.5" width="5" height="2.5" rx="1" fill="#DC2626"/>
      <circle cx="145" cy="90" r="3.6" fill="#14181F"/>
      <circle cx="145" cy="90" r="1.4" fill="#CBD5E1"/>
      <circle cx="171" cy="90" r="3.6" fill="#14181F"/>
      <circle cx="171" cy="90" r="1.4" fill="#CBD5E1"/>
      <path d="M150,77.5 v7 M146.5,81 h7" stroke="#B91C1C" stroke-width="2"/>
      ${pinBadge(1, 'SA', h)}
    </svg>`;
  }

  if (s.id === 2) {
    // #2 Taiwan Local Elections — 8-tier Taipei 101, 3D ballot box, curved organic Taiwan, collision-free 10 vs 11 & exact 10:11:1 hemicycle
    return `<svg viewBox="0 0 320 112" width="100%" height="112" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g2bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#183254"/>
          <stop offset="60%" stop-color="#25476E"/>
          <stop offset="100%" stop-color="#335C85"/>
        </linearGradient>
      </defs>
      <rect width="320" height="112" fill="url(#g2bg)"/>
      <path d="M0,94 Q80,86 160,94 T320,92 L320,112 L0,112 Z" fill="#12243B"/>
      <!-- 8-tier flared bamboo-pagoda Taipei 101 silhouette -->
      <g opacity="0.36" fill="#9CC0DE">
        <line x1="25" y1="6" x2="25" y2="20" stroke="#9CC0DE" stroke-width="1.3"/>
        <polygon points="21,20 29,20 27,26 23,26"/>
        <polygon points="18,26 32,26 30,33 20,33"/>
        <polygon points="18,33 32,33 30,40 20,40"/>
        <polygon points="17,40 33,40 31,47 19,47"/>
        <polygon points="17,47 33,47 31,54 19,54"/>
        <polygon points="16,54 34,54 32,61 18,61"/>
        <polygon points="16,61 34,61 32,68 18,68"/>
        <polygon points="15,68 35,68 36,94 14,94"/>
      </g>
      <!-- 3D Isometric Ivory Ballot Box -->
      <rect x="38" y="56" width="50" height="40" fill="#FAF5EA" stroke="#0F172A" stroke-width="1.4"/>
      <polygon points="88,56 96,51 96,91 88,96" fill="#D6CEBC" stroke="#0F172A" stroke-width="1.2"/>
      <polygon points="38,56 46,51 96,51 88,56" fill="#EAE2D0" stroke="#0F172A" stroke-width="1.2"/>
      <rect x="49" y="52.5" width="32" height="2.6" rx="1" fill="#0F172A"/>
      <polygon points="53,23 76,23 76,55 53,55" fill="#FFFDF7" stroke="#0F172A" stroke-width="1.3" transform="rotate(-8 64 39)"/>
      <circle cx="64" cy="36" r="4.8" fill="none" stroke="#B91C1C" stroke-width="1.9"/>
      <path d="M61,36 L64,39 L69,33" fill="none" stroke="#B91C1C" stroke-width="1.9"/>
      <!-- Organic cubic-bezier Taiwan island map -->
      <g transform="translate(124,6)">
        <!-- North KMT -->
        <path d="M40,4 C50,5 60,10 61,18 C55,24 48,28 42,29 C35,28 29,25 26,22 C29,14 34,7 40,4 Z" fill="#1D4ED8" stroke="#FAF5EA" stroke-width="1.15"/>
        <!-- Central-West DPP flip (Taichung/Changhua/Yunlin) with gold highlight -->
        <path d="M26,22 C33,26 39,28 42,29 C41,40 40,49 38,56 C29,57 21,57 16,56 C14,44 18,32 26,22 Z" fill="#15803D" stroke="#FACC15" stroke-width="1.6"/>
        <!-- East KMT corridor -->
        <path d="M42,29 C49,28 56,23 61,18 C61,34 57,49 51,61 C45,59 41,57 38,56 C40,47 41,38 42,29 Z" fill="#1D4ED8" stroke="#FAF5EA" stroke-width="1.15"/>
        <!-- South DPP stronghold -->
        <path d="M16,56 C24,57 32,57 38,56 C42,58 47,60 51,61 C47,75 43,88 39,96 C34,96 31,90 27,81 C21,72 17,64 16,56 Z" fill="#15803D" stroke="#FAF5EA" stroke-width="1.15"/>
        <!-- Hsinchu Ind gold dot & Penghu dot & Taipei star -->
        <circle cx="29" cy="21" r="3.6" fill="#FACC15" stroke="#0F172A" stroke-width="0.9"/>
        <circle cx="46" cy="13" r="3.2" fill="#FAF5EA"/>
        <circle cx="6" cy="59" r="2.2" fill="#D5E3EB" opacity="0.85"/>
      </g>
      <!-- Collision-free scoreboard above exact 10:11:1 hemicycle -->
      <text x="234" y="34" font-family="Georgia,serif" font-size="24" font-weight="700" fill="#4ADE80">10</text>
      <text x="265" y="33" font-family="Segoe UI,Arial,sans-serif" font-size="9.5" font-weight="700" fill="#CBD5E1">vs</text>
      <text x="279" y="34" font-family="Georgia,serif" font-size="24" font-weight="700" fill="#93C5FD">11</text>
      <text x="234" y="47" font-family="Segoe UI,Arial,sans-serif" font-size="8.4" font-weight="700" fill="#86EFAC">DPP +5</text>
      <text x="277" y="47" font-family="Segoe UI,Arial,sans-serif" font-size="8.4" font-weight="700" fill="#BFDBFE">KMT −3</text>
      <!-- Exact 10:11:1 hemicycle (81.8° : 90.0° : 8.2°) centered at (265,98) r=29 -->
      <path d="M236.0,98.0 A29,29 0 0,1 260.4,69.4" fill="none" stroke="#22C55E" stroke-width="7.2"/>
      <path d="M261.8,69.2 A29,29 0 0,1 293.6,93.2" fill="none" stroke="#60A5FA" stroke-width="7.2"/>
      <path d="M293.8,94.5 A29,29 0 0,1 294.0,98.0" fill="none" stroke="#FACC15" stroke-width="7.2"/>
      <text x="265" y="96" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="6.4" font-weight="700" fill="#CBD5E1" letter-spacing="0.4">22 SEATS</text>
      ${pinBadge(2, 'EA', h)}
    </svg>`;
  }

  // #3 Ukraine deep Russian oil hub strikes — detailed Soviet skyline + lattice pylon arc + swept delta drones + rim-lit refinery + woodcut inferno
  return `<svg viewBox="0 0 320 112" width="100%" height="112" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g3sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0B1220"/>
        <stop offset="68%" stop-color="#1B2940"/>
        <stop offset="100%" stop-color="#3E1818"/>
      </linearGradient>
    </defs>
    <rect width="320" height="112" fill="url(#g3sky)"/>
    <rect x="0" y="88" width="320" height="24" fill="#090E16"/>
    <!-- Left: Ukrainian city blocks & lattice power pylon with arc -->
    <rect x="14" y="54" width="20" height="34" fill="#223447"/>
    <rect x="38" y="42" width="24" height="46" fill="#2E4760"/>
    <rect x="66" y="59" width="18" height="29" fill="#223447"/>
    <rect x="19" y="60" width="3.5" height="4.5" fill="#FDE68A"/>
    <rect x="44" y="48" width="3.5" height="4.5" fill="#FDE68A"/>
    <rect x="53" y="56" width="3.5" height="4.5" fill="#FDE68A"/>
    <rect x="72" y="64" width="3.5" height="4.5" fill="#FDE68A"/>
    <!-- Steel lattice pylon -->
    <path d="M97,88 L104,40 L111,88 M99,52 H109 M98,64 H110 M95,52 L113,52 M94,64 L114,64" fill="none" stroke="#94A3B8" stroke-width="1.2"/>
    <path d="M84,54 Q90,58 95,52 M114,52 Q122,57 128,53" fill="none" stroke="#64748B" stroke-width="0.7"/>
    <polygon points="113,51 118,46 116,52 121,49 114,55" fill="#FACC15"/>
    <!-- Center: Cyan radar + swept-wing delta drones -->
    <path d="M148,88 A60,60 0 0,1 208,28" fill="none" stroke="#38BDF8" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.48"/>
    <path d="M148,88 A40,40 0 0,1 188,48" fill="none" stroke="#38BDF8" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.48"/>
    <line x1="88" y1="35" x2="142" y2="25" stroke="#FBBF24" stroke-width="1" stroke-dasharray="3 2"/>
    <line x1="108" y1="21" x2="167" y2="17" stroke="#FBBF24" stroke-width="1" stroke-dasharray="3 2"/>
    <polygon points="140,21 159,25 142,30 145,25" fill="#F8FAFC"/>
    <polygon points="166,13 184,17 168,22 171,17" fill="#F8FAFC"/>
    <!-- Right: Detailed refinery + woodcut inferno (NO radial egg) -->
    <rect x="198" y="43" width="9" height="45" fill="#475569"/>
    <line x1="197" y1="54" x2="208" y2="54" stroke="#94A3B8" stroke-width="0.8"/>
    <line x1="197" y1="68" x2="208" y2="68" stroke="#94A3B8" stroke-width="0.8"/>
    <rect x="212" y="36" width="11" height="52" fill="#64748B"/>
    <line x1="211" y1="48" x2="224" y2="48" stroke="#CBD5E1" stroke-width="0.8"/>
    <line x1="211" y1="63" x2="224" y2="63" stroke="#CBD5E1" stroke-width="0.8"/>
    <line x1="227" y1="88" x2="231" y2="24" stroke="#64748B" stroke-width="1.2"/>
    <!-- Oily charcoal bezier smoke plume -->
    <path d="M228,62 C214,42 224,18 248,14 C266,2 302,6 308,28 C316,42 302,60 280,64 L228,64 Z" fill="#111827" opacity="0.94"/>
    <path d="M238,60 C230,42 242,24 264,20 C284,16 300,30 294,48 C290,56 274,62 252,62 Z" fill="#334155" opacity="0.8"/>
    <!-- Rim-lit domed crude storage tanks -->
    <path d="M236,64 Q250,57 264,64 L264,88 L236,88 Z" fill="#CBD5E1" stroke="#F97316" stroke-width="1.1"/>
    <path d="M268,66 Q281,59 294,66 L294,88 L268,88 Z" fill="#94A3B8" stroke="#F97316" stroke-width="1.1"/>
    <line x1="236" y1="76" x2="264" y2="76" stroke="#64748B" stroke-width="0.7"/>
    <line x1="268" y1="77" x2="294" y2="77" stroke="#475569" stroke-width="0.7"/>
    <!-- Multi-tongued woodcut flame crown -->
    <polygon points="222,64 218,40 234,49 240,20 252,44 262,17 269,46 284,32 278,56 290,52 280,66" fill="#B91C1C"/>
    <polygon points="228,64 227,45 239,52 246,28 255,49 264,28 269,52 279,43 272,64" fill="#F97316"/>
    <polygon points="236,64 238,49 247,55 253,36 260,55 268,45 265,64" fill="#FACC15"/>
    <polygon points="244,64 248,52 254,46 259,56 257,64" fill="#FFFBEB"/>
    <!-- Floating ember flecks -->
    <circle cx="278" cy="22" r="1.2" fill="#FACC15"/>
    <circle cx="294" cy="18" r="1.1" fill="#F97316"/>
    <circle cx="288" cy="29" r="1.0" fill="#FEF08A"/>
    ${pinBadge(3, 'EU', h)}
  </svg>`;
}

function renderMediumScene(s: Story): string {
  const h = 64;
  switch (s.id) {
    case 4: // Victoria Coalition sweep — true Australian Blue Ensign + Parliament colonnade + 50+ clear above arrow
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g4" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="65%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g4)"/>
        <rect x="0" y="51" width="196" height="13" fill="#1E293B"/>
        <!-- True Australian Blue Ensign (canton UJ in upper-left quarter + Commonwealth Star + Southern Cross) -->
        <rect x="7" y="6" width="23" height="13" fill="#0A225C" stroke="#FAF5EA" stroke-width="0.65"/>
        <rect x="7" y="6" width="11.5" height="6.5" fill="#1E3A8A"/>
        <path d="M7,6 L18.5,12.5 M18.5,6 L7,12.5" stroke="#FAF5EA" stroke-width="0.9"/>
        <path d="M12.75,6 V12.5 M7,9.25 H18.5" stroke="#DC2626" stroke-width="1.0"/>
        <circle cx="12.7" cy="15.8" r="1.4" fill="#FAF5EA"/>
        <circle cx="24" cy="9" r="0.85" fill="#FAF5EA"/>
        <circle cx="26.5" cy="11.5" r="0.85" fill="#FAF5EA"/>
        <circle cx="22" cy="12" r="0.85" fill="#FAF5EA"/>
        <circle cx="24.5" cy="15.5" r="0.85" fill="#FAF5EA"/>
        <!-- Melbourne Parliament House portico + side wings -->
        <rect x="33" y="34" width="98" height="17" fill="#D6CEBC"/>
        <rect x="36" y="38" width="5" height="7" rx="2.5" fill="#1E293B"/>
        <rect x="123" y="38" width="5" height="7" rx="2.5" fill="#1E293B"/>
        <polygon points="45,26 82,13 119,26" fill="#1E293B"/>
        <rect x="47" y="26" width="70" height="2.5" fill="#0F172A"/>
        <rect x="49" y="28.5" width="66" height="22.5" fill="#273647"/>
        <rect x="52" y="28.5" width="5.5" height="22.5" fill="#FAF5EA"/>
        <rect x="63" y="28.5" width="5.5" height="22.5" fill="#FAF5EA"/>
        <rect x="74" y="28.5" width="5.5" height="22.5" fill="#FAF5EA"/>
        <rect x="85" y="28.5" width="5.5" height="22.5" fill="#FAF5EA"/>
        <rect x="96" y="28.5" width="5.5" height="22.5" fill="#FAF5EA"/>
        <rect x="107" y="28.5" width="5.5" height="22.5" fill="#FAF5EA"/>
        <rect x="45" y="49" width="74" height="2.5" fill="#CBD5E1"/>
        <!-- Majority 50+ clear above sweeping arrow -->
        <text x="165" y="19" text-anchor="middle" font-family="Georgia,serif" font-size="13.5" font-weight="700" fill="#FAF5EA">50+</text>
        <line x1="138" y1="41" x2="188" y2="41" stroke="#FACC15" stroke-width="0.9" stroke-dasharray="2.5 2"/>
        <path d="M138,50 C148,40 162,32 184,29" fill="none" stroke="#1D4ED8" stroke-width="3.6" stroke-linecap="round"/>
        <polygon points="179,23.5 190,28.5 180.5,34" fill="#1D4ED8"/>
        ${pinBadge(4, 'OC', h, 7.5)}
      </svg>`;
    case 5: // ITLOS Falklands Sea Lion 18-3 — sculpted bronze scales + open-lattice crimson drilling derrick + helipad
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g5" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#29384D"/><stop offset="100%" stop-color="#7C92A8"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g5)"/>
        <path d="M0,45 Q24,40 48,45 T96,45 T144,45 T196,45 L196,64 L0,64 Z" fill="#0D5C57"/>
        <path d="M0,49 Q24,44 48,49 T96,49 T144,49 T196,49 L196,64 L0,64 Z" fill="#0F766E"/>
        <!-- Sculpted scales left -->
        <rect x="44" y="38" width="18" height="3.5" fill="#EAB308"/>
        <line x1="53" y1="14" x2="53" y2="38" stroke="#EAB308" stroke-width="2"/>
        <path d="M32,18 Q53,15 74,18" fill="none" stroke="#FAF5EA" stroke-width="1.8"/>
        <path d="M27,28 L32,18 L37,28 M69,28 L74,18 L79,28" fill="none" stroke="#FAF5EA" stroke-width="0.8"/>
        <path d="M25,28 Q32,33 39,28 Z" fill="#EAB308"/>
        <path d="M67,28 Q74,33 81,28 Z" fill="#EAB308"/>
        <text x="101" y="22" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#FAF5EA">18–3</text>
        <!-- Semi-submersible Sea Lion offshore rig right -->
        <line x1="133" y1="48" x2="133" y2="31" stroke="#0F172A" stroke-width="2.4"/>
        <line x1="163" y1="48" x2="163" y2="31" stroke="#0F172A" stroke-width="2.4"/>
        <path d="M133,34 L163,45 M163,34 L133,45" stroke="#1E293B" stroke-width="0.9"/>
        <rect x="125" y="25" width="46" height="6.5" fill="#1E293B"/>
        <rect x="116" y="26" width="9" height="2" fill="#94A3B8"/>
        <rect x="131" y="27" width="3" height="2.5" fill="#FDE68A"/>
        <rect x="137" y="27" width="3" height="2.5" fill="#FDE68A"/>
        <!-- Open-lattice crimson drilling derrick + flare boom -->
        <path d="M142,25 L148,7 L154,25 M144,19 H152 M146,13 H150" fill="none" stroke="#DC2626" stroke-width="1.3"/>
        <line x1="171" y1="26" x2="184" y2="17" stroke="#94A3B8" stroke-width="1"/>
        <polygon points="183,17 186,12 188,17" fill="#F97316"/>
        ${pinBadge(5, 'LA', h, 7.5)}
      </svg>`;
    case 6: // Myanmar Moe Bye wedding strike — peaked ceremonial tent + festive bunting + double-tap smoke/blast + twin-tail jet
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g6" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5C1717"/><stop offset="65%" stop-color="#B44118"/><stop offset="100%" stop-color="#F1C88B"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g6)"/>
        <path d="M0,49 L48,32 L102,44 L154,28 L196,42 L196,64 L0,64 Z" fill="#3B1508" opacity="0.65"/>
        <rect x="0" y="53" width="196" height="11" fill="#271006"/>
        <!-- Peaked cream-and-gold wedding marquee canopy + festive bunting left-center -->
        <line x1="28" y1="36" x2="28" y2="53" stroke="#FAF5EA" stroke-width="1.2"/>
        <line x1="78" y1="36" x2="78" y2="53" stroke="#FAF5EA" stroke-width="1.2"/>
        <polygon points="22,37 53,22 84,37" fill="#FAF5EA" stroke="#D97706" stroke-width="1.2"/>
        <rect x="31" y="37" width="44" height="16" fill="#FAF5EA" opacity="0.22"/>
        <path d="M84,37 Q98,42 112,38" fill="none" stroke="#FAF5EA" stroke-width="0.7"/>
        <polygon points="88,38 91,38 89.5,42" fill="#FACC15"/>
        <polygon points="94,39 97,39 95.5,43" fill="#EF4444"/>
        <polygon points="100,39 103,39 101.5,43" fill="#FAF5EA"/>
        <polygon points="106,38 109,38 107.5,42" fill="#FACC15"/>
        <!-- Twin staggered double-tap smoke & blast columns -->
        <path d="M98,53 C92,38 102,24 114,22 C126,18 134,32 126,53 Z" fill="#1C1917" opacity="0.82"/>
        <path d="M126,53 C122,41 132,30 142,29 C152,29 158,40 150,53 Z" fill="#44403C" opacity="0.82"/>
        <polygon points="99,53 102,38 109,45 114,32 120,46 126,40 123,53" fill="#F97316"/>
        <polygon points="106,53 111,42 117,53" fill="#FEF08A"/>
        <polygon points="128,53 134,42 140,47 145,53" fill="#F97316"/>
        <!-- Banking twin-tail military jet upper right -->
        <polygon points="148,14 166,11 174,7 170,13 182,11 168,16 156,17" fill="#0F172A"/>
        <line x1="174" y1="11" x2="194" y2="8" stroke="#FAF5EA" stroke-width="0.8" opacity="0.75"/>
        <line x1="173" y1="13" x2="194" y2="10" stroke="#FAF5EA" stroke-width="0.8" opacity="0.65"/>
        ${pinBadge(6, 'SA', h, 7.5)}
      </svg>`;
    case 7: // Netanyahu-Eisenkot rotation — Israeli flag with 6-pointed Star of David + Knesset slab + sculpted lecterns + framed hourglass
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g7" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="70%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g7)"/>
        <!-- Israeli flag with 6-pointed Star of David -->
        <rect x="7" y="6" width="21" height="13" fill="#FAF5EA" stroke="#1E3A8A" stroke-width="0.6"/>
        <rect x="7" y="8" width="21" height="1.8" fill="#1D4ED8"/>
        <rect x="7" y="15.2" width="21" height="1.8" fill="#1D4ED8"/>
        <polygon points="17.5,10 19.8,14 15.2,14" fill="none" stroke="#1D4ED8" stroke-width="0.7"/>
        <polygon points="17.5,15 19.8,11 15.2,11" fill="none" stroke="#1D4ED8" stroke-width="0.7"/>
        <!-- Knesset modernist cantilevered roof & pillared facade -->
        <rect x="34" y="29" width="128" height="3.5" fill="#FAF5EA" opacity="0.62"/>
        <rect x="38" y="32.5" width="120" height="17.5" fill="#D6CCB8" opacity="0.35"/>
        <path d="M46,32.5 V50 M58,32.5 V50 M70,32.5 V50 M126,32.5 V50 M138,32.5 V50 M150,32.5 V50" stroke="#FAF5EA" stroke-width="1.4" opacity="0.45"/>
        <rect x="0" y="50" width="196" height="14" fill="#1E293B"/>
        <!-- Two sculpted angled speaker lecterns + gooseneck mics -->
        <polygon points="39,33 61,35 59,50 41,50" fill="#1E3A8A" stroke="#FAF5EA" stroke-width="0.7"/>
        <polygon points="135,35 157,33 155,50 137,50" fill="#0F766E" stroke="#FAF5EA" stroke-width="0.7"/>
        <path d="M52,33 Q54,28 57,28 M144,33 Q142,28 139,28" fill="none" stroke="#FAF5EA" stroke-width="0.9"/>
        <!-- Symmetric rotation arcs & ivory-gold hourglass -->
        <path d="M68,20 A30,17 0 0,1 128,20" fill="none" stroke="#FAF5EA" stroke-width="2.5"/>
        <polygon points="124,15 133,21 123,24" fill="#FAF5EA"/>
        <path d="M128,41 A30,17 0 0,1 68,41" fill="none" stroke="#FACC15" stroke-width="2.5"/>
        <polygon points="72,46 63,40 73,37" fill="#FACC15"/>
        <rect x="91" y="21" width="14" height="2" fill="#1E293B"/>
        <rect x="91" y="38" width="14" height="2" fill="#1E293B"/>
        <polygon points="92.5,23 103.5,23 98,30.5" fill="#FAF5EA" stroke="#1E293B" stroke-width="0.8"/>
        <polygon points="92.5,38 103.5,38 98,30.5" fill="#F59E0B" stroke="#1E293B" stroke-width="0.8"/>
        ${pinBadge(7, 'ME', h, 7.5)}
      </svg>`;
    case 8: // LA M5.0 Quake — feathered palms + X-braced Manhattan Beach Pier + Roundhouse + offshore epicenter rings + M5.0 clear
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g8" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8A2C0F"/><stop offset="55%" stop-color="#EA580C"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g8)"/>
        <rect x="0" y="43" width="196" height="21" fill="#0E6B66"/>
        <line x1="120" y1="47" x2="180" y2="47" stroke="#FDBA74" stroke-width="1" opacity="0.45"/>
        <line x1="132" y1="53" x2="172" y2="53" stroke="#FDBA74" stroke-width="0.9" opacity="0.35"/>
        <!-- Two feathered California palms -->
        <path d="M16,44 Q18,30 21,21" stroke="#14181F" stroke-width="2" fill="none"/>
        <path d="M21,21 Q13,18 9,23 M21,21 Q15,13 11,15 M21,21 Q27,13 31,16 M21,21 Q29,19 33,24" stroke="#14181F" stroke-width="1.3" fill="none"/>
        <!-- Manhattan Beach Pier + X-braced pilings + octagonal Roundhouse pavilion -->
        <line x1="27" y1="39" x2="115" y2="39" stroke="#1E293B" stroke-width="2.2"/>
        <line x1="27" y1="37" x2="96" y2="37" stroke="#1E293B" stroke-width="0.7"/>
        <path d="M40,39 V55 M60,39 V55 M80,39 V55 M104,39 V55" stroke="#1E293B" stroke-width="1.8"/>
        <path d="M40,42 L60,51 M60,42 L40,51 M60,42 L80,51 M80,42 L60,51" stroke="#1E293B" stroke-width="0.7" opacity="0.65"/>
        <rect x="97" y="33" width="15" height="6" fill="#FAF5EA" stroke="#1E293B" stroke-width="0.8"/>
        <polygon points="95,33 104.5,26.5 114,33" fill="#B91C1C"/>
        <!-- Offshore epicenter rings + clear M5.0 -->
        <circle cx="150" cy="48" r="2.2" fill="#FEF08A"/>
        <circle cx="150" cy="48" r="7" fill="none" stroke="#FEF08A" stroke-width="1.4"/>
        <circle cx="150" cy="48" r="13" fill="none" stroke="#DC2626" stroke-width="1.3" stroke-dasharray="3 2"/>
        <polyline points="28,22 72,22 78,12 85,31 91,8 98,30 105,17 112,22 136,22" fill="none" stroke="#FAF5EA" stroke-width="1.8"/>
        <text x="167" y="20" text-anchor="middle" font-family="Georgia,serif" font-size="13.5" font-weight="700" fill="#FFFBEB">M5.0</text>
        ${pinBadge(8, 'NA', h, 7.5)}
      </svg>`;
    case 9: // UK DWP cyberattack — Gothic Elizabeth Tower + cleaved heraldic shield + severed portal windows with red X
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g9" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#183254"/><stop offset="100%" stop-color="#0B1220"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g9)"/>
        <!-- Faint PCB grid -->
        <path d="M12,18 H64 M12,48 H64 M134,16 H184 M134,48 H184" stroke="#38BDF8" stroke-width="0.55" opacity="0.22"/>
        <!-- Union Jack top-left -->
        <rect x="7" y="6" width="20" height="11" fill="#1E3A8A" stroke="#FAF5EA" stroke-width="0.6"/>
        <path d="M7,6 L27,17 M27,6 L7,17" stroke="#FAF5EA" stroke-width="1.2"/>
        <path d="M17,6 V17 M7,11.5 H27" stroke="#EF4444" stroke-width="1.3"/>
        <!-- Gothic Elizabeth Tower (Big Ben) with hands at 11:30 -->
        <rect x="33" y="21" width="15" height="43" fill="#2C3E50"/>
        <rect x="41" y="21" width="7" height="43" fill="#3E556B"/>
        <polygon points="32,21 40.5,6 49,21" fill="#475569"/>
        <circle cx="40.5" cy="29" r="4.8" fill="#FEF3C7" stroke="#1E293B" stroke-width="0.8"/>
        <path d="M40.5,29 V32 M40.5,29 L38.5,26.5" stroke="#1E293B" stroke-width="0.8"/>
        <!-- Split 2-tone cleaved heraldic shield -->
        <path d="M97,10 L75,18 L77,38 C79,48 88,54 97,57 Z" fill="#0F766E" stroke="#38BDF8" stroke-width="1.2"/>
        <path d="M101,10 L123,18 L121,38 C119,48 110,54 101,57 Z" fill="#0A4D48" stroke="#38BDF8" stroke-width="1.2"/>
        <polygon points="104,12 92,33 101,33 95,53 111,29 102,29" fill="#EF4444"/>
        <!-- Two miniature portal browser windows severed by red X -->
        <rect x="135" y="13" width="22" height="15" rx="1.5" fill="#1E293B" stroke="#38BDF8" stroke-width="0.9"/>
        <rect x="135" y="13" width="22" height="4" fill="#38BDF8"/>
        <rect x="163" y="34" width="22" height="15" rx="1.5" fill="#1E293B" stroke="#EF4444" stroke-width="0.9"/>
        <rect x="163" y="34" width="22" height="4" fill="#EF4444"/>
        <line x1="149" y1="28" x2="171" y2="34" stroke="#94A3B8" stroke-width="1.1" stroke-dasharray="2.5 2"/>
        <path d="M157,28 L163,34 M163,28 L157,34" stroke="#EF4444" stroke-width="1.8"/>
        ${pinBadge(9, 'EU', h, 7.5)}
      </svg>`;
    case 10: // Japan first-half births rise — Ukiyo-e concave Mt. Fuji + Hinomaru + shaded trend + +1,379 anchored on rising green arrow
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g10" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F7A96B"/><stop offset="100%" stop-color="#FEF3C7"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g10)"/>
        <!-- Hinomaru sun & hyperbolic concave Mount Fuji -->
        <circle cx="147" cy="24" r="13.5" fill="#DC2626"/>
        <path d="M74,60 Q112,48 127,19 L136,19 Q151,48 189,60 Z" fill="#1E3A5F"/>
        <path d="M127,19 L136,19 L145,33 L139,30 L135,34 L131,29 L126,33 L121,30 Z" fill="#FAF5EA"/>
        <rect x="0" y="50" width="196" height="6" fill="#FAF5EA" opacity="0.52"/>
        <!-- Subtle area fill + 11-yr decline pivoting up + +1,379 directly beside rising green arrow -->
        <polygon points="18,64 18,20 52,27 84,35 116,44 138,50 174,21 174,64" fill="#1E293B" opacity="0.08"/>
        <polyline points="18,20 52,27 84,35 116,44 138,50" fill="none" stroke="#1E293B" stroke-width="2.3" stroke-linecap="round"/>
        <circle cx="138" cy="50" r="2.6" fill="#15803D"/>
        <line x1="138" y1="50" x2="174" y2="21" stroke="#15803D" stroke-width="3.2" stroke-linecap="round"/>
        <polygon points="167,18 179,17 175,28" fill="#15803D"/>
        <text x="150" y="15" text-anchor="middle" font-family="Georgia,serif" font-size="11.5" font-weight="700" fill="#14532D" stroke="#FAF5EA" stroke-width="0.4" paint-order="stroke">+1,379</text>
        ${pinBadge(10, 'EA', h, 7.5)}
      </svg>`;
    case 11: // Peru & Ecuador El Nino floods — scalloped storm clouds + forked lightning + terracotta tiled roofs + orange Zodiac rescue skiff
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g11" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#162032"/><stop offset="100%" stop-color="#3D4E63"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g11)"/>
        <!-- Dark cumulonimbus clouds & forked lightning -->
        <path d="M0,12 Q18,18 36,12 Q54,19 76,12 Q98,18 122,12 Q148,18 174,11 Q186,15 196,12 L196,0 L0,0 Z" fill="#0F172A" opacity="0.65"/>
        <polygon points="122,4 114,18 120,18 116,29 128,15 121,15" fill="#FACC15"/>
        <line x1="119" y1="21" x2="124" y2="27" stroke="#FACC15" stroke-width="1"/>
        <path d="M28,12 L21,29 M58,12 L51,29 M90,12 L83,29 M152,12 L145,29 M176,12 L169,29" stroke="#CBD5E1" stroke-width="1.1" opacity="0.6"/>
        <!-- Submerged Andean adobe houses with tiled terracotta roofs -->
        <rect x="33" y="37" width="30" height="11" fill="#F2E7D3"/>
        <polygon points="27,37 48,25 69,37" fill="#B9432C"/>
        <line x1="34" y1="32" x2="62" y2="32" stroke="#8C2D1B" stroke-width="0.7"/>
        <rect x="44" y="38" width="6" height="5" fill="#1E293B"/>
        <rect x="138" y="39" width="28" height="10" fill="#F2E7D3"/>
        <polygon points="132,39 152,27 172,39" fill="#B9432C"/>
        <path d="M0,43 Q24,38 48,43 T96,43 T144,43 T196,43 L196,64 L0,64 Z" fill="#0E5B58"/>
        <path d="M0,51 Q24,47 48,51 T96,51 T144,51 T196,51 L196,64 L0,64 Z" fill="#0B4344"/>
        <!-- Inflatable orange Zodiac rescue skiff + 2 rescuers + oar -->
        <rect x="78" y="40" width="42" height="8" rx="4" fill="#EA580C" stroke="#FAF5EA" stroke-width="0.9"/>
        <line x1="84" y1="41.5" x2="114" y2="41.5" stroke="#FDBA74" stroke-width="1"/>
        <circle cx="92" cy="37" r="2.2" fill="#FAF5EA"/>
        <circle cx="104" cy="37" r="2.2" fill="#FAF5EA"/>
        <line x1="104" y1="39" x2="118" y2="50" stroke="#FDE68A" stroke-width="1.2"/>
        ${pinBadge(11, 'LA', h, 7.5)}
      </svg>`;
    case 12: // Marsa Virgo piracy — skiff shifted to x=28..56 (completely clear of bottom-left badge 12!) + detailed cargo ship + SOS
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g12" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7C2D12"/><stop offset="65%" stop-color="#D97706"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g12)"/>
        <path d="M0,45 Q25,40 50,45 T100,45 T150,45 T196,45 L196,64 L0,64 Z" fill="#0B1526"/>
        <!-- Detailed Marsa Virgo container vessel (x=64..184) -->
        <polygon points="64,34 184,34 176,47 70,47" fill="#1E293B"/>
        <line x1="68" y1="44" x2="178" y2="44" stroke="#991B1B" stroke-width="2"/>
        <rect x="74" y="26" width="15" height="8" fill="#C8322B"/>
        <rect x="91" y="26" width="15" height="8" fill="#EAB308"/>
        <rect x="108" y="26" width="15" height="8" fill="#2563EB"/>
        <rect x="125" y="26" width="15" height="8" fill="#15803D"/>
        <rect x="82" y="19" width="15" height="7" fill="#475569"/>
        <rect x="99" y="19" width="15" height="7" fill="#C8322B"/>
        <rect x="144" y="17" width="17" height="17" fill="#FAF5EA" stroke="#1E293B" stroke-width="1"/>
        <rect x="146" y="19.5" width="13" height="2.5" fill="#1E293B"/>
        <line x1="152" y1="10" x2="152" y2="17" stroke="#FAF5EA" stroke-width="1.2"/>
        <!-- SOS radar arcs -->
        <path d="M148,11 A6,6 0 0,1 156,11 M145,8 A10,10 0 0,1 159,8" fill="none" stroke="#FEF08A" stroke-width="1.3"/>
        <!-- Approaching pirate skiff (x=28..56, clear of pin 12!) + white V-wake & grappling line -->
        <path d="M22,49 L32,46 M24,52 L35,48" stroke="#FAF5EA" stroke-width="1" opacity="0.8"/>
        <polygon points="28,43 54,43 49,48 32,48" fill="#B91C1C" stroke="#FAF5EA" stroke-width="0.6"/>
        <line x1="38" y1="38" x2="38" y2="43" stroke="#0F172A" stroke-width="1.5"/>
        <line x1="44" y1="39" x2="44" y2="43" stroke="#0F172A" stroke-width="1.5"/>
        <path d="M52,43 Q60,36 68,35" fill="none" stroke="#FAF5EA" stroke-width="1" stroke-dasharray="2 1.5"/>
        ${pinBadge(12, 'AF', h, 7.5)}
      </svg>`;
    default: // #13 100th Macy's Parade — Empire State + Chrysler spires + 3 sculpted 3D balloons + confetti + 100th clear right
      return `<svg viewBox="0 0 196 64" width="100%" height="64" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="g13" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0369A1"/><stop offset="65%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#E0F2FE"/></linearGradient></defs>
        <rect width="196" height="64" fill="url(#g13)"/>
        <!-- Manhattan Art Deco skyline (Chrysler left + Empire State right-center) -->
        <rect x="18" y="38" width="16" height="26" fill="#1E293B"/>
        <rect x="42" y="28" width="16" height="36" fill="#334155"/>
        <polygon points="44,28 50,15 56,28" fill="#334155"/>
        <rect x="74" y="34" width="18" height="30" fill="#1E293B"/>
        <rect x="112" y="23" width="22" height="41" fill="#334155"/>
        <rect x="116" y="17" width="14" height="6" fill="#334155"/>
        <polygon points="120,17 123,7 126,17" fill="#475569"/>
        <rect x="150" y="32" width="22" height="32" fill="#1E293B"/>
        <!-- Confetti specks -->
        <circle cx="32" cy="14" r="1.1" fill="#FACC15"/>
        <circle cx="80" cy="11" r="1.1" fill="#FAF5EA"/>
        <circle cx="152" cy="10" r="1.1" fill="#DC2626"/>
        <!-- 3 sculpted 3D balloons + converging diagonal tethers -->
        <polygon points="62,13 65,20 73,20 67,25 69,32 62,27 55,32 57,25 51,20 59,20" fill="#DC2626" stroke="#991B1B" stroke-width="0.7"/>
        <path d="M58,18 Q62,15 66,18" fill="none" stroke="#FCA5A5" stroke-width="1.1"/>
        <line x1="62" y1="27" x2="54" y2="58" stroke="#FAF5EA" stroke-width="0.8"/>
        <line x1="64" y1="27" x2="72" y2="58" stroke="#FAF5EA" stroke-width="0.8"/>
        <!-- Golden character balloon -->
        <circle cx="100" cy="19" r="8.5" fill="#FACC15" stroke="#CA8A04" stroke-width="0.7"/>
        <ellipse cx="95" cy="11" rx="2.5" ry="4" fill="#FACC15"/>
        <ellipse cx="105" cy="11" rx="2.5" ry="4" fill="#FACC15"/>
        <path d="M96,15 A5,5 0 0,1 103,15" fill="none" stroke="#FEF9C3" stroke-width="1.2"/>
        <line x1="100" y1="28" x2="96" y2="58" stroke="#FAF5EA" stroke-width="0.8"/>
        <line x1="101" y1="28" x2="106" y2="58" stroke="#FAF5EA" stroke-width="0.8"/>
        <!-- Cobalt whale/rocket balloon shifted left (cx=140) -->
        <ellipse cx="140" cy="24" rx="13" ry="7.5" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="0.7"/>
        <polygon points="151,24 157,19 156,29" fill="#1D4ED8"/>
        <path d="M133,20 Q140,18 147,20" fill="none" stroke="#93C5FD" stroke-width="1.2"/>
        <line x1="138" y1="31" x2="136" y2="58" stroke="#FAF5EA" stroke-width="0.8"/>
        <line x1="143" y1="31" x2="147" y2="58" stroke="#FAF5EA" stroke-width="0.8"/>
        <!-- 100th clean upper-right -->
        <text x="176" y="15" text-anchor="middle" font-family="Georgia,serif" font-size="11.5" font-weight="700" fill="#FFFBEB">100th</text>
        ${pinBadge(13, 'NA', h, 7.5)}
      </svg>`;
  }
}

function renderWorldMap(mappedPins: Story[], mappedDots: Story[], globalCount: number): string {
  const W = 314;
  const H = 198;
  // Geodetic high-detail coastline polygons (fixing Persian Gulf flap, adding Scandinavia, Anatolia, Greece, Italy, Baja, Carpentaria, islands)
  const landPolys: [number, number][][] = [
    // North America + Hudson Bay + Baja + Central America
    [[-166,66],[-156,71],[-132,70],[-112,72],[-95,62],[-92,57],[-79,52],[-78,61],[-65,60],[-55,51],[-64,44],[-71,41],[-76,35],[-81,25],[-83,29],[-90,29],[-97,26],[-96,19],[-88,21],[-84,15],[-78,8],[-82,8],[-92,14],[-105,20],[-112,28],[-110,23],[-111.5,24],[-114.5,31.5],[-117,32],[-124,41],[-125,49],[-136,58],[-152,60],[-162,55]],
    // Cuba & Hispaniola
    [[-85,22],[-75,20],[-78,22]],
    // Greenland & Iceland
    [[-52,60],[-42,60],[-20,70],[-18,75],[-48,75],[-62,72]],
    [[-24,64],[-14,64.8],[-15.5,66.4],[-23,66]],
    // South America
    [[-78,9],[-72,12],[-62,10],[-50,1],[-35,-6],[-38,-14],[-42,-22],[-52,-33],[-62,-40],[-68,-54],[-74,-52],[-74,-40],[-71,-30],[-70,-18],[-81,-5],[-79,2]],
    // Falkland Islands
    [[-61,-51],[-58,-51],[-58,-52.5],[-61,-52.5]],
    // UK + Ireland
    [[-6,50],[1.5,51],[1,55],[-3,59],[-6,57]],
    [[-10,52],[-6,52],[-6,55],[-10,54]],
    // Continental Europe + Scandinavia/Denmark + Eurasia + fixed Arabia + India + SE Asia + China + Russia
    [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8.5,54],[8.5,57],[10.6,57.6],[10.4,54.8],[12.5,55.5],[11,58.8],[5.2,61],[10.5,64.5],[18,70],[28,71],[32,69],[40,67],[44,68],[68,72],[105,75],[140,72],[172,66],[164,60],[156,51],[141,53],[134,43],[129,35],[126,38],[121,40],[118,38],[122,31],[114,22],[108,21],[109,12],[103,2],[100,14],[96,16],[90,22],[80,12],[77,8],[72,20],[66,24],[57,26],[52,27.5],[48.5,30],[48,29],[51,26],[51.5,24.2],[56.3,26.1],[59.8,22.5],[54,17],[44,12.6],[39,21],[35,28],[32.6,30],[34.8,31.5],[36,36],[27.2,36.8],[26.3,40],[29,41.2],[27.5,41.5],[23.8,40.5],[24,37.8],[22.4,36.5],[20.5,39.5],[19,42],[13.8,45.6],[12.5,44.2],[16.5,41.2],[18.4,40.1],[15.8,38.1],[14.2,40.8],[12,42],[9,44.4],[4,43],[0,39],[-5,36]],
    // Sicily, Sardinia, Crete
    [[12.5,37.8],[15.6,38.2],[15.1,36.7]],
    [[8.3,41.2],[9.7,41],[9.5,39],[8.4,39.2]],
    [[23.5,35.5],[26.3,35.2],[25.5,34.9],[23.6,35.2]],
    // Africa + Madagascar
    [[-17,15],[-13,28],[-6,36],[3,37],[10,37],[12,33],[32,31],[43,12],[51,12],[41,-2],[40,-12],[34,-25],[28,-33],[18,-34],[14,-22],[12,-12],[9,4],[2,6],[-8,4],[-15,11]],
    [[44,-25],[47,-25],[50,-14],[47,-12]],
    // Sri Lanka
    [[79.8,9.5],[81.8,7.5],[80.5,6],[79.7,7.5]],
    // Japan (Honshu/Kyushu + Hokkaido) & Taiwan & Philippines
    [[130,31],[136,34],[141,38],[140,41],[136,37],[131,34]],
    [[140.2,41.6],[145.5,43.3],[144.2,44.6],[141.6,45.4],[140.1,43.2]],
    [[120,22],[122,25],[121,25],[120,23]],
    [[120,18],[123,14],[126,7],[122,6],[120,14]],
    // Indonesia (Sumatra, Java-Bali, Borneo, Sulawesi) + New Guinea
    [[95.3,5.5],[99.5,3.5],[105.8,-5.8],[103.5,-5.8],[97.5,1.5]],
    [[105.5,-6.2],[114.5,-7.8],[116.2,-8.6],[111,-8.2],[105.8,-6.9]],
    [[109,1.8],[117,6.8],[119,1.5],[116,-3.8],[110,-3.2]],
    [[119,1],[125,1.5],[122.5,-4.8],[119,-5.2]],
    [[131,-1.5],[141,-2.6],[150.5,-10.2],[145,-8],[138,-8.2],[133,-4]],
    // Australia + Tasmania + New Zealand North & South
    [[114,-22],[122,-17],[130,-12],[136,-12],[136,-15.5],[141,-17.2],[142.5,-10.8],[150,-22],[153,-28],[150,-37],[145,-38.5],[141,-38],[136,-35],[129,-32],[115,-34],[113,-26]],
    [[144.8,-40.8],[148.3,-41.0],[147.2,-43.5],[145.3,-42.5]],
    [[172.7,-34.5],[178.5,-37.7],[175.3,-41.5],[173.8,-39.2]],
    [[172.8,-40.6],[174.2,-41.8],[168.5,-46.6],[166.5,-45.8],[170.5,-42.5]]
  ];

  // Inland sea cutouts (drawn over land)
  const waterOverlays: [number, number][][] = [
    [[13.5,55.2],[18.5,54.6],[21.5,56.5],[24.5,59.5],[29.5,60.1],[21.5,60.6],[25,65.5],[21.5,65.2],[17.5,60.5],[16.5,56.5]],
    [[27.8,41.4],[30.5,46.4],[34,45.2],[39,44.4],[41.6,41.6],[36,41.8],[31,41.2]],
    [[47.5,46.8],[53,46.5],[53.8,37.3],[49.2,37.5],[48.8,41.5]],
    [[-92,46.8],[-84.5,46.5],[-82.5,43.5],[-87.5,41.8],[-87.5,45.5]]
  ];

  // Minimum-displacement dot repulsion (prevents overshooting Canberra into Tasman Sea)
  const pinPts = mappedPins.map((p) => {
    const [x, y] = project(p.coords![0], p.coords![1], W, H);
    return { x, y, r: p.tier === 'hero' ? 6.6 : 5.4 };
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
        const minSep = pp.r + 2.85;
        if (dist < minSep) {
          const ang =
            dist > 0.3
              ? Math.atan2(dy, dx)
              : s.id === 45
                ? -1.25
                : (s.id % 8) * (Math.PI / 4);
          const push = minSep - dist + 0.45;
          x = Math.max(4, Math.min(W - 4, x + Math.cos(ang) * push));
          y = Math.max(4, Math.min(H - 15, y + Math.sin(ang) * push));
          moved = true;
        }
      }
      for (const od of placedDots) {
        const dx = x - od.x;
        const dy = y - od.y;
        const dist = Math.hypot(dx, dy);
        const minSep = 5.3;
        if (dist < minSep) {
          const ang = dist > 0.3 ? Math.atan2(dy, dx) : (s.id % 6) * (Math.PI / 3);
          const push = minSep - dist + 0.45;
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
      return `<circle cx="${x}" cy="${y}" r="2.45" fill="${color}" stroke="#FAF5EA" stroke-width="0.6" opacity="0.95"/>`;
    })
    .join('\n');

  const pinsSvg = mappedPins
    .map((s) => {
      const [x, y] = project(s.coords![0], s.coords![1], W, H);
      const color = REGION_META[s.region].color;
      const r = s.tier === 'hero' ? 6.6 : 5.4;
      const fs = s.tier === 'hero' ? 7.2 : 6.0;
      return `<g>
        <circle cx="${(x + 0.6).toFixed(1)}" cy="${(y + 0.8).toFixed(1)}" r="${r}" fill="#0F172A" opacity="0.22"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#FAF5EA" stroke-width="1.1"/>
        <text x="${x}" y="${(y + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="${fs}" font-weight="700" fill="#FAF5EA">${s.id}</text>
      </g>`;
    })
    .join('\n');

  // True geodetic graticules: Equator (lat 0 => y=112.3), Tropics (y=77.6, 147.0), Prime Meridian (lon 0 => x=150.4), ±90° (x=70.8, 230.0)
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;border:0.75px solid #C8BEA8;">
    <defs>
      <linearGradient id="oceanGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#E2EDF5"/>
        <stop offset="100%" stop-color="#EEF5FA"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#oceanGrad)"/>
    <line x1="0" y1="112.3" x2="${W}" y2="112.3" stroke="#BDD2E0" stroke-width="0.65"/>
    <line x1="0" y1="77.6" x2="${W}" y2="77.6" stroke="#D0E0EC" stroke-width="0.45" stroke-dasharray="2 2"/>
    <line x1="0" y1="147.0" x2="${W}" y2="147.0" stroke="#D0E0EC" stroke-width="0.45" stroke-dasharray="2 2"/>
    <line x1="150.4" y1="0" x2="150.4" y2="${H}" stroke="#BDD2E0" stroke-width="0.55" stroke-dasharray="2 2"/>
    <line x1="70.8" y1="0" x2="70.8" y2="${H}" stroke="#D5E3EE" stroke-width="0.4" stroke-dasharray="1.5 2.5"/>
    <line x1="230.0" y1="0" x2="230.0" y2="${H}" stroke="#D5E3EE" stroke-width="0.4" stroke-dasharray="1.5 2.5"/>
    ${landPolys.map((p) => `<path d="${polyPath(p, W, H)}" fill="#DFD6C3" stroke="#A89F8D" stroke-width="0.6"/>`).join('\n')}
    ${waterOverlays.map((p) => `<path d="${polyPath(p, W, H)}" fill="#E5EFF7" stroke="#ADA390" stroke-width="0.5"/>`).join('\n')}
    ${dotsSvg}
    ${pinsSvg}
    <rect x="0" y="${H - 13}" width="${W}" height="13" fill="#FAF5EA" opacity="0.90"/>
    <line x1="0" y1="${H - 13}" x2="${W}" y2="${H - 13}" stroke="#C8BEA8" stroke-width="0.5"/>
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

  const kpiFlexWeights = [1.18, 1.02, 1.02, 0.9, 0.9];
  const kpisHtml = data.kpis
    .map((k, idx) => {
      const color = REGION_META[k.region].color;
      const border = idx > 0 ? 'border-left:0.75px solid #D5CBB8;' : '';
      const flex = kpiFlexWeights[idx] ?? 1;
      return `<div style="flex:${flex};display:flex;align-items:center;gap:6.5px;padding:1px 7px;${border}">
        <div style="font-family:Georgia,serif;font-size:22px;font-weight:700;line-height:1;letter-spacing:-0.5px;color:${color};white-space:nowrap;">${esc(k.value)}</div>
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
        <div style="font-family:Georgia,serif;font-size:15.2px;font-weight:700;line-height:1.08;letter-spacing:-0.2px;color:#111;margin-top:2px;">${esc(h.headline ?? '')}</div>
        <div style="font-size:7.95px;line-height:1.18;color:#262626;margin-top:2px;">${esc(h.summary)}</div>
        <div style="font-size:7.15px;line-height:1.14;color:#1F2937;margin-top:2.5px;padding-top:2px;border-top:0.5px solid #E2D9C7;white-space:nowrap;overflow:hidden;"><b style="color:#991B1B;">WHY IT MATTERS:</b> ${esc(h.why ?? '')}</div>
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
            <div style="font-family:Georgia,serif;font-size:10.6px;font-weight:700;line-height:1.09;letter-spacing:-0.15px;color:#111;margin-top:1.5px;">${esc(m.headline ?? '')}</div>
            <div style="font-size:7.25px;line-height:1.16;color:#2D2D2D;margin-top:1.5px;">${esc(m.summary)}</div>
          </div>`;
        })
        .join('')}
    </div>`;

  const renderBriefLine = (b: Story, idx: number, total: number) => {
    const color = REGION_META[b.region].color;
    const tag =
      b.epistemic === 'CLAIM'
        ? `<span style="margin-left:auto;flex-shrink:0;font-size:5.4px;font-weight:700;padding:0 3px;background:#FEE2E2;color:#991B1B;border:0.6px solid #B91C1C;border-radius:2px;">CLAIM</span>`
        : b.epistemic === 'REPORTED'
          ? `<span style="margin-left:auto;flex-shrink:0;font-size:5.4px;font-weight:700;padding:0 3px;background:#FEF3C7;color:#92400E;border:0.6px solid #B45309;border-radius:2px;">REPORTED</span>`
          : '';
    const rowRule = idx < total - 1 ? 'border-bottom:0.4px dotted #E6DEC9;padding-bottom:1px;' : '';
    return `<div style="display:flex;align-items:center;gap:3.5px;font-size:7.0px;line-height:1.12;color:#1E242B;white-space:nowrap;overflow:hidden;${rowRule}">
      <span style="flex:0 0 11px;height:11px;border-radius:50%;background:${color};color:#FAF5EA;font-size:5.9px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">${b.id}</span>
      <span style="overflow:hidden;text-overflow:clip;min-width:0;"><b style="color:#111111;">${esc(b.dateline)}</b> ${esc(b.summary)}</span>${tag}
    </div>`;
  };

  const leftSlice = briefs.slice(0, 18);
  const rightSlice = briefs.slice(18, 36);
  const leftBriefs = leftSlice.map((b, i) => renderBriefLine(b, i, leftSlice.length)).join('');
  const rightBriefs = rightSlice.map((b, i) => renderBriefLine(b, i, rightSlice.length)).join('');

  const chipLabels: Record<number, string> = {
    47: '#47 Global · WLFI −50%+',
    48: '#48 Space · Cygnus XL',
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
<div style="width:1024px;height:1024px;padding:0 16px 4px 16px;display:flex;flex-direction:column;justify-content:space-between;">
  <!-- 1. Top Dark Ribbon -->
  <div style="margin:0 -16px;background:#14181F;color:#FAF5EA;padding:3px 16px;display:flex;justify-content:space-between;align-items:center;font-size:7.6px;font-weight:700;letter-spacing:0.65px;">
    <span>THE WORLD IN ONE DAY</span>
    <span>49 VERIFIED STORIES · 9 REGIONS · 18 FIELDS · ALL FIRST REPORTED ON SATURDAY 28 NOVEMBER 2026</span>
  </div>

  <!-- 2. Masthead -->
  <div style="text-align:center;border-bottom:3px double #111111;padding:2px 0 3px 0;">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:60px;font-weight:700;line-height:0.92;letter-spacing:-1.0px;color:#111111;">${esc(data.dateLabel)}</div>
    <div style="font-family:Georgia,serif;font-style:italic;font-size:10.9px;color:#991B1B;margin-top:2px;font-weight:700;">${esc(data.deck)}</div>
  </div>

  <!-- 3. 9-Region Bar + 18-Field Strip -->
  <div>
    <div style="display:flex;width:100%;border-radius:1px;overflow:hidden;">${regionBarHtml}</div>
    <div style="font-size:7.2px;color:#374151;text-align:center;padding:2px 0;border-bottom:0.75px solid #D5CBB8;">
      <b style="color:#111;letter-spacing:0.3px;">18 FIELDS ·</b> ${fieldStripHtml}
    </div>
  </div>

  <!-- 4. Compact Horizontal 5 Key Numbers -->
  <div style="display:flex;align-items:center;padding:1.5px 0 2.5px 0;border-bottom:0.6px solid #DDD3BF;">
    ${kpisHtml}
  </div>

  <!-- 5. Dark UTC Timeline -->
  <div style="background:#1B2330;color:#FAF5EA;padding:2.5px 8px;font-size:7.15px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
    <span style="color:#FACC15;font-weight:700;letter-spacing:0.4px;white-space:nowrap;">THE DAY IN UTC</span>
    <div style="display:flex;flex-wrap:nowrap;justify-content:space-between;flex:1;overflow:hidden;gap:4px;">${timelineHtml}</div>
  </div>

  <!-- 6. 3 Hero Leads -->
  <div style="display:flex;gap:10px;border-bottom:1px solid #C8BEA8;padding-bottom:3.5px;">
    ${heroesHtml}
  </div>

  <!-- 7. 10 Medium Cards (2 x 5) -->
  <div style="border-bottom:1px solid #C8BEA8;padding-bottom:3.5px;">
    ${renderMediumRow(mediums.slice(0, 5), 0)}
    ${renderMediumRow(mediums.slice(5, 10), 1)}
  </div>

  <!-- 8. Bottom Split Headers + Map + 36 Digest Briefs -->
  <div>
    <div style="display:flex;gap:10px;align-items:baseline;margin-bottom:2px;">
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
  <div style="background:#FFF5F5;border:1.4px solid #B91C1C;padding:2px 6px;display:flex;align-items:center;gap:7px;font-size:6.8px;line-height:1.16;color:#7F1D1D;">
    <span style="background:#B91C1C;color:#FAF5EA;font-size:6.3px;font-weight:700;padding:2px 5px;border-radius:2px;white-space:nowrap;flex-shrink:0;letter-spacing:0.3px;">DATE CHECK · 28 NOV ONLY</span>
    <div style="min-width:0;">
      <div>${esc(data.dateCheck.prevDay)}</div>
      <div>${esc(data.dateCheck.nextDay)}</div>
    </div>
  </div>

  <!-- 10. Editorial Footer -->
  <div style="display:flex;justify-content:space-between;align-items:center;font-size:6.4px;color:#4B5563;border-top:0.7px solid #C8BEA8;padding-top:2px;">
    <span><b style="color:#1E3A8A;">OFFICIAL</b> authority act · <b style="color:#166534;">CONFIRMED</b> 2+ wires · <b style="color:#92400E;">REPORTED</b> press/leak · <b style="color:#991B1B;">CLAIM</b> unverified single-side account</span>
    <span>Maps &amp; drawings original in code, not photographs · Reuters, AP, AFP, Guardian, FT, WaPo, Al Jazeera, CNA, USGS, ITLOS, NASA, CONMEBOL</span>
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
