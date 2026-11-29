import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderHeroScene, renderMediumScene } from './scenes.ts';

type RegionCode = 'EA' | 'SA' | 'SE' | 'EU' | 'ME' | 'AF' | 'NA' | 'LA' | 'OC' | 'SP';

interface Story {
  id: number;
  tier: 'hero' | 'medium' | 'brief';
  region: RegionCode;
  field: string;
  epistemic: 'OFFICIAL' | 'CONFIRMED' | 'REPORTED' | 'CLAIM';
  callout?: string;
  utc?: string;
  location?: string;
  dateline: string;
  coords: [number, number] | null;
  headline?: string;
  leadStat?: string;
  summary: string;
  source?: string;
  why?: string;
}

interface BroadsheetData {
  dateLabel: string;
  deck: string;
  kpis: { value: string; region: RegionCode; label: string }[];
  timeline: { time: string; event: string }[];
  dateCheck: { prevDay: string; nextDay: string };
  stories: Story[];
}

const REGION_META: Record<RegionCode, { name: string; color: string }> = {
  EA: { name: 'E. Asia', color: '#B45309' },
  SA: { name: 'S. Asia', color: '#D9531E' },
  SE: { name: 'SE Asia', color: '#0F766E' },
  EU: { name: 'Europe', color: '#1E3A5F' },
  ME: { name: 'Mid East', color: '#B22222' },
  AF: { name: 'Africa', color: '#1F6B48' },
  NA: { name: 'N. America', color: '#2563EB' },
  LA: { name: 'LatAm', color: '#7E22CE' },
  OC: { name: 'Oceania', color: '#0369A1' },
  SP: { name: 'Space', color: '#334155' },
};

const EPISTEMIC_STYLE: Record<Story['epistemic'], { fg: string; bg: string }> = {
  OFFICIAL: { fg: '#FFFFFF', bg: '#1E3A5F' },
  CONFIRMED: { fg: '#FFFFFF', bg: '#1F6B48' },
  REPORTED: { fg: '#FFFFFF', bg: '#B86B14' },
  CLAIM: { fg: '#FFFFFF', bg: '#B22222' },
};

const REGION_ORDER: RegionCode[] = ['EU', 'ME', 'EA', 'SA', 'SE', 'LA', 'NA', 'AF', 'OC', 'SP'];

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

function formatBriefSummary(summary: string): string {
  const m = summary.match(/^(.*?)(\s*\([^)]+\))$/);
  if (!m) return esc(summary);
  return `${esc(m[1])}<span style="color:#64748B;font-size:8.2px;">${esc(m[2])}</span>`;
}

function project(lon: number, lat: number, w = 302, h = 140): [number, number] {
  const lonMin = -170;
  const lonMax = 185;
  const latMax = 76;
  const latMin = -62;
  const x = ((lon - lonMin) / (lonMax - lonMin)) * w;
  const y = ((latMax - lat) / (latMax - latMin)) * h;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function polyPath(coords: [number, number][], w = 302, h = 140): string {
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
  briefRegionCount: number;
  mappedPins: Story[];
  orbitStory: Story;
} {
  const stories = data.stories;
  const n = stories.length;
  if (n !== 35) {
    throw new Error(`Expected 35 stories, got ${n}`);
  }
  if (data.kpis.length !== 6) {
    throw new Error(`Expected 6 KPIs, got ${data.kpis.length}`);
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
  const heroes = stories.filter((s) => s.tier === 'hero');
  const mediums = stories.filter((s) => s.tier === 'medium');
  const briefs = stories.filter((s) => s.tier === 'brief');
  if (heroes.length !== 3 || mediums.length !== 8 || briefs.length !== 24) {
    throw new Error(`Tier counts invalid: hero=${heroes.length}, medium=${mediums.length}, brief=${briefs.length}`);
  }
  const briefRegionCount = new Set(briefs.map((b) => b.region)).size;

  for (const p of [...heroes, ...mediums]) {
    if (!p.callout || p.callout.trim().length === 0) {
      throw new Error(`Pictured card #${p.id} missing callout`);
    }
  }

  const mappedPins = [...heroes, ...mediums].filter((s) => s.coords !== null);
  const orbitStories = [...heroes, ...mediums].filter((s) => s.coords === null);
  if (mappedPins.length !== 10 || orbitStories.length !== 1) {
    throw new Error(`Expected 10 Earth pins + 1 orbit pin, got ${mappedPins.length} + ${orbitStories.length}`);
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

  const forbiddenTerms = [
    'Nizhyn',
    'Black Friday',
    'OPEC',
    'EU budget',
    'WLFI',
    'United Fidelity',
    'Pacific Archer',
    'MSF',
    'Bondi',
    'measles',
    'Kenya cult',
    'Japan H1 births',
  ];
  const contentBlob = [
    data.deck,
    ...data.kpis.map((k) => `${k.value} ${k.label}`),
    ...data.timeline.map((t) => t.event),
    ...stories.map((s) => `${s.dateline} ${s.headline ?? ''} ${s.summary} ${s.why ?? ''}`),
  ]
    .join(' ')
    .toLowerCase();
  for (const term of forbiddenTerms) {
    if (contentBlob.includes(term.toLowerCase())) {
      throw new Error(`DATE CHECK term leaked into broadsheet content: ${term}`);
    }
  }

  return { regionCounts, fieldCounts, heroes, mediums, briefs, briefRegionCount, mappedPins, orbitStory: orbitStories[0] };
}

function renderWorldMap(mappedPins: Story[], orbitStory: Story): string {
  const W = 302;
  const H = 140;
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

  const pinsSvg = mappedPins
    .map((s) => {
      const [x, y] = project(s.coords![0], s.coords![1], W, H);
      const isHero = s.tier === 'hero';
      const fill = isHero ? '#B22222' : '#1E3A5F';
      const r = isHero ? 7.2 : 6.1;
      const fs = isHero ? 7.8 : 6.6;
      return `<g>
        <circle cx="${(x + 0.6).toFixed(1)}" cy="${(y + 0.8).toFixed(1)}" r="${r}" fill="#0F172A" opacity="0.28"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#FFFFFF" stroke-width="1.35"/>
        <text x="${x}" y="${(y + fs * 0.35).toFixed(1)}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="${fs}" font-weight="700" fill="#FFFFFF">${s.id}</text>
      </g>`;
    })
    .join('\n');

  const ox = 34;
  const oy = 92;
  const orbitSvg = `<g>
    <ellipse cx="${ox}" cy="${oy}" rx="16" ry="5.8" transform="rotate(-18 ${ox} ${oy})" fill="none" stroke="#1E3A5F" stroke-width="0.85" stroke-dasharray="2.5 1.8" opacity="0.72"/>
    <circle cx="${ox + 0.6}" cy="${oy + 0.8}" r="6.1" fill="#0F172A" opacity="0.25"/>
    <circle cx="${ox}" cy="${oy}" r="6.1" fill="#1E3A5F" stroke="#FFFFFF" stroke-width="1.3"/>
    <text x="${ox}" y="${oy + 2.2}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="6.4" font-weight="700" fill="#FFFFFF">${orbitStory.id}</text>
    <text x="${ox}" y="${oy + 13.5}" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="5.9" font-weight="700" fill="#1E3A5F">ORBIT</text>
  </g>`;

  const eqY = Number((((76 - 0) / (76 - -62)) * H).toFixed(1));
  const pmX = Number((((0 - -170) / (185 - -170)) * W).toFixed(1));

  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;border:0.8px solid #C8BEA8;">
    <defs>
      <linearGradient id="oceanGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#D5E6F3"/>
        <stop offset="100%" stop-color="#E7F1F8"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#oceanGrad)"/>
    <line x1="0" y1="${eqY}" x2="${W}" y2="${eqY}" stroke="#B0C9DE" stroke-width="0.6"/>
    <line x1="${pmX}" y1="0" x2="${pmX}" y2="${H}" stroke="#B0C9DE" stroke-width="0.55" stroke-dasharray="2 2"/>
    ${landPolys.map((p) => `<path d="${polyPath(p, W, H)}" fill="#D6C9AE" stroke="#8C806C" stroke-width="0.55"/>`).join('\n')}
    ${waterOverlays.map((p) => `<path d="${polyPath(p, W, H)}" fill="#DCEBF6" stroke="#9C907A" stroke-width="0.45"/>`).join('\n')}
    ${pinsSvg}
    ${orbitSvg}
  </svg>`;
}

function renderHtml(data: BroadsheetData): string {
  const { fieldCounts, heroes, mediums, briefs, briefRegionCount, mappedPins, orbitStory } = assertInvariants(data);

  const kpisHtml = data.kpis
    .map((k, idx) => {
      const valColor = idx % 2 === 0 ? '#B22222' : '#14181F';
      const border = idx > 0 ? 'border-left:1px solid #DCD4C4;' : '';
      return `<div style="flex:1;display:flex;flex-direction:column;align-items:flex-start;padding:3.5px 8px;${border}min-width:0;">
        <div style="font-family:Georgia,serif;font-size:21.5px;font-weight:700;line-height:1;letter-spacing:-0.6px;color:${valColor};white-space:nowrap;">${esc(k.value)}</div>
        <div class="nowrap-check" style="font-size:8.6px;line-height:1.15;color:#1F2937;font-weight:600;margin-top:2px;white-space:nowrap;overflow:hidden;max-width:100%;">${esc(k.label)}</div>
      </div>`;
    })
    .join('');

  const timelineHtml = data.timeline
    .map(
      (t) =>
        `<span style="white-space:nowrap;"><b style="color:#B22222;">${esc(t.time)}</b> <span style="color:#1E242B;font-weight:600;">${esc(t.event)}</span></span>`
    )
    .join('<span style="color:#9C927E;"> · </span>');

  const heroesHtml = heroes
    .map((h) => {
      const regionColor = REGION_META[h.region].color;
      const ep = EPISTEMIC_STYLE[h.epistemic];
      const utcHtml = h.utc ? `<span style="color:#57534E;font-weight:600;"> · ${esc(h.utc)}</span>` : '';
      const srcHtml = h.source ? ` <span style="color:#64748B;white-space:nowrap;">(${esc(h.source)}).</span>` : '.';
      return `<div style="flex:1;min-width:0;background:#FFFFFF;border:1px solid #D4CEC2;border-radius:2px;display:flex;flex-direction:column;overflow:hidden;">
        <div style="height:102px;overflow:hidden;">
          ${renderHeroScene(h)}
        </div>
        <div style="padding:4.5px 7px 5px 7px;display:flex;flex-direction:column;flex:1;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <span class="nowrap-check" style="font-size:7.6px;font-weight:700;letter-spacing:0.2px;color:${regionColor};white-space:nowrap;overflow:hidden;">${esc(h.location ?? h.dateline)} · ${esc(h.field.toUpperCase())}${utcHtml}</span>
            <span style="font-size:6.8px;font-weight:700;padding:1px 5px;background:${ep.bg};color:${ep.fg};border-radius:2px;white-space:nowrap;flex-shrink:0;">${h.epistemic}</span>
          </div>
          <div style="font-family:Georgia,serif;font-size:18.6px;font-weight:700;line-height:1.05;letter-spacing:-0.3px;color:#0B0F14;margin-top:2px;">${esc(h.headline ?? '')}</div>
          <div style="font-size:9.6px;line-height:1.19;color:#181C22;margin-top:2.5px;">${esc(h.summary)}${srcHtml}</div>
          <div class="nowrap-check" style="font-size:8.25px;line-height:1.14;color:#1F2937;margin-top:auto;padding-top:2.5px;border-top:0.5px solid #E6DEC8;white-space:nowrap;overflow:hidden;"><b style="color:#B22222;">WHY IT MATTERS:</b> ${esc(h.why ?? '')}</div>
        </div>
      </div>`;
    })
    .join('');

  const renderMediumRow = (row: Story[], rowIdx: number) =>
    `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;${rowIdx === 1 ? 'margin-top:5.5px;' : ''}">
      ${row
        .map((m) => {
          const regionColor = REGION_META[m.region].color;
          const ep = EPISTEMIC_STYLE[m.epistemic];
          const utcHtml = m.utc ? `<span style="color:#57534E;font-weight:600;"> · ${esc(m.utc)}</span>` : '';
          const leadHtml = m.leadStat ? `<b style="color:#B22222;">${esc(m.leadStat)}</b> ` : '';
          const srcHtml = m.source ? ` <span style="color:#64748B;white-space:nowrap;">(${esc(m.source)}).</span>` : '.';
          return `<div style="min-width:0;background:#FFFFFF;border:1px solid #D4CEC2;border-radius:2px;overflow:hidden;display:flex;flex-direction:column;">
            <div style="height:60px;overflow:hidden;">
              ${renderMediumScene(m)}
            </div>
            <div style="padding:3.5px 6px 4.5px 6px;display:flex;flex-direction:column;flex:1;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:3px;">
                <span class="nowrap-check" style="font-size:7.0px;font-weight:700;color:${regionColor};white-space:nowrap;overflow:hidden;">${esc(m.dateline)} · ${esc(m.field.toUpperCase())}${utcHtml}</span>
                <span style="font-size:6.4px;font-weight:700;padding:0.5px 4px;background:${ep.bg};color:${ep.fg};border-radius:2px;white-space:nowrap;flex-shrink:0;">${m.epistemic}</span>
              </div>
              <div style="font-family:Georgia,serif;font-size:13.3px;font-weight:700;line-height:1.06;letter-spacing:-0.18px;color:#0B0F14;margin-top:2px;">${esc(m.headline ?? '')}</div>
              <div style="font-size:9.05px;line-height:1.16;color:#181C22;margin-top:2px;">${leadHtml}${esc(m.summary)}${srcHtml}</div>
            </div>
          </div>`;
        })
        .join('')}
    </div>`;

  const renderBriefLine = (b: Story, idx: number, total: number) => {
    const tag =
      b.epistemic === 'CLAIM'
        ? `<span style="margin-left:auto;flex-shrink:0;font-size:6.2px;font-weight:700;padding:0.5px 4px;background:#B22222;color:#FFFFFF;border-radius:2px;">CLAIM</span>`
        : b.epistemic === 'REPORTED'
          ? `<span style="margin-left:auto;flex-shrink:0;font-size:6.2px;font-weight:700;padding:0.5px 4px;background:#B86B14;color:#FFFFFF;border-radius:2px;">REPORTED</span>`
          : '';
    const rowRule = idx < total - 1 ? 'border-bottom:0.45px dotted #E3DAC4;padding-bottom:1.6px;' : '';
    return `<div style="display:flex;align-items:center;gap:4.5px;font-size:8.95px;line-height:1.14;color:#0F141A;white-space:nowrap;overflow:hidden;${rowRule}">
      <span style="flex:0 0 13.2px;height:13.2px;border-radius:50%;background:#1E3A5F;color:#FFFFFF;font-size:6.8px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">${b.id}</span>
      <span class="nowrap-check" style="overflow:hidden;text-overflow:clip;min-width:0;flex:1;"><b style="color:#0B0F14;">${esc(b.dateline)}</b> ${formatBriefSummary(b.summary)}</span>${tag}
    </div>`;
  };

  const leftSlice = briefs.slice(0, 12);
  const rightSlice = briefs.slice(12, 24);
  const leftBriefs = leftSlice.map((b, i) => renderBriefLine(b, i, leftSlice.length)).join('');
  const rightBriefs = rightSlice.map((b, i) => renderBriefLine(b, i, rightSlice.length)).join('');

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
    background: #F2EDE4;
    color: #111111;
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
</style>
</head>
<body>
<div id="page" style="width:1024px;height:1024px;padding:0 14px 4px 14px;display:flex;flex-direction:column;justify-content:space-between;">
  <!-- 1. Top Dark Kicker Bar -->
  <div style="margin:0 -14px;background:#14181F;color:#FAF5EA;padding:3px 14px;display:flex;justify-content:space-between;align-items:center;font-size:8.1px;font-weight:700;letter-spacing:0.6px;">
    <span>THE WORLD IN ONE DAY</span>
    <span>35 DATED STORIES · 10 REGIONS · ${fieldCounts.length} FIELDS · ALL FROM SATURDAY 28 NOVEMBER 2026</span>
  </div>

  <!-- 2. Bold Masthead + Deck -->
  <div style="text-align:center;border-bottom:2.5px double #14181F;padding:1px 0 3px 0;">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:61px;font-weight:700;line-height:0.93;letter-spacing:-1.1px;color:#111111;">${esc(data.dateLabel)}</div>
    <div style="font-family:Georgia,serif;font-style:italic;font-size:11.6px;color:#991B1B;margin-top:2px;font-weight:700;">${esc(data.deck)}</div>
  </div>

  <!-- 3. Stacked 6-Column Editorial KPI Strip -->
  <div style="background:#FFFFFF;border:1px solid #D4CEC2;border-radius:2px;display:flex;align-items:stretch;">
    ${kpisHtml}
  </div>

  <!-- 4. Crisp UTC Timeline -->
  <div style="background:#E6DFD1;border:0.75px solid #CEC5B3;border-radius:2px;padding:2.8px 9px;font-size:8.4px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
    <span style="color:#14181F;font-weight:800;letter-spacing:0.4px;white-space:nowrap;">SATURDAY IN UTC</span>
    <div style="display:flex;flex-wrap:nowrap;justify-content:space-between;flex:1;overflow:hidden;gap:6px;">${timelineHtml}</div>
  </div>

  <!-- 5. 3 Pure-White Hero Leads -->
  <div style="display:flex;gap:8px;">
    ${heroesHtml}
  </div>

  <!-- 6. 8 Pure-White Wide Medium Cards (2 x 4) -->
  <div>
    ${renderMediumRow(mediums.slice(0, 4), 0)}
    ${renderMediumRow(mediums.slice(4, 8), 1)}
  </div>

  <!-- 7. De-Cluttered 11-Pin Map + Roomy HOW SURE Box beside Larger 9.0px Briefs -->
  <div style="display:flex;gap:8px;align-items:stretch;">
    <div style="width:302px;flex-shrink:0;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:2px;">
        <span style="font-size:8.3px;font-weight:700;letter-spacing:0.35px;color:#111111;">WHERE IT HAPPENED</span>
        <span style="font-size:7.1px;color:#57534E;font-weight:600;">Pins = cards 1–11 (10 Earth + 1 Orbit)</span>
      </div>
      ${renderWorldMap(mappedPins, orbitStory)}
      <div style="background:#FFFFFF;border:1px solid #D4CEC2;border-radius:2px;padding:4px 7px;margin-top:3px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2.5px;">
          <span style="font-size:7.8px;font-weight:800;letter-spacing:0.35px;color:#14181F;">HOW SURE</span>
          <span style="font-size:6.8px;color:#57534E;font-weight:600;">Red pins = Heroes 1–3 · Navy = 4–11</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 6px;font-size:7.55px;color:#1F2937;align-items:center;">
          <div style="display:flex;align-items:center;gap:4px;"><span style="background:#1E3A5F;color:#FFF;font-size:6.4px;font-weight:700;padding:1px 4.5px;border-radius:2px;">OFFICIAL</span><span>Authority act / tally</span></div>
          <div style="display:flex;align-items:center;gap:4px;"><span style="background:#1F6B48;color:#FFF;font-size:6.4px;font-weight:700;padding:1px 4.5px;border-radius:2px;">CONFIRMED</span><span>2+ independent wires</span></div>
          <div style="display:flex;align-items:center;gap:4px;"><span style="background:#B86B14;color:#FFF;font-size:6.4px;font-weight:700;padding:1px 4.5px;border-radius:2px;">REPORTED</span><span>One outlet / witnesses</span></div>
          <div style="display:flex;align-items:center;gap:4px;"><span style="background:#B22222;color:#FFF;font-size:6.4px;font-weight:700;padding:1px 4.5px;border-radius:2px;">CLAIM</span><span>One side, unverified</span></div>
        </div>
      </div>
    </div>

    <div style="flex:1;min-width:0;display:flex;flex-direction:column;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:2px;">
        <span style="font-size:8.3px;font-weight:700;letter-spacing:0.35px;color:#111111;">ALSO ON SATURDAY 28 NOVEMBER</span>
        <span style="font-size:7.0px;color:#57534E;font-weight:600;">Untagged briefs = official/confirmed · 12 + 12 across ${briefRegionCount} Earth regions</span>
      </div>
      <div style="flex:1;background:#FFFFFF;border:1px solid #D4CEC2;border-radius:2px;padding:4.5px 7px;display:grid;grid-template-columns:1fr 1fr;gap:9px;min-width:0;">
        <div style="display:flex;flex-direction:column;justify-content:space-between;">${leftBriefs}</div>
        <div style="display:flex;flex-direction:column;justify-content:space-between;">${rightBriefs}</div>
      </div>
    </div>
  </div>

  <!-- 8. Bold Stacked DATE CHECK Banner + Editorial Footer -->
  <div>
    <div style="background:#FFF8F8;border:1.3px solid #B22222;border-radius:2px;padding:2.5px 6px;display:flex;align-items:center;gap:7px;font-size:7.65px;line-height:1.17;color:#7F1D1D;">
      <span style="background:#B22222;color:#FFFFFF;font-size:6.7px;font-weight:800;padding:2px 6px;border-radius:2px;white-space:nowrap;flex-shrink:0;text-align:center;line-height:1.1;letter-spacing:0.35px;">DATE<br/>CHECK</span>
      <div style="min-width:0;">
        <div>${esc(data.dateCheck.prevDay)}</div>
        <div>${esc(data.dateCheck.nextDay)}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;font-size:6.95px;color:#4B5563;padding-top:2px;">
      <span>All 11 scenes drawn in original vector code, not photographed · Every item dated Sat 28 Nov 2026 (UTC)</span>
      <span>Sources include Reuters, AP, AFP, Guardian, CNA, Times of Israel, WaPo, Al Jazeera, USGS, ITLOS, CONMEBOL, CMSA &amp; others</span>
    </div>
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
