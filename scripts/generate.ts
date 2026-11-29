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

const REGION_META: Record<RegionCode, { name: string; color: string }> = {
  EU: { name: 'Europe', color: '#1D4ED8' },
  SA: { name: 'S/SE Asia', color: '#C2410C' },
  ME: { name: 'Middle East', color: '#B91C1C' },
  AF: { name: 'Africa', color: '#15803D' },
  LA: { name: 'LatAm', color: '#7E22CE' },
  NA: { name: 'N America', color: '#0F766E' },
  EA: { name: 'East Asia', color: '#B45309' },
  OC: { name: 'Oceania', color: '#0369A1' },
  GL: { name: 'Global', color: '#334155' },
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

function project(lon: number, lat: number, w = 314, h = 214): [number, number] {
  const lonMin = -170;
  const lonMax = 185;
  const latMax = 76;
  const latMin = -58;
  const x = ((lon - lonMin) / (lonMax - lonMin)) * w;
  const y = ((latMax - lat) / (latMax - latMin)) * h;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function polyPath(coords: [number, number][]): string {
  return (
    coords
      .map(([lon, lat], idx) => {
        const [x, y] = project(lon, lat);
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

  // Verify minimum pairwise distance between numbered pins >= 14px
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

  // Verify no DATE CHECK forbidden phrases leaked into stories
  const forbiddenTerms = ['United Fidelity Bank', 'Pacific Archer', 'bondi', 'USSF-380', 'Auburn', 'measles'];
  const allStoryText = stories.map((s) => `${s.headline ?? ''} ${s.summary} ${s.why ?? ''}`).join(' ').toLowerCase();
  for (const term of forbiddenTerms) {
    if (allStoryText.includes(term.toLowerCase())) {
      throw new Error(`DATE CHECK term leaked into story text: ${term}`);
    }
  }

  return { regionCounts, fieldCounts, heroes, mediums, briefs, mappedPins, mappedDots, globalStories };
}

// Unified archival print palette:
// Slate #1C3447, Terracotta #C64732, Ochre #DCA03D, Sage Teal #376E6B, Sky #D5E3EB, Cream #F4EBD7
function renderHeroScene(id: number): string {
  const badge = (n: number) => `
    <circle cx="14" cy="14" r="9.5" fill="#14181F" stroke="#FAF5EA" stroke-width="1.2"/>
    <text x="14" y="17.5" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" font-weight="700" fill="#FAF5EA">${n}</text>`;

  if (id === 1) {
    // Asadabad School & Mining-Depot Blast
    return `<svg viewBox="0 0 280 104" width="100%" height="104" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="104" fill="#F4EBD7"/>
      <path d="M0,62 L46,38 L94,54 L148,30 L212,48 L280,34 L280,104 L0,104 Z" fill="#D5E3EB"/>
      <path d="M0,74 L60,55 L118,67 L176,50 L236,64 L280,56 L280,104 L0,104 Z" fill="#9BB3C2" opacity="0.55"/>
      <rect x="0" y="84" width="280" height="20" fill="#DDD2BC"/>
      <!-- Schoolhouse left -->
      <rect x="26" y="49" width="84" height="36" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.5"/>
      <polygon points="20,50 68,28 116,50" fill="#1C3447"/>
      <rect x="59" y="61" width="18" height="24" fill="#376E6B"/>
      <rect x="34" y="57" width="15" height="14" fill="#D5E3EB" stroke="#1C3447" stroke-width="1.1"/>
      <rect x="87" y="57" width="15" height="14" fill="#D5E3EB" stroke="#1C3447" stroke-width="1.1"/>
      <line x1="68" y1="28" x2="68" y2="16" stroke="#1C3447" stroke-width="1.4"/>
      <polygon points="68,16 83,20 68,24" fill="#C64732"/>
      <!-- Adjacent depot blast right -->
      <rect x="172" y="66" width="54" height="19" fill="#1C3447" opacity="0.88"/>
      <path d="M168,85 L199,36 L230,85 Z" fill="#C64732" opacity="0.22"/>
      <circle cx="199" cy="54" r="24" fill="none" stroke="#C64732" stroke-width="1.8" stroke-dasharray="4 3"/>
      <circle cx="199" cy="54" r="35" fill="none" stroke="#DCA03D" stroke-width="1.3" stroke-dasharray="3 4"/>
      <path d="M180,68 C176,50 189,37 200,32 C212,26 229,34 226,50 C235,54 233,69 218,72 Z" fill="#C64732"/>
      <path d="M188,65 C187,52 197,43 206,45 C215,47 220,57 214,67 Z" fill="#DCA03D"/>
      <polygon points="199,52 184,31 194,45 201,25 205,46 218,32 206,54" fill="#FAF5EA"/>
      <!-- Medical relief cross & ambulance silhouette -->
      <rect x="122" y="71" width="32" height="14" rx="2" fill="#FAF5EA" stroke="#376E6B" stroke-width="1.3"/>
      <rect x="147" y="75" width="9" height="10" rx="1" fill="#376E6B"/>
      <circle cx="129" cy="86" r="3.2" fill="#1C3447"/>
      <circle cx="149" cy="86" r="3.2" fill="#1C3447"/>
      <path d="M135,74 v7 M131.5,77.5 h7" stroke="#C64732" stroke-width="1.8" stroke-linecap="square"/>
      ${badge(1)}
    </svg>`;
  }

  if (id === 2) {
    // Taiwan Local Elections (DPP 10 / KMT 11 / Ind 1)
    return `<svg viewBox="0 0 280 104" width="100%" height="104" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="104" fill="#D5E3EB"/>
      <path d="M0,84 Q70,74 140,84 T280,82 L280,104 L0,104 Z" fill="#C2D5E0"/>
      <!-- Ballot box & voting slip left -->
      <rect x="24" y="48" width="66" height="44" rx="2" fill="#F4EBD7" stroke="#1C3447" stroke-width="1.7"/>
      <rect x="38" y="54" width="38" height="4" rx="1.5" fill="#1C3447"/>
      <polygon points="45,22 72,22 72,56 45,56" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.4" transform="rotate(-7 58 39)"/>
      <circle cx="58" cy="36" r="5" fill="none" stroke="#C64732" stroke-width="1.8"/>
      <path d="M55,36 L58,39 L63,33" fill="none" stroke="#C64732" stroke-width="1.8"/>
      <!-- Stylized Taiwan island map center-right -->
      <g transform="translate(118,8)">
        <!-- North KMT hold (Taipei/New Taipei/Taoyuan) -->
        <path d="M38,4 L54,9 L58,22 L42,28 L28,24 Z" fill="#1C3447" stroke="#FAF5EA" stroke-width="1.2"/>
        <!-- Central-West DPP flip (Taichung/Changhua/Yunlin) -->
        <path d="M28,24 L42,28 L39,50 L20,52 L17,36 Z" fill="#376E6B" stroke="#FAF5EA" stroke-width="1.2"/>
        <!-- East KMT corridor -->
        <path d="M42,28 L58,22 L53,54 L39,50 Z" fill="#1C3447" stroke="#FAF5EA" stroke-width="1.2"/>
        <!-- South DPP stronghold (Tainan/Kaohsiung/Pingtung) -->
        <path d="M20,52 L39,50 L53,54 L41,84 L31,86 L21,69 Z" fill="#376E6B" stroke="#FAF5EA" stroke-width="1.2"/>
        <!-- Hsinchu independent gold star node -->
        <circle cx="29" cy="24" r="4.2" fill="#DCA03D" stroke="#FAF5EA" stroke-width="1"/>
        <!-- Taipei star marker -->
        <circle cx="45" cy="14" r="3.5" fill="#FAF5EA"/>
      </g>
      <!-- Hemicycle arc of 22 seats on far right -->
      <g transform="translate(230,72)">
        <path d="M-34,0 A34,34 0 0,1 -3,-34" fill="none" stroke="#376E6B" stroke-width="9"/>
        <path d="M-1,-34 A34,34 0 0,1 34,-4" fill="none" stroke="#1C3447" stroke-width="9"/>
        <path d="M34,-3 A34,34 0 0,1 34,0" fill="none" stroke="#DCA03D" stroke-width="9"/>
        <path d="M-22,0 A22,22 0 0,1 -1,-22" fill="none" stroke="#376E6B" stroke-width="6"/>
        <path d="M1,-22 A22,22 0 0,1 22,0" fill="none" stroke="#1C3447" stroke-width="6"/>
      </g>
      ${badge(2)}
    </svg>`;
  }

  // #3 Ukraine-Russia Deep Oil Strikes & Air Defense
  return `<svg viewBox="0 0 280 104" width="100%" height="104" xmlns="http://www.w3.org/2000/svg">
    <rect width="280" height="104" fill="#1C3447"/>
    <path d="M0,78 L280,78 L280,104 L0,104 Z" fill="#14181F"/>
    <!-- Left: Ukrainian city & damaged power pylon -->
    <rect x="18" y="48" width="22" height="30" fill="#2A455B"/>
    <rect x="44" y="40" width="24" height="38" fill="#33526B"/>
    <rect x="72" y="54" width="18" height="24" fill="#2A455B"/>
    <rect x="23" y="54" width="4" height="5" fill="#DCA03D"/>
    <rect x="50" y="47" width="4" height="5" fill="#DCA03D"/>
    <rect x="58" y="57" width="4" height="5" fill="#DCA03D"/>
    <path d="M102,78 L110,36 L118,78 M104,48 L116,48 M106,60 L114,60" fill="none" stroke="#D5E3EB" stroke-width="1.3"/>
    <!-- Center: Radar sweep & incoming delta drones -->
    <path d="M140,78 A54,54 0 0,1 194,24" fill="none" stroke="#376E6B" stroke-width="1.1" stroke-dasharray="3 3"/>
    <path d="M140,78 A36,36 0 0,1 176,42" fill="none" stroke="#376E6B" stroke-width="1.1" stroke-dasharray="3 3"/>
    <polygon points="130,24 146,28 134,34" fill="#F4EBD7"/>
    <polygon points="154,18 168,22 158,27" fill="#F4EBD7"/>
    <line x1="94" y1="32" x2="128" y2="26" stroke="#DCA03D" stroke-width="1" stroke-dasharray="2 2"/>
    <!-- Right: Struck Russian oil refinery & tanks -->
    <rect x="186" y="44" width="8" height="34" fill="#4A657A"/>
    <rect x="198" y="38" width="10" height="40" fill="#4A657A"/>
    <rect x="216" y="58" width="24" height="20" rx="4" fill="#D5E3EB"/>
    <rect x="244" y="60" width="22" height="18" rx="4" fill="#D5E3EB"/>
    <path d="M196,48 C192,31 206,18 222,19 C235,11 256,16 254,32 C264,37 259,54 244,56 L196,56 Z" fill="#C64732"/>
    <path d="M206,52 C205,40 218,32 228,36 C237,38 240,49 233,56 Z" fill="#DCA03D"/>
    ${badge(3)}
  </svg>`;
}

function renderMediumScene(id: number): string {
  const badge = (n: number) => `
    <circle cx="11.5" cy="11.5" r="7.5" fill="#14181F" stroke="#FAF5EA" stroke-width="1"/>
    <text x="11.5" y="14.5" text-anchor="middle" font-family="Georgia,serif" font-size="8.5" font-weight="700" fill="#FAF5EA">${n}</text>`;

  switch (id) {
    case 4: // Victoria Coalition sweep
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#F4EBD7"/>
        <rect x="0" y="48" width="196" height="12" fill="#1C3447"/>
        <polygon points="36,24 88,11 140,24" fill="#1C3447"/>
        <rect x="44" y="24" width="7" height="24" fill="#D5E3EB"/>
        <rect x="61" y="24" width="7" height="24" fill="#D5E3EB"/>
        <rect x="78" y="24" width="7" height="24" fill="#D5E3EB"/>
        <rect x="95" y="24" width="7" height="24" fill="#D5E3EB"/>
        <rect x="112" y="24" width="7" height="24" fill="#D5E3EB"/>
        <rect x="128" y="24" width="7" height="24" fill="#D5E3EB"/>
        <path d="M138,44 C150,24 166,17 186,16" fill="none" stroke="#376E6B" stroke-width="3.5" stroke-linecap="round"/>
        <polygon points="180,11 191,15 182,21" fill="#376E6B"/>
        <circle cx="164" cy="36" r="8" fill="#DCA03D" opacity="0.85"/>
        ${badge(4)}
      </svg>`;
    case 5: // ITLOS Falklands Sea Lion 18-3
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#D5E3EB"/>
        <path d="M0,40 Q24,35 48,40 T96,40 T144,40 T196,40 L196,60 L0,60 Z" fill="#376E6B"/>
        <!-- Offshore rig right -->
        <line x1="126" y1="42" x2="126" y2="27" stroke="#1C3447" stroke-width="2.5"/>
        <line x1="154" y1="42" x2="154" y2="27" stroke="#1C3447" stroke-width="2.5"/>
        <rect x="118" y="23" width="44" height="6" fill="#1C3447"/>
        <polygon points="135,23 140,8 145,23" fill="#C64732"/>
        <!-- Tribunal gavel / scales left -->
        <line x1="56" y1="12" x2="56" y2="35" stroke="#1C3447" stroke-width="2"/>
        <line x1="36" y1="16" x2="76" y2="16" stroke="#1C3447" stroke-width="1.8"/>
        <path d="M30,27 L36,16 L42,27 Z" fill="#DCA03D"/>
        <path d="M70,27 L76,16 L82,27 Z" fill="#DCA03D"/>
        ${badge(5)}
      </svg>`;
    case 6: // Myanmar wedding strike
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#F4EBD7"/>
        <path d="M0,44 L54,28 L108,40 L156,26 L196,38 L196,60 L0,60 Z" fill="#DDD2BC"/>
        <!-- Ceremonial pavilion -->
        <path d="M62,48 L62,32 Q98,16 134,32 L134,48" fill="none" stroke="#DCA03D" stroke-width="2.6"/>
        <line x1="56" y1="48" x2="140" y2="48" stroke="#1C3447" stroke-width="2"/>
        <!-- Jet & impact plume -->
        <polygon points="146,12 164,9 156,16" fill="#1C3447"/>
        <path d="M84,48 C80,35 92,26 102,28 C112,24 122,34 116,48 Z" fill="#C64732" opacity="0.88"/>
        <circle cx="100" cy="40" r="14" fill="none" stroke="#C64732" stroke-width="1.2" stroke-dasharray="3 2"/>
        ${badge(6)}
      </svg>`;
    case 7: // Netanyahu-Eisenkot rotation
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#D5E3EB"/>
        <rect x="0" y="46" width="196" height="14" fill="#1C3447"/>
        <!-- Two podiums -->
        <rect x="44" y="29" width="22" height="17" fill="#1C3447"/>
        <rect x="130" y="29" width="22" height="17" fill="#376E6B"/>
        <!-- Rotation arrows -->
        <path d="M68,20 A30,18 0 0,1 128,20" fill="none" stroke="#C64732" stroke-width="2.4"/>
        <polygon points="124,15 133,21 123,24" fill="#C64732"/>
        <path d="M128,37 A30,18 0 0,1 68,37" fill="none" stroke="#DCA03D" stroke-width="2.4"/>
        <polygon points="72,42 63,36 73,33" fill="#DCA03D"/>
        <!-- Hourglass center -->
        <polygon points="92,21 104,21 98,29" fill="#FAF5EA" stroke="#1C3447" stroke-width="1"/>
        <polygon points="92,37 104,37 98,29" fill="#DCA03D" stroke="#1C3447" stroke-width="1"/>
        ${badge(7)}
      </svg>`;
    case 8: // LA M5.0 Quake
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#F4EBD7"/>
        <rect x="0" y="40" width="196" height="20" fill="#376E6B"/>
        <!-- Manhattan Beach Pier silhouette -->
        <line x1="20" y1="36" x2="112" y2="36" stroke="#1C3447" stroke-width="2.5"/>
        <line x1="34" y1="36" x2="34" y2="52" stroke="#1C3447" stroke-width="2"/>
        <line x1="58" y1="36" x2="58" y2="52" stroke="#1C3447" stroke-width="2"/>
        <line x1="82" y1="36" x2="82" y2="52" stroke="#1C3447" stroke-width="2"/>
        <line x1="106" y1="36" x2="106" y2="52" stroke="#1C3447" stroke-width="2"/>
        <!-- Epicenter rings -->
        <circle cx="144" cy="42" r="8" fill="none" stroke="#C64732" stroke-width="1.6"/>
        <circle cx="144" cy="42" r="16" fill="none" stroke="#C64732" stroke-width="1.2" stroke-dasharray="3 2"/>
        <!-- Seismograph waveform -->
        <polyline points="16,22 68,22 76,12 83,31 90,8 97,30 104,17 112,22 184,22" fill="none" stroke="#C64732" stroke-width="1.8"/>
        ${badge(8)}
      </svg>`;
    case 9: // UK DWP cyberattack
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#1C3447"/>
        <!-- Westminster clock tower silhouette -->
        <rect x="28" y="20" width="16" height="40" fill="#2A455B"/>
        <polygon points="27,20 36,6 45,20" fill="#2A455B"/>
        <circle cx="36" cy="27" r="4.5" fill="#F4EBD7"/>
        <!-- Cyber shield + lightning bolt -->
        <path d="M98,11 L122,18 L120,37 C118,47 108,52 98,55 C88,52 78,47 76,37 L74,18 Z" fill="#376E6B" stroke="#D5E3EB" stroke-width="1.4"/>
        <polygon points="103,14 91,33 100,33 94,50 110,29 100,29" fill="#C64732"/>
        <!-- Disconnected nodes right -->
        <circle cx="150" cy="24" r="4" fill="#DCA03D"/>
        <circle cx="174" cy="39" r="4" fill="#DCA03D"/>
        <line x1="124" y1="26" x2="145" y2="24" stroke="#D5E3EB" stroke-width="1.2" stroke-dasharray="3 3"/>
        <line x1="154" y1="27" x2="170" y2="36" stroke="#C64732" stroke-width="1.4"/>
        ${badge(9)}
      </svg>`;
    case 10: // Japan H1 births rise
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#F4EBD7"/>
        <circle cx="152" cy="24" r="14" fill="#DCA03D" opacity="0.4"/>
        <polygon points="88,54 134,20 180,54" fill="#D5E3EB"/>
        <polygon points="122,29 134,20 146,29 139,31 134,27 129,31" fill="#FAF5EA"/>
        <!-- 11-year decline then upward hook -->
        <polyline points="22,19 52,25 84,32 116,40 142,46 168,26" fill="none" stroke="#C64732" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="163,23 174,21 169,32" fill="#C64732"/>
        <circle cx="142" cy="46" r="3" fill="#1C3447"/>
        ${badge(10)}
      </svg>`;
    case 11: // Peru & Ecuador El Nino floods
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#D5E3EB"/>
        <!-- Rain lines -->
        <line x1="35" y1="8" x2="27" y2="26" stroke="#1C3447" stroke-width="1.2" opacity="0.5"/>
        <line x1="65" y1="6" x2="57" y2="24" stroke="#1C3447" stroke-width="1.2" opacity="0.5"/>
        <line x1="115" y1="8" x2="107" y2="26" stroke="#1C3447" stroke-width="1.2" opacity="0.5"/>
        <line x1="155" y1="6" x2="147" y2="24" stroke="#1C3447" stroke-width="1.2" opacity="0.5"/>
        <!-- Submerged rooftops -->
        <polygon points="28,36 48,24 68,36" fill="#C64732"/>
        <rect x="34" y="36" width="28" height="14" fill="#F4EBD7"/>
        <polygon points="130,39 152,27 174,39" fill="#C64732"/>
        <!-- Flood water -->
        <path d="M0,41 Q24,36 48,41 T96,41 T144,41 T196,41 L196,60 L0,60 Z" fill="#376E6B"/>
        <!-- Rescue boat -->
        <polygon points="82,39 116,39 110,46 88,46" fill="#DCA03D" stroke="#1C3447" stroke-width="1"/>
        ${badge(11)}
      </svg>`;
    case 12: // Marsa Virgo Gulf of Aden piracy
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#F4EBD7"/>
        <path d="M0,43 Q25,39 50,43 T100,43 T150,43 T196,43 L196,60 L0,60 Z" fill="#376E6B"/>
        <!-- Container ship -->
        <polygon points="48,32 152,32 142,44 55,44" fill="#1C3447"/>
        <rect x="64" y="23" width="16" height="9" fill="#C64732"/>
        <rect x="82" y="23" width="16" height="9" fill="#DCA03D"/>
        <rect x="100" y="23" width="16" height="9" fill="#C64732"/>
        <rect x="122" y="16" width="16" height="16" fill="#FAF5EA" stroke="#1C3447" stroke-width="1.2"/>
        <!-- Pirate skiff astern -->
        <polygon points="14,41 36,41 31,46 18,46" fill="#C64732"/>
        <line x1="25" y1="35" x2="25" y2="41" stroke="#1C3447" stroke-width="1.5"/>
        ${badge(12)}
      </svg>`;
    default: // #13 100th Macy's Parade
      return `<svg viewBox="0 0 196 60" width="100%" height="60" xmlns="http://www.w3.org/2000/svg">
        <rect width="196" height="60" fill="#D5E3EB"/>
        <!-- NYC skyline silhouettes -->
        <rect x="18" y="34" width="16" height="26" fill="#1C3447"/>
        <rect x="42" y="24" width="18" height="36" fill="#2A455B"/>
        <rect x="74" y="30" width="16" height="30" fill="#1C3447"/>
        <rect x="112" y="20" width="20" height="40" fill="#2A455B"/>
        <polygon points="118,20 122,8 126,20" fill="#2A455B"/>
        <rect x="148" y="28" width="22" height="32" fill="#1C3447"/>
        <!-- Parade balloons -->
        <ellipse cx="64" cy="21" rx="14" ry="9" fill="#C64732"/>
        <line x1="58" y1="30" x2="54" y2="54" stroke="#FAF5EA" stroke-width="0.9"/>
        <line x1="70" y1="30" x2="74" y2="54" stroke="#FAF5EA" stroke-width="0.9"/>
        <circle cx="102" cy="17" r="9.5" fill="#DCA03D"/>
        <line x1="102" y1="27" x2="100" y2="54" stroke="#FAF5EA" stroke-width="0.9"/>
        <ellipse cx="152" cy="18" rx="13" ry="8" fill="#376E6B"/>
        <line x1="152" y1="26" x2="152" y2="54" stroke="#FAF5EA" stroke-width="0.9"/>
        ${badge(13)}
      </svg>`;
  }
}

function renderWorldMap(mappedPins: Story[], mappedDots: Story[]): string {
  // Clean stylized landmass polygons in lon/lat (includes Falklands & Gulf/Maghreb coast detail)
  const landPolys: [number, number][][] = [
    // North America + Central America
    [[-166,66],[-156,71],[-132,70],[-112,72],[-88,69],[-80,62],[-65,60],[-55,51],[-64,44],[-71,41],[-76,35],[-81,25],[-83,29],[-90,29],[-97,26],[-96,19],[-88,21],[-84,15],[-78,8],[-82,8],[-92,14],[-105,20],[-112,28],[-117,32],[-124,41],[-125,49],[-136,58],[-152,60],[-162,55]],
    // Greenland
    [[-52,60],[-42,60],[-20,70],[-18,75],[-48,75],[-62,72]],
    // South America
    [[-78,9],[-72,12],[-62,10],[-50,1],[-35,-6],[-38,-14],[-42,-22],[-52,-33],[-62,-40],[-68,-54],[-74,-52],[-74,-40],[-71,-30],[-70,-18],[-81,-5],[-79,2]],
    // Falkland Islands
    [[-61,-51],[-58,-51],[-58,-52.5],[-61,-52.5]],
    // UK + Ireland
    [[-6,50],[1,51],[1,55],[-3,59],[-6,57]],
    [[-10,52],[-6,52],[-6,55],[-10,54]],
    // Continental Europe + Eurasia + India + SE Asia + China + Russia
    [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[8,58],[5,61],[15,69],[28,71],[44,68],[68,72],[105,75],[140,72],[172,66],[164,60],[156,51],[141,53],[134,43],[129,35],[126,38],[121,40],[118,38],[122,31],[114,22],[108,21],[109,12],[103,2],[100,14],[96,16],[90,22],[80,12],[77,8],[72,20],[66,24],[58,25],[56,26],[52,25],[51,26],[50,29],[48,24],[59,22],[53,16],[44,13],[39,21],[34,29],[36,36],[26,37],[22,37],[18,40],[13,45],[7,44],[3,43],[-5,36]],
    // Africa
    [[-17,15],[-13,28],[-6,36],[3,37],[10,37],[12,33],[32,31],[43,12],[51,12],[41,-2],[40,-12],[34,-25],[28,-33],[18,-34],[14,-22],[12,-12],[9,4],[2,6],[-8,4],[-15,11]],
    // Madagascar
    [[44,-25],[47,-25],[50,-14],[47,-12]],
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

  // Deterministic anti-overlap nudge for brief dots so none sit buried under a pin or another dot
  const pinPts = mappedPins.map((p) => {
    const [x, y] = project(p.coords![0], p.coords![1]);
    return { x, y, r: p.tier === 'hero' ? 6.6 : 5.4 };
  });
  const placedDots: { s: Story; x: number; y: number }[] = [];
  for (const s of mappedDots) {
    let [x, y] = project(s.coords![0], s.coords![1]);
    for (let step = 0; step < 12; step++) {
      let collided = false;
      for (const pp of pinPts) {
        const dx = x - pp.x;
        const dy = y - pp.y;
        const dist = Math.hypot(dx, dy);
        if (dist < pp.r + 3.2) {
          const ang = dist > 0.1 ? Math.atan2(dy, dx) : (s.id % 8) * (Math.PI / 4);
          x = Math.max(4, Math.min(310, x + Math.cos(ang) * 4.5));
          y = Math.max(4, Math.min(210, y + Math.sin(ang) * 4.5));
          collided = true;
        }
      }
      for (const od of placedDots) {
        const dx = x - od.x;
        const dy = y - od.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 5.5) {
          const ang = dist > 0.1 ? Math.atan2(dy, dx) : (s.id % 6) * (Math.PI / 3);
          x = Math.max(4, Math.min(310, x + Math.cos(ang) * 3.5));
          y = Math.max(4, Math.min(210, y + Math.sin(ang) * 3.5));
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
      return `<circle cx="${x}" cy="${y}" r="2.6" fill="${color}" stroke="#FAF5EA" stroke-width="0.6" opacity="0.92"/>`;
    })
    .join('\n');

  const pinsSvg = mappedPins
    .map((s) => {
      const [x, y] = project(s.coords![0], s.coords![1]);
      const color = REGION_META[s.region].color;
      const r = s.tier === 'hero' ? 6.6 : 5.4;
      const fs = s.tier === 'hero' ? 7.2 : 6.0;
      return `<g>
        <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#FAF5EA" stroke-width="1"/>
        <text x="${x}" y="${(y + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="${fs}" font-weight="700" fill="#FAF5EA">${s.id}</text>
      </g>`;
    })
    .join('\n');

  return `<svg viewBox="0 0 314 214" width="314" height="214" xmlns="http://www.w3.org/2000/svg" style="display:block;border:0.75px solid #C8BEA8;background:#E5EFF5;">
    <!-- Subtle graticule -->
    <line x1="0" y1="107" x2="314" y2="107" stroke="#CFE0EA" stroke-width="0.6" stroke-dasharray="2 2"/>
    <line x1="157" y1="0" x2="157" y2="214" stroke="#CFE0EA" stroke-width="0.6" stroke-dasharray="2 2"/>
    ${landPolys.map((p) => `<path d="${polyPath(p)}" fill="#DDD2BC" stroke="#C5B89E" stroke-width="0.6"/>`).join('\n')}
    ${dotsSvg}
    ${pinsSvg}
  </svg>`;
}

function renderHtml(data: BroadsheetData): string {
  const { regionCounts, fieldCounts, heroes, mediums, briefs, mappedPins, mappedDots, globalStories } =
    assertInvariants(data);

  // Proportional region bar widths with min-width protection (sum = 988px content width)
  const regionBarHtml = REGION_ORDER.map((r) => {
    const count = regionCounts[r];
    const color = REGION_META[r].color;
    return `<div style="flex:${count} 0 60px;background:${color};color:#FAF5EA;font-size:7.6px;font-weight:700;padding:2.5px 4px;white-space:nowrap;overflow:hidden;text-align:center;border-right:1px solid #FAF5EA;">${r} ${count}</div>`;
  }).join('');

  const fieldStripHtml = fieldCounts
    .map(([name, c]) => `<span style="white-space:nowrap;"><b style="color:#111;">${esc(name)}</b> ${c}</span>`)
    .join('<span style="color:#B8AE9A;"> · </span>');

  const kpisHtml = data.kpis
    .map((k, idx) => {
      const color = REGION_META[k.region].color;
      const border = idx > 0 ? 'border-left:0.75px solid #D5CBB8;' : '';
      return `<div style="flex:1;padding:2px 9px;${border}">
        <div style="font-family:Georgia,serif;font-size:21px;font-weight:700;line-height:1.05;color:${color};">${esc(k.value)}</div>
        <div style="font-size:7.35px;line-height:1.22;color:#2E3440;margin-top:2px;">${esc(k.label)}</div>
      </div>`;
    })
    .join('');

  const timelineHtml = data.timeline
    .map(
      (t) =>
        `<span style="white-space:nowrap;"><b style="color:#FACC15;">${esc(t.time)}</b> <span style="color:#E5E7EB;">${esc(t.event)}</span></span>`
    )
    .join('<span style="color:#4B5563;"> · </span>');

  const heroesHtml = heroes
    .map((h, idx) => {
      const color = REGION_META[h.region].color;
      const border = idx > 0 ? 'border-left:0.75px solid #DCD2BE;padding-left:10px;' : 'padding-right:2px;';
      return `<div style="flex:1;${border}min-width:0;">
        <div style="outline:0.7px solid #C8BEA8;outline-offset:-0.7px;height:104px;overflow:hidden;">
          ${renderHeroScene(h.id)}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:4px;">
          <span style="font-size:7.1px;font-weight:700;letter-spacing:0.3px;color:${color};white-space:nowrap;overflow:hidden;">${esc(h.location ?? h.dateline)} · ${esc(h.field.toUpperCase())}</span>
          <span style="font-size:6.6px;font-weight:700;padding:0.5px 4px;border:0.75px solid ${color};color:${color};border-radius:2px;white-space:nowrap;">${h.epistemic}</span>
        </div>
        <div style="font-family:Georgia,serif;font-size:14.2px;font-weight:700;line-height:1.12;color:#111;margin-top:2px;">${esc(h.headline ?? '')}</div>
        <div style="font-size:8.1px;line-height:1.24;color:#262626;margin-top:2.5px;">${esc(h.summary)}</div>
        <div style="font-size:7.4px;line-height:1.2;color:#1F2937;margin-top:2.5px;"><b style="color:#991B1B;">WHY IT MATTERS:</b> ${esc(h.why ?? '')}</div>
      </div>`;
    })
    .join('');

  const renderMediumRow = (row: Story[], rowIdx: number) =>
    `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;${rowIdx === 1 ? 'border-top:0.7px solid #E2D9C7;padding-top:5px;margin-top:5px;' : ''}">
      ${row
        .map((m, idx) => {
          const color = REGION_META[m.region].color;
          const border = idx > 0 ? 'border-left:0.7px solid #DCD2BE;padding-left:7px;' : '';
          return `<div style="${border}min-width:0;">
            <div style="outline:0.7px solid #C8BEA8;outline-offset:-0.7px;height:60px;overflow:hidden;">
              ${renderMediumScene(m.id)}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2.5px;gap:2px;">
              <span style="font-size:6.4px;font-weight:700;color:${color};white-space:nowrap;overflow:hidden;">${esc(m.dateline)} · ${esc(m.field.toUpperCase())}</span>
              <span style="font-size:5.9px;font-weight:700;padding:0 3px;border:0.7px solid ${color};color:${color};border-radius:2px;white-space:nowrap;">${m.epistemic}</span>
            </div>
            <div style="font-family:Georgia,serif;font-size:10.3px;font-weight:700;line-height:1.12;color:#111;margin-top:1.5px;">${esc(m.headline ?? '')}</div>
            <div style="font-size:7.35px;line-height:1.2;color:#2D2D2D;margin-top:1.5px;">${esc(m.summary)}</div>
          </div>`;
        })
        .join('')}
    </div>`;

  const renderBriefLine = (b: Story) => {
    const color = REGION_META[b.region].color;
    const tag =
      b.epistemic === 'CLAIM'
        ? `<span style="font-size:5.5px;font-weight:700;padding:0 2.5px;background:#FEE2E2;color:#991B1B;border:0.6px solid #B91C1C;border-radius:2px;margin-left:3px;">CLAIM</span>`
        : b.epistemic === 'REPORTED'
          ? `<span style="font-size:5.5px;font-weight:700;padding:0 2.5px;background:#FEF3C7;color:#92400E;border:0.6px solid #B45309;border-radius:2px;margin-left:3px;">REPORTED</span>`
          : '';
    return `<div style="display:flex;align-items:flex-start;gap:3.5px;font-size:7.0px;line-height:1.15;color:#1E242B;">
      <span style="flex:0 0 11px;height:11px;border-radius:50%;background:${color};color:#FAF5EA;font-size:6.0px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:0.5px;">${b.id}</span>
      <span style="flex:1;min-width:0;"><b>${esc(b.dateline)}:</b> ${esc(b.summary)}${tag}</span>
    </div>`;
  };

  const leftBriefs = briefs.slice(0, 18).map(renderBriefLine).join('');
  const rightBriefs = briefs.slice(18, 36).map(renderBriefLine).join('');

  const globalChipsHtml = globalStories
    .map((g) => `<span style="font-size:6.8px;background:#E8E1D1;border:0.6px solid #C8BEA8;padding:1px 5px;border-radius:2px;color:#1E293B;font-weight:700;white-space:nowrap;">#${g.id} ${esc(g.dateline)}</span>`)
    .join('');

  const legendHtml = REGION_ORDER.map(
    (r) => `<div style="display:flex;align-items:center;gap:3px;font-size:6.9px;color:#1F2937;">
      <span style="width:7px;height:7px;border-radius:50%;background:${REGION_META[r].color};display:inline-block;flex-shrink:0;"></span>
      <span><b>${r}</b> ${esc(REGION_META[r].name)} (${regionCounts[r]})</span>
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
<div style="width:1024px;height:1024px;padding:0 16px 6px 16px;display:flex;flex-direction:column;justify-content:space-between;">
  <!-- 1. Top Dark Ribbon -->
  <div style="margin:0 -16px;background:#14181F;color:#FAF5EA;padding:4px 16px;display:flex;justify-content:space-between;align-items:center;font-size:7.6px;font-weight:700;letter-spacing:0.6px;">
    <span>THE WORLD IN ONE DAY</span>
    <span>49 VERIFIED STORIES · 9 REGIONS · 18 FIELDS · ALL FIRST REPORTED ON SATURDAY 28 NOVEMBER 2026</span>
  </div>

  <!-- 2. Masthead -->
  <div style="text-align:center;border-bottom:1.5px solid #111111;padding:3px 0 4px 0;">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:56px;font-weight:700;line-height:0.96;letter-spacing:-0.8px;color:#111111;">${esc(data.dateLabel)}</div>
    <div style="font-family:Georgia,serif;font-style:italic;font-size:10.8px;color:#991B1B;margin-top:2px;font-weight:700;">${esc(data.deck)}</div>
  </div>

  <!-- 3. 9-Region Bar + 18-Field Strip -->
  <div>
    <div style="display:flex;width:100%;border-radius:1px;overflow:hidden;">${regionBarHtml}</div>
    <div style="font-size:7.35px;color:#374151;text-align:center;padding:2.5px 0;border-bottom:0.75px solid #D5CBB8;">
      <b style="color:#111;letter-spacing:0.3px;">18 BEATS:</b> ${fieldStripHtml}
    </div>
  </div>

  <!-- 4. 5 Giant Open Key Numbers -->
  <div style="display:flex;align-items:stretch;padding:2px 0;">
    ${kpisHtml}
  </div>

  <!-- 5. Dark UTC Timeline -->
  <div style="background:#1B2330;color:#FAF5EA;padding:3.5px 8px;font-size:7.2px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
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

  <!-- 8. Bottom Split: Map + 36 Digest Briefs -->
  <div style="display:flex;gap:10px;align-items:stretch;">
    <!-- Left Map Column (314px) -->
    <div style="width:314px;flex-shrink:0;display:flex;flex-direction:column;justify-content:flex-start;">
      <div>
        ${renderWorldMap(mappedPins, mappedDots)}
        <div style="display:flex;justify-content:space-between;font-size:6.8px;font-weight:700;color:#334155;margin-top:2px;border-bottom:0.6px solid #D5CBB8;padding-bottom:2px;">
          <span>${mappedPins.length} PINS (#1–#13) · ${mappedDots.length} BRIEF DOTS · ${globalStories.length} GLOBAL</span>
          <span>49 STORIES</span>
        </div>
      </div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
        ${globalChipsHtml}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:2px 6px;margin-top:4px;">
        ${legendHtml}
      </div>
    </div>

    <!-- Right 36 Single-Story Digest Briefs (18 + 18) -->
    <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;border-left:0.75px solid #D5CBB8;padding-left:9px;min-width:0;">
      <div style="display:flex;flex-direction:column;justify-content:space-between;gap:1px;">${leftBriefs}</div>
      <div style="display:flex;flex-direction:column;justify-content:space-between;gap:1px;">${rightBriefs}</div>
    </div>
  </div>

  <!-- 9. Crimson DATE CHECK Audit Box -->
  <div style="background:#FFF5F5;border:1.5px solid #B91C1C;padding:2.5px 7px;font-size:7.0px;line-height:1.18;color:#7F1D1D;">
    <div><b style="color:#991B1B;letter-spacing:0.3px;">DATE CHECK · ZERO DAY-BEFORE / DAY-AFTER BLEED:</b> ${esc(data.dateCheck.prevDay)}</div>
    <div>${esc(data.dateCheck.nextDay)}</div>
  </div>

  <!-- 10. Editorial Footer -->
  <div style="display:flex;justify-content:space-between;align-items:center;font-size:6.5px;color:#4B5563;border-top:0.7px solid #C8BEA8;padding-top:2px;">
    <span><b>OFFICIAL</b> authority act · <b>CONFIRMED</b> 2+ wires · <b>REPORTED</b> press/leak · <b>CLAIM</b> unverified single-side account</span>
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
