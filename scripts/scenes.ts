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
    <rect x="0.4" y="0.4" width="323.2" height="103.2" fill="none" stroke="#172230" stroke-width="0.75"/>
    <rect x="1.4" y="1.4" width="321.2" height="101.2" fill="none" stroke="#FAF5EA" stroke-width="0.45" opacity="0.5"/>
    <circle cx="15.6" cy="15.8" r="9.6" fill="#0E1624" opacity="0.28"/>
    <circle cx="15" cy="15" r="9.4" fill="#FFFFFF" stroke="#B22222" stroke-width="1.8"/>
    <text x="15" y="18.7" text-anchor="middle" font-family="Georgia,serif" font-size="10.8" font-weight="700" fill="#111111">${id}</text>
    <rect x="${x + 0.6}" y="5.8" width="${w}" height="15.5" rx="2" fill="#0E1624" opacity="0.28"/>
    <rect x="${x}" y="5" width="${w}" height="15.5" rx="2" fill="#14181F" stroke="#FAF5EA" stroke-width="0.6" opacity="0.96"/>
    <text x="${x + w / 2}" y="15.5" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="8.0" font-weight="700" letter-spacing="0.4" fill="#FAF5EA">${txt}</text>`;
}

function mediumOverlay(id: number, callout: string): string {
  const txt = escText(callout.toUpperCase());
  const w = Math.max(56, Math.round(txt.length * 4.6 + 11));
  const x = 233 - w;
  return `
    <rect x="0.4" y="0.4" width="237.2" height="61.2" fill="none" stroke="#172230" stroke-width="0.75"/>
    <circle cx="12.5" cy="12.6" r="8.0" fill="#0E1624" opacity="0.28"/>
    <circle cx="12" cy="12" r="7.8" fill="#FFFFFF" stroke="#14181F" stroke-width="1.5"/>
    <text x="12" y="15.1" text-anchor="middle" font-family="Georgia,serif" font-size="9.0" font-weight="700" fill="#111111">${id}</text>
    <rect x="${x + 0.5}" y="4.6" width="${w}" height="12.8" rx="2" fill="#0E1624" opacity="0.26"/>
    <rect x="${x}" y="4" width="${w}" height="12.8" rx="2" fill="#14181F" stroke="#FAF5EA" stroke-width="0.55" opacity="0.96"/>
    <text x="${x + w / 2}" y="12.8" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="6.7" font-weight="700" letter-spacing="0.35" fill="#FAF5EA">${txt}</text>`;
}

export function renderHeroScene(s: SceneInput): string {
  const callout = s.callout ?? '';
  if (s.id === 1) {
    // HERO 1: Taiwan Local Elections (324x104, bright Pacific daylight sky, bold Taipei 101, booth+ballot, clean Taiwan island, large seat bar w/ zero micro clutter)
    const tiers = [
      { y: 65, h: 9.5, wb: 17, wt: 20.5 },
      { y: 57, h: 8, wb: 16, wt: 19.5 },
      { y: 49, h: 8, wb: 15, wt: 18.5 },
      { y: 41, h: 8, wb: 14, wt: 17.5 },
      { y: 33, h: 8, wb: 13.5, wt: 16.5 },
      { y: 25, h: 8, wb: 12.5, wt: 15.5 },
      { y: 18, h: 7, wb: 11.5, wt: 14.5 },
      { y: 11.5, h: 6.5, wb: 10.5, wt: 13 },
    ];
    const cx = 56;
    const t101Svg = tiers
      .map((t) => {
        const y0 = t.y + t.h;
        const xbl = cx - t.wb / 2;
        const xbr = cx + t.wb / 2;
        const xtl = cx - t.wt / 2;
        const xtr = cx + t.wt / 2;
        return `
          <polygon points="${xbl},${y0} ${cx},${y0} ${cx},${t.y} ${xtl},${t.y}" fill="#7CAAB0" stroke="#172230" stroke-width="0.65"/>
          <polygon points="${cx},${y0} ${xbr},${y0} ${xtr},${t.y} ${cx},${t.y}" fill="#3E6B74" stroke="#172230" stroke-width="0.65"/>
          <line x1="${xbl + 2.5}" y1="${y0}" x2="${xtl + 3}" y2="${t.y}" stroke="#253649" stroke-width="0.35" opacity="0.5"/>
          <line x1="${xbr - 2.5}" y1="${y0}" x2="${xtr - 3}" y2="${t.y}" stroke="#D6AE60" stroke-width="0.35" opacity="0.55"/>
          <circle cx="${xtl + 1.3}" cy="${t.y + 1.7}" r="1.0" fill="#D6AE60" stroke="#172230" stroke-width="0.3"/>
          <circle cx="${xtr - 1.3}" cy="${t.y + 1.7}" r="1.0" fill="#D6AE60" stroke="#172230" stroke-width="0.3"/>`;
      })
      .join('');
    const segs = Array.from({ length: 22 }, (_, i) => {
      const fill = i < 11 ? '#3B77AD' : i === 11 ? '#D49B3E' : '#379468';
      return `<rect x="${168 + i * 6.4}" y="86.5" width="5.4" height="5.5" rx="0.5" fill="${fill}" stroke="#0F172A" stroke-width="0.35"/>`;
    }).join('');
    return `<svg viewBox="0 0 324 104" width="100%" height="102" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="s1_sky" x1="0" y1="0" x2="0.1" y2="1">
          <stop offset="0%" stop-color="#72A4CE"/>
          <stop offset="58%" stop-color="#C4DFEE"/>
          <stop offset="100%" stop-color="#F6EAD4"/>
        </linearGradient>
      </defs>
      <rect width="324" height="104" fill="url(#s1_sky)"/>
      <path d="M0,79 Q42,69 86,76 Q135,66 190,74 Q255,67 324,75 L324,104 L0,104 Z" fill="#5A7A94" opacity="0.55"/>
      <rect x="0" y="84" width="324" height="20" fill="#2A3B4C"/>
      <line x1="0" y1="84" x2="324" y2="84" stroke="#E2D9C7" stroke-width="0.55"/>
      <!-- Taipei 101 -->
      <line x1="${cx}" y1="3" x2="${cx}" y2="11.5" stroke="#172230" stroke-width="1.15"/>
      <rect x="${cx - 4}" y="8.5" width="8" height="3" fill="#5B878B" stroke="#172230" stroke-width="0.6"/>
      <circle cx="${cx}" cy="3" r="1.15" fill="#DC2626"/>
      ${t101Svg}
      <polygon points="44,86 68,86 65,74.5 47,74.5" fill="#4B6E75" stroke="#172230" stroke-width="0.8"/>
      <rect x="40" y="83" width="32" height="4" fill="#2A3E4A" stroke="#172230" stroke-width="0.7"/>
      <!-- Wooden Polling Booth & Linen Curtain -->
      <polygon points="88,90 88,42 106,38.5 106,86" fill="#B87E43" stroke="#172230" stroke-width="0.9"/>
      <polygon points="106,38.5 135,38.5 135,86 106,86" fill="#7A4F26" stroke="#172230" stroke-width="0.9"/>
      <line x1="94" y1="41" x2="94" y2="88" stroke="#6E4420" stroke-width="0.4" opacity="0.6"/>
      <line x1="100" y1="40" x2="100" y2="87" stroke="#6E4420" stroke-width="0.4" opacity="0.6"/>
      <path d="M107,40 L134,40 L136,74 C130,76 124,73 119,75 C114,73 109,76 106,74 Z" fill="#EDE4D0" stroke="#172230" stroke-width="0.8"/>
      <path d="M113,40 Q114,57 113,74 M120,40 Q121,57 120,75 M127,40 Q128,57 127,74" stroke="#8C7E65" stroke-width="0.5" fill="none"/>
      <line x1="105" y1="39.8" x2="136" y2="39.8" stroke="#172230" stroke-width="0.95"/>
      <!-- Isometric Ballot Box + Stamped Ballot -->
      <rect x="110" y="64" width="32" height="29" fill="#DCE4EA" stroke="#172230" stroke-width="1.05"/>
      <polygon points="142,64 150,59.5 150,88.5 142,93" fill="#9BB0BF" stroke="#172230" stroke-width="0.9"/>
      <polygon points="110,64 118,59.5 150,59.5 142,64" fill="#EFF4F7" stroke="#172230" stroke-width="0.9"/>
      <rect x="117" y="61" width="21" height="1.8" rx="0.7" fill="#172230"/>
      <rect x="123" y="66" width="5.5" height="4" rx="0.5" fill="#D6AE60" stroke="#172230" stroke-width="0.5"/>
      <rect x="114" y="74" width="24" height="13" rx="1" fill="#FAF5EA" stroke="#7A8D9C" stroke-width="0.5"/>
      <text x="126" y="83" text-anchor="middle" font-family="Georgia,serif" font-size="7.2" font-weight="700" fill="#172230">VOTE</text>
      <g transform="rotate(-7 129 53)">
        <rect x="119" y="40" width="17" height="21" fill="#FAF5EA" stroke="#172230" stroke-width="0.9"/>
        <line x1="122" y1="45" x2="133" y2="45" stroke="#64748B" stroke-width="0.5"/>
        <line x1="122" y1="50" x2="133" y2="50" stroke="#64748B" stroke-width="0.5"/>
        <line x1="122" y1="55" x2="133" y2="55" stroke="#64748B" stroke-width="0.5"/>
        <circle cx="126" cy="45" r="2.8" fill="none" stroke="#B83B2A" stroke-width="1.15"/>
        <path d="M124.5,45 L126,46.4 L128.1,43.5" fill="none" stroke="#B83B2A" stroke-width="0.95"/>
      </g>
      <!-- Clean Iconic Taiwan Map (larger, bolder, zero micro-label clutter!) -->
      <g transform="translate(208,15) scale(0.72)">
        <ellipse cx="42" cy="42" rx="34" ry="40" fill="#172230" opacity="0.14"/>
        <circle cx="8" cy="49" r="2.2" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.7"/>
        <circle cx="6" cy="53" r="1.4" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.6"/>
        <path d="M51,1 C64,5 70,17 65,33 C62,48 56,64 47,80 C43,83 39,77 33,67 C25,58 18,48 18,37 C20,22 33,7 51,1 Z" fill="none" stroke="#FAF5EA" stroke-width="0.8" stroke-dasharray="2.5 2"/>
        <path d="M50,4 C59,7 64,14 63,24 C56,28 49,29 42,27 C34,26 28,23 26,18 C32,10 40,5 50,4 Z" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.8"/>
        <path d="M42,27 C49,29 56,28 63,24 C61,40 56,54 50,64 C44,61 41,54 41,42 Z" fill="#2C5B87" stroke="#F6F1E5" stroke-width="0.8"/>
        <path d="M26,18 C31,22 36,25 42,27 L41,37 C32,37 25,35 21,31 C22,26 24,22 26,18 Z" fill="#C99034" stroke="#F6F1E5" stroke-width="0.8"/>
        <path d="M21,31 C28,35 35,37 41,37 C41,51 44,61 50,64 C47,73 44,79 42,80 C37,79 34,70 28,61 C22,52 19,43 21,31 Z" fill="#2D7A57" stroke="#F6F1E5" stroke-width="0.8"/>
        <path d="M50,4 C59,7 64,14 63,24 C61,40 56,54 50,64 C47,73 44,79 42,80 C37,79 34,70 28,61 C22,52 19,43 21,31 C22,22 34,8 50,4 Z" fill="none" stroke="#172230" stroke-width="1.2"/>
        <circle cx="48" cy="11" r="3.2" fill="#FAF5EA" stroke="#172230" stroke-width="0.9"/>
        <circle cx="30" cy="39" r="3.0" fill="#FACC15" stroke="#172230" stroke-width="0.9"/>
      </g>
      <!-- High-Contrast Plinth: 22-Seat Bar + Taipei Mayoral Split -->
      <rect x="164" y="74.5" width="150" height="27.5" rx="2" fill="#172230" stroke="#FAF5EA" stroke-width="0.55"/>
      <text x="168" y="83.5" font-family="Segoe UI,Arial,sans-serif" font-size="7.4" font-weight="700" fill="#FAF5EA" letter-spacing="0.2">KMT 11 · IND. 1 · DPP 10 (OF 22)</text>
      ${segs}
      <text x="168" y="99.5" font-family="Segoe UI,Arial,sans-serif" font-size="5.8" font-weight="700" fill="#CBD5E1">TAIPEI:</text>
      <rect x="192" y="94" width="66" height="6.2" rx="0.8" fill="#3B77AD"/>
      <rect x="259" y="94" width="51" height="6.2" rx="0.8" fill="#379468"/>
      <text x="194.5" y="99.1" font-family="Segoe UI,Arial,sans-serif" font-size="5.6" font-weight="700" fill="#FAF5EA">53.7% KMT</text>
      <text x="307.5" y="99.1" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="5.6" font-weight="700" fill="#FAF5EA">45.7% DPP</text>
      ${heroOverlay(1, callout)}
    </svg>`;
  }

  if (s.id === 2) {
    // HERO 2: Asadabad School Blast (324x104, bright dry Kunar daylight, schoolhouse w/ plaster crack & wooden desk glimpse, Red Crescent ambulance, multi-lobed cumulus plume)
    return `<svg viewBox="0 0 324 104" width="100%" height="102" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="s2_sky" x1="0" y1="0" x2="0.1" y2="1">
          <stop offset="0%" stop-color="#DFBA8C"/>
          <stop offset="55%" stop-color="#F2DFBE"/>
          <stop offset="100%" stop-color="#FAF0DC"/>
        </linearGradient>
        <radialGradient id="s2_glow" cx="50%" cy="65%" r="55%">
          <stop offset="0%" stop-color="#F5B756"/>
          <stop offset="50%" stop-color="#D9682C"/>
          <stop offset="100%" stop-color="#4A3E39" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="324" height="104" fill="url(#s2_sky)"/>
      <polygon points="0,63 44,34 84,52 130,23 176,46 214,27 252,44 292,30 324,42 324,84 0,84" fill="#92A1AC" stroke="#5E7180" stroke-width="0.55"/>
      <polygon points="130,23 176,46 145,66 108,60" fill="#637583"/>
      <path d="M0,74 L62,57 L126,66 L188,54 L254,65 L324,59 L324,86 L0,86 Z" fill="#968164" stroke="#172230" stroke-width="0.5"/>
      <rect x="0" y="81" width="324" height="23" fill="#D9C49E"/>
      <line x1="0" y1="81" x2="324" y2="81" stroke="#172230" stroke-width="0.65"/>
      <!-- Coursed Adobe/Masonry Schoolhouse w/ buckled rafters & plaster crack -->
      <rect x="26" y="42" width="96" height="39" fill="#EAE0C8" stroke="#172230" stroke-width="1.1"/>
      <rect x="122" y="44" width="11" height="37" fill="#C7B28E" stroke="#172230" stroke-width="0.9"/>
      <path d="M26,51 H122 M26,59 H122 M26,67 H122 M52,42 V51 M86,42 V51 M64,51 V59" stroke="#B49B74" stroke-width="0.45"/>
      <polyline points="116,45 113.5,51 117.5,57 114.5,64 117,71" fill="none" stroke="#3D3228" stroke-width="0.7"/>
      <polygon points="20,43 74,23 114,39 110,43" fill="#465868" stroke="#172230" stroke-width="1"/>
      <line x1="34" y1="41" x2="74" y2="27" stroke="#859BAD" stroke-width="0.5"/>
      <line x1="92" y1="41" x2="74" y2="27" stroke="#859BAD" stroke-width="0.5"/>
      <polygon points="103,43 111,34 129,40 122,44" fill="#5A4534" stroke="#172230" stroke-width="0.75"/>
      <line x1="107" y1="42" x2="115" y2="32" stroke="#7A4F26" stroke-width="1.3"/>
      <line x1="114" y1="43" x2="123" y2="34" stroke="#7A4F26" stroke-width="1.2"/>
      <!-- 3 arched veranda bays w/ wooden desk silhouette inside left bay -->
      <path d="M36,81 L36,63 Q42,54 48,63 L48,81 Z" fill="#2A3644" stroke="#172230" stroke-width="0.7"/>
      <rect x="38" y="73" width="8" height="4" fill="#8C5D34"/>
      <path d="M68,81 L68,62 Q74,53 80,62 L80,81 Z" fill="#2A3644" stroke="#172230" stroke-width="0.7"/>
      <path d="M100,81 L100,63 Q106,54 112,63 L112,81 Z" fill="#2A3644" stroke="#172230" stroke-width="0.7"/>
      <rect x="34" y="47" width="13" height="8.5" fill="#BBD1DF" stroke="#172230" stroke-width="0.75"/>
      <path d="M40.5,47 V55.5 M34,51.2 H47" stroke="#172230" stroke-width="0.5"/>
      <rect x="98" y="47" width="13" height="8.5" fill="#232B35" stroke="#172230" stroke-width="0.75"/>
      <polygon points="99,48 104,52 101,55" fill="#FAF5EA"/>
      <polygon points="106,48 110,51 108,54" fill="#FAF5EA"/>
      <!-- Multi-Lobed Scalloped Cumulus Blast Plume (kept cleanly below top-right pill y=21!) -->
      <g>
        <circle cx="242" cy="39" r="15.5" fill="#2C333D" stroke="#172230" stroke-width="0.8"/>
        <circle cx="266" cy="38" r="14" fill="#2C333D" stroke="#172230" stroke-width="0.8"/>
        <circle cx="288" cy="48" r="12" fill="#3B424D" stroke="#172230" stroke-width="0.75"/>
        <circle cx="223" cy="52" r="12" fill="#3D444F" stroke="#172230" stroke-width="0.75"/>
        <circle cx="255" cy="48" r="14.5" fill="#5A5E66"/>
        <circle cx="275" cy="56" r="12.5" fill="#5A5E66"/>
        <circle cx="236" cy="60" r="11" fill="#6D6C6E"/>
        <path d="M227,38 A14,14 0 0,1 253,27 A12,12 0 0,1 274,29 C264,31 256,35 249,41 Z" fill="#DFCAA8" opacity="0.82"/>
        <polygon points="234,78 240,61 262,61 268,78" fill="#423C3A"/>
        <ellipse cx="250" cy="70" rx="16" ry="10" fill="url(#s2_glow)"/>
        <polygon points="239,76 242,67 247,70 251,63 256,69 261,65 262,76" fill="#D9682C"/>
        <polygon points="244,76 247,69 251,66 256,71 257,76" fill="#F5B756"/>
      </g>
      <polygon points="200,83 208,71 228,68 244,73 268,67 282,75 292,83" fill="#3D3834" stroke="#172230" stroke-width="0.85"/>
      <polygon points="214,83 224,74 242,77 259,72 272,83" fill="#635B53" stroke="#172230" stroke-width="0.65"/>
      <!-- Detailed 4x4 Emergency Ambulance w/ Red Crescent -->
      <ellipse cx="163" cy="88" rx="26" ry="2.4" fill="#6E5D45" opacity="0.52"/>
      <rect x="137" y="66" width="33" height="18" rx="1.5" fill="#FAF5EA" stroke="#172230" stroke-width="1"/>
      <rect x="137" y="76" width="33" height="2.4" fill="#266468"/>
      <polygon points="170,69 181,69 188,75 188,84 170,84" fill="#3A7175" stroke="#172230" stroke-width="1"/>
      <line x1="170" y1="71" x2="170" y2="83" stroke="#172230" stroke-width="0.65"/>
      <polygon points="173,70.5 180,70.5 184.5,75.5 173,75.5" fill="#BBD1DF" stroke="#172230" stroke-width="0.6"/>
      <line x1="176" y1="75" x2="178.5" y2="71.5" stroke="#172230" stroke-width="0.45"/>
      <rect x="185.5" y="80.8" width="2.3" height="2" fill="#E69F45"/>
      <rect x="149" y="63" width="8.5" height="3" rx="1" fill="#C4532D" stroke="#172230" stroke-width="0.55"/>
      <path d="M155,68.8 A3.1,3.1 0 1,0 155,74.4 A2.3,2.3 0 1,1 155,68.8 Z" fill="#B22222"/>
      <circle cx="146.5" cy="84.5" r="4.2" fill="#172230"/>
      <circle cx="146.5" cy="84.5" r="2.0" fill="#CFD8DF"/>
      <circle cx="180" cy="84.5" r="4.2" fill="#172230"/>
      <circle cx="180" cy="84.5" r="2.0" fill="#CFD8DF"/>
      ${heroOverlay(2, callout)}
    </svg>`;
  }

  // HERO 3: Russia-Ukraine Drones & Deep Oil Strikes (324x104, bright dawn rim, crisp open-lattice HV pylon, true-circle Hortonspheres, multi-lobe smoke, crisp Shaheds)
  return `<svg viewBox="0 0 324 104" width="100%" height="102" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="s3_sky" x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0%" stop-color="#101B2E"/>
        <stop offset="58%" stop-color="#213958"/>
        <stop offset="100%" stop-color="#3F5C80"/>
      </linearGradient>
      <linearGradient id="s3_beam" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0%" stop-color="#E8D8A6" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="#E8D8A6" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="s3_fire" cx="50%" cy="62%" r="55%">
        <stop offset="0%" stop-color="#FAD47A"/>
        <stop offset="45%" stop-color="#D95E2E"/>
        <stop offset="100%" stop-color="#1E2B3C" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="s3_sphere" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#B0C4D4"/>
        <stop offset="55%" stop-color="#506980"/>
        <stop offset="100%" stop-color="#202D3C"/>
      </radialGradient>
    </defs>
    <rect width="324" height="104" fill="url(#s3_sky)"/>
    <polygon points="104,91 140,14 178,14" fill="url(#s3_beam)"/>
    <polygon points="122,91 200,20 232,20" fill="url(#s3_beam)"/>
    <rect x="0" y="90" width="324" height="14" fill="#101824"/>
    <line x1="0" y1="90" x2="324" y2="90" stroke="#7D99B2" stroke-width="0.65"/>
    <!-- Ukrainian HV Open-Lattice Pylon -->
    <g fill="none">
      <line x1="48" y1="92" x2="62" y2="28" stroke="#A8C0D6" stroke-width="1.2"/>
      <line x1="82" y1="92" x2="68" y2="28" stroke="#A8C0D6" stroke-width="1.15"/>
      <line x1="82" y1="92" x2="68" y2="28" stroke="#E59B38" stroke-width="0.6" opacity="0.72"/>
      <line x1="62" y1="28" x2="68" y2="28" stroke="#A8C0D6" stroke-width="1"/>
      <path d="M51,78 L79,78 M54,64 L76,64 M57,50 L73,50 M60,38 L70,38" stroke="#89A4BD" stroke-width="0.65"/>
      <path d="M49,91 L79,78 M81,91 L51,78 M51,78 L76,64 M79,78 L54,64 M54,64 L73,50 M76,64 L57,50 M57,50 L70,38 M73,50 L60,38" stroke="#89A4BD" stroke-width="0.65"/>
      <polygon points="36,41 94,41 84,38 46,38" fill="#3B5166" stroke="#A8C0D6" stroke-width="0.75"/>
      <polygon points="43,30 87,30 79,27.5 51,27.5" fill="#3B5166" stroke="#A8C0D6" stroke-width="0.75"/>
      <circle cx="65" cy="26.5" r="1.25" fill="#E04632"/>
      <path d="M38,41 V47 M45,30 V36 M92,41 V47 M85,30 V36" stroke="#CBD8E6" stroke-width="0.85"/>
      <path d="M0,52 Q19,51 38,47 M0,39 Q22,39 45,36 M92,47 Q124,54 158,60" stroke="#9FB8CE" stroke-width="0.7"/>
    </g>
    <ellipse cx="268" cy="67" rx="44" ry="27" fill="url(#s3_fire)"/>
    <g>
      <line x1="164" y1="70" x2="298" y2="70" stroke="#859BAD" stroke-width="1.2"/>
      <rect x="172" y="33" width="12" height="57" rx="2.5" fill="#354A5E" stroke="#172230" stroke-width="0.85"/>
      <line x1="183" y1="35" x2="183" y2="89" stroke="#E59B38" stroke-width="0.85" opacity="0.75"/>
      <path d="M169,43 H187 M169,55 H187 M169,67 H187" stroke="#A8BDCE" stroke-width="0.85"/>
      <rect x="193" y="25" width="14" height="65" rx="3" fill="#3E556B" stroke="#172230" stroke-width="0.9"/>
      <line x1="206" y1="27" x2="206" y2="89" stroke="#FAD47A" stroke-width="0.9" opacity="0.8"/>
      <path d="M190,37 H210 M190,49 H210 M190,62 H210 M190,74 H210" stroke="#A8BDCE" stroke-width="0.85"/>
      <polygon points="217,90 221,32 223,32 227,90" fill="none" stroke="#859BAD" stroke-width="0.75"/>
      <path d="M222,32 C219,28 224,25 229,27 C226,30 224,31 222,32 Z" fill="#F2AA4C"/>
      <rect x="272" y="69" width="38" height="21" fill="#2E4154" stroke="#172230" stroke-width="0.85"/>
      <polygon points="272,69 291,64 310,69" fill="#506980" stroke="#172230" stroke-width="0.75"/>
      <!-- Multi-Lobe Wind-Sheared Smoke -->
      <circle cx="268" cy="51" r="12" fill="#1D2634" opacity="0.88"/>
      <circle cx="252" cy="43" r="10.5" fill="#253040" opacity="0.86"/>
      <circle cx="235" cy="36" r="9" fill="#2D394A" opacity="0.82"/>
      <circle cx="215" cy="32" r="7.5" fill="#2D394A" opacity="0.7"/>
      <path d="M256,70 L252,55 L262,60 L267,46 L273,61 L282,54 L276,70 Z" fill="#D95026"/>
      <path d="M260,70 L259,59 L265,62 L268,52 L272,63 L275,70 Z" fill="#F4B248"/>
      <!-- True-Circle Hortonsphere LPG tanks -->
      <line x1="229" y1="77" x2="227" y2="90" stroke="#859BAD" stroke-width="0.95"/>
      <line x1="241" y1="77" x2="241" y2="90" stroke="#859BAD" stroke-width="0.95"/>
      <line x1="253" y1="77" x2="255" y2="90" stroke="#859BAD" stroke-width="0.95"/>
      <circle cx="241" cy="72" r="10.5" fill="url(#s3_sphere)" stroke="#172230" stroke-width="0.9"/>
      <path d="M249.5,65 A10.5,10.5 0 0,1 249.5,79" fill="none" stroke="#F4B248" stroke-width="0.9" opacity="0.8"/>
      <path d="M230.5,72 H251.5" stroke="#9FB2C2" stroke-width="0.45" opacity="0.75"/>
      <line x1="292" y1="80" x2="290" y2="90" stroke="#859BAD" stroke-width="0.85"/>
      <line x1="308" y1="80" x2="310" y2="90" stroke="#859BAD" stroke-width="0.85"/>
      <circle cx="300" cy="77" r="8.5" fill="url(#s3_sphere)" stroke="#172230" stroke-width="0.85"/>
      <rect x="220" y="86" width="94" height="4" fill="#1F2D3B" stroke="#172230" stroke-width="0.65"/>
    </g>
    <path d="M108,90 Q146,45 184,24" fill="none" stroke="#E59B38" stroke-width="1.15" stroke-dasharray="2.5 2.5"/>
    <path d="M126,90 Q166,56 202,34" fill="none" stroke="#E8D8A6" stroke-width="0.9" stroke-dasharray="2.2 2.8"/>
    <path d="M167,30 L174,30 M170.5,26.5 L170.5,33.5" stroke="#FAD47A" stroke-width="0.85"/>
    <!-- 4 Crisp Delta-Wing Shahed UAVs -->
    <polygon points="124,26 108,20 111,23.5 107,26" fill="#2E4158" stroke="#F4E4B0" stroke-width="0.85"/>
    <polygon points="166,46 148,39 151,43 147,46" fill="#2E4158" stroke="#F4E4B0" stroke-width="0.85"/>
    <polygon points="196,28 182,23 184,26 181,28.5" fill="#2E4158" stroke="#F4B248" stroke-width="0.8"/>
    <polygon points="142,17 131,13 133,15.5 130,17.5" fill="#2E4158" stroke="#F4E4B0" stroke-width="0.75"/>
    ${heroOverlay(3, callout)}
  </svg>`;
}

export function renderMediumScene(s: SceneInput): string {
  const callout = s.callout ?? '';
  switch (s.id) {
    case 4: {
      // MEDIUM 4: Victoria Election (238x62, bright sunlit sky, 10 fluted Parliament columns, leftward Vic flag, slate-roofed W-class green-gold tram & pantograph)
      const cols = Array.from({ length: 10 }, (_, i) => {
        const cx = 114 + i * 9.8;
        return `
          <rect x="${cx}" y="25" width="4.4" height="19" fill="#F2EAD5" stroke="#172230" stroke-width="0.5"/>
          <line x1="${cx + 1.5}" y1="25.5" x2="${cx + 1.5}" y2="43.5" stroke="#9E8D72" stroke-width="0.35"/>
          <line x1="${cx + 3}" y1="25.5" x2="${cx + 3}" y2="43.5" stroke="#9E8D72" stroke-width="0.35"/>`;
      }).join('');
      const tramWins = Array.from({ length: 7 }, (_, i) => {
        const wx = 31 + i * 9.5;
        return `<rect x="${wx}" y="35" width="7.2" height="7" rx="0.9" fill="#2A4A5E" stroke="#172230" stroke-width="0.5"/>`;
      }).join('');
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s4_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7EB2D8"/>
            <stop offset="100%" stop-color="#F0EAD8"/>
          </linearGradient>
        </defs>
        <rect width="238" height="62" fill="url(#s4_sky)"/>
        <rect x="0" y="48" width="238" height="14" fill="#465666"/>
        <line x1="0" y1="48" x2="238" y2="48" stroke="#172230" stroke-width="0.65"/>
        <line x1="0" y1="55.5" x2="238" y2="55.5" stroke="#232E3A" stroke-width="1.2"/>
        <line x1="0" y1="55.2" x2="238" y2="55.2" stroke="#DCE4EA" stroke-width="0.4"/>
        <line x1="0" y1="59.5" x2="238" y2="59.5" stroke="#232E3A" stroke-width="1.2"/>
        <line x1="0" y1="22" x2="122" y2="22" stroke="#253649" stroke-width="0.5"/>
        <!-- Parliament House Melbourne -->
        <rect x="96" y="21" width="132" height="27" fill="#E3D7BF" stroke="#172230" stroke-width="0.85"/>
        <rect x="110" y="25" width="100" height="19" fill="#263748"/>
        <line x1="156" y1="7" x2="156" y2="16" stroke="#172230" stroke-width="0.75"/>
        <rect x="144" y="7" width="12" height="6" fill="#1B365D" stroke="#172230" stroke-width="0.4"/>
        <circle cx="147.2" cy="10" r="1.05" fill="#D6AE60"/>
        <rect x="96" y="19" width="132" height="2.6" fill="#EFE6D3" stroke="#172230" stroke-width="0.6"/>
        <polygon points="124,20 162,12.5 200,20" fill="#ECE2CC" stroke="#172230" stroke-width="0.8"/>
        ${cols}
        <rect x="102" y="44" width="120" height="2" fill="#6F7D89" stroke="#172230" stroke-width="0.35"/>
        <rect x="100" y="46" width="124" height="2" fill="#5B6875" stroke="#172230" stroke-width="0.35"/>
        <!-- Heritage Green-and-Gold W-Class Tram w/ Slate Roof & Pantograph -->
        <polygon points="60,28 68,22 76,28 68,30.5" fill="none" stroke="#253649" stroke-width="0.65"/>
        <line x1="63" y1="22" x2="73" y2="22" stroke="#172230" stroke-width="0.85"/>
        <rect x="36" y="28.5" width="64" height="3.2" rx="1.2" fill="#4E5D6C" stroke="#172230" stroke-width="0.7"/>
        <rect x="27" y="31.5" width="84" height="22" rx="2" fill="#EFE6D2" stroke="#172230" stroke-width="0.95"/>
        <rect x="27" y="43.5" width="84" height="10" rx="1" fill="#1E563F" stroke="#172230" stroke-width="0.8"/>
        <line x1="28" y1="45" x2="110" y2="45" stroke="#CFA03E" stroke-width="1"/>
        <line x1="28" y1="51" x2="110" y2="51" stroke="#CFA03E" stroke-width="0.75"/>
        ${tramWins}
        <rect x="59.5" y="34.5" width="16.5" height="18.5" fill="none" stroke="#172230" stroke-width="0.65"/>
        <line x1="67.7" y1="34.5" x2="67.7" y2="53" stroke="#172230" stroke-width="0.5"/>
        <circle cx="108.5" cy="48" r="1.9" fill="#CFA03E" stroke="#172230" stroke-width="0.5"/>
        <circle cx="41" cy="54.8" r="2.2" fill="#172230" stroke="#9FB2C2" stroke-width="0.55"/>
        <circle cx="51" cy="54.8" r="2.2" fill="#172230" stroke="#9FB2C2" stroke-width="0.55"/>
        <circle cx="85" cy="54.8" r="2.2" fill="#172230" stroke="#9FB2C2" stroke-width="0.55"/>
        <circle cx="95" cy="54.8" r="2.2" fill="#172230" stroke="#9FB2C2" stroke-width="0.55"/>
        ${mediumOverlay(4, callout)}
      </svg>`;
    }
    case 5: {
      // MEDIUM 5: Myanmar Wedding Airstrike (238x62, bright warm daylight, Shan hills + 2 stilt-huts + stupa, marquee w/ cloth folds & bunting, overturned bench, banking jet, multi-lobe dust column)
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s5_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#E2C498"/>
            <stop offset="100%" stop-color="#F7ECD8"/>
          </linearGradient>
        </defs>
        <rect width="238" height="62" fill="url(#s5_sky)"/>
        <path d="M0,40 Q46,27 96,36 Q142,24 188,33 L238,26 L238,62 L0,62 Z" fill="#738766" stroke="#172230" stroke-width="0.5"/>
        <path d="M0,44 Q62,37 124,44 L238,38 L238,62 L0,62 Z" fill="#5E7354"/>
        <!-- 2 tiny bamboo hillside stilt-huts + Golden ridge stupa -->
        <rect x="206" y="34" width="9" height="5" fill="#8C6C3F" stroke="#172230" stroke-width="0.4"/>
        <polygon points="204,34 210.5,30 217,34" fill="#A68251" stroke="#172230" stroke-width="0.4"/>
        <rect x="219" y="32" width="8" height="4.5" fill="#8C6C3F" stroke="#172230" stroke-width="0.4"/>
        <polygon points="217.5,32 223,28.5 228.5,32" fill="#A68251" stroke="#172230" stroke-width="0.4"/>
        <polygon points="193,33 200,33 198.5,28.5 194.5,28.5" fill="#CFA03B" stroke="#172230" stroke-width="0.5"/>
        <path d="M194.5,28.5 Q196.5,23.5 196.5,20.5 Q196.5,23.5 198.5,28.5 Z" fill="#E5BA54" stroke="#172230" stroke-width="0.5"/>
        <rect x="0" y="46" width="238" height="16" fill="#A66A48"/>
        <line x1="0" y1="46" x2="238" y2="46" stroke="#172230" stroke-width="0.6"/>
        <!-- Banking Jet -->
        <g transform="translate(65,14) rotate(-14)">
          <path d="M0,0 L16,-1.8 L23,0 L16,1.8 Z" fill="#2A3644" stroke="#172230" stroke-width="0.6"/>
          <polygon points="7,-1 13,-5.2 16,-1" fill="#3D4E60" stroke="#172230" stroke-width="0.5"/>
          <polygon points="6,1 12,5.2 15,1" fill="#1F2935" stroke="#172230" stroke-width="0.5"/>
          <line x1="-15" y1="0.4" x2="0" y2="0.4" stroke="#FAF5EA" stroke-width="0.65" stroke-dasharray="2.5 1.5"/>
        </g>
        <!-- Multi-Lobed Dust & Smoke Blast Column (strictly below y=18!) -->
        <circle cx="158" cy="26" r="8.5" fill="#2D343E" stroke="#172230" stroke-width="0.65"/>
        <circle cx="171" cy="28" r="7.5" fill="#3C434E" stroke="#172230" stroke-width="0.65"/>
        <circle cx="149" cy="35" r="7" fill="#5A6068" stroke="#172230" stroke-width="0.6"/>
        <circle cx="163" cy="35" r="9" fill="#62666E"/>
        <path d="M149,25 A8,8 0 0,1 162,18 A7,7 0 0,1 174,21 C166,22 161,25 156,30 Z" fill="#E0B982" opacity="0.82"/>
        <polygon points="150,47 154,37 170,37 174,47" fill="#3A3839"/>
        <polygon points="155,47 159,41 162,43 165,39 169,47" fill="#C25D34"/>
        <!-- Bamboo & Canvas Marquee + Guy-Rope + Bunting + Overturned Bench -->
        <line x1="48" y1="34" x2="32" y2="51" stroke="#2D241C" stroke-width="0.5"/>
        <polygon points="48,37 126,37 126,45 48,45" fill="#4B3E31" opacity="0.42"/>
        <line x1="48" y1="33" x2="48" y2="51" stroke="#8C6C3F" stroke-width="1.3"/>
        <line x1="88" y1="32" x2="88" y2="51" stroke="#8C6C3F" stroke-width="1.3"/>
        <line x1="126" y1="34" x2="126" y2="51" stroke="#8C6C3F" stroke-width="1.2"/>
        <path d="M43,34 Q68,29 88,31 Q108,30 123,32 L136,26 L130,35 L123,37 Q106,35 88,36.5 Q66,35 43,37 Z" fill="#EFE6D2" stroke="#172230" stroke-width="0.8"/>
        <path d="M48,38 Q68,44 88,38" fill="none" stroke="#172230" stroke-width="0.5"/>
        <polygon points="52,39 57,40 54,44.5" fill="#B63A2E"/>
        <polygon points="62,40.5 67,41 64,45.5" fill="#D49635"/>
        <polygon points="72,41 77,40.5 74.5,45" fill="#2F6E6A"/>
        <polygon points="81,39.5 85.5,39 83.5,43.5" fill="#B63A2E"/>
        <g transform="translate(96,52) rotate(-17)">
          <rect x="-14" y="-2.5" width="28" height="2.8" fill="#8C5835" stroke="#172230" stroke-width="0.6"/>
          <line x1="-10" y1="0" x2="-11" y2="4.5" stroke="#4E2F1B" stroke-width="0.9"/>
          <line x1="10" y1="0" x2="11" y2="4.5" stroke="#4E2F1B" stroke-width="0.9"/>
        </g>
        <ellipse cx="117" cy="55.5" rx="1.9" ry="1" fill="#D4D8DC" stroke="#172230" stroke-width="0.4"/>
        ${mediumOverlay(5, callout)}
      </svg>`;
    }
    case 6: {
      // MEDIUM 6: Israel Unity Rotation (238x62, bright Mediterranean blue sky, 18-rib bright limestone Knesset, 3 flags, hedge + Menorah, tilted brass gavel rostrum)
      const ribs = Array.from({ length: 18 }, (_, i) => {
        const x = 58 + i * 8.4;
        return `
          <polygon points="${x},21 ${x + 3.2},21 ${x + 2.6},39 ${x + 0.6},39" fill="#F5ECDA" stroke="#172230" stroke-width="0.4"/>
          <polygon points="${x + 3.2},21 ${x + 4.4},21 ${x + 3.8},39 ${x + 2.6},39" fill="#9F8662"/>`;
      }).join('');
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s6_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7BAED4"/>
            <stop offset="100%" stop-color="#F2E9D6"/>
          </linearGradient>
        </defs>
        <rect width="238" height="62" fill="url(#s6_sky)"/>
        <rect x="0" y="45" width="238" height="17" fill="#E3D6BC"/>
        <line x1="0" y1="45" x2="238" y2="45" stroke="#172230" stroke-width="0.6"/>
        <path d="M22,45 C20,34 23,24 25,19 C27,24 30,34 28,45 Z" fill="#334E3C" stroke="#172230" stroke-width="0.6"/>
        <path d="M32,45 C30,36 33,28 34.5,24 C36,28 39,36 37,45 Z" fill="#42614C" stroke="#172230" stroke-width="0.55"/>
        <rect x="52" y="21" width="160" height="19" fill="#1B2736" stroke="#172230" stroke-width="0.8"/>
        ${ribs}
        <polygon points="48,17.5 216,17.5 213,21.5 51,21.5" fill="#F7EFE0" stroke="#172230" stroke-width="0.85"/>
        <rect x="46" y="39" width="172" height="6.5" fill="#E8D8B8" stroke="#172230" stroke-width="0.75"/>
        ${[78, 91, 104]
          .map(
            (fx) => `
          <line x1="${fx}" y1="27" x2="${fx}" y2="45" stroke="#475569" stroke-width="0.65"/>
          <rect x="${fx}" y="27" width="8.5" height="5" fill="#FAF5EA" stroke="#172230" stroke-width="0.35"/>
          <line x1="${fx}" y1="28" x2="${fx + 8.5}" y2="28" stroke="#244874" stroke-width="0.8"/>
          <line x1="${fx}" y1="31" x2="${fx + 8.5}" y2="31" stroke="#244874" stroke-width="0.8"/>`
          )
          .join('')}
        <!-- Olive hedge + Bronze Menorah -->
        <path d="M33,46 Q40,40 47,42 Q54,40 60,46 Z" fill="#3D5642" stroke="#172230" stroke-width="0.5"/>
        <rect x="40" y="51" width="14" height="4" fill="#8C7B65" stroke="#172230" stroke-width="0.65"/>
        <line x1="47" y1="35" x2="47" y2="51" stroke="#7D5B34" stroke-width="1.5"/>
        <path d="M38,36 C38,45 56,45 56,36 M41,36 C41,42.5 53,42.5 53,36 M44,36 C44,39.5 50,39.5 50,36" fill="none" stroke="#7D5B34" stroke-width="1.25"/>
        <path d="M38,36 C38,45 56,45 56,36" fill="none" stroke="#E6C275" stroke-width="0.45"/>
        ${[38, 41, 44, 47, 50, 53, 56].map((mx) => `<circle cx="${mx}" cy="35.3" r="0.65" fill="#E6C275"/>`).join('')}
        <!-- Walnut & Split-Tone Brass Parliamentary Rostrum w/ Tilted Gavel -->
        <polygon points="175,49 215,49 211,58.5 179,58.5" fill="#633D24" stroke="#172230" stroke-width="0.85"/>
        <rect x="172" y="45.5" width="46" height="3.8" rx="0.9" fill="#845230" stroke="#172230" stroke-width="0.75"/>
        <rect x="179" y="44" width="32" height="1.6" rx="0.4" fill="#1F3A5C"/>
        <circle cx="195" cy="53.8" r="3.6" fill="#D4A64A" stroke="#172230" stroke-width="0.6"/>
        <path d="M195,50.2 A3.6,3.6 0 0,1 195,57.4 Z" fill="#9A7026"/>
        <g transform="rotate(-12 194 42)">
          <rect x="184" y="42.5" width="20" height="1.6" rx="0.6" fill="#D6AE54" stroke="#172230" stroke-width="0.5"/>
          <rect x="183" y="38.5" width="8" height="4.6" rx="0.9" fill="#CFA03B" stroke="#172230" stroke-width="0.6"/>
        </g>
        ${mediumOverlay(6, callout)}
      </svg>`;
    }
    case 7: {
      // MEDIUM 7: LA M5.0 Quake (238x62, brighter Pacific coastal sunset, 3 curved fan palms clear of badge 7, X-braced pier & Roundhouse clear of pill, bold seismograph)
      const pilings = [58, 74, 90, 106, 122, 138, 154, 170].map((px, i) => {
        const py = 40 - i * 0.35;
        const lamp =
          i % 2 === 1 && px < 165
            ? `<line x1="${px}" y1="${py - 5.5}" x2="${px}" y2="${py}" stroke="#172230" stroke-width="0.6"/><circle cx="${px}" cy="${py - 6.2}" r="1.5" fill="#F8E5B0" stroke="#172230" stroke-width="0.4"/>`
            : '';
        return `
          <line x1="${px}" y1="${py}" x2="${px}" y2="51" stroke="#4D3422" stroke-width="1.5"/>
          ${px < 170 ? `<line x1="${px}" y1="${py + 1.5}" x2="${px + 16}" y2="49.5" stroke="#6B4A31" stroke-width="0.5"/><line x1="${px + 16}" y1="${py + 1.5}" x2="${px}" y2="49.5" stroke="#6B4A31" stroke-width="0.5"/>` : ''}
          ${lamp}`;
      }).join('');
      const palm = (bx: number, topY: number, bend: number, scale = 1) => {
        const tx = bx + bend;
        const fronds = [-150, -112, -76, -40, -6, 28, 66, 108, 148]
          .map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const len = 10.5 * scale;
            const fx = tx + Math.cos(rad) * len;
            const fy = topY + Math.sin(rad) * (len * 0.72) + 1.8;
            const mx = tx + Math.cos(rad) * (len * 0.52);
            const my = topY + Math.sin(rad) * (len * 0.35) - 1;
            const nx = -Math.sin(rad) * 1.2;
            const ny = Math.cos(rad) * 1.2;
            return `<path d="M${tx.toFixed(1)},${topY.toFixed(1)} Q${(mx + nx).toFixed(1)},${(my + ny).toFixed(1)} ${fx.toFixed(1)},${fy.toFixed(1)} Q${(mx - nx * 0.4).toFixed(1)},${(my - ny * 0.4 + 1.2).toFixed(1)} ${tx.toFixed(1)},${topY.toFixed(1)} Z" fill="#1F2D24" stroke="#172230" stroke-width="0.3"/>`;
          })
          .join('');
        return `<path d="M${bx},54 Q${bx + bend * 0.4},${(54 + topY) / 2} ${tx},${topY}" fill="none" stroke="#2A262B" stroke-width="${2.2 * scale}"/>${fronds}`;
      };
      const tracePts = '68,16 86,16 89,14 92,18 96,12.5 100,20 104,8 108,23 112,9.5 116,20.5 120,13.5 124,17.5 128,15.5 152,16';
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s7_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4A6B94"/>
            <stop offset="56%" stop-color="#D98E6C"/>
            <stop offset="100%" stop-color="#F6CF9F"/>
          </linearGradient>
        </defs>
        <rect width="238" height="62" fill="url(#s7_sky)"/>
        <rect x="0" y="36" width="238" height="16" fill="#255A73"/>
        <circle cx="206" cy="46.5" r="5" fill="none" stroke="#9FC4DF" stroke-width="0.55" opacity="0.7"/>
        <circle cx="206" cy="46.5" r="9.5" fill="none" stroke="#9FC4DF" stroke-width="0.45" opacity="0.5"/>
        <path d="M0,45 Q30,42.5 60,45 T120,45 T180,45 T238,45" fill="none" stroke="#F4EDE0" stroke-width="0.8"/>
        <path d="M0,50 Q40,48 80,50 T160,50 T238,50 L238,62 L0,62 Z" fill="#1A4258"/>
        <polygon points="0,52 92,54 0,62" fill="#DFC79F"/>
        <!-- Bold engraved brass seismograph wave -->
        <line x1="68" y1="16" x2="152" y2="16" stroke="#FAF5EA" stroke-width="0.4" stroke-dasharray="2 2" opacity="0.5"/>
        <g transform="translate(0, 0.8)"><polyline points="${tracePts}" fill="none" stroke="#172230" stroke-width="1.3" opacity="0.5" stroke-linejoin="round"/></g>
        <polyline points="${tracePts}" fill="none" stroke="#FFE88C" stroke-width="1.25" stroke-linejoin="round"/>
        ${pilings}
        <polygon points="40,40.5 196,35 196,38 40,43.5" fill="#7D5838" stroke="#172230" stroke-width="0.75"/>
        <!-- Roundhouse Aquarium clear below pill -->
        <rect x="169" y="27.5" width="28" height="8.5" fill="#EFE4CE" stroke="#172230" stroke-width="0.75"/>
        <path d="M173,35.5 V30 A2,2 0 0,1 177,30 V35.5 M180,35.5 V30 A2,2 0 0,1 184,30 V35.5 M187,35.5 V30 A2,2 0 0,1 191,30 V35.5" fill="#284A5E" stroke="#172230" stroke-width="0.45"/>
        <polygon points="165,28 183,20.5 201,28" fill="#B84A32" stroke="#172230" stroke-width="0.8"/>
        <line x1="183" y1="18" x2="183" y2="20.5" stroke="#172230" stroke-width="0.65"/>
        ${palm(35, 20, -1, 0.85)}
        ${palm(49, 15, 4, 0.95)}
        ${palm(61, 22, 6, 0.78)}
        ${mediumOverlay(7, callout)}
      </svg>`;
    }
    case 8: {
      // MEDIUM 8: Falklands ITLOS 18-3 (238x62, bright crisp maritime sky, headland + lighthouse, tilted brass scales at cx=87, offshore rig cleanly below pill)
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s8_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#78A4C4"/>
            <stop offset="65%" stop-color="#C8DAE6"/>
            <stop offset="100%" stop-color="#ECEBE2"/>
          </linearGradient>
        </defs>
        <rect width="238" height="62" fill="url(#s8_sky)"/>
        <!-- Rocky Falklands headland + lighthouse -->
        <polygon points="0,32 15,27 32,30 45,37 49,44 0,44" fill="#3D4B54" stroke="#172230" stroke-width="0.75"/>
        <path d="M0,32 Q15,26 32,29 L38,32 Q20,31 0,35 Z" fill="#5B6B52"/>
        <rect x="31" y="24" width="2.8" height="5" fill="#FAF5EA" stroke="#172230" stroke-width="0.45"/>
        <circle cx="32.4" cy="23.5" r="1.1" fill="#FACC15"/>
        <!-- Semi-Submersible Offshore Rig (cleanly clear below 18-3 RULING pill!) -->
        <g transform="translate(0, 1)">
          <rect x="134" y="39" width="84" height="4.5" rx="1.5" fill="#2B3B4A" stroke="#172230" stroke-width="0.7"/>
          <rect x="140" y="30" width="5.5" height="10" fill="#566878" stroke="#172230" stroke-width="0.6"/>
          <rect x="140" y="33" width="5.5" height="2.8" fill="#C98132"/>
          <rect x="162" y="30" width="5.5" height="10" fill="#566878" stroke="#172230" stroke-width="0.6"/>
          <rect x="184" y="30" width="5.5" height="10" fill="#566878" stroke="#172230" stroke-width="0.6"/>
          <rect x="206" y="30" width="5.5" height="10" fill="#566878" stroke="#172230" stroke-width="0.6"/>
          <rect x="206" y="33" width="5.5" height="2.8" fill="#C98132"/>
          <rect x="132" y="27" width="88" height="4" fill="#465868" stroke="#172230" stroke-width="0.75"/>
          <rect x="136" y="21.5" width="21" height="5.5" fill="#DFD5C3" stroke="#172230" stroke-width="0.65"/>
          <ellipse cx="127" cy="23.5" rx="9" ry="1.8" fill="#2A3C4E" stroke="#172230" stroke-width="0.55"/>
          <line x1="125" y1="23.5" x2="129" y2="23.5" stroke="#FACC15" stroke-width="0.75"/>
          <polygon points="168,27 174,16 180,16 186,27" fill="none" stroke="#172230" stroke-width="0.8"/>
          <path d="M170,23 L184,23 M172,19.5 L182,19.5 M170,27 L182,19.5 M184,27 L172,19.5" stroke="#566878" stroke-width="0.5"/>
          <line x1="177" y1="16" x2="177" y2="27" stroke="#172230" stroke-width="0.55"/>
          <line x1="196" y1="27" x2="218" y2="18.5" stroke="#C98132" stroke-width="0.95"/>
          <line x1="218" y1="18.5" x2="218" y2="25" stroke="#172230" stroke-width="0.4"/>
        </g>
        <!-- Deep teal Atlantic swells -->
        <path d="M0,42 Q28,38 56,42 T112,42 T168,42 T238,42 L238,62 L0,62 Z" fill="#244259"/>
        <path d="M0,49 Q36,45 72,49 T144,49 T216,49 T238,49 L238,62 L0,62 Z" fill="#1B3347"/>
        <path d="M10,42 Q28,39.5 46,42 M118,41.5 Q138,39 158,41.5 M172,48 Q195,45.5 216,48" fill="none" stroke="#EFE9DB" stroke-width="0.8" opacity="0.8"/>
        <!-- Truly Tilted Antique-Brass Maritime Balance Scales -->
        <polygon points="75,55 99,55 95,52 79,52" fill="#7C581F" stroke="#172230" stroke-width="0.7"/>
        <line x1="87" y1="20" x2="87" y2="52" stroke="#CFA042" stroke-width="2"/>
        <line x1="87" y1="20" x2="87" y2="52" stroke="#172230" stroke-width="0.55"/>
        <circle cx="87" cy="19.5" r="1.9" fill="#F6DE92" stroke="#172230" stroke-width="0.6"/>
        <path d="M62,28.5 Q87,21.5 112,23.5" fill="none" stroke="#CFA042" stroke-width="1.75"/>
        <path d="M62,28.5 L54,39 M62,28.5 L62,39 M62,28.5 L70,39" stroke="#7C581F" stroke-width="0.6"/>
        <path d="M53,39 Q62,43.5 71,39 Z" fill="#CFA042" stroke="#172230" stroke-width="0.6"/>
        <path d="M112,23.5 L104,34 M112,23.5 L112,34 M112,23.5 L120,34" stroke="#7C581F" stroke-width="0.6"/>
        <path d="M103,34 Q112,38.5 121,34 Z" fill="#CFA042" stroke="#172230" stroke-width="0.6"/>
        ${mediumOverlay(8, callout)}
      </svg>`;
    }
    case 9: {
      // MEDIUM 9: Palmeiras Libertadores 1-0 (238x62, Torre de los Homenajes, 4 A-frame floodlights, dark crowd band behind goal, rippling net + ball, radial-silver Copa trophy)
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s9_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1D304D"/>
            <stop offset="100%" stop-color="#45658C"/>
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
        <rect width="238" height="62" fill="url(#s9_sky)"/>
        ${[34, 62, 114, 144]
          .map(
            (fx) => `
          <polygon points="${fx},14 ${fx - 13},48 ${fx + 13},48" fill="url(#s9_cone)"/>
          <line x1="${fx - 1.6}" y1="36" x2="${fx}" y2="14" stroke="#89A0B6" stroke-width="0.65"/>
          <line x1="${fx + 1.6}" y1="36" x2="${fx}" y2="14" stroke="#89A0B6" stroke-width="0.65"/>
          <rect x="${fx - 4}" y="12" width="8" height="3.2" fill="#FAF3D3" stroke="#172230" stroke-width="0.5"/>`
          )
          .join('')}
        <!-- Torre de los Homenajes -->
        <rect x="81" y="9" width="16" height="28" fill="#D8CEBA" stroke="#172230" stroke-width="0.8"/>
        <line x1="85" y1="10" x2="85" y2="36" stroke="#9F8E72" stroke-width="0.45"/>
        <line x1="93" y1="10" x2="93" y2="36" stroke="#9F8E72" stroke-width="0.45"/>
        <rect x="78" y="16" width="22" height="2" rx="0.8" fill="#EFE6D3" stroke="#172230" stroke-width="0.45"/>
        <rect x="79" y="21.5" width="20" height="2" rx="0.8" fill="#EFE6D3" stroke="#172230" stroke-width="0.45"/>
        <rect x="80" y="27" width="18" height="1.8" rx="0.8" fill="#EFE6D3" stroke="#172230" stroke-width="0.45"/>
        <line x1="89" y1="4.5" x2="89" y2="9" stroke="#D8CEBA" stroke-width="0.65"/>
        <!-- Stadium bowl + dark crowd strip behind white goal frame -->
        <path d="M10,41 Q88,27 168,41 L168,45 L10,45 Z" fill="#C9BFA9" stroke="#172230" stroke-width="0.7"/>
        <path d="M14,41 Q88,33 164,41 L164,42 L14,42 Z" fill="#253344"/>
        <path d="M22,39 Q88,30.5 156,39" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="1.4 1.4"/>
        <!-- Striped emerald pitch -->
        <rect x="0" y="41" width="238" height="21" fill="#256F49"/>
        <polygon points="28,41 54,41 46,62 14,62" fill="#398A5C"/>
        <polygon points="82,41 108,41 106,62 76,62" fill="#398A5C"/>
        <polygon points="136,41 162,41 166,62 136,62" fill="#398A5C"/>
        <line x1="0" y1="41" x2="238" y2="41" stroke="#FAF5EA" stroke-width="0.65"/>
        <polygon points="28,53 108,53 118,62 16,62" fill="none" stroke="#FAF5EA" stroke-width="0.6" opacity="0.9"/>
        <!-- Rippling Goal Net & Tucked Ball -->
        <path d="M39,53 L43,39.5 L95,39.5 L99,53" fill="#FAF5EA" fill-opacity="0.18" stroke="#FAF5EA" stroke-width="1.35"/>
        <path d="M43,39.5 L49,51.5 L92,51.5 L95,39.5 M51,39.5 L56,51.5 M61,39.5 L64,51.5 M71,39.5 L72,51.5 M81,39.5 L80,51.5 M41,45.5 H97" stroke="#DCE6EE" stroke-width="0.35" opacity="0.75"/>
        <circle cx="84" cy="48.5" r="3.4" fill="#FAF5EA" stroke="#172230" stroke-width="0.6"/>
        <polygon points="83.2,47.3 84.8,47.3 85.3,48.7 84,49.5 82.7,48.7" fill="#172230"/>
        <!-- Copa Libertadores Trophy cleanly below pill -->
        <rect x="190" y="42" width="18" height="17" rx="0.8" fill="#5C3522" stroke="#172230" stroke-width="0.8"/>
        <rect x="188" y="57" width="22" height="2.4" fill="#422416" stroke="#172230" stroke-width="0.7"/>
        ${[43.8, 47.4, 51, 54.6]
          .map(
            (py) =>
              `<rect x="191.8" y="${py}" width="3.2" height="1.9" fill="#CFA03E"/><rect x="197.4" y="${py}" width="3.2" height="1.9" fill="#CFA03E"/><rect x="203" y="${py}" width="3.2" height="1.9" fill="#CFA03E"/>`
          )
          .join('')}
        <polygon points="196,42 197,36.5 201,36.5 202,42" fill="#CFD9E0" stroke="#172230" stroke-width="0.65"/>
        <path d="M191,30 C186,26 187,36 194,37 M207,30 C212,26 211,36 204,37" fill="none" stroke="#CFD9E0" stroke-width="1.15"/>
        <circle cx="199" cy="30" r="6.8" fill="url(#s9_globe)" stroke="#172230" stroke-width="0.8"/>
        <path d="M196.5,25.5 L200,28 L201.5,32 L198,35 L196,30 Z" fill="#647D94" opacity="0.6"/>
        <line x1="199" y1="19" x2="199" y2="23.2" stroke="#FAF5EA" stroke-width="1.05"/>
        <circle cx="199" cy="18.6" r="1.2" fill="#FAF5EA" stroke="#172230" stroke-width="0.4"/>
        ${mediumOverlay(9, callout)}
      </svg>`;
    }
    case 10: {
      // MEDIUM 10: South Africa State Funeral (238x62, bright sunlit morning sky, Eastern Cape hills, 6-arch colonnade, guards, clipped SA flag w/ folds, organic protea wreath)
      const arches = Array.from({ length: 6 }, (_, i) => {
        const ax = 46 + i * 24;
        return `<path d="M${ax},41 L${ax},27 A6.5,6.5 0 0,1 ${ax + 13},27 L${ax + 13},41 Z" fill="#2A3746" stroke="#172230" stroke-width="0.6"/>`;
      }).join('');
      const foliageAngles = [0, 45, 90, 135, 180, 225, 270, 315];
      const wreathLeaves = foliageAngles
        .map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const lx = (Math.cos(rad) * 8.2).toFixed(1);
          const ly = (Math.sin(rad) * 8.2).toFixed(1);
          return `<ellipse cx="${lx}" cy="${ly}" rx="3.2" ry="1.8" transform="rotate(${deg + 55} ${lx} ${ly})" fill="#4D6853" stroke="#172230" stroke-width="0.4"/>`;
        })
        .join('');
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s10_sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#98C1DE"/>
            <stop offset="100%" stop-color="#F4EDE0"/>
          </linearGradient>
          <clipPath id="s10_flagclip">
            <path d="M79,36 Q119,34.5 159,36 L161,47.5 C144,49 132,46 119,48 C106,46 93,49 78,47.5 Z"/>
          </clipPath>
        </defs>
        <rect width="238" height="62" fill="url(#s10_sky)"/>
        <path d="M0,34 Q55,25 115,32 Q175,26 238,33 L238,62 L0,62 Z" fill="#7E947A"/>
        <path d="M0,39 Q70,34 140,38 L238,35 L238,62 L0,62 Z" fill="#627B5E"/>
        <rect x="38" y="18.5" width="154" height="23" fill="#E6D9C0" stroke="#172230" stroke-width="0.8"/>
        <rect x="36" y="16.5" width="158" height="2.4" fill="#F2E9D6" stroke="#172230" stroke-width="0.65"/>
        ${arches}
        <rect x="0" y="42" width="238" height="20" fill="#D9CCB2"/>
        <line x1="0" y1="42" x2="238" y2="42" stroke="#172230" stroke-width="0.6"/>
        <ellipse cx="55" cy="50.5" rx="5.5" ry="1.1" fill="#172230" opacity="0.25"/>
        <ellipse cx="185" cy="50.5" rx="5.5" ry="1.1" fill="#172230" opacity="0.25"/>
        <g fill="#1B2A40" stroke="#172230" stroke-width="0.5">
          <rect x="52" y="35" width="5.5" height="15" rx="0.8"/>
          <circle cx="54.8" cy="32.2" r="2.2"/>
          <rect x="182" y="35" width="5.5" height="15" rx="0.8"/>
          <circle cx="184.8" cy="32.2" r="2.2"/>
        </g>
        <rect x="74" y="51" width="90" height="4.2" fill="#C4B59A" stroke="#172230" stroke-width="0.7"/>
        <rect x="68" y="55.2" width="102" height="3.8" fill="#AD9E82" stroke="#172230" stroke-width="0.7"/>
        <rect x="81" y="46" width="76" height="5" fill="#4D291C" stroke="#172230" stroke-width="0.8"/>
        <line x1="89" y1="48.5" x2="101" y2="48.5" stroke="#D69F34" stroke-width="0.9"/>
        <line x1="114" y1="48.5" x2="126" y2="48.5" stroke="#D69F34" stroke-width="0.9"/>
        <line x1="139" y1="48.5" x2="151" y2="48.5" stroke="#D69F34" stroke-width="0.9"/>
        <g clip-path="url(#s10_flagclip)">
          <rect x="77" y="34" width="86" height="15" fill="#1F6B48"/>
          <polygon points="94,34 162,34 162,40 116,40" fill="#B33229"/>
          <polygon points="116,43.5 162,43.5 162,49 95,49" fill="#1D3B6E"/>
          <polyline points="92,34 115,40.5 162,40.5" fill="none" stroke="#FAF5EA" stroke-width="1.2"/>
          <polyline points="93,49 115,43 162,43" fill="none" stroke="#FAF5EA" stroke-width="1.2"/>
          <polygon points="78,34 92,34 115,41.8 92,49 78,49" fill="#1F6B48"/>
          <polygon points="78,36.8 98,41.8 78,46.8" fill="#1E242B" stroke="#D69F34" stroke-width="1.05"/>
          <path d="M94,35 Q95,41.5 93,48 M112,35 Q113,41.5 111,48 M131,35 Q132,41.5 130,48 M148,35 Q149,41.5 147,48" stroke="#172230" stroke-width="1.1" opacity="0.26" fill="none"/>
        </g>
        <path d="M79,36 Q119,34.5 159,36 L161,47.5 C144,49 132,46 119,48 C106,46 93,49 78,47.5 Z" fill="none" stroke="#172230" stroke-width="0.8"/>
        <g transform="translate(160,47)">
          <line x1="-4" y1="6.5" x2="-6.5" y2="12" stroke="#4D291C" stroke-width="1.1"/>
          <line x1="4" y1="6.5" x2="6.5" y2="12" stroke="#4D291C" stroke-width="1.1"/>
          ${wreathLeaves}
          <circle cx="-5" cy="-5.5" r="2.3" fill="#FAF4E6" stroke="#172230" stroke-width="0.45"/>
          <circle cx="-5" cy="-5.5" r="0.9" fill="#D69F34"/>
          <circle cx="5.5" cy="-4.5" r="2.2" fill="#FAF4E6" stroke="#172230" stroke-width="0.45"/>
          <circle cx="5.5" cy="-4.5" r="0.85" fill="#D69F34"/>
          <circle cx="0" cy="6.8" r="2.2" fill="#FAF4E6" stroke="#172230" stroke-width="0.45"/>
          <circle cx="0" cy="6.8" r="0.85" fill="#D69F34"/>
        </g>
        ${mediumOverlay(10, callout)}
      </svg>`;
    }
    default: {
      // MEDIUM 11: Tiangong Orbit (238x62, luminous Earth limb & cyan halo, scaled true-proportion Tiangong station cleanly clear of CREW HANDOVER)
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
        [34, 12, 0.5], [52, 20, 0.4], [74, 9, 0.65], [96, 14, 0.45], [118, 7, 0.55],
        [38, 34, 0.45], [16, 38, 0.6], [218, 24, 0.5], [202, 34, 0.4], [225, 39, 0.6],
      ];
      const starsSvg = stars
        .map(([sx, sy, sr]) => `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#F6F1E5" opacity="0.88"/>`)
        .join('');
      return `<svg viewBox="0 0 238 62" width="100%" height="60" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="s11_space" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0B1424"/>
            <stop offset="100%" stop-color="#162945"/>
          </linearGradient>
          <radialGradient id="s11_earth" cx="50%" cy="15%" r="80%">
            <stop offset="0%" stop-color="#3B93CF"/>
            <stop offset="45%" stop-color="#1D5A94"/>
            <stop offset="100%" stop-color="#0E2B4F"/>
          </radialGradient>
        </defs>
        <rect width="238" height="62" fill="url(#s11_space)"/>
        ${starsSvg}
        <path d="M-16,64 Q119,31 254,64 Z" fill="url(#s11_earth)"/>
        <path d="M-10,62 Q119,32.5 248,62" fill="none" stroke="#8CD4EA" stroke-width="2.8" opacity="0.42"/>
        <path d="M-10,62 Q119,32.5 248,62" fill="none" stroke="#E8F8FF" stroke-width="1.0" opacity="0.9"/>
        <path d="M18,58 Q58,50 102,56 Q148,52 196,59" fill="none" stroke="#F2EFE6" stroke-width="2" opacity="0.58" stroke-linecap="round"/>
        <!-- Centered true-proportion T-shaped Tiangong station cleanly below CREW HANDOVER -->
        <g transform="translate(27, 4) scale(0.76)">
          ${solarWing(42, 16, 18, 19)}
          ${solarWing(42, 41, 18, 19)}
          ${solarWing(172, 16, 18, 19)}
          ${solarWing(172, 41, 18, 19)}
          <line x1="51" y1="15" x2="51" y2="61" stroke="#E8E1D3" stroke-width="1.1"/>
          <line x1="181" y1="15" x2="181" y2="61" stroke="#E8E1D3" stroke-width="1.1"/>
          <rect x="53" y="34.5" width="52" height="7" rx="1.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.75"/>
          <rect x="53" y="38.5" width="52" height="3" fill="#6B7D8F"/>
          <line x1="54" y1="35" x2="104" y2="35" stroke="#FFFFFF" stroke-width="0.6" opacity="0.55"/>
          <line x1="54" y1="41.4" x2="104" y2="41.4" stroke="#7CC4E0" stroke-width="0.6"/>
          <rect x="129" y="34.5" width="52" height="7" rx="1.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.75"/>
          <rect x="129" y="38.5" width="52" height="3" fill="#6B7D8F"/>
          <line x1="130" y1="35" x2="180" y2="35" stroke="#FFFFFF" stroke-width="0.6" opacity="0.55"/>
          <line x1="130" y1="41.4" x2="180" y2="41.4" stroke="#7CC4E0" stroke-width="0.6"/>
          <rect x="104.5" y="34" width="2.5" height="8" fill="#D4A13B" stroke="#172230" stroke-width="0.4"/>
          <rect x="127" y="34" width="2.5" height="8" fill="#D4A13B" stroke="#172230" stroke-width="0.4"/>
          <polyline points="80,34.5 92,31 104,34.5" fill="none" stroke="#D4A13B" stroke-width="0.85"/>
          <circle cx="117" cy="38" r="6.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.85"/>
          <circle cx="117" cy="38" r="2.1" fill="#3B5577" stroke="#172230" stroke-width="0.5"/>
          <rect x="112.5" y="18" width="9" height="14" rx="1.5" fill="#EDE7D8" stroke="#172230" stroke-width="0.75"/>
          <rect x="117.5" y="18" width="4" height="14" fill="#6B7D8F"/>
          <rect x="113" y="22" width="3.5" height="2.2" fill="#DC2626"/>
          <!-- Docked Shenzhou-23/24 -->
          <circle cx="117" cy="47.5" r="3" fill="#FAF5EA" stroke="#172230" stroke-width="0.65"/>
          <polygon points="113.5,51 120.5,51 119.5,56 114.5,56" fill="#465868" stroke="#172230" stroke-width="0.6"/>
          <rect x="103" y="52.5" width="10.5" height="3" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
          <rect x="120.5" y="52.5" width="10.5" height="3" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
          <rect x="114" y="10" width="6" height="6" rx="1" fill="#465868" stroke="#172230" stroke-width="0.6"/>
          <circle cx="117" cy="17" r="2.2" fill="#D4A13B" stroke="#172230" stroke-width="0.5"/>
          <rect x="105" y="11" width="9" height="2.6" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
          <rect x="120" y="11" width="9" height="2.6" fill="#224A7A" stroke="#D4A13B" stroke-width="0.45"/>
        </g>
        ${mediumOverlay(11, callout)}
      </svg>`;
    }
  }
}
