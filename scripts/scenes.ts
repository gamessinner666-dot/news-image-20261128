export interface SceneInput {
  id: number;
  callout?: string;
}

function escText(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function heroOverlay(id: number, callout: string): string {
  const txt = escText(callout.toUpperCase());
  const w = Math.max(76, Math.round(txt.length * 5.6 + 14));
  const x = 318 - w;
  return `
    <rect x="0.4" y="0.4" width="323.2" height="131.2" fill="none" stroke="#172230" stroke-width="0.75"/>
    <rect x="1.4" y="1.4" width="321.2" height="129.2" fill="none" stroke="#FAF5EA" stroke-width="0.45" opacity="0.5"/>
    <circle cx="16.6" cy="16.8" r="10.2" fill="#0E1624" opacity="0.34"/>
    <circle cx="16" cy="16" r="10" fill="#B22222" stroke="#FAF5EA" stroke-width="1.5"/>
    <text x="16" y="19.9" text-anchor="middle" font-family="Georgia,serif" font-size="11.2" font-weight="700" fill="#FAF5EA">${id}</text>
    <rect x="${x + 0.6}" y="6.8" width="${w}" height="16.5" rx="2" fill="#0E1624" opacity="0.28"/>
    <rect x="${x}" y="6" width="${w}" height="16.5" rx="2" fill="#14181F" stroke="#FAF5EA" stroke-width="0.6" opacity="0.96"/>
    <text x="${x + w / 2}" y="17.1" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="8.2" font-weight="700" letter-spacing="0.4" fill="#FAF5EA">${txt}</text>`;
}

function mediumOverlay(id: number, callout: string): string {
  const txt = escText(callout.toUpperCase());
  const w = Math.max(58, Math.round(txt.length * 4.7 + 12));
  const x = 233 - w;
  return `
    <rect x="0.4" y="0.4" width="237.2" height="81.2" fill="none" stroke="#172230" stroke-width="0.75"/>
    <circle cx="13.5" cy="13.6" r="8.6" fill="#0E1624" opacity="0.34"/>
    <circle cx="13" cy="13" r="8.4" fill="#1E3A5F" stroke="#FAF5EA" stroke-width="1.35"/>
    <text x="13" y="16.2" text-anchor="middle" font-family="Georgia,serif" font-size="9.4" font-weight="700" fill="#FAF5EA">${id}</text>
    <rect x="${x + 0.5}" y="5.1" width="${w}" height="13.6" rx="2" fill="#0E1624" opacity="0.28"/>
    <rect x="${x}" y="4.5" width="${w}" height="13.6" rx="2" fill="#14181F" stroke="#FAF5EA" stroke-width="0.55" opacity="0.96"/>
    <text x="${x + w / 2}" y="13.8" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="6.9" font-weight="700" letter-spacing="0.35" fill="#FAF5EA">${txt}</text>`;
}

export function renderHeroScene(s: SceneInput): string {
  const callout = s.callout ?? '';
  if (s.id === 1) {
    // HERO 1: Taiwan Local Elections (Daylight Pacific sky, lifted Taiwan map, Taipei 101, Polling Booth, Ballot Box, 22-seat + 53.7%/45.7% Plinth)
    const tiers = [
      { y: 81, h: 12, wb: 20, wt: 24 },
      { y: 71, h: 10, wb: 19, wt: 23 },
      { y: 61, h: 10, wb: 18, wt: 22 },
      { y: 51, h: 10, wb: 17, wt: 21 },
      { y: 41, h: 10, wb: 16, wt: 20 },
      { y: 31, h: 10, wb: 15, wt: 19 },
      { y: 22, h: 9, wb: 14, wt: 17.5 },
      { y: 14, h: 8, wb: 13, wt: 16 },
    ];
    const cx = 63;
    const t101Svg = tiers
      .map((t) => {
        const y0 = t.y + t.h;
        const xbl = cx - t.wb / 2;
        const xbr = cx + t.wb / 2;
        const xtl = cx - t.wt / 2;
        const xtr = cx + t.wt / 2;
        return `
          <polygon points="${xbl},${y0} ${cx},${y0} ${cx},${t.y} ${xtl},${t.y}" fill="#76A4A8" stroke="#172230" stroke-width="0.7"/>
          <polygon points="${cx},${y0} ${xbr},${y0} ${xtr},${t.y} ${cx},${t.y}" fill="#3D6770" stroke="#172230" stroke-width="0.7"/>
          <line x1="${xbl + 3}" y1="${y0}" x2="${xtl + 3.5}" y2="${t.y}" stroke="#253649" stroke-width="0.35" opacity="0.55"/>
          <line x1="${xbr - 3}" y1="${y0}" x2="${xtr - 3.5}" y2="${t.y}" stroke="#172230" stroke-width="0.35" opacity="0.55"/>
          <line x1="${xtl}" y1="${t.y + 1.2}" x2="${xtr}" y2="${t.y + 1.2}" stroke="#172230" stroke-width="0.75" opacity="0.5"/>
          <circle cx="${xtl + 1.5}" cy="${t.y + 2}" r="1.15" fill="#D6AE60" stroke="#172230" stroke-width="0.35"/>
          <circle cx="${xtr - 1.5}" cy="${t.y + 2}" r="1.15" fill="#D6AE60" stroke="#172230" stroke-width="0.35"/>`;
      })
      .join('');
    const segs = Array.from({ length: 22 }, (_, i) => {
      const fill = i < 11 ? '#3B77AD' : i === 11 ? '#D49B3E' : '#379468';
      return `<rect x="${173 + i * 6.2}" y="109.5" width="5.3" height="5.0" rx="0.5" fill="${fill}" stroke="#0F172A" stroke-width="0.35"/>`;
    }).join('');
    return `<svg viewBox="0 0 324 132" width="100%" height="132" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="s1_sky" x1="0" y1="0" x2="0.1" y2="1">
          <stop offset="0%" stop-color="#5D88AD"/>
          <stop offset="58%" stop-color="#A9C4D8"/>
          <stop offset="100%" stop-color="#F0DFC2"/>
        </linearGradient>
      </defs>
      <rect width="324" height="132" fill="url(#s1_sky)"/>
      <!-- Soft distant Taipei basin ridge -->
      <path d="M0,99 Q42,88 86,96 Q135,84 190,94 Q255,86 324,95 L324,132 L0,132 Z" fill="#4C6B84" opacity="0.58"/>
      <rect x="0" y="106" width="324" height="26" fill="#2A3B4C"/>
      <line x1="0" y1="106" x2="324" y2="106" stroke="#D5CBB8" stroke-width="0.55" opacity="0.7"/>
      <!-- Taipei 101 Spire + Podium + 8 Tiers -->
      <line x1="${cx}" y1="3" x2="${cx}" y2="14" stroke="#172230" stroke-width="1.2"/>
      <rect x="${cx - 4.5}" y="10" width="9" height="4" fill="#5B878B" stroke="#172230" stroke-width="0.65"/>
      <circle cx="${cx}" cy="3" r="1.2" fill="#DC2626"/>
      ${t101Svg}
      <polygon points="48,108 78,108 75,93 51,93" fill="#4B6E75" stroke="#172230" stroke-width="0.85"/>
      <rect x="44" y="105" width="38" height="4.5" fill="#2A3E4A" stroke="#172230" stroke-width="0.75"/>
      <!-- Wooden Polling Booth & Linen Curtain -->
      <polygon points="94,112 94,54 114,50 114,108" fill="#B87E43" stroke="#172230" stroke-width="0.95"/>
      <polygon points="114,50 144,50 144,108 114,108" fill="#7A4F26" stroke="#172230" stroke-width="0.95"/>
      <line x1="100" y1="53" x2="100" y2="110" stroke="#6E4420" stroke-width="0.4" opacity="0.65"/>
      <line x1="107" y1="52" x2="107" y2="109" stroke="#6E4420" stroke-width="0.4" opacity="0.65"/>
      <polygon points="94,81 114,77 144,77 132,82" fill="#D4A66A" stroke="#172230" stroke-width="0.75"/>
      <!-- Pleated linen privacy curtain -->
      <path d="M115,52 L143,52 L145,93 C139,95 133,92 128,94 C122,92 117,95 114,93 Z" fill="#EDE4D0" stroke="#172230" stroke-width="0.85"/>
      <path d="M121,52 Q123,72 121,93 M128,52 Q129,72 128,94 M136,52 Q137,72 136,93" stroke="#8C7E65" stroke-width="0.55" fill="none"/>
      <line x1="113" y1="51.5" x2="145" y2="51.5" stroke="#172230" stroke-width="1"/>
      <polygon points="94,112 146,112 168,123 114,123" fill="#131C28" opacity="0.45"/>
      <!-- Isometric Tamper-Sealed Ballot Box -->
      <rect x="115" y="81" width="32" height="31" fill="#DCE4EA" stroke="#172230" stroke-width="1.05"/>
      <polygon points="147,81 156,76 156,107 147,112" fill="#9BB0BF" stroke="#172230" stroke-width="0.95"/>
      <polygon points="115,81 124,76 156,76 147,81" fill="#EFF4F7" stroke="#172230" stroke-width="0.95"/>
      <rect x="122" y="77.5" width="21" height="2" rx="0.8" fill="#172230"/>
      <rect x="128" y="83" width="6" height="4.5" rx="0.6" fill="#D6AE60" stroke="#172230" stroke-width="0.55"/>
      <path d="M129.5,83 V81.2 A1.5,1.5 0 0,1 132.5,81.2 V83" fill="none" stroke="#172230" stroke-width="0.55"/>
      <rect x="119" y="92" width="24" height="14" rx="1" fill="#FAF5EA" stroke="#7A8D9C" stroke-width="0.5"/>
      <text x="131" y="101.5" text-anchor="middle" font-family="Georgia,serif" font-size="7.2" font-weight="700" fill="#172230">VOTE</text>
      <!-- Stamped Ballot entering slot -->
      <g transform="rotate(-7 134 70)">
        <rect x="124" y="56" width="18" height="22" fill="#FAF5EA" stroke="#172230" stroke-width="0.95"/>
        <line x1="127" y1="61" x2="139" y2="61" stroke="#64748B" stroke-width="0.5"/>
        <line x1="127" y1="66" x2="139" y2="66" stroke="#64748B" stroke-width="0.5"/>
        <line x1="127" y1="71" x2="139" y2="71" stroke="#64748B" stroke-width="0.5"/>
        <circle cx="131.5" cy="61" r="3" fill="none" stroke="#B83B2A" stroke-width="1.2"/>
        <path d="M129.8,61 L131.3,62.5 L133.5,59.3" fill="none" stroke="#B83B2A" stroke-width="1"/>
      </g>
      <!-- Cartographic Taiwan Island & County Boundaries (scaled & lifted clear of plinth) -->
      <g transform="translate(180,19.5) scale(0.84)">
        <ellipse cx="42" cy="43" rx="34" ry="41" fill="#172230" opacity="0.14"/>
        <circle cx="8" cy="49" r="1.9" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.65"/>
        <circle cx="6" cy="53" r="1.2" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.5"/>
        <circle cx="11" cy="52.5" r="1.0" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.5"/>
        <path d="M51,1 C64,5 70,17 65,33 C62,48 56,64 47,80 C43,83 39,77 33,67 C25,58 18,48 18,37 C20,22 33,7 51,1 Z" fill="none" stroke="#FAF5EA" stroke-width="0.65" stroke-dasharray="2 1.8" opacity="0.8"/>
        <path d="M50,4 C59,7 64,14 63,24 C56,28 49,29 42,27 C34,26 28,23 26,18 C32,10 40,5 50,4 Z" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.7"/>
        <path d="M42,27 C49,29 56,28 63,24 C61,40 56,54 50,64 C44,61 41,54 41,42 Z" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.7"/>
        <path d="M26,18 C31,22 36,25 42,27 L41,37 C32,37 25,35 21,31 C22,26 24,22 26,18 Z" fill="#C99034" stroke="#F6F1E5" stroke-width="0.7"/>
        <path d="M21,31 C28,35 35,37 41,37 C41,51 44,61 50,64 C47,73 44,79 42,80 C37,79 34,70 28,61 C22,52 19,43 21,31 Z" fill="#2D7A57" stroke="#F6F1E5" stroke-width="0.7"/>
        <path d="M50,4 C59,7 64,14 63,24 C61,40 56,54 50,64 C47,73 44,79 42,80 C37,79 34,70 28,61 C22,52 19,43 21,31 C22,22 34,8 50,4 Z" fill="none" stroke="#172230" stroke-width="1.05"/>
        <circle cx="48" cy="11" r="2.8" fill="#FAF5EA" stroke="#172230" stroke-width="0.8"/>
        <circle cx="30" cy="39" r="2.6" fill="#FACC15" stroke="#172230" stroke-width="0.8"/>
      </g>
      <!-- Leader hairlines + high-contrast daylight labels -->
      <line x1="223" y1="31" x2="255" y2="39" stroke="#172230" stroke-width="0.55"/>
      <line x1="207" y1="55" x2="255" y2="62" stroke="#172230" stroke-width="0.55"/>
      <text x="257" y="40" font-family="Segoe UI,Arial,sans-serif" font-size="8.0" font-weight="700" fill="#172230" stroke="#FAF5EA" stroke-width="2" paint-order="stroke">Taipei</text>
      <text x="257" y="49" font-family="Segoe UI,Arial,sans-serif" font-size="7.3" font-weight="700" fill="#1F4A78" stroke="#FAF5EA" stroke-width="1.8" paint-order="stroke">53.7% KMT</text>
      <text x="257" y="63.5" font-family="Segoe UI,Arial,sans-serif" font-size="8.0" font-weight="700" fill="#1E5C41" stroke="#FAF5EA" stroke-width="2" paint-order="stroke">Taichung</text>
      <text x="257" y="72.5" font-family="Segoe UI,Arial,sans-serif" font-size="7.3" font-weight="700" fill="#2B3B4A" stroke="#FAF5EA" stroke-width="1.8" paint-order="stroke">flipped DPP</text>
      <!-- Engraved 22-Seat Tally Bar + 53.7% / 45.7% Split Plinth -->
      <rect x="169" y="96.5" width="145" height="30" rx="2" fill="#172230" stroke="#FAF5EA" stroke-width="0.55"/>
      <text x="173" y="106" font-family="Segoe UI,Arial,sans-serif" font-size="7.2" font-weight="700" fill="#FAF5EA" letter-spacing="0.2">KMT 11 · IND. 1 · DPP 10 (OF 22)</text>
      ${segs}
      <!-- Taipei 53.7% vs 45.7% split vote bar (clearly labeled Taipei Mayor) -->
      <text x="173" y="122.1" font-family="Segoe UI,Arial,sans-serif" font-size="5.5" font-weight="700" fill="#CBD5E1">TAIPEI:</text>
      <rect x="196" y="116.5" width="63" height="6.8" rx="0.8" fill="#3B77AD"/>
      <rect x="260" y="116.5" width="50" height="6.8" rx="0.8" fill="#379468"/>
      <text x="198.5" y="122.0" font-family="Segoe UI,Arial,sans-serif" font-size="5.7" font-weight="700" fill="#FAF5EA">53.7% KMT</text>
      <text x="307.5" y="122.0" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="5.7" font-weight="700" fill="#FAF5EA">45.7% DPP</text>
      ${heroOverlay(1, callout)}
    </svg>`;
  }

  if (s.id === 2) {
    // HERO 2: Asadabad School Blast (Multi-lobed cumulus blast plume, Hindu Kush terraces, coursed school + plaster crack, ambulance w/ door seam & mirror, rubble)
    return `<svg viewBox="0 0 324 132" width="100%" height="132" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="s2_sky" x1="0" y1="0" x2="0.1" y2="1">
          <stop offset="0%" stop-color="#CFA577"/>
          <stop offset="55%" stop-color="#EBD1AD"/>
          <stop offset="100%" stop-color="#F5E6CE"/>
        </linearGradient>
        <radialGradient id="s2_glow" cx="50%" cy="65%" r="55%">
          <stop offset="0%" stop-color="#F5B756"/>
          <stop offset="50%" stop-color="#D9682C"/>
          <stop offset="100%" stop-color="#4A3E39" stop-opacity="0"/>
        </radialGradient>
        <pattern id="s2_hatch" width="3.5" height="3.5" patternTransform="rotate(-35)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="3.5" stroke="#172230" stroke-width="0.35" opacity="0.28"/>
        </pattern>
      </defs>
      <rect width="324" height="132" fill="url(#s2_sky)"/>
      <!-- 3-plane Hindu Kush terraced hills -->
      <polygon points="0,78 44,44 84,65 130,30 176,58 214,34 252,55 292,38 324,52 324,106 0,106" fill="#8C9BA6" stroke="#5E7180" stroke-width="0.6"/>
      <polygon points="44,44 84,65 56,82 22,80" fill="#6D7E8A" opacity="0.7"/>
      <polygon points="130,30 176,58 145,84 108,76" fill="#607280"/>
      <polygon points="130,30 176,58 145,84 108,76" fill="url(#s2_hatch)"/>
      <path d="M0,92 L62,72 L126,83 L188,68 L254,82 L324,74 L324,108 L0,108 Z" fill="#8F7A5E" stroke="#172230" stroke-width="0.55"/>
      <path d="M12,89 Q50,83 90,88 M22,94 Q62,89 102,94 M160,82 Q202,77 240,83" fill="none" stroke="#6E5B42" stroke-width="0.5"/>
      <!-- Graded dirt road foreground -->
      <rect x="0" y="102" width="324" height="30" fill="#D4BE98"/>
      <line x1="0" y1="102" x2="324" y2="102" stroke="#172230" stroke-width="0.7"/>
      <path d="M38,132 Q115,114 195,109 M68,132 Q138,118 212,113" fill="none" stroke="#9C835D" stroke-width="0.8" opacity="0.6"/>
      <!-- Coursed Adobe/Masonry Kunar Schoolhouse -->
      <rect x="26" y="54" width="98" height="48" fill="#E6D3B1" stroke="#172230" stroke-width="1.15"/>
      <rect x="124" y="56" width="12" height="46" fill="#C7B28E" stroke="#172230" stroke-width="0.95"/>
      <path d="M26,64 H124 M26,74 H124 M26,84 H124 M26,93 H124 M52,54 V64 M86,54 V64 M64,64 V74 M102,64 V74" stroke="#B49B74" stroke-width="0.45"/>
      <!-- Jagged structural plaster crack near right blast-facing pier -->
      <polyline points="118,57 115.5,64 119.5,72 116.5,81 119,90" fill="none" stroke="#3D3228" stroke-width="0.75"/>
      <!-- Ribbed corrugated roof + exposed splintered timber rafters -->
      <polygon points="20,55 74,31 116,50 112,55" fill="#465868" stroke="#172230" stroke-width="1.1"/>
      <line x1="34" y1="53" x2="74" y2="35" stroke="#859BAD" stroke-width="0.5"/>
      <line x1="54" y1="53" x2="74" y2="35" stroke="#859BAD" stroke-width="0.5"/>
      <line x1="94" y1="53" x2="74" y2="35" stroke="#859BAD" stroke-width="0.5"/>
      <polygon points="104,55 113,44 132,51 124,56" fill="#5A4534" stroke="#172230" stroke-width="0.8"/>
      <line x1="108" y1="54" x2="117" y2="41" stroke="#7A4F26" stroke-width="1.4"/>
      <line x1="115" y1="55" x2="125" y2="44" stroke="#7A4F26" stroke-width="1.3"/>
      <line x1="121" y1="56" x2="132" y2="48" stroke="#7A4F26" stroke-width="1.1"/>
      <!-- 3 arched shaded veranda bays -->
      <path d="M36,102 L36,79 Q42,68 48,79 L48,102 Z" fill="#2A3644" stroke="#172230" stroke-width="0.75"/>
      <path d="M68,102 L68,78 Q74,67 80,78 L80,102 Z" fill="#2A3644" stroke="#172230" stroke-width="0.75"/>
      <path d="M100,102 L100,79 Q106,68 112,79 L112,102 Z" fill="#2A3644" stroke="#172230" stroke-width="0.75"/>
      <!-- Left intact 4-pane window vs Right shattered window -->
      <rect x="34" y="60" width="14" height="10" fill="#BBD1DF" stroke="#172230" stroke-width="0.8"/>
      <path d="M41,60 V70 M34,65 H48" stroke="#172230" stroke-width="0.55"/>
      <line x1="36" y1="68" x2="43" y2="61" stroke="#FAF5EA" stroke-width="0.6" opacity="0.8"/>
      <rect x="99" y="60" width="14" height="10" fill="#232B35" stroke="#172230" stroke-width="0.8"/>
      <polygon points="100,61 105,66 102,69" fill="#FAF5EA"/>
      <polygon points="107,61 112,64 109,68" fill="#FAF5EA"/>
      <path d="M111,57 C118,59 122,66 116,72" fill="none" stroke="#242B34" stroke-width="1.4" opacity="0.45"/>
      <!-- Multi-Lobed Scalloped Cumulus Blast Plume (NO oval cave blob! Stem at y=96 -> cumulus puffs to y=27) -->
      <g>
        <!-- Back ash-charcoal upper billows -->
        <circle cx="242" cy="48" r="19" fill="#2C333D" stroke="#172230" stroke-width="0.85"/>
        <circle cx="268" cy="46" r="17.5" fill="#2C333D" stroke="#172230" stroke-width="0.85"/>
        <circle cx="290" cy="59" r="14.5" fill="#3B424D" stroke="#172230" stroke-width="0.8"/>
        <circle cx="222" cy="64" r="14" fill="#3D444F" stroke="#172230" stroke-width="0.8"/>
        <!-- Mid-layer cauliflower puffs -->
        <circle cx="255" cy="59" r="18" fill="#5A5E66"/>
        <circle cx="277" cy="69" r="15" fill="#5A5E66"/>
        <circle cx="236" cy="75" r="13.5" fill="#6D6C6E"/>
        <!-- Sunlit warm-ochre dust curls along upper-left edge -->
        <path d="M225,47 A17,17 0 0,1 255,34 A14,14 0 0,1 278,36 C266,38 256,43 249,50 C240,47 232,48 225,47 Z" fill="#D8C3A4" opacity="0.82"/>
        <path d="M209,62 A12,12 0 0,1 229,51 C222,55 218,62 218,69 Z" fill="#B8A389" opacity="0.78"/>
        <!-- Stem & compact jagged ember core low inside y=78..96 -->
        <polygon points="234,96 240,76 262,76 268,96" fill="#423C3A"/>
        <ellipse cx="250" cy="87" rx="18" ry="12" fill="url(#s2_glow)"/>
        <polygon points="239,94 242,83 247,87 251,78 256,86 261,81 262,94" fill="#D9682C"/>
        <polygon points="244,94 247,86 251,82 256,88 257,94" fill="#F5B756"/>
        <!-- Engraving eddy highlight strokes -->
        <path d="M235,55 A12,12 0 0,1 256,47 M264,53 A10,10 0 0,1 282,58" fill="none" stroke="#172230" stroke-width="0.65"/>
      </g>
      <!-- Collapsed depot rubble with rebar whiskers -->
      <polygon points="200,104 208,88 228,85 244,91 268,84 282,93 292,104" fill="#3D3834" stroke="#172230" stroke-width="0.9"/>
      <polygon points="214,104 224,93 242,96 259,90 272,104" fill="#635B53" stroke="#172230" stroke-width="0.7"/>
      <path d="M225,87 L221,81 M229,87 L232,80 M265,86 L269,79 M273,88 L279,83" stroke="#172230" stroke-width="0.65"/>
      <polygon points="190,62 195,59 194,65" fill="#242B34"/>
      <polygon points="296,50 302,47 300,53" fill="#242B34"/>
      <!-- Detailed 4x4 Emergency Ambulance w/ cab door seam & side mirror -->
      <ellipse cx="164" cy="109.5" rx="28" ry="2.8" fill="#6E5D45" opacity="0.55"/>
      <rect x="137" y="85" width="35" height="20" rx="1.5" fill="#F5EFE1" stroke="#172230" stroke-width="1.05"/>
      <rect x="137" y="96.5" width="35" height="2.6" fill="#266468"/>
      <polygon points="172,88 184,88 191,95 191,105 172,105" fill="#3A7175" stroke="#172230" stroke-width="1.05"/>
      <line x1="172" y1="90" x2="172" y2="104" stroke="#172230" stroke-width="0.7"/>
      <rect x="183.5" y="92.5" width="1.8" height="3.2" rx="0.4" fill="#172230"/>
      <polygon points="175,90 183,90 187.5,95.5 175,95.5" fill="#BBD1DF" stroke="#172230" stroke-width="0.65"/>
      <line x1="178" y1="95.2" x2="181" y2="91.2" stroke="#172230" stroke-width="0.5"/>
      <line x1="183" y1="95.2" x2="185.5" y2="91.5" stroke="#172230" stroke-width="0.5"/>
      <line x1="187.5" y1="98" x2="191" y2="98" stroke="#172230" stroke-width="0.6"/>
      <line x1="187.5" y1="100.5" x2="191" y2="100.5" stroke="#172230" stroke-width="0.6"/>
      <rect x="188.5" y="101.8" width="2.5" height="2.2" fill="#E69F45"/>
      <rect x="150" y="81.8" width="9" height="3.2" rx="1" fill="#C4532D" stroke="#172230" stroke-width="0.6"/>
      <rect x="153.5" y="81.8" width="2" height="3.2" fill="#E69F45"/>
      <path d="M155.8,88.6 A3.3,3.3 0 1,0 155.8,94.8 A2.5,2.5 0 1,1 155.8,88.6 Z" fill="#B22222"/>
      <circle cx="147" cy="105.5" r="4.6" fill="#172230"/>
      <circle cx="147" cy="105.5" r="2.2" fill="#CFD8DF"/>
      <circle cx="147" cy="105.5" r="0.8" fill="#172230"/>
      <circle cx="182" cy="105.5" r="4.6" fill="#172230"/>
      <circle cx="182" cy="105.5" r="2.2" fill="#CFD8DF"/>
      <circle cx="182" cy="105.5" r="0.8" fill="#172230"/>
      ${heroOverlay(2, callout)}
    </svg>`;
  }

  // HERO 3: Russia-Ukraine Drones & Deep Oil Strikes (Open-lattice bright pylon, multi-lobe refinery smoke, Hortonsphere fire rim, crisp Shahed UAVs)
  return `<svg viewBox="0 0 324 132" width="100%" height="132" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="s3_sky" x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0%" stop-color="#0E1726"/>
        <stop offset="58%" stop-color="#1D324D"/>
        <stop offset="100%" stop-color="#3A5473"/>
      </linearGradient>
      <linearGradient id="s3_beam" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0%" stop-color="#E8D8A6" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#E8D8A6" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="s3_fire" cx="50%" cy="62%" r="55%">
        <stop offset="0%" stop-color="#FAD47A"/>
        <stop offset="45%" stop-color="#D95E2E"/>
        <stop offset="100%" stop-color="#1E2B3C" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="s3_sphere" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#A8BDCE"/>
        <stop offset="55%" stop-color="#506980"/>
        <stop offset="100%" stop-color="#202D3C"/>
      </radialGradient>
    </defs>
    <rect width="324" height="132" fill="url(#s3_sky)"/>
    <polygon points="104,116 140,18 178,18" fill="url(#s3_beam)"/>
    <polygon points="122,116 200,26 232,26" fill="url(#s3_beam)"/>
    <rect x="0" y="114" width="324" height="18" fill="#101824"/>
    <line x1="0" y1="114" x2="324" y2="114" stroke="#6E879E" stroke-width="0.7"/>
    <!-- Ukrainian High-Voltage Open-Lattice Pylon (crisp light-steel silhouette for 300px pop!) -->
    <g fill="none">
      <line x1="48" y1="116" x2="62" y2="36" stroke="#9AB3C9" stroke-width="1.2"/>
      <line x1="82" y1="116" x2="68" y2="36" stroke="#9AB3C9" stroke-width="1.15"/>
      <line x1="82" y1="116" x2="68" y2="36" stroke="#E59B38" stroke-width="0.6" opacity="0.7"/>
      <line x1="62" y1="36" x2="68" y2="36" stroke="#9AB3C9" stroke-width="1.05"/>
      <path d="M51,100 L79,100 M54,82 L76,82 M57,64 L73,64 M60,48 L70,48" stroke="#7D99B2" stroke-width="0.7"/>
      <path d="M49,115 L79,100 M81,115 L51,100 M51,100 L76,82 M79,100 L54,82 M54,82 L73,64 M76,82 L57,64 M57,64 L70,48 M73,64 L60,48" stroke="#7D99B2" stroke-width="0.7"/>
      <polygon points="36,52 94,52 84,48 46,48" fill="#3B5166" stroke="#9AB3C9" stroke-width="0.8"/>
      <polygon points="43,38 87,38 79,35 51,35" fill="#3B5166" stroke="#9AB3C9" stroke-width="0.8"/>
      <circle cx="65" cy="34.5" r="1.3" fill="#E04632"/>
      <path d="M38,52 V59 M45,38 V45 M92,52 V59 M85,38 V45" stroke="#B8CBE0" stroke-width="0.9"/>
      <line x1="36.5" y1="54.5" x2="39.5" y2="54.5" stroke="#E2E8F0" stroke-width="1.1"/>
      <line x1="36.5" y1="57" x2="39.5" y2="57" stroke="#E2E8F0" stroke-width="1.1"/>
      <line x1="43.5" y1="40.5" x2="46.5" y2="40.5" stroke="#E2E8F0" stroke-width="1.1"/>
      <line x1="43.5" y1="43" x2="46.5" y2="43" stroke="#E2E8F0" stroke-width="1.1"/>
      <path d="M0,66 Q19,65 38,59 M0,50 Q22,50 45,45 M92,59 Q124,68 158,76" stroke="#9FB8CE" stroke-width="0.75"/>
    </g>
    <ellipse cx="268" cy="84" rx="44" ry="34" fill="url(#s3_fire)"/>
    <!-- Refinery complex -->
    <g>
      <line x1="164" y1="88" x2="298" y2="88" stroke="#859BAD" stroke-width="1.3"/>
      <line x1="164" y1="91" x2="298" y2="91" stroke="#566C80" stroke-width="0.9"/>
      <rect x="172" y="42" width="12" height="72" rx="3" fill="#354A5E" stroke="#172230" stroke-width="0.9"/>
      <line x1="183" y1="44" x2="183" y2="113" stroke="#E59B38" stroke-width="0.85" opacity="0.75"/>
      <path d="M169,55 H187 M169,69 H187 M169,83 H187" stroke="#A8BDCE" stroke-width="0.9"/>
      <path d="M169,55 V52 M187,55 V52 M169,69 V66 M187,69 V66" stroke="#A8BDCE" stroke-width="0.5"/>
      <rect x="193" y="31" width="14" height="83" rx="3.5" fill="#3E556B" stroke="#172230" stroke-width="0.95"/>
      <line x1="206" y1="33" x2="206" y2="113" stroke="#FAD47A" stroke-width="0.9" opacity="0.8"/>
      <path d="M190,46 H210 M190,62 H210 M190,78 H210 M190,94 H210" stroke="#A8BDCE" stroke-width="0.9"/>
      <line x1="191.5" y1="36" x2="191.5" y2="112" stroke="#7D99B2" stroke-width="0.55" stroke-dasharray="1.5 1.5"/>
      <polygon points="217,114 221,40 223,40 227,114" fill="none" stroke="#859BAD" stroke-width="0.8"/>
      <path d="M222,40 C219,35 224,31 229,34 C226,38 224,39 222,40 Z" fill="#F2AA4C"/>
      <rect x="272" y="88" width="38" height="26" fill="#2E4154" stroke="#172230" stroke-width="0.9"/>
      <polygon points="272,88 291,82 310,88" fill="#506980" stroke="#172230" stroke-width="0.8"/>
      <line x1="274" y1="90" x2="306" y2="112" stroke="#9AB3C9" stroke-width="0.5" opacity="0.6"/>
      <!-- Sculpted Multi-Lobe Smoke Plume drifting left-upward (strictly below y=25 on right!) -->
      <circle cx="268" cy="64" r="14" fill="#1D2634" opacity="0.88"/>
      <circle cx="252" cy="54" r="12" fill="#253040" opacity="0.86"/>
      <circle cx="235" cy="46" r="10.5" fill="#2D394A" opacity="0.82"/>
      <circle cx="215" cy="41" r="8.5" fill="#2D394A" opacity="0.7"/>
      <circle cx="195" cy="39" r="6.5" fill="#2D394A" opacity="0.52"/>
      <path d="M256,88 L252,69 L262,76 L267,58 L273,77 L282,68 L276,88 Z" fill="#D95026"/>
      <path d="M260,88 L259,74 L265,78 L268,66 L272,80 L275,88 Z" fill="#F4B248"/>
      <!-- Hortonspheres w/ fire-rim reflection on left curve -->
      <g>
        <line x1="229" y1="96" x2="227" y2="114" stroke="#859BAD" stroke-width="1"/>
        <line x1="241" y1="96" x2="241" y2="114" stroke="#859BAD" stroke-width="1"/>
        <line x1="253" y1="96" x2="255" y2="114" stroke="#859BAD" stroke-width="1"/>
        <line x1="228" y1="106" x2="254" y2="106" stroke="#506980" stroke-width="0.65"/>
        <circle cx="241" cy="92" r="12" fill="url(#s3_sphere)" stroke="#172230" stroke-width="0.95"/>
        <path d="M251,84 A12,12 0 0,1 251,100" fill="none" stroke="#F4B248" stroke-width="0.9" opacity="0.75"/>
        <path d="M229,92 H253 M241,80 A5,12 0 0,1 241,104" fill="none" stroke="#9FB2C2" stroke-width="0.45" opacity="0.75"/>
        <rect x="239" y="78" width="4" height="2.2" fill="#9FB2C2"/>
      </g>
      <g>
        <line x1="292" y1="101" x2="290" y2="114" stroke="#859BAD" stroke-width="0.9"/>
        <line x1="308" y1="101" x2="310" y2="114" stroke="#859BAD" stroke-width="0.9"/>
        <circle cx="300" cy="98" r="9.5" fill="url(#s3_sphere)" stroke="#172230" stroke-width="0.9"/>
        <path d="M290.5,98 H309.5" stroke="#9FB2C2" stroke-width="0.45" opacity="0.75"/>
      </g>
      <rect x="220" y="109" width="94" height="5" fill="#1F2D3B" stroke="#172230" stroke-width="0.7"/>
    </g>
    <!-- Tracer arcs & flak cross -->
    <path d="M108,114 Q146,56 184,30" fill="none" stroke="#E59B38" stroke-width="1.2" stroke-dasharray="2.6 2.8"/>
    <path d="M126,114 Q166,70 202,42" fill="none" stroke="#E8D8A6" stroke-width="0.95" stroke-dasharray="2.2 3"/>
    <path d="M167,38 L175,38 M171,34 L171,42" stroke="#FAD47A" stroke-width="0.9"/>
    <!-- 4 Crisp Delta-Wing Shahed UAVs -->
    <g>
      <line x1="88" y1="22" x2="110" y2="29" stroke="#B8CBE0" stroke-width="0.7" stroke-dasharray="2 1.8"/>
      <polygon points="124,33 108,26 111,30 107,33" fill="#2E4158" stroke="#F4E4B0" stroke-width="0.85"/>
      <line x1="108" y1="26" x2="108" y2="23.5" stroke="#F4E4B0" stroke-width="0.75"/>
      <line x1="126" y1="45" x2="150" y2="53" stroke="#B8CBE0" stroke-width="0.7" stroke-dasharray="2 1.8"/>
      <polygon points="166,58 148,50 151,54.5 147,58" fill="#2E4158" stroke="#F4E4B0" stroke-width="0.85"/>
      <line x1="148" y1="50" x2="148" y2="47.2" stroke="#F4E4B0" stroke-width="0.75"/>
      <polygon points="196,35 182,29 184,33 181,35.5" fill="#2E4158" stroke="#F4B248" stroke-width="0.8"/>
      <polygon points="142,21 131,16.5 133,19.5 130,21.5" fill="#2E4158" stroke="#F4E4B0" stroke-width="0.75"/>
    </g>
    ${heroOverlay(3, callout)}
  </svg>`;
}

export function renderMediumScene(s: SceneInput): string {
  const callout = s.callout ?? '';
  switch (s.id) {
    case 4: {
      // MEDIUM 4: Victoria Election, Melbourne (Leftward Vic flag clear of pill, weathered slate tram roof + central sliding door bay)
      const cols = Array.from({ length: 10 }, (_, i) => {
        const cx = 114 + i * 9.8;
        return `
          <rect x="${cx}" y="34" width="4.4" height="24" fill="#EFE5CF" stroke="#172230" stroke-width="0.55"/>
          <line x1="${cx + 1.5}" y1="34.5" x2="${cx + 1.5}" y2="57.5" stroke="#9E8D72" stroke-width="0.35"/>
          <line x1="${cx + 3}" y1="34.5" x2="${cx + 3}" y2="57.5" stroke="#9E8D72" stroke-width="0.35"/>
          <rect x="${cx - 0.7}" y="33" width="5.8" height="1.5" fill="#D8CCB2"/>`;
      }).join('');
      const tramWins = Array.from({ length: 7 }, (_, i) => {
        const wx = 31 + i * 9.5;
        return `
          <rect x="${wx}" y="47" width="7.2" height="9" rx="1" fill="#2A4A5E" stroke="#172230" stroke-width="0.55"/>
          <line x1="${wx + 1.2}" y1="54.5" x2="${wx + 5.5}" y2="48.5" stroke="#E8DFCE" stroke-width="0.45" opacity="0.7"/>`;
      }).join('');
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s4_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6B93B3"/>
            <stop offset="100%" stop-color="#E7E0CE"/>
          </linearGradient>
        </defs>
        <rect width="238" height="82" fill="url(#s4_sky)"/>
        <rect x="0" y="64" width="238" height="18" fill="#425261"/>
        <line x1="0" y1="64" x2="238" y2="64" stroke="#172230" stroke-width="0.7"/>
        <line x1="0" y1="73.5" x2="238" y2="73.5" stroke="#232E3A" stroke-width="1.3"/>
        <line x1="0" y1="73.2" x2="238" y2="73.2" stroke="#DCE4EA" stroke-width="0.45"/>
        <line x1="0" y1="78.5" x2="238" y2="78.5" stroke="#232E3A" stroke-width="1.3"/>
        <line x1="0" y1="78.2" x2="238" y2="78.2" stroke="#DCE4EA" stroke-width="0.45"/>
        <line x1="0" y1="29.5" x2="122" y2="29.5" stroke="#253649" stroke-width="0.55"/>
        <!-- Parliament House Melbourne -->
        <rect x="96" y="29" width="132" height="35" fill="#DFD2B8" stroke="#172230" stroke-width="0.9"/>
        <rect x="110" y="34" width="100" height="24" fill="#263748"/>
        <!-- Rooftop Mast flying Victorian flag LEFTWARD at x=144..156 (clear of top-right pill!) -->
        <line x1="156" y1="10.5" x2="156" y2="22" stroke="#172230" stroke-width="0.8"/>
        <rect x="144" y="10.5" width="12" height="6.8" fill="#1B365D" stroke="#172230" stroke-width="0.45"/>
        <path d="M151.5,12 L153.5,14 M153.5,12 L151.5,14" stroke="#FAF5EA" stroke-width="0.7"/>
        <circle cx="147.2" cy="14" r="1.2" fill="#D6AE60"/>
        <rect x="96" y="26.5" width="132" height="3" fill="#EDE4D0" stroke="#172230" stroke-width="0.65"/>
        <polygon points="124,28 162,18.5 200,28" fill="#E9DEC6" stroke="#172230" stroke-width="0.85"/>
        <polygon points="133,27 162,20.5 191,27" fill="#C9B99B"/>
        ${cols}
        <rect x="102" y="58" width="120" height="2" fill="#6F7D89" stroke="#172230" stroke-width="0.4"/>
        <rect x="100" y="60" width="124" height="2" fill="#5B6875" stroke="#172230" stroke-width="0.4"/>
        <rect x="98" y="62" width="128" height="2" fill="#4B5865" stroke="#172230" stroke-width="0.4"/>
        <circle cx="104" cy="54" r="2" fill="#F5E2A6" stroke="#172230" stroke-width="0.5"/>
        <circle cx="220" cy="54" r="2" fill="#F5E2A6" stroke="#172230" stroke-width="0.5"/>
        <!-- Heritage Green-and-Gold Melbourne W-Class Tram -->
        <ellipse cx="69" cy="74.5" rx="44" ry="2.2" fill="#172230" opacity="0.45"/>
        <polygon points="60,37 68,29.5 76,37 68,40" fill="none" stroke="#253649" stroke-width="0.7"/>
        <line x1="63" y1="29.5" x2="73" y2="29.5" stroke="#172230" stroke-width="0.9"/>
        <!-- Weathered Slate-Grey Clerestory Roof for sharp pop against sandstone Parliament! -->
        <rect x="36" y="38.5" width="64" height="4" rx="1.5" fill="#4E5D6C" stroke="#172230" stroke-width="0.75"/>
        <rect x="27" y="42" width="84" height="29" rx="2.5" fill="#EDE4CE" stroke="#172230" stroke-width="1"/>
        <rect x="27" y="58" width="84" height="13" rx="1" fill="#1E563F" stroke="#172230" stroke-width="0.85"/>
        <line x1="28" y1="59.5" x2="110" y2="59.5" stroke="#CFA03E" stroke-width="1.1"/>
        <line x1="28" y1="68" x2="110" y2="68" stroke="#CFA03E" stroke-width="0.8"/>
        ${tramWins}
        <!-- Central sliding door bay -->
        <rect x="59.5" y="46" width="16.5" height="24" fill="none" stroke="#172230" stroke-width="0.7"/>
        <line x1="67.7" y1="46" x2="67.7" y2="70" stroke="#172230" stroke-width="0.55"/>
        <rect x="101" y="43.5" width="8" height="3.2" fill="#172230"/>
        <circle cx="108.5" cy="63" r="2.1" fill="#CFA03E" stroke="#172230" stroke-width="0.55"/>
        <circle cx="108.5" cy="63" r="1.1" fill="#FAF3D3"/>
        <rect x="37" y="69.5" width="18" height="3.5" fill="#1E293B"/>
        <circle cx="41" cy="72.5" r="2.4" fill="#172230" stroke="#9FB2C2" stroke-width="0.6"/>
        <circle cx="51" cy="72.5" r="2.4" fill="#172230" stroke="#9FB2C2" stroke-width="0.6"/>
        <rect x="81" y="69.5" width="18" height="3.5" fill="#1E293B"/>
        <circle cx="85" cy="72.5" r="2.4" fill="#172230" stroke="#9FB2C2" stroke-width="0.6"/>
        <circle cx="95" cy="72.5" r="2.4" fill="#172230" stroke="#9FB2C2" stroke-width="0.6"/>
        ${mediumOverlay(4, callout)}
      </svg>`;
    }
    case 5: {
      // MEDIUM 5: Myanmar Wedding Airstrike (Multi-lobed billowing blast plume replacing egg blob, marquee underside shadow & guy-rope, taller bunting)
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s5_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#D4AF7F"/>
            <stop offset="100%" stop-color="#F2E4CC"/>
          </linearGradient>
        </defs>
        <rect width="238" height="82" fill="url(#s5_sky)"/>
        <path d="M0,52 Q46,35 96,46 Q142,31 188,43 L238,34 L238,82 L0,82 Z" fill="#6F8263" stroke="#172230" stroke-width="0.55"/>
        <path d="M0,58 Q62,48 124,57 L238,49 L238,82 L0,82 Z" fill="#5A6E52"/>
        <!-- Golden ridge zedi stupa -->
        <polygon points="195,43 203,43 201,37 197,37" fill="#CFA03B" stroke="#172230" stroke-width="0.55"/>
        <path d="M196.5,37 Q199,31 199,27 Q199,31 201.5,37 Z" fill="#E5BA54" stroke="#172230" stroke-width="0.55"/>
        <line x1="199" y1="23.5" x2="199" y2="27.5" stroke="#172230" stroke-width="0.6"/>
        <rect x="0" y="61" width="238" height="21" fill="#9E6342"/>
        <line x1="0" y1="61" x2="238" y2="61" stroke="#172230" stroke-width="0.65"/>
        <!-- Banking Military Jet -->
        <g transform="translate(66,18) rotate(-14)">
          <path d="M0,0 L18,-2 L26,0 L18,2 Z" fill="#2A3644" stroke="#172230" stroke-width="0.65"/>
          <polygon points="8,-1 15,-6 18,-1" fill="#3D4E60" stroke="#172230" stroke-width="0.55"/>
          <polygon points="7,1 14,6 17,1" fill="#1F2935" stroke="#172230" stroke-width="0.55"/>
          <polygon points="1,-0.5 5,-4 7,-0.5" fill="#2A3644"/>
          <ellipse cx="20" cy="0" rx="2.5" ry="0.9" fill="#9FB2C2"/>
          <line x1="-18" y1="0.5" x2="0" y2="0.5" stroke="#FAF5EA" stroke-width="0.7" stroke-dasharray="3 1.5" opacity="0.75"/>
        </g>
        <!-- Multi-Lobed Billowing Dust & Smoke Blast Column (strictly below y=22) -->
        <g>
          <circle cx="159" cy="34" r="10.5" fill="#2D343E" stroke="#172230" stroke-width="0.7"/>
          <circle cx="174" cy="37" r="9.5" fill="#3C434E" stroke="#172230" stroke-width="0.7"/>
          <circle cx="148" cy="45" r="8.5" fill="#5A6068" stroke="#172230" stroke-width="0.65"/>
          <circle cx="164" cy="46" r="11" fill="#62666E"/>
          <circle cx="178" cy="50" r="9" fill="#5A6068"/>
          <path d="M148,34 A10,10 0 0,1 164,25 A9,9 0 0,1 177,29 C168,30 162,33 156,39 Z" fill="#D5AD78" opacity="0.82"/>
          <polygon points="150,62 154,48 171,48 176,62" fill="#3A3839"/>
          <polygon points="156,62 159,54 163,56 166,52 169,62" fill="#B85A34"/>
        </g>
        <!-- Left guy rope + Marquee underside shadow + Bamboo/Canvas Marquee -->
        <line x1="48" y1="45" x2="32" y2="66" stroke="#2D241C" stroke-width="0.55"/>
        <polygon points="48,48 128,48 128,59 48,59" fill="#4B3E31" opacity="0.45"/>
        <line x1="48" y1="44" x2="48" y2="67" stroke="#8C6C3F" stroke-width="1.4"/>
        <line x1="88" y1="42" x2="88" y2="67" stroke="#8C6C3F" stroke-width="1.4"/>
        <line x1="128" y1="45" x2="128" y2="67" stroke="#8C6C3F" stroke-width="1.3"/>
        <path d="M47,50 H49 M47,58 H49 M87,49 H89 M87,57 H89 M127,52 H129" stroke="#4D371B" stroke-width="0.65"/>
        <path d="M43,45 Q68,38 88,41 Q108,39 124,42 L138,34 L132,46 L124,49 Q106,46 88,48 Q66,46 43,49 Z" fill="#EAE0CA" stroke="#172230" stroke-width="0.85"/>
        <path d="M56,43 Q72,46 86,43 M95,43 Q110,46 123,44" fill="none" stroke="#B4A58B" stroke-width="0.5"/>
        <!-- Taller festive bunting flags -->
        <path d="M48,50 Q68,57 88,50" fill="none" stroke="#172230" stroke-width="0.55"/>
        <polygon points="52,51 57.5,52.5 54,57.5" fill="#B63A2E"/>
        <polygon points="61,53 66.5,53.5 64,58.5" fill="#D49635"/>
        <polygon points="70,53.5 75.5,53 73.5,58.5" fill="#2F6E6A"/>
        <polygon points="79,52 84.5,51 82.5,56.5" fill="#B63A2E"/>
        <path d="M128,49 Q136,56 144,53" fill="none" stroke="#172230" stroke-width="0.5"/>
        <polygon points="131,51 135,53 132,56.5" fill="#D49635"/>
        <polygon points="139,53.5 143,53 141,57.5" fill="#B63A2E"/>
        <!-- Overturned wooden banquet bench + fallen tin cups -->
        <g transform="translate(96,68) rotate(-18)">
          <rect x="-15" y="-3" width="30" height="3.2" fill="#8C5835" stroke="#172230" stroke-width="0.65"/>
          <line x1="-11" y1="0" x2="-12" y2="6" stroke="#4E2F1B" stroke-width="1"/>
          <line x1="11" y1="0" x2="12" y2="6" stroke="#4E2F1B" stroke-width="1"/>
        </g>
        <ellipse cx="118" cy="73" rx="2.1" ry="1.1" fill="#D4D8DC" stroke="#172230" stroke-width="0.45"/>
        <ellipse cx="124" cy="74.5" rx="1.8" ry="1.0" fill="#D4D8DC" stroke="#172230" stroke-width="0.45"/>
        ${mediumOverlay(5, callout)}
      </svg>`;
    }
    case 6: {
      // MEDIUM 6: Israel Unity Rotation, Jerusalem (Darker Knesset recessed glass, olive hedge + finials behind Menorah, tilted gavel on dark navy pad)
      const ribs = Array.from({ length: 18 }, (_, i) => {
        const x = 58 + i * 8.4;
        return `
          <polygon points="${x},27 ${x + 3.2},27 ${x + 2.6},51 ${x + 0.6},51" fill="#F2E7CF" stroke="#172230" stroke-width="0.45"/>
          <polygon points="${x + 3.2},27 ${x + 4.4},27 ${x + 3.8},51 ${x + 2.6},51" fill="#9F8662"/>`;
      }).join('');
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s6_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6C8FAE"/>
            <stop offset="100%" stop-color="#EAE0CA"/>
          </linearGradient>
        </defs>
        <rect width="238" height="82" fill="url(#s6_sky)"/>
        <rect x="0" y="60" width="238" height="22" fill="#DFD1B6"/>
        <line x1="0" y1="60" x2="238" y2="60" stroke="#172230" stroke-width="0.65"/>
        <path d="M30,72 H175 M15,66 H195 M70,60 L60,82 M125,60 L128,82" stroke="#C4B393" stroke-width="0.45"/>
        <path d="M22,60 C20,46 23,32 25,26 C27,32 30,46 28,60 Z" fill="#334E3C" stroke="#172230" stroke-width="0.65"/>
        <path d="M32,60 C30,49 33,38 34.5,33 C36,38 39,49 37,60 Z" fill="#42614C" stroke="#172230" stroke-width="0.6"/>
        <!-- Darker recessed Knesset window wall for stronger rib & flag pop -->
        <rect x="52" y="27" width="160" height="25" fill="#1B2736" stroke="#172230" stroke-width="0.85"/>
        ${ribs}
        <polygon points="48,22.5 216,22.5 213,27.5 51,27.5" fill="#F5ECDA" stroke="#172230" stroke-width="0.9"/>
        <rect x="52" y="26.5" width="160" height="1.2" fill="#9F8662"/>
        <rect x="46" y="51" width="172" height="9" fill="#E6D3B0" stroke="#172230" stroke-width="0.8"/>
        <path d="M46,54 H218 M46,57 H218 M75,51 V54 M110,54 V57 M145,51 V54 M182,54 V57" stroke="#A68F6B" stroke-width="0.45"/>
        <rect x="92" y="55" width="60" height="5" fill="#CBB692" stroke="#172230" stroke-width="0.5"/>
        <line x1="92" y1="57.5" x2="152" y2="57.5" stroke="#172230" stroke-width="0.4"/>
        <!-- 3 Plaza Flagpoles -->
        ${[78, 91, 104]
          .map(
            (fx) => `
          <line x1="${fx}" y1="36" x2="${fx}" y2="60" stroke="#475569" stroke-width="0.7"/>
          <rect x="${fx}" y="36" width="9" height="5.8" fill="#FAF5EA" stroke="#172230" stroke-width="0.4"/>
          <line x1="${fx}" y1="37.2" x2="${fx + 9}" y2="37.2" stroke="#244874" stroke-width="0.9"/>
          <line x1="${fx}" y1="40.6" x2="${fx + 9}" y2="40.6" stroke="#244874" stroke-width="0.9"/>
          <circle cx="${fx + 4.5}" cy="38.9" r="0.8" fill="#244874"/>`
          )
          .join('')}
        <!-- Low olive hedge behind Menorah -->
        <path d="M33,61 Q40,54 47,56 Q54,54 60,61 Z" fill="#3D5642" stroke="#172230" stroke-width="0.55"/>
        <!-- Ornate 7-Branched Bronze Knesset Menorah w/ 7 finials -->
        <rect x="40" y="67" width="14" height="5" fill="#8C7B65" stroke="#172230" stroke-width="0.7"/>
        <rect x="42.5" y="64" width="9" height="3" fill="#A6947C" stroke="#172230" stroke-width="0.6"/>
        <line x1="47" y1="46" x2="47" y2="64" stroke="#7D5B34" stroke-width="1.6"/>
        <path d="M38,47 C38,59 56,59 56,47 M41,47 C41,55.5 53,55.5 53,47 M44,47 C44,52 50,52 50,47" fill="none" stroke="#7D5B34" stroke-width="1.35"/>
        <path d="M38,47 C38,59 56,59 56,47" fill="none" stroke="#E6C275" stroke-width="0.5"/>
        ${[38, 41, 44, 47, 50, 53, 56].map((mx) => `<circle cx="${mx}" cy="46.2" r="0.7" fill="#E6C275"/>`).join('')}
        <!-- Foreground-right Walnut Rostrum + Navy Pad + Tilted Brass Gavel -->
        <g>
          <ellipse cx="195" cy="77" rx="22" ry="2.2" fill="#4E3B23" opacity="0.4"/>
          <polygon points="175,65 215,65 211,76.5 179,76.5" fill="#633D24" stroke="#172230" stroke-width="0.9"/>
          <rect x="172" y="61" width="46" height="4.2" rx="1" fill="#845230" stroke="#172230" stroke-width="0.8"/>
          <rect x="179" y="59.4" width="32" height="1.8" rx="0.5" fill="#1F3A5C"/>
          <circle cx="195" cy="70.8" r="4.2" fill="#D4A64A" stroke="#172230" stroke-width="0.65"/>
          <path d="M195,66.6 A4.2,4.2 0 0,1 195,75 Z" fill="#9A7026"/>
          <line x1="195" y1="66.6" x2="195" y2="75" stroke="#172230" stroke-width="0.5"/>
          <!-- Tilted Brass Gavel (~12 deg) -->
          <g transform="rotate(-12 194 57)">
            <rect x="184" y="57.6" width="21" height="1.8" rx="0.7" fill="#D6AE54" stroke="#172230" stroke-width="0.55"/>
            <rect x="183" y="53.2" width="8.5" height="5.2" rx="1" fill="#CFA03B" stroke="#172230" stroke-width="0.65"/>
            <line x1="184.5" y1="54.3" x2="190" y2="54.3" stroke="#FAF5EA" stroke-width="0.5"/>
          </g>
        </g>
        ${mediumOverlay(6, callout)}
      </svg>`;
    }
    case 7: {
      // MEDIUM 7: LA M5.0 Quake (Palms shifted clear of badge 7 w/ lush curved leaf-blades, Roundhouse dropped +3px clear of pill, bold seismograph + offshore ripple arcs)
      const pilings = [58, 74, 90, 106, 122, 138, 154, 170].map((px, i) => {
        const py = 52 - i * 0.4;
        const lamp =
          i % 2 === 1 && px < 165
            ? `<line x1="${px}" y1="${py - 7}" x2="${px}" y2="${py}" stroke="#172230" stroke-width="0.65"/>
               <circle cx="${px}" cy="${py - 8}" r="1.7" fill="#F8E5B0" stroke="#172230" stroke-width="0.45"/>`
            : '';
        return `
          <line x1="${px}" y1="${py}" x2="${px}" y2="66" stroke="#4D3422" stroke-width="1.7"/>
          ${px < 170 ? `<line x1="${px}" y1="${py + 2}" x2="${px + 16}" y2="64" stroke="#6B4A31" stroke-width="0.55"/><line x1="${px + 16}" y1="${py + 2}" x2="${px}" y2="64" stroke="#6B4A31" stroke-width="0.55"/>` : ''}
          ${lamp}`;
      }).join('');
      const palm = (bx: number, topY: number, bend: number, scale = 1) => {
        const tx = bx + bend;
        const fronds = [-150, -116, -82, -48, -14, 18, 52, 92, 132, 168]
          .map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const len = 12.5 * scale;
            const fx = tx + Math.cos(rad) * len;
            const fy = topY + Math.sin(rad) * (len * 0.78) + 2.2;
            const mx = tx + Math.cos(rad) * (len * 0.52);
            const my = topY + Math.sin(rad) * (len * 0.36) - 1.2;
            const nx = -Math.sin(rad) * 1.4;
            const ny = Math.cos(rad) * 1.4;
            return `<path d="M${tx.toFixed(1)},${topY.toFixed(1)} Q${(mx + nx).toFixed(1)},${(my + ny).toFixed(1)} ${fx.toFixed(1)},${fy.toFixed(1)} Q${(mx - nx * 0.4).toFixed(1)},${(my - ny * 0.4 + 1.5).toFixed(1)} ${tx.toFixed(1)},${topY.toFixed(1)} Z" fill="#1F2D24" stroke="#172230" stroke-width="0.35"/>`;
          })
          .join('');
        return `
          <path d="M${bx},70 Q${bx + bend * 0.4},${(70 + topY) / 2} ${tx},${topY}" fill="none" stroke="#2A262B" stroke-width="${2.5 * scale}"/>
          <path d="M${bx},70 Q${bx + bend * 0.4},${(70 + topY) / 2} ${tx},${topY}" fill="none" stroke="#C99A74" stroke-width="${0.65 * scale}" opacity="0.55"/>
          ${fronds}`;
      };
      const tracePts = '68,21 88,21 91,19 94,23 98,17.5 102,25 106,12 110,29 114,13 118,26 122,18 126,22.5 130,20.5 154,21';
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s7_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2E3F5E"/>
            <stop offset="55%" stop-color="#A86A60"/>
            <stop offset="100%" stop-color="#E8B584"/>
          </linearGradient>
        </defs>
        <rect width="238" height="82" fill="url(#s7_sky)"/>
        <path d="M0,48 Q28,42 54,46 L86,49 L0,49 Z" fill="#3D4E6D" opacity="0.5"/>
        <rect x="0" y="48" width="238" height="20" fill="#23536B"/>
        <!-- Subtle offshore seismic ripple arcs -->
        <circle cx="206" cy="61" r="6" fill="none" stroke="#9FC4DF" stroke-width="0.6" opacity="0.65"/>
        <circle cx="206" cy="61" r="11.5" fill="none" stroke="#9FC4DF" stroke-width="0.5" opacity="0.45"/>
        <path d="M0,59 Q30,56 60,59 T120,59 T180,59 T238,59" fill="none" stroke="#F4EDE0" stroke-width="0.85" opacity="0.85"/>
        <path d="M0,65 Q40,62 80,65 T160,65 T238,65 L238,82 L0,82 Z" fill="#1A3E52"/>
        <polygon points="0,68 95,71 0,82" fill="#D8BF95"/>
        <!-- High-contrast engraved brass seismograph trace over subtle shadow -->
        <line x1="68" y1="21" x2="154" y2="21" stroke="#FAF5EA" stroke-width="0.4" stroke-dasharray="2 2" opacity="0.45"/>
        <g transform="translate(0, 0.9)">
          <polyline points="${tracePts}" fill="none" stroke="#172230" stroke-width="1.3" opacity="0.5" stroke-linejoin="round"/>
        </g>
        <polyline points="${tracePts}" fill="none" stroke="#FFE38A" stroke-width="1.25" stroke-linejoin="round"/>
        <!-- Manhattan Beach Pier & Roundhouse dropped +3px cleanly below top-right pill -->
        ${pilings}
        <polygon points="40,53 196,46.5 196,50 40,56.5" fill="#7D5838" stroke="#172230" stroke-width="0.8"/>
        <line x1="40" y1="50" x2="176" y2="44" stroke="#B68B60" stroke-width="0.6"/>
        <rect x="169" y="37" width="28" height="10.5" fill="#EFE4CE" stroke="#172230" stroke-width="0.8"/>
        <path d="M173,46.5 V40 A2,2 0 0,1 177,40 V46.5 M180,46.5 V40 A2,2 0 0,1 184,40 V46.5 M187,46.5 V40 A2,2 0 0,1 191,40 V46.5" fill="#284A5E" stroke="#172230" stroke-width="0.5"/>
        <polygon points="165,37.5 183,27.5 201,37.5" fill="#B84A32" stroke="#172230" stroke-width="0.85"/>
        <line x1="175" y1="37" x2="183" y2="28" stroke="#85301E" stroke-width="0.55"/>
        <line x1="191" y1="37" x2="183" y2="28" stroke="#85301E" stroke-width="0.55"/>
        <rect x="180.5" y="24.5" width="5" height="3" fill="#EFE4CE" stroke="#172230" stroke-width="0.5"/>
        <line x1="183" y1="21.5" x2="183" y2="24.5" stroke="#172230" stroke-width="0.7"/>
        <!-- 3 California Fan Palms cleanly right of badge 7 -->
        ${palm(35, 26, -1, 0.86)}
        ${palm(49, 20, 4, 0.96)}
        ${palm(61, 29, 7, 0.78)}
        ${mediumOverlay(7, callout)}
      </svg>`;
    }
    case 8: {
      // MEDIUM 8: Falklands 18-3 ITLOS Oil Ruling (Rig dropped +4px clear of pill, headland pulled to x=50, tilted beam scales at cx=87 w/ equal chains & highlights)
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s8_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#647E93"/>
            <stop offset="65%" stop-color="#BCCAD3"/>
            <stop offset="100%" stop-color="#E4E2D8"/>
          </linearGradient>
        </defs>
        <rect width="238" height="82" fill="url(#s8_sky)"/>
        <!-- Rocky Falklands headland pulled in cleanly to x=50 -->
        <polygon points="0,42 15,36 33,40 46,49 50,58 0,58" fill="#3D4B54" stroke="#172230" stroke-width="0.8"/>
        <path d="M0,42 Q15,35 33,39 L40,43 Q20,42 0,46 Z" fill="#5B6B52"/>
        <path d="M18,43 V54 M28,44 V55 M38,48 V56" stroke="#1E262B" stroke-width="0.5"/>
        <rect x="32" y="34" width="3" height="6" fill="#FAF5EA" stroke="#172230" stroke-width="0.5"/>
        <circle cx="33.5" cy="33.5" r="1.2" fill="#FACC15"/>
        <!-- Semi-Submersible Offshore Oil Rig dropped +4px cleanly below 18-3 RULING pill -->
        <g transform="translate(0, 4)">
          <rect x="134" y="50" width="84" height="5.5" rx="2" fill="#2B3B4A" stroke="#172230" stroke-width="0.75"/>
          <rect x="140" y="38" width="6" height="14" fill="#566878" stroke="#172230" stroke-width="0.65"/>
          <rect x="140" y="42" width="6" height="3.5" fill="#C98132"/>
          <rect x="162" y="38" width="6" height="14" fill="#566878" stroke="#172230" stroke-width="0.65"/>
          <rect x="184" y="38" width="6" height="14" fill="#566878" stroke="#172230" stroke-width="0.65"/>
          <rect x="206" y="38" width="6" height="14" fill="#566878" stroke="#172230" stroke-width="0.65"/>
          <rect x="206" y="42" width="6" height="3.5" fill="#C98132"/>
          <path d="M146,40 L162,50 M162,40 L146,50 M190,40 L206,50 M206,40 L190,50" stroke="#364654" stroke-width="0.6"/>
          <rect x="132" y="34" width="88" height="5" fill="#465868" stroke="#172230" stroke-width="0.8"/>
          <rect x="136" y="27" width="22" height="7" fill="#D8CEBC" stroke="#172230" stroke-width="0.7"/>
          <circle cx="141" cy="30.5" r="0.9" fill="#172230"/>
          <circle cx="146" cy="30.5" r="0.9" fill="#172230"/>
          <circle cx="151" cy="30.5" r="0.9" fill="#172230"/>
          <ellipse cx="127" cy="29" rx="10" ry="2.2" fill="#2A3C4E" stroke="#172230" stroke-width="0.6"/>
          <line x1="125" y1="29" x2="129" y2="29" stroke="#FACC15" stroke-width="0.8"/>
          <polygon points="159,36 167,36 165,39 160,39" fill="#C96428" stroke="#172230" stroke-width="0.5"/>
          <polygon points="168,34 174,18.5 180,18.5 186,34" fill="none" stroke="#172230" stroke-width="0.85"/>
          <path d="M170,29 L184,29 M172,24 L182,24 M170,34 L182,24 M184,34 L172,24 M172,24 L180,18.5 M182,24 L174,18.5" stroke="#566878" stroke-width="0.55"/>
          <line x1="177" y1="18.5" x2="177" y2="34" stroke="#172230" stroke-width="0.6"/>
          <line x1="196" y1="34" x2="218" y2="22" stroke="#C98132" stroke-width="1.05"/>
          <line x1="218" y1="22" x2="218" y2="31" stroke="#172230" stroke-width="0.45"/>
        </g>
        <!-- Rolling South Atlantic swells & spray -->
        <path d="M0,55 Q28,50 56,55 T112,55 T168,55 T238,55 L238,82 L0,82 Z" fill="#244259"/>
        <path d="M0,64 Q36,59 72,64 T144,64 T216,64 T238,64 L238,82 L0,82 Z" fill="#1B3347"/>
        <path d="M10,55 Q28,52 46,55 M118,54 Q138,51 158,54 M172,62 Q195,59 216,62" fill="none" stroke="#EFE9DB" stroke-width="0.85" opacity="0.8"/>
        <!-- Sculpted Antique-Brass Maritime Balance Scales shifted right to cx=87 w/ truly tilted beam -->
        <g>
          <polygon points="74,72 100,72 96,68 78,68" fill="#7C581F" stroke="#172230" stroke-width="0.75"/>
          <line x1="87" y1="27" x2="87" y2="68" stroke="#CFA042" stroke-width="2.2"/>
          <line x1="87" y1="27" x2="87" y2="68" stroke="#172230" stroke-width="0.6"/>
          <circle cx="87" cy="26.5" r="2.1" fill="#F6DE92" stroke="#172230" stroke-width="0.65"/>
          <!-- True tilted crossbeam -->
          <path d="M61,37 Q87,29 113,31" fill="none" stroke="#CFA042" stroke-width="1.9"/>
          <path d="M61,37 Q87,29 113,31" fill="none" stroke="#172230" stroke-width="0.55"/>
          <!-- Left weighted pan (13px equal chains) -->
          <path d="M61,37 L53,50 M61,37 L61,50 M61,37 L69,50" stroke="#7C581F" stroke-width="0.65"/>
          <path d="M52,50 Q61,55 70,50 Z" fill="#CFA042" stroke="#172230" stroke-width="0.65"/>
          <line x1="53" y1="50.5" x2="69" y2="50.5" stroke="#F6DE92" stroke-width="0.55"/>
          <!-- Right pan (13px equal chains) -->
          <path d="M113,31 L105,44 M113,31 L113,44 M113,31 L121,44" stroke="#7C581F" stroke-width="0.65"/>
          <path d="M104,44 Q113,49 122,44 Z" fill="#CFA042" stroke="#172230" stroke-width="0.65"/>
          <line x1="105" y1="44.5" x2="121" y2="44.5" stroke="#F6DE92" stroke-width="0.55"/>
        </g>
        ${mediumOverlay(8, callout)}
      </svg>`;
    }
    case 9: {
      // MEDIUM 9: Palmeiras Libertadores 1-0 (Dark crowd shadow behind white goal crossbar, impact ripples, radial metallic trophy globe, A-frame pylons)
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s9_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#192840"/>
            <stop offset="100%" stop-color="#3B5577"/>
          </linearGradient>
          <linearGradient id="s9_cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#F5E2A6" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#F5E2A6" stop-opacity="0"/>
          </linearGradient>
          <radialGradient id="s9_globe" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="55%" stop-color="#DCE5EC"/>
            <stop offset="100%" stop-color="#7E93A6"/>
          </radialGradient>
        </defs>
        <rect width="238" height="82" fill="url(#s9_sky)"/>
        <!-- 4 A-frame truss floodlight pylons + translucent cones -->
        ${[34, 62, 114, 144]
          .map(
            (fx) => `
          <polygon points="${fx},20 ${fx - 14},64 ${fx + 14},64" fill="url(#s9_cone)"/>
          <line x1="${fx - 1.8}" y1="48" x2="${fx}" y2="20" stroke="#7D94AB" stroke-width="0.7"/>
          <line x1="${fx + 1.8}" y1="48" x2="${fx}" y2="20" stroke="#7D94AB" stroke-width="0.7"/>
          <rect x="${fx - 4.5}" y="17" width="9" height="4" fill="#FAF3D3" stroke="#172230" stroke-width="0.55"/>`
          )
          .join('')}
        <!-- Art Deco Torre de los Homenajes -->
        <rect x="81" y="13" width="16" height="36" fill="#D8CEBA" stroke="#172230" stroke-width="0.85"/>
        <line x1="85" y1="14" x2="85" y2="48" stroke="#9F8E72" stroke-width="0.5"/>
        <line x1="93" y1="14" x2="93" y2="48" stroke="#9F8E72" stroke-width="0.5"/>
        <rect x="78" y="22" width="22" height="2.4" rx="1" fill="#EFE6D3" stroke="#172230" stroke-width="0.5"/>
        <rect x="79" y="29" width="20" height="2.4" rx="1" fill="#EFE6D3" stroke="#172230" stroke-width="0.5"/>
        <rect x="80" y="36" width="18" height="2.2" rx="1" fill="#EFE6D3" stroke="#172230" stroke-width="0.5"/>
        <line x1="89" y1="7" x2="89" y2="13" stroke="#D8CEBA" stroke-width="0.7"/>
        <!-- Stadium bowl + dark crowd seating band behind goal crossbar so white goal snaps cleanly! -->
        <path d="M10,55 Q88,36 168,55 L168,59 L10,59 Z" fill="#C9BFA9" stroke="#172230" stroke-width="0.75"/>
        <path d="M14,55 Q88,43 164,55 L164,56 L14,56 Z" fill="#253344"/>
        <path d="M22,52 Q88,41 156,52" fill="none" stroke="#475569" stroke-width="2.2" stroke-dasharray="1.5 1.5"/>
        <!-- Alternating striped emerald pitch -->
        <rect x="0" y="55" width="238" height="27" fill="#256F49"/>
        <polygon points="28,55 54,55 46,82 14,82" fill="#398A5C"/>
        <polygon points="82,55 108,55 106,82 76,82" fill="#398A5C"/>
        <polygon points="136,55 162,55 166,82 136,82" fill="#398A5C"/>
        <line x1="0" y1="55" x2="238" y2="55" stroke="#FAF5EA" stroke-width="0.7"/>
        <polygon points="28,71 108,71 118,82 16,82" fill="none" stroke="#FAF5EA" stroke-width="0.65" opacity="0.9"/>
        <!-- Rippling diamond-mesh Goal Net & Tucked Soccer Ball + impact ripples -->
        <path d="M39,71 L43,52.5 L95,52.5 L99,71" fill="#FAF5EA" fill-opacity="0.18" stroke="#FAF5EA" stroke-width="1.45"/>
        <path d="M43,52.5 L49,69 L92,69 L95,52.5 M51,52.5 L56,69 M61,52.5 L64,69 M71,52.5 L72,69 M81,52.5 L80,69 M41,61 H97 M40,66 H98" stroke="#DCE6EE" stroke-width="0.38" opacity="0.75"/>
        <path d="M77,61 A6,6 0 0,0 77,69 M74,62.5 A4,4 0 0,0 74,67.5" fill="none" stroke="#FAF5EA" stroke-width="0.55" opacity="0.7"/>
        <circle cx="84" cy="65" r="4" fill="#FAF5EA" stroke="#172230" stroke-width="0.65"/>
        <polygon points="83,63.5 85,63.5 85.7,65.2 84,66.2 82.3,65.2" fill="#172230"/>
        <rect x="130" y="42" width="2" height="1" fill="#FAF5EA" transform="rotate(20 130 42)"/>
        <rect x="148" y="47" width="2" height="1" fill="#398A5C" transform="rotate(-15 148 47)"/>
        <rect x="160" y="39" width="2" height="1" fill="#F5E2A6" transform="rotate(30 160 39)"/>
        <!-- Copa Libertadores Silver-and-Mahogany Trophy w/ radial metallic globe -->
        <g>
          <ellipse cx="199" cy="78.5" rx="14" ry="2" fill="#0F172A" opacity="0.4"/>
          <rect x="188" y="55" width="22" height="22.5" rx="1" fill="#5C3522" stroke="#172230" stroke-width="0.85"/>
          <rect x="186" y="75" width="26" height="3" fill="#422416" stroke="#172230" stroke-width="0.75"/>
          ${[57, 61.5, 66, 70.5]
            .map(
              (py) =>
                `<rect x="190" y="${py}" width="4" height="2.4" fill="#CFA03E"/><rect x="197" y="${py}" width="4" height="2.4" fill="#CFA03E"/><rect x="204" y="${py}" width="4" height="2.4" fill="#CFA03E"/>`
            )
            .join('')}
          <polygon points="195,55 196.5,48 201.5,48 203,55" fill="#CFD9E0" stroke="#172230" stroke-width="0.7"/>
          <path d="M189,40 C183,35 184,48 193,49 M209,40 C215,35 214,48 205,49" fill="none" stroke="#CFD9E0" stroke-width="1.3"/>
          <circle cx="199" cy="40" r="8.5" fill="url(#s9_globe)" stroke="#172230" stroke-width="0.85"/>
          <path d="M196,34 L200,37 L202,42 L198,46 L195,40 Z" fill="#647D94" opacity="0.6"/>
          <line x1="199" y1="26" x2="199" y2="31.5" stroke="#FAF5EA" stroke-width="1.2"/>
          <circle cx="199" cy="25.5" r="1.4" fill="#FAF5EA" stroke="#172230" stroke-width="0.45"/>
        </g>
        ${mediumOverlay(9, callout)}
      </svg>`;
    }
    case 10: {
      // MEDIUM 10: South Africa State Funeral — Eastern Cape (clipPath wavy draped flag + highlight ridges, organic multi-leaf protea wreath + easel, guard shadows)
      const arches = Array.from({ length: 6 }, (_, i) => {
        const ax = 46 + i * 24;
        return `
          <path d="M${ax},55 L${ax},37 A7,7 0 0,1 ${ax + 14},37 L${ax + 14},55 Z" fill="#2A3746" stroke="#172230" stroke-width="0.65"/>
          <rect x="${ax + 5.5}" y="29" width="3" height="2.5" fill="#C4B497"/>`;
      }).join('');
      const foliageAngles = [0, 40, 80, 120, 160, 200, 240, 280, 320];
      const wreathLeaves = foliageAngles
        .map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const lx = (Math.cos(rad) * 10).toFixed(1);
          const ly = (Math.sin(rad) * 10).toFixed(1);
          return `<ellipse cx="${lx}" cy="${ly}" rx="3.8" ry="2.2" transform="rotate(${deg + 55} ${lx} ${ly})" fill="#4D6853" stroke="#172230" stroke-width="0.45"/>`;
        })
        .join('');
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s10_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#9EB5C9"/>
            <stop offset="100%" stop-color="#ECE5D5"/>
          </linearGradient>
          <clipPath id="s10_flagclip">
            <path d="M79,48 Q119,46 159,48 L161,62.5 C144,64 132,61 119,63 C106,61 93,64 78,62.5 Z"/>
          </clipPath>
        </defs>
        <rect width="238" height="82" fill="url(#s10_sky)"/>
        <path d="M0,45 Q55,33 115,43 Q175,34 238,44 L238,82 L0,82 Z" fill="#7A8E76"/>
        <path d="M0,52 Q70,45 140,51 L238,47 L238,82 L0,82 Z" fill="#5E755B"/>
        <rect x="38" y="25" width="154" height="31" fill="#DFD1B6" stroke="#172230" stroke-width="0.85"/>
        <rect x="36" y="22.5" width="158" height="3" fill="#ECE2CD" stroke="#172230" stroke-width="0.7"/>
        ${arches}
        <rect x="0" y="56" width="238" height="26" fill="#D2C4A8"/>
        <line x1="0" y1="56" x2="238" y2="56" stroke="#172230" stroke-width="0.65"/>
        <!-- Guard ground contact shadows + Honor Guards -->
        <ellipse cx="55" cy="66.5" rx="6" ry="1.3" fill="#172230" opacity="0.28"/>
        <ellipse cx="185" cy="66.5" rx="6" ry="1.3" fill="#172230" opacity="0.28"/>
        <g fill="#1B2A40" stroke="#172230" stroke-width="0.55">
          <rect x="52" y="47" width="6" height="19" rx="1"/>
          <circle cx="55" cy="43.5" r="2.6"/>
          <polygon points="51.5,42 58.5,42 57.5,40 52.5,40" fill="#14181F"/>
          <rect x="52" y="42" width="6" height="0.8" fill="#D69F34"/>
          <circle cx="51.5" cy="57" r="1.1" fill="#FAF5EA"/>
          <rect x="182" y="47" width="6" height="19" rx="1"/>
          <circle cx="185" cy="43.5" r="2.6"/>
          <polygon points="181.5,42 188.5,42 187.5,40 182.5,40" fill="#14181F"/>
          <rect x="182" y="42" width="6" height="0.8" fill="#D69F34"/>
          <circle cx="188.5" cy="57" r="1.1" fill="#FAF5EA"/>
        </g>
        <!-- Bier & Mahogany Casket -->
        <rect x="74" y="67" width="90" height="5.5" fill="#C4B59A" stroke="#172230" stroke-width="0.75"/>
        <rect x="68" y="72.5" width="102" height="4.5" fill="#AD9E82" stroke="#172230" stroke-width="0.75"/>
        <rect x="81" y="61" width="76" height="6" fill="#4D291C" stroke="#172230" stroke-width="0.85"/>
        <line x1="89" y1="64" x2="101" y2="64" stroke="#D69F34" stroke-width="1"/>
        <line x1="114" y1="64" x2="126" y2="64" stroke="#D69F34" stroke-width="1"/>
        <line x1="139" y1="64" x2="151" y2="64" stroke="#D69F34" stroke-width="1"/>
        <!-- Clipped Draped South African Flag w/ dark valleys & lit fold ridges -->
        <g clip-path="url(#s10_flagclip)">
          <rect x="77" y="46" width="86" height="18" fill="#1F6B48"/>
          <polygon points="94,46 162,46 162,53 116,53" fill="#B33229"/>
          <polygon points="116,58 162,58 162,64 95,64" fill="#1D3B6E"/>
          <polyline points="92,46 115,54 162,54" fill="none" stroke="#FAF5EA" stroke-width="1.35"/>
          <polyline points="93,64 115,57 162,57" fill="none" stroke="#FAF5EA" stroke-width="1.35"/>
          <polygon points="78,46 92,46 115,55.5 92,64 78,64" fill="#1F6B48"/>
          <polygon points="78,49 98,55.5 78,62" fill="#1E242B" stroke="#D69F34" stroke-width="1.15"/>
          <path d="M94,47 Q95,55 93,63 M112,47 Q113,55 111,63 M131,47 Q132,55 130,63 M148,47 Q149,55 147,63" stroke="#172230" stroke-width="1.25" opacity="0.28" fill="none"/>
          <path d="M102,47 Q103,55 101,63 M121,47 Q122,55 120,63 M140,47 Q141,55 139,63" stroke="#FAF5EA" stroke-width="0.9" opacity="0.18" fill="none"/>
        </g>
        <path d="M79,48 Q119,46 159,48 L161,62.5 C144,64 132,61 119,63 C106,61 93,64 78,62.5 Z" fill="none" stroke="#172230" stroke-width="0.85"/>
        <!-- Organic Multi-Leaf White Protea & Arum Lily Wreath w/ Easel -->
        <g transform="translate(160,62)">
          <line x1="-5" y1="8" x2="-8" y2="15" stroke="#4D291C" stroke-width="1.2"/>
          <line x1="5" y1="8" x2="8" y2="15" stroke="#4D291C" stroke-width="1.2"/>
          ${wreathLeaves}
          <!-- 3 King Protea blooms w/ notched crown -->
          <polygon points="-6,-10.5 -4,-7 -3,-5 -6,-4 -9,-5 -8,-7" fill="#FAF4E6" stroke="#172230" stroke-width="0.5"/>
          <circle cx="-6" cy="-6.8" r="1.2" fill="#D69F34"/>
          <polygon points="7,-9.5 9,-6 10,-4 7,-3 4,-4 5,-6" fill="#FAF4E6" stroke="#172230" stroke-width="0.5"/>
          <circle cx="7" cy="-5.8" r="1.1" fill="#D69F34"/>
          <polygon points="0,5 2,8.5 3,10.5 0,11.5 -3,10.5 -2,8.5" fill="#FAF4E6" stroke="#172230" stroke-width="0.5"/>
          <circle cx="0" cy="8.5" r="1.1" fill="#D69F34"/>
          <polygon points="-10,1 -6,-2 -7,3" fill="#FAF5EA" stroke="#172230" stroke-width="0.4"/>
          <polygon points="10,2 6,-1 7,4" fill="#FAF5EA" stroke="#172230" stroke-width="0.4"/>
        </g>
        ${mediumOverlay(10, callout)}
      </svg>`;
    }
    default: {
      // MEDIUM 11: Tiangong Crew Handover (Shifted & scaled cleanly clear of CREW HANDOVER pill, white sun-rim & cyan Earth-albedo bounce highlights, gold port collars)
      const solarWing = (x: number, y: number, w: number, h: number) => {
        const cols = 4;
        const rows = 4;
        let grid = '';
        for (let c = 1; c < cols; c++) {
          const gx = x + (w * c) / cols;
          grid += `<line x1="${gx.toFixed(1)}" y1="${y}" x2="${gx.toFixed(1)}" y2="${y + h}" stroke="#D4A13B" stroke-width="0.35"/>`;
        }
        for (let r = 1; r < rows; r++) {
          const gy = y + (h * r) / rows;
          grid += `<line x1="${x}" y1="${gy.toFixed(1)}" x2="${x + w}" y2="${gy.toFixed(1)}" stroke="#9FC4DF" stroke-width="0.3"/>`;
        }
        return `
          <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#224A7A" stroke="#D4A13B" stroke-width="0.8"/>
          ${grid}
          <polygon points="${x},${y} ${x + w * 0.45},${y} ${x},${y + h * 0.5}" fill="#FAF5EA" opacity="0.16"/>`;
      };
      const stars: [number, number, number][] = [
        [34, 15, 0.55], [52, 24, 0.4], [74, 11, 0.7], [96, 17, 0.45], [118, 9, 0.6],
        [136, 20, 0.45], [38, 42, 0.5], [16, 48, 0.65], [218, 30, 0.55], [202, 42, 0.4],
        [62, 50, 0.45], [148, 44, 0.5], [225, 48, 0.65], [84, 34, 0.4], [128, 36, 0.45],
      ];
      const starsSvg = stars
        .map(([sx, sy, sr]) => `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#F6F1E5" opacity="0.88"/>`)
        .join('');
      return `<svg viewBox="0 0 238 82" width="100%" height="82" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s11_space" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0B1322"/>
            <stop offset="100%" stop-color="#14243D"/>
          </linearGradient>
          <radialGradient id="s11_earth" cx="50%" cy="15%" r="80%">
            <stop offset="0%" stop-color="#3B93CF"/>
            <stop offset="45%" stop-color="#1D5A94"/>
            <stop offset="100%" stop-color="#0E2B4F"/>
          </radialGradient>
        </defs>
        <rect width="238" height="82" fill="url(#s11_space)"/>
        ${starsSvg}
        <!-- Curved Sapphire Earth Limb nudged +3px lower so nadir Shenzhou clears halo -->
        <path d="M-16,84 Q119,40 254,84 Z" fill="url(#s11_earth)"/>
        <path d="M-10,81.5 Q119,42 248,81.5" fill="none" stroke="#8CD4EA" stroke-width="3.2" opacity="0.4"/>
        <path d="M-10,81.5 Q119,42 248,81.5" fill="none" stroke="#E8F8FF" stroke-width="1.05" opacity="0.88"/>
        <path d="M18,76 Q58,66 102,73 Q148,68 196,77" fill="none" stroke="#F2EFE6" stroke-width="2.4" opacity="0.58" stroke-linecap="round"/>
        <path d="M44,69 Q84,61 124,67" fill="none" stroke="#F2EFE6" stroke-width="1.6" opacity="0.48" stroke-linecap="round"/>
        <path d="M150,67 Q182,65 212,74" fill="none" stroke="#C8AD82" stroke-width="1.4" opacity="0.32" stroke-linecap="round"/>
        <!-- T-Shaped Tiangong Space Station scaled & dropped clear of top-right CREW HANDOVER pill -->
        <g transform="translate(5, 7.5) scale(0.94)">
          ${solarWing(42, 16, 18, 19)}
          ${solarWing(42, 41, 18, 19)}
          ${solarWing(172, 16, 18, 19)}
          ${solarWing(172, 41, 18, 19)}
          <line x1="51" y1="15" x2="51" y2="61" stroke="#E8E1D3" stroke-width="1.1"/>
          <line x1="181" y1="15" x2="181" y2="61" stroke="#E8E1D3" stroke-width="1.1"/>
          <!-- Wentian & Mengtian labs w/ top sun-rim & bottom cyan albedo highlights -->
          <rect x="53" y="34.5" width="52" height="7" rx="1.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.75"/>
          <rect x="53" y="38.5" width="52" height="3" fill="#6B7D8F"/>
          <line x1="54" y1="35" x2="104" y2="35" stroke="#FFFFFF" stroke-width="0.6" opacity="0.55"/>
          <line x1="54" y1="41.4" x2="104" y2="41.4" stroke="#7CC4E0" stroke-width="0.6"/>
          <rect x="129" y="34.5" width="52" height="7" rx="1.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.75"/>
          <rect x="129" y="38.5" width="52" height="3" fill="#6B7D8F"/>
          <line x1="130" y1="35" x2="180" y2="35" stroke="#FFFFFF" stroke-width="0.6" opacity="0.55"/>
          <line x1="130" y1="41.4" x2="180" y2="41.4" stroke="#7CC4E0" stroke-width="0.6"/>
          <path d="M74,35 V41 M84,35 V41 M148,35 V41 M158,35 V41" stroke="#253649" stroke-width="0.45"/>
          <!-- Gold thermal docking port collars -->
          <rect x="104.5" y="34" width="2.5" height="8" fill="#D4A13B" stroke="#172230" stroke-width="0.4"/>
          <rect x="127" y="34" width="2.5" height="8" fill="#D4A13B" stroke="#172230" stroke-width="0.4"/>
          <polyline points="80,34.5 92,31 104,34.5" fill="none" stroke="#D4A13B" stroke-width="0.85"/>
          <!-- Hub + Tianhe Core -->
          <circle cx="117" cy="38" r="6.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.85"/>
          <circle cx="117" cy="38" r="2.1" fill="#3B5577" stroke="#172230" stroke-width="0.5"/>
          <rect x="112.5" y="18" width="9" height="14" rx="1.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.75"/>
          <rect x="117.5" y="18" width="4" height="14" fill="#6B7D8F"/>
          <!-- Docked Shenzhou-23/24 Crew Capsules -->
          <circle cx="117" cy="47.5" r="3" fill="#FAF5EA" stroke="#172230" stroke-width="0.65"/>
          <polygon points="113.5,51 120.5,51 119.5,56 114.5,56" fill="#465868" stroke="#172230" stroke-width="0.6"/>
          <rect x="103" y="52.5" width="10.5" height="3" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
          <rect x="120.5" y="52.5" width="10.5" height="3" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
          <rect x="114" y="10" width="6" height="6" rx="1" fill="#465868" stroke="#172230" stroke-width="0.6"/>
          <circle cx="117" cy="17" r="2.2" fill="#D4A13B" stroke="#172230" stroke-width="0.5"/>
          <rect x="105" y="11" width="9" height="2.6" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
          <rect x="120" y="11" width="9" height="2.6" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
          <line x1="115" y1="6.5" x2="117" y2="10" stroke="#FAF5EA" stroke-width="0.4"/>
          <line x1="119" y1="6.5" x2="117" y2="10" stroke="#FAF5EA" stroke-width="0.4"/>
        </g>
        ${mediumOverlay(11, callout)}
      </svg>`;
    }
  }
}
