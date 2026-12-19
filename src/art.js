  // ---------- art: every sprite and icon is original SVG drawn here ----------
  const O = '#1b1020';
  const SW = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const lg = (id, a, b, x2, y2) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2 == null ? 0 : x2}" y2="${y2 == null ? 1 : y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const rg = (id, a, b) => `<radialGradient id="${id}" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
  const eye = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c || '#fff'}" stroke="none"/>`;
  const glowEye = (x, y, r, c) => `<g class="geye"><circle cx="${x}" cy="${y}" r="${r * 2.2}" fill="${c}" opacity=".35" stroke="none"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="none"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .35}" fill="#fff" stroke="none"/></g>`;
  const svg = (body, vb) => `<svg viewBox="${vb || '0 0 120 120'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;

  const SPRITES = {
    hero: () => svg(`<defs>${lg('hr-c', '#46c2b2', '#1d6a72')}${lg('hr-b', '#f2f6fb', '#9fb2c8', 1, 0)}</defs><g ${SW}>
      <path d="M46 52 C30 66 24 92 28 110 L60 110 C56 88 58 68 58 54 Z" fill="#1c4f5a"/>
      <path d="M50 92 L47 110 L58 110 L59 94 Z" fill="#3b2c43"/><path d="M63 92 L67 110 L78 110 L72 92 Z" fill="#3b2c43"/>
      <path d="M45 58 C42 74 42 88 46 98 L76 98 C80 86 78 70 73 58 Z" fill="url(#hr-c)"/>
      <path d="M45 84 L77 84" stroke-width="7"/><path d="M45 84 L77 84" stroke="#7a4e2a" stroke-width="3"/><rect x="57" y="80" width="8" height="8" rx="1.5" fill="#e8c35a" stroke-width="2"/>
      <ellipse cx="42" cy="76" rx="12" ry="15" fill="#8a5a33"/><ellipse cx="42" cy="76" rx="7" ry="9" fill="#b07a45" stroke-width="2"/><circle cx="42" cy="76" r="3" fill="#e8c35a" stroke-width="2"/>
      <path d="M44 52 C38 30 54 18 66 21 C79 24 83 40 77 52 C72 58 50 60 44 52 Z" fill="#2a9a92"/>
      <path d="M61 33 C71 31 78 37 76 46 C72 51 63 51 59 47 Z" fill="#f4cda4"/>
      <circle cx="70" cy="40" r="2.6" fill="${O}" stroke="none"/><path d="M73 45 Q71 47 68 46" stroke-width="1.6" fill="none"/>
      <path d="M50 51 C58 58 72 56 79 49 L80 56 C72 64 57 64 48 57 Z" fill="#e0533f"/>
      <path d="M50 55 C42 60 35 58 30 53 L32 62 C39 66 46 64 51 61 Z" fill="#b93d2e"/>
      <g class="battle-arm"><path d="M86 77 L104 26 L111 29 L93 80 Z" fill="url(#hr-b)"/><path d="M104 26 L111 29 L110 20 Z" fill="#dfe8f2"/>
      <path d="M79 74 L99 82" stroke-width="7"/><path d="M79 74 L99 82" stroke="#d9ae4a" stroke-width="3"/>
      <path d="M88 82 L85 90" stroke-width="6"/><path d="M88 82 L85 90" stroke="#5a3a24" stroke-width="2.5"/>
      <circle cx="89" cy="79" r="5" fill="#f4cda4"/>
      <path d="M72 62 C80 66 85 72 88 78" fill="none" stroke-width="9"/><path d="M72 62 C80 66 85 72 88 78" fill="none" stroke="#2a9a92" stroke-width="4.5"/></g>
    </g>`),

    guardian: () => svg(`<defs>${lg('gd-a', '#e9eef5', '#8794a8')}${lg('gd-s', '#3d6fc4', '#1c3a78')}${lg('gd-m', '#c9d2de', '#6f7a8c', 1, 0)}</defs><g ${SW}>
      <path d="M50 96 L46 110 L58 110 L59 96 Z" fill="#4a4f60"/><path d="M64 96 L68 110 L80 110 L74 96 Z" fill="#4a4f60"/>
      <path d="M42 58 C38 74 40 90 44 100 L80 100 C84 88 82 72 78 58 Z" fill="url(#gd-a)"/>
      <path d="M44 80 L80 80" stroke-width="7"/><path d="M44 80 L80 80" stroke="#7a4e2a" stroke-width="3"/>
      <path d="M44 26 C44 14 76 14 76 26 L78 50 C70 58 50 58 42 50 Z" fill="url(#gd-a)"/>
      <path d="M58 32 L76 32 L76 40 L58 40 Z" fill="${O}"/><path d="M62 33 L62 39 M67 33 L67 39 M72 33 L72 39" stroke="#8794a8" stroke-width="1.5"/>
      <path d="M60 14 C54 4 40 4 34 12 C44 12 50 16 52 22 Z" fill="#d9483b"/>
      <g class="battle-arm"><path d="M86 78 L102 40" stroke-width="7"/><path d="M86 78 L102 40" stroke="#6b4a2e" stroke-width="3"/>
      <circle cx="104" cy="36" r="9" fill="url(#gd-m)"/><path d="M104 23 L104 27 M117 36 L113 36 M95 27 L98 30 M113 27 L110 30" stroke-width="3"/>
      <circle cx="88" cy="78" r="5" fill="#c9d2de"/></g>
      <path d="M22 52 L52 52 L52 82 C52 96 38 104 37 106 C36 104 22 96 22 82 Z" fill="url(#gd-s)"/>
      <path d="M37 58 L37 98 M26 70 L48 70" stroke="#e8c35a" stroke-width="4"/><path d="M22 52 L52 52" stroke-width="3"/>
    </g>`),

    gambler: () => svg(`<defs>${lg('gb-c', '#7a3aa8', '#3e1c5e')}${lg('gb-h', '#3a2a24', '#1d1410')}</defs><g ${SW}>
      <path d="M44 56 C30 70 28 94 32 110 L56 110 C54 90 56 70 58 58 Z" fill="#2b1a3c"/>
      <path d="M50 96 L48 110 L58 110 L59 96 Z" fill="#2a2a32"/><path d="M64 96 L68 110 L78 110 L73 96 Z" fill="#2a2a32"/>
      <path d="M44 58 C40 74 41 90 45 100 L77 100 C81 88 79 72 74 58 Z" fill="url(#gb-c)"/>
      <path d="M60 60 L60 98" stroke="#e8c35a" stroke-width="2"/><circle cx="60" cy="70" r="2" fill="#e8c35a" stroke-width="1"/><circle cx="60" cy="82" r="2" fill="#e8c35a" stroke-width="1"/>
      <path d="M50 30 C50 20 74 20 74 32 C76 44 72 54 62 54 C52 54 48 44 50 30 Z" fill="#f4cda4"/>
      <circle cx="68" cy="38" r="2.6" fill="${O}" stroke="none"/><path d="M60 46 Q66 50 72 45" stroke-width="1.8" fill="none"/>
      <path d="M56 36 L62 36" stroke-width="2"/>
      <path d="M30 30 C40 26 80 24 92 28 C84 32 40 34 30 30 Z" fill="url(#gb-h)"/>
      <path d="M46 28 C46 12 74 10 76 26 Z" fill="url(#gb-h)"/><path d="M46 24 L76 22" stroke="#d9483b" stroke-width="4"/>
      <g class="battle-arm"><path d="M86 70 L92 52" stroke-width="7"/><path d="M86 70 L92 52" stroke="#f4cda4" stroke-width="3"/>
      <g transform="rotate(-16 98 42)"><rect x="88" y="32" width="20" height="20" rx="4" fill="#fffaf0"/><circle cx="93" cy="37" r="2" fill="#a8162a" stroke="none"/><circle cx="98" cy="42" r="2" fill="#a8162a" stroke="none"/><circle cx="103" cy="47" r="2" fill="#a8162a" stroke="none"/></g></g>
      <path d="M44 70 L30 84" stroke-width="7"/><path d="M44 70 L30 84" stroke="#7a3aa8" stroke-width="3"/>
      <path d="M30 84 L18 96 L22 100 L34 88 Z" fill="#dfe8f2"/>
    </g>`),

    alchemist: () => svg(`<defs>${lg('al-r', '#3f8f5a', '#1d4a30')}${rg('al-p', '#d8ff7a', '#4aa832')}</defs><g ${SW}>
      <path d="M40 54 C30 74 28 96 30 110 L84 110 C86 94 84 72 76 54 Z" fill="url(#al-r)"/>
      <path d="M58 60 L58 108" stroke="#153a24" stroke-width="2"/>
      <path d="M44 80 L78 80" stroke-width="7"/><path d="M44 80 L78 80" stroke="#7a4e2a" stroke-width="3"/>
      <rect x="34" y="82" width="14" height="12" rx="3" fill="#8a5a33"/><path d="M34 86 L48 86" stroke-width="2"/>
      <path d="M40 54 C34 30 50 14 62 16 C78 18 84 36 76 54 C70 60 48 60 40 54 Z" fill="#2e7046"/>
      <path d="M56 32 C66 28 76 34 74 44 C70 50 60 50 56 46 Z" fill="#f4cda4"/>
      <circle cx="63" cy="37" r="4.5" fill="#ffd36b"/><circle cx="71" cy="37" r="4.5" fill="#ffd36b"/><path d="M56 36 L59 37 M67.5 37 L66.5 37" stroke-width="2"/>
      <circle cx="63" cy="37" r="1.6" fill="${O}" stroke="none"/><circle cx="71" cy="37" r="1.6" fill="${O}" stroke="none"/>
      <path d="M64 45 Q68 47 71 44" stroke-width="1.6" fill="none"/>
      <g class="battle-arm"><path d="M76 66 C84 64 88 60 90 56" fill="none" stroke-width="8"/><path d="M76 66 C84 64 88 60 90 56" fill="none" stroke="#2e7046" stroke-width="4"/>
      <path d="M90 34 L98 34 L98 44 C108 48 110 62 102 68 C96 72 90 72 86 68 C80 62 82 48 90 44 Z" fill="#cfe9f5" fill-opacity=".9"/>
      <path d="M85 56 C90 54 98 58 104 56 C104 64 98 70 92 69 C88 68 85 62 85 56 Z" fill="url(#al-p)" stroke="none" class="pulse"/>
      <path d="M88 30 L100 30" stroke-width="4"/>
      <circle cx="94" cy="22" r="3" fill="#b6ff5a" stroke="none" class="flick"/><circle cx="99" cy="14" r="2" fill="#b6ff5a" stroke="none" class="flick"/></g>
    </g>`),

    slime: () => svg(`<defs>${rg('sl-g', '#c9ff8a', '#3f9e47')}</defs><g ${SW}>
      <path d="M16 106 C10 80 28 40 60 36 C92 40 110 80 104 106 Q60 116 16 106 Z" fill="url(#sl-g)" fill-opacity=".95"/>
      <path d="M30 100 C28 104 30 110 34 108" fill="none" stroke="#2a6e33" stroke-width="2"/>
      <ellipse cx="40" cy="58" rx="11" ry="6" transform="rotate(-30 40 58)" fill="#fff" fill-opacity=".55" stroke="none"/>
      <circle cx="80" cy="66" r="4" fill="#e9ffd0" fill-opacity=".5" stroke="none"/><circle cx="72" cy="96" r="3" fill="#e9ffd0" fill-opacity=".4" stroke="none"/>
      <ellipse cx="45" cy="74" rx="8" ry="10" fill="#fff"/><ellipse cx="70" cy="74" rx="8" ry="10" fill="#fff"/>
      <circle cx="42" cy="76" r="4.5" fill="${O}" stroke="none"/><circle cx="67" cy="76" r="4.5" fill="${O}" stroke="none"/>
      <path d="M48 92 Q57 99 66 92" fill="none"/>
    </g>`),

    rat: () => svg(`<defs>${lg('rt-g', '#9b977f', '#5f5c4c')}</defs><g ${SW}>
      <path d="M92 96 C114 94 118 72 104 62 C98 58 92 64 98 68" fill="none" stroke-width="7"/><path d="M92 96 C114 94 118 72 104 62 C98 58 92 64 98 68" fill="none" stroke="#c99a9a" stroke-width="3"/>
      <ellipse cx="70" cy="86" rx="32" ry="22" fill="url(#rt-g)"/>
      <path d="M52 70 C60 60 78 58 90 66 C84 64 76 66 72 72 C66 66 58 68 52 70 Z" fill="#5fae4c"/><circle cx="84" cy="70" r="5" fill="#73c45c"/>
      <path d="M50 70 C34 70 18 82 14 92 C24 100 42 102 54 96 Z" fill="#a6a28a"/>
      <circle cx="50" cy="66" r="10" fill="#d5a3a3"/><circle cx="50" cy="66" r="5" fill="#b07a7a" stroke="none"/>
      ${glowEye(34, 80, 3.2, '#ff3b3b')}
      <circle cx="14" cy="92" r="3.5" fill="#ff8fa3"/>
      <path d="M22 97 L22 103 L27 98" fill="#fff" stroke-width="2"/>
      <path d="M20 88 L6 84 M20 91 L5 92" stroke-width="1.5" fill="none"/>
      <ellipse cx="52" cy="106" rx="8" ry="4" fill="#7d7a66"/><ellipse cx="84" cy="106" rx="8" ry="4" fill="#7d7a66"/>
    </g>`),

    bat: () => svg(`<defs>${lg('bt-g', '#7c55ad', '#3d2763')}</defs><g ${SW}>
      <g class="wing wl"><path d="M56 60 C40 34 14 32 4 48 C12 50 16 56 16 64 C24 60 30 64 32 72 C38 66 46 68 50 76 Z" fill="url(#bt-g)"/><path d="M16 64 L42 56 M32 72 L46 62" fill="none" stroke-width="1.5"/></g>
      <g class="wing wr"><path d="M64 60 C80 34 106 32 116 48 C108 50 104 56 104 64 C96 60 90 64 88 72 C82 66 74 68 70 76 Z" fill="url(#bt-g)"/><path d="M104 64 L78 56 M88 72 L74 62" fill="none" stroke-width="1.5"/></g>
      <path d="M48 50 L44 32 L56 44 Z" fill="#5d3f80"/><path d="M72 50 L76 32 L64 44 Z" fill="#5d3f80"/>
      <ellipse cx="60" cy="66" rx="16" ry="20" fill="#5d3f80"/>
      ${glowEye(53, 60, 3.4, '#ffd23f')}${glowEye(67, 60, 3.4, '#ffd23f')}
      <path d="M53 72 Q60 76 67 72" fill="none"/><path d="M55 73 L56 78 L58 74 M65 73 L64 78 L62 74" fill="#fff" stroke-width="1.5"/>
      <path d="M54 86 L52 92 M66 86 L68 92" stroke-width="2.5"/>
    </g>`),

    archer: () => svg(`<defs>${lg('ar-b', '#efe7d2', '#b9ad92')}</defs><g ${SW}>
      <path d="M30 30 C14 54 14 82 30 104" fill="none" stroke-width="7"/><path d="M30 30 C14 54 14 82 30 104" fill="none" stroke="#8a5a33" stroke-width="3.5"/>
      <path d="M30 30 L30 104" stroke-width="1.5" fill="none"/>
      <path d="M50 108 L54 84 L66 84 L70 108" fill="none" stroke-width="5"/><path d="M50 108 L54 84 L66 84 L70 108" fill="none" stroke="#d8cfb7" stroke-width="2"/>
      <path d="M46 56 L74 56 L70 84 L50 84 Z" fill="#3a2f3f"/>
      <path d="M50 62 Q60 66 70 62 M51 70 Q60 74 69 70 M52 78 Q60 81 68 78" fill="none" stroke="#e8e0cb" stroke-width="2.5"/>
      <path d="M60 56 L60 84" stroke="#e8e0cb" stroke-width="3"/>
      <path d="M46 60 L32 66" stroke-width="6"/><path d="M46 60 L32 66" stroke="#d8cfb7" stroke-width="2.5"/>
      <path d="M74 60 L80 74 L70 82" fill="none" stroke-width="6"/><path d="M74 60 L80 74 L70 82" fill="none" stroke="#d8cfb7" stroke-width="2.5"/>
      <path d="M40 30 C40 14 80 14 80 30 C80 40 74 46 70 48 L50 48 C46 46 40 40 40 30 Z" fill="url(#ar-b)"/>
      <path d="M52 48 L52 56 L68 56 L68 48" fill="#d8cfb7"/><path d="M56 49 L56 55 M60 49 L60 55 M64 49 L64 55" stroke-width="1.5"/>
      ${glowEye(51, 33, 4, '#7af0ff')}${glowEye(69, 33, 4, '#7af0ff')}
      <path d="M58 40 L60 44 L62 40 Z" fill="${O}"/>
      <path d="M36 24 C50 6 78 8 86 26" fill="none" stroke="#7a2230" stroke-width="5"/>
    </g>`),

    knight: () => svg(`<defs>${lg('kn-a', '#c08a55', '#6b4128')}${lg('kn-h', '#b6a28f', '#5f5047')}</defs><g ${SW}>
      <path d="M44 96 L42 112 L56 112 L56 96 Z M66 96 L66 112 L80 112 L78 96 Z" fill="#4a3c38"/>
      <path d="M38 58 C36 76 38 92 44 100 L80 100 C86 92 88 76 84 58 Z" fill="url(#kn-a)"/>
      <path d="M44 66 L80 66 M42 80 L82 80" fill="none" stroke="#3f2618" stroke-width="2"/>
      <circle cx="50" cy="72" r="1.8" fill="${O}" stroke="none"/><circle cx="74" cy="72" r="1.8" fill="${O}" stroke="none"/>
      <path d="M42 22 C42 6 82 6 82 22 L84 56 L40 56 Z" fill="url(#kn-h)"/>
      <path d="M46 34 L78 34 L78 40 L46 40 Z" fill="#160d12"/>${glowEye(54, 37, 2.6, '#ff6a3a')}${glowEye(70, 37, 2.6, '#ff6a3a')}
      <path d="M62 8 L62 56" fill="none" stroke-width="2"/>
      <path d="M62 8 C70 -4 92 2 96 14 C86 10 76 12 68 18" fill="#c43a3a"/>
      <circle cx="52" cy="48" r="2" fill="#7a6a5c"/><circle cx="72" cy="48" r="2" fill="#7a6a5c"/><path d="M54 24 Q58 20 64 21" fill="none" stroke="#e8dccd" stroke-width="2" opacity=".7"/>
      <path d="M14 56 L40 52 L42 86 C34 100 22 102 14 92 Z" fill="#7a5236"/>
      <path d="M20 60 L36 58 L37 84 C32 92 24 93 20 88 Z" fill="#a86a3a" stroke-width="2"/>
      <path d="M28 60 L28 92" fill="none" stroke="#e0b25a" stroke-width="3"/>
      <circle cx="18" cy="60" r="1.8" fill="#e0b25a"/><circle cx="38" cy="56" r="1.8" fill="#e0b25a"/>
    </g>`),

    toad: () => svg(`<defs>${rg('td-g', '#8fd06a', '#3f6e2e')}</defs><g ${SW}>
      <path d="M14 104 C8 82 22 54 60 52 C98 54 112 82 106 104 Q60 114 14 104 Z" fill="url(#td-g)"/>
      <path d="M30 100 C36 86 84 86 90 100 Q60 108 30 100 Z" fill="#f2d579"/>
      <circle cx="38" cy="48" r="13" fill="#7fc25a"/><circle cx="82" cy="48" r="13" fill="#7fc25a"/>
      <circle cx="38" cy="47" r="8" fill="#ffd23f"/><circle cx="82" cy="47" r="8" fill="#ffd23f"/>
      <rect x="31" y="45" width="14" height="4" rx="2" fill="${O}" stroke="none"/><rect x="75" y="45" width="14" height="4" rx="2" fill="${O}" stroke="none"/>
      <path d="M26 76 Q60 92 94 76" fill="none" stroke-width="3.5"/>
      <circle cx="30" cy="66" r="4" fill="#b16ad0" stroke-width="2"/><circle cx="88" cy="70" r="5" fill="#b16ad0" stroke-width="2"/><circle cx="62" cy="62" r="3" fill="#b16ad0" stroke-width="2"/><circle cx="96" cy="88" r="3" fill="#b16ad0" stroke-width="2"/>
      <path d="M40 82 C38 88 40 92 42 90" fill="#a8f05a" stroke-width="2"/>
    </g>`),

    shroom: () => svg(`<defs>${lg('sh-c', '#ff6b5a', '#a8243a')}</defs><g ${SW}>
      <path d="M92 24 L92 108" stroke-width="7"/><path d="M92 24 L92 108" stroke="#6b4a2a" stroke-width="3.5"/>
      <circle cx="92" cy="20" r="8" fill="#b9f5ff"/><circle cx="92" cy="20" r="14" fill="#7fe8ff" opacity=".3" stroke="none" class="pulse"/>
      <path d="M44 70 C40 86 42 100 46 108 L74 108 C78 100 80 86 76 70 Z" fill="#f1e3c6"/>
      <path d="M50 108 L48 112 M70 108 L72 112" stroke-width="3"/>
      ${glowEye(52, 84, 3, '#5affc0')}${glowEye(68, 84, 3, '#5affc0')}<path d="M54 96 Q60 100 66 96" fill="none" stroke-width="2.5"/>
      <path d="M10 70 C10 36 34 20 60 20 C86 20 110 36 110 70 C96 76 24 76 10 70 Z" fill="url(#sh-c)"/>
      <ellipse cx="38" cy="44" rx="8" ry="6" fill="#fff4e0"/><ellipse cx="66" cy="34" rx="7" ry="5" fill="#fff4e0"/><ellipse cx="90" cy="52" rx="7" ry="5" fill="#fff4e0"/><ellipse cx="58" cy="58" rx="5" ry="4" fill="#fff4e0"/><ellipse cx="22" cy="62" rx="4" ry="3" fill="#fff4e0"/>
      <path d="M78 88 L90 84" stroke-width="5"/><path d="M78 88 L90 84" stroke="#f1e3c6" stroke-width="2"/>
    </g>`),

    bandit: () => svg(`<defs>${lg('bd-c', '#6a4a3a', '#2e1f1c')}</defs><g ${SW}>
      <path d="M30 112 C30 84 36 58 60 56 C84 58 90 84 90 112 Z" fill="url(#bd-c)"/>
      <path d="M34 60 C30 30 46 12 60 12 C74 12 90 30 86 60 C78 66 42 66 34 60 Z" fill="#4e362b"/>
      <path d="M42 54 C40 36 50 26 60 26 C70 26 80 36 78 54 Z" fill="#120a0e"/>
      ${glowEye(52, 42, 3.2, '#ffcf3f')}${glowEye(68, 42, 3.2, '#ffcf3f')}
      <path d="M42 50 C52 58 68 58 78 50 L80 60 C68 68 52 68 40 60 Z" fill="#9b2c2c"/>
      <path d="M22 86 L4 76" stroke-width="7"/><path d="M8 72 L0 72 L4 80 Z" fill="#d9e1ea"/><path d="M20 86 L6 77" stroke="#d9e1ea" stroke-width="3"/>
      <path d="M26 88 L38 80" stroke-width="7"/><path d="M26 88 L38 80" stroke="#4e362b" stroke-width="3.5"/>
      <path d="M48 84 L72 84 L70 92 L50 92 Z" fill="#7a5236" stroke-width="2"/><circle cx="60" cy="88" r="2" fill="#e0b25a" stroke="none"/>
    </g>`),

    wolf: () => svg(`<defs>${lg('wf-g', '#3d3a63', '#16142b')}</defs><g ${SW}>
      <path d="M100 112 C104 86 98 62 80 52 L40 44 C26 44 14 54 10 64 L30 70 C26 78 30 86 38 88 C46 100 60 108 74 112 Z" fill="url(#wf-g)"/>
      <path d="M54 46 L62 22 L72 50 Z" fill="#2a2748"/><path d="M76 52 L92 30 L92 60 Z" fill="#2a2748"/>
      <path d="M10 64 L30 70 L28 74 L12 70 Z" fill="#0e0c1c"/>
      <path d="M16 68 L18 74 L21 69 M24 70 L26 76 L28 71" fill="#fff" stroke-width="1.5"/>
      ${glowEye(40, 56, 4, '#5ef0ff')}
      <circle cx="10" cy="62" r="3.5" fill="${O}"/>
      <path d="M86 70 C94 76 96 88 92 98 M74 86 C80 92 82 100 80 106" fill="none" stroke="#5a5690" stroke-width="2"/>
      <path d="M44 40 C60 30 86 36 98 54" fill="none" stroke="#8a7ff0" stroke-width="2" opacity=".6"/>
    </g>`),

    golem: () => svg(`<defs>${lg('gl-g', '#8f8a86', '#4c4744')}</defs><g ${SW}>
      <path d="M36 92 L32 112 L54 112 L54 94 Z M66 94 L66 112 L88 112 L84 92 Z" fill="#5d5853"/>
      <path d="M26 50 L94 50 L100 96 L20 96 Z" fill="url(#gl-g)"/>
      <path d="M8 56 L28 52 L30 92 L10 90 Z" fill="#6d6863"/><path d="M92 52 L112 56 L110 90 L90 92 Z" fill="#6d6863"/>
      <path d="M40 16 L80 16 L84 50 L36 50 Z" fill="#7d7874"/>
      ${glowEye(50, 32, 4, '#ffa53a')}${glowEye(70, 32, 4, '#ffa53a')}
      <path d="M50 42 L70 42" stroke-width="3"/>
      <path d="M44 62 L52 74 L48 86 M76 60 L68 70 L74 82" fill="none" stroke="#2c2826" stroke-width="2.5"/>
      <circle cx="60" cy="72" r="7" fill="#ffa53a" stroke-width="2.5" class="pulse"/>
      <path d="M26 50 C34 44 40 48 46 50 M80 50 C86 46 92 48 94 50" fill="#5d9c4a" stroke-width="2"/>
      <path d="M40 16 C48 10 56 14 60 16" fill="#5d9c4a" stroke-width="2"/>
    </g>`),

    wisp: () => svg(`<defs>${lg('ws-g', '#c8f6ff', '#2f6dff')}${lg('ws-i', '#ffffff', '#8fe6ff')}</defs><g ${SW}>
      <g class="flick"><path d="M60 112 C30 112 18 88 26 66 C32 50 30 36 40 18 C44 34 52 36 54 26 C60 38 66 30 66 14 C82 32 96 52 96 76 C96 98 84 112 60 112 Z" fill="url(#ws-g)" fill-opacity=".92"/>
      <path d="M60 104 C44 104 38 92 42 80 C46 70 46 62 52 54 C54 64 60 64 62 58 C70 68 78 78 76 90 C74 100 68 104 60 104 Z" fill="url(#ws-i)" stroke="none" opacity=".85"/></g>
      <ellipse cx="50" cy="76" rx="5" ry="7" fill="${O}" stroke="none"/><ellipse cx="70" cy="76" rx="5" ry="7" fill="${O}" stroke="none"/>
      <path d="M54 92 Q60 88 66 92" fill="none" stroke="${O}" stroke-width="2.5"/>
    </g>`),

    spider: () => svg(`<defs>${rg('sp-g', '#9a4fd0', '#3a1a5e')}</defs><g ${SW}>
      <g fill="none" stroke-width="5"><path d="M44 74 L22 58 L8 74 M44 80 L20 76 L6 96 M46 86 L26 94 L18 112 M50 90 L40 104 L36 116"/><path d="M76 74 L98 58 L112 74 M76 80 L100 76 L114 96 M74 86 L94 94 L102 112 M70 90 L80 104 L84 116"/></g>
      <g fill="none" stroke="#5c2f86" stroke-width="2"><path d="M44 74 L22 58 L8 74 M44 80 L20 76 L6 96 M46 86 L26 94 L18 112 M50 90 L40 104 L36 116"/><path d="M76 74 L98 58 L112 74 M76 80 L100 76 L114 96 M74 86 L94 94 L102 112 M70 90 L80 104 L84 116"/></g>
      <ellipse cx="60" cy="84" rx="22" ry="18" fill="url(#sp-g)"/>
      <path d="M54 76 L60 70 L66 76 L60 96 Z" fill="#ff4d6a" stroke-width="2"/>
      <circle cx="60" cy="56" r="16" fill="#4a2370"/>
      ${glowEye(53, 54, 2.6, '#ff3355')}${glowEye(67, 54, 2.6, '#ff3355')}${glowEye(56, 62, 1.8, '#ff3355')}${glowEye(64, 62, 1.8, '#ff3355')}${glowEye(49, 48, 1.6, '#ff3355')}${glowEye(71, 48, 1.6, '#ff3355')}
      <path d="M50 42 L52 34 L56 40 L60 32 L64 40 L68 34 L70 42 Z" fill="#ffd23f" stroke-width="2"/>
      <path d="M56 70 L54 76 M64 70 L66 76" stroke-width="2.5"/>
    </g>`),

    guard: () => svg(`<defs>${lg('gd-m', '#c9ced8', '#5d6372')}${lg('gd-b', '#4b3a52', '#24182b')}</defs><g ${SW}>
      <path d="M100 4 L100 112" stroke-width="7"/><path d="M100 4 L100 112" stroke="#6b4a2a" stroke-width="3.5"/>
      <path d="M100 8 C86 12 84 28 100 34 C116 28 114 12 100 8 Z" fill="#d9e1ea"/><path d="M100 2 L104 10 L96 10 Z" fill="#d9e1ea"/>
      <path d="M20 112 C18 84 26 60 60 56 C94 60 98 84 96 112 Z" fill="url(#gd-b)"/>
      <path d="M22 64 C18 56 26 48 40 50 L44 66 Z M98 64 C102 56 94 48 80 50 L76 66 Z" fill="#7a808e"/>
      <path d="M34 20 C34 2 86 2 86 20 L84 56 C76 66 44 66 36 56 Z" fill="url(#gd-m)"/>
      <path d="M34 22 C26 14 22 4 26 0 C32 8 36 12 40 14 Z M86 22 C94 14 98 4 94 0 C88 8 84 12 80 14 Z" fill="#e8dcc2"/>
      <path d="M42 30 L56 32 L56 38 L42 36 Z M64 32 L78 30 L78 36 L64 38 Z" fill="#120a0e"/>
      ${glowEye(50, 34, 2.4, '#ff3b3b')}${glowEye(70, 34, 2.4, '#ff3b3b')}
      <path d="M60 22 L60 58" fill="none" stroke-width="2"/>
      <path d="M46 46 L74 46 M48 52 L72 52" fill="none" stroke-width="2"/>
      <circle cx="40" cy="22" r="2" fill="#8a8f9c"/><circle cx="80" cy="22" r="2" fill="#8a8f9c"/><circle cx="42" cy="50" r="2" fill="#8a8f9c"/><circle cx="78" cy="50" r="2" fill="#8a8f9c"/>
      <path d="M50 76 L70 76 L66 96 L54 96 Z" fill="#c9a24a" stroke-width="2"/>
    </g>`),

    snake: () => svg(`<defs>${lg('sn-g', '#4fd1a0', '#1d6b5a')}</defs><g ${SW}>
      <path d="M20 108 C10 90 30 80 60 82 C92 84 110 92 100 108 Z" fill="url(#sn-g)"/>
      <path d="M30 100 C46 94 76 94 92 100" fill="none" stroke="#f2d579" stroke-width="3"/>
      <path d="M48 86 C38 66 44 46 30 36" fill="none" stroke-width="14"/><path d="M48 86 C38 66 44 46 30 36" fill="none" stroke="#38b388" stroke-width="9"/>
      <path d="M72 86 C84 66 78 46 92 36" fill="none" stroke-width="14"/><path d="M72 86 C84 66 78 46 92 36" fill="none" stroke="#38b388" stroke-width="9"/>
      <path d="M14 34 C14 22 30 18 40 26 C44 32 40 42 30 42 C22 44 14 40 14 34 Z" fill="#4fd1a0"/>
      <path d="M106 34 C106 22 90 18 80 26 C76 32 80 42 90 42 C98 44 106 40 106 34 Z" fill="#4fd1a0"/>
      ${glowEye(24, 30, 2.8, '#ffd23f')}${glowEye(96, 30, 2.8, '#ffd23f')}
      <path d="M14 38 L4 40 L0 36 M4 40 L0 44" fill="none" stroke="#ff4d6a" stroke-width="2"/>
      <path d="M106 38 L116 40 L120 36 M116 40 L120 44" fill="none" stroke="#ff4d6a" stroke-width="2"/>
      <path d="M40 92 L44 88 L48 92 M64 92 L68 88 L72 92" fill="none" stroke="#1d6b5a" stroke-width="2"/>
    </g>`),

    crystal: () => svg(`<defs>${lg('cr-a', '#d6fbff', '#3fb4e8')}${lg('cr-b', '#8be6ff', '#1f6fb8')}</defs><g ${SW}>
      <path d="M34 112 L40 88 L52 90 L50 112 Z M86 112 L80 88 L68 90 L70 112 Z" fill="url(#cr-b)"/>
      <path d="M30 50 L60 38 L90 50 L96 92 L60 100 L24 92 Z" fill="url(#cr-b)"/>
      <path d="M30 50 L60 60 L90 50 M60 60 L60 100" fill="none" stroke="#bff6ff" stroke-width="2"/>
      <path d="M6 42 L26 48 L28 80 L10 72 Z" fill="url(#cr-a)"/><path d="M114 42 L94 48 L92 80 L110 72 Z" fill="url(#cr-a)"/>
      <path d="M42 36 L48 6 L56 34 Z M64 34 L74 2 L80 38 Z M54 36 L60 16 L66 36 Z" fill="url(#cr-a)"/>
      <path d="M44 22 L60 26 L76 22 L74 40 L46 40 Z" fill="#9ae9ff"/>
      ${glowEye(53, 31, 2.6, '#ffffff')}${glowEye(67, 31, 2.6, '#ffffff')}
      <path d="M60 66 L68 76 L60 86 L52 76 Z" fill="#ff7af0" stroke-width="2.5" class="pulse"/>
    </g>`),

    mimic: () => svg(`<defs>${lg('mm-w', '#b8743a', '#6a3a1c')}${lg('mm-g', '#ffe08a', '#c98a1e')}${lg('mm-m', '#5a0f22', '#20040c')}</defs><g ${SW}>
      <path d="M14 70 L106 70 L102 108 Q60 114 18 108 Z" fill="url(#mm-w)"/>
      <path d="M14 70 L106 70 L104 80 L16 80 Z" fill="url(#mm-g)"/>
      <path d="M38 70v38M82 70v38" stroke-width="2.5" opacity=".6"/>
      <rect x="52" y="78" width="16" height="16" rx="3" fill="url(#mm-g)"/><circle cx="60" cy="86" r="2.6" fill="${O}" stroke="none"/>
      <path d="M16 66 Q60 74 104 66 L100 44 Q60 50 20 44 Z" fill="url(#mm-m)"/>
      <path d="M22 64l5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9" fill="#fff8e6" stroke-width="2"/>
      <path d="M22 48l5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9 5 -9 5 9" fill="#fff8e6" stroke-width="2"/>
      <path d="M50 66 Q60 84 72 74 Q66 70 60 66" fill="#ff5f8a" stroke-width="2.5"/>
      <path d="M18 46 Q60 12 102 46 L98 38 Q60 6 22 38 Z" fill="url(#mm-w)"/>
      <path d="M16 46 Q60 14 104 46 L100 50 Q60 22 20 50 Z" fill="url(#mm-g)"/>
      ${glowEye(44, 34, 4.5, '#ff4a3a')}${glowEye(76, 34, 4.5, '#ff4a3a')}
      <path d="M8 104 Q4 96 12 92M112 104 Q116 96 108 92" fill="none" stroke-width="3"/>
    </g>`),

    lord: () => svg(`<defs>${lg('ld-r', '#b0303f', '#4a0f22')}${lg('ld-d', '#fffaf0', '#d8ccb4')}${lg('ld-s', '#e3d6bd', '#a8977a')}</defs><g ${SW}>
      <path d="M14 112 C14 80 26 58 60 56 C94 58 106 80 106 112 Z" fill="url(#ld-r)"/>
      <path d="M44 60 L60 112 L76 60" fill="#e8c35a" stroke-width="2.5"/>
      <path d="M50 70 L60 100 L70 70" fill="#7a2230" stroke="none"/>
      <path d="M20 64 C28 56 40 56 46 60 L40 74 C32 72 24 70 20 64 Z M100 64 C92 56 80 56 74 60 L80 74 C88 72 96 70 100 64 Z" fill="#e8c35a"/>
      <path d="M100 90 L112 30" stroke-width="7"/><path d="M100 90 L112 30" stroke="#e8c35a" stroke-width="3"/>
      <path d="M106 24 L118 26 L116 38 L104 36 Z" fill="url(#ld-d)" stroke-width="2.5"/><circle cx="111" cy="31" r="1.5" fill="${O}" stroke="none"/>
      <path d="M36 26 L60 14 L84 26 L84 52 L60 62 L36 52 Z" fill="url(#ld-d)"/>
      <path d="M36 26 L60 36 L84 26 M60 36 L60 62" fill="none" stroke-width="2.5"/>
      <path d="M36 26 L60 36 L60 62 L36 52 Z" fill="url(#ld-s)"/>
      <circle cx="46" cy="40" r="3" fill="#c42a3a" stroke="none"/><circle cx="52" cy="50" r="3" fill="#c42a3a" stroke="none"/>
      <circle cx="68" cy="40" r="2.8" fill="${O}" stroke="none"/><circle cx="76" cy="46" r="2.8" fill="${O}" stroke="none"/><circle cx="68" cy="52" r="2.8" fill="${O}" stroke="none"/><circle cx="76" cy="36" r="2.8" fill="${O}" stroke="none"/>
      <circle cx="60" cy="24" r="2.5" fill="${O}" stroke="none"/>
      <path d="M38 14 L44 2 L52 10 L60 0 L68 10 L76 2 L82 14 L76 20 L44 20 Z" fill="#ffd23f"/>
      <circle cx="60" cy="10" r="2.5" fill="#c42a3a" stroke-width="1.5"/>
      ${glowEye(46, 40, 2, '#ff2244')}${glowEye(52, 50, 2, '#ff2244')}
    </g>`),

    witch: () => svg(`<defs>${lg('wt-r', '#6b3fa0', '#241238')}${lg('wt-h', '#4a2a78', '#1a0e2c')}</defs><g ${SW}>
      <path d="M16 106 L16 30" stroke-width="7"/><path d="M16 106 L16 30" stroke="#5a3a24" stroke-width="3.5"/>
      <circle cx="16" cy="24" r="9" fill="#ffd23f"/><path d="M16 18 L16 24 L20 26" fill="none" stroke-width="2"/>
      <path d="M16 33 L16 50" stroke="#c9a24a" stroke-width="2"/><circle cx="16" cy="54" r="4" fill="#c9a24a" stroke-width="2" class="pend"/>
      <path d="M26 112 C28 84 36 62 60 58 C84 62 92 84 94 112 Z" fill="url(#wt-r)"/>
      <path d="M36 74 C30 86 28 98 30 112 M84 74 C90 86 92 98 90 112" fill="none" stroke="#9a6ad0" stroke-width="2"/>
      <path d="M42 62 C36 74 36 88 40 96 M78 62 C84 74 84 88 80 96" fill="#c8c0d8" stroke-width="2.5"/>
      <path d="M44 44 C44 60 76 60 76 44 L74 38 L46 38 Z" fill="#cfe7d8"/>
      ${glowEye(52, 47, 2.4, '#b6ff5a')}${glowEye(68, 47, 2.4, '#b6ff5a')}<path d="M54 54 Q60 57 66 54" fill="none" stroke-width="2"/>
      <path d="M20 42 C40 34 80 34 100 42 C90 46 30 46 20 42 Z" fill="url(#wt-h)"/>
      <path d="M38 40 C42 26 50 10 70 2 C66 12 72 24 80 40 Z" fill="url(#wt-h)"/>
      <circle cx="60" cy="27" r="9" fill="#f3ead6"/><path d="M60 21 L60 27 L64 30" fill="none" stroke-width="2"/><circle cx="60" cy="27" r="1.5" fill="${O}" stroke="none"/>
      <path d="M50 60 L70 60 L66 72 L54 72 Z" fill="#c9a24a" stroke-width="2"/>
    </g>`),
  };

  // card icons (24x24, stroke = currentColor)
  const I = (d, extra) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}${extra || ''}</svg>`;
  const ICONS = {
    blade: I('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/>'),
    shield: I('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
    herb: I('<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>'),
    great: I('<path d="M12 2l3 3v10l-3 3-3-3V5z"/><path d="M6 17h12M12 18v4"/>'),
    dagger: I('<path d="M5 19 15 9l3-6-6 3L2 16z"/><path d="M8 13l3 3"/>'),
    twin: I('<path d="M14.5 17.5 3 6V3h3l11.5 11.5M9.5 17.5 21 6V3h-3L6.5 14.5"/><path d="M13 19l6-6M11 19l-6-6"/>'),
    sting: I('<path d="M12 2v10"/><path d="M12 22a5 5 0 0 0 5-5c0-3-5-8-5-8s-5 5-5 8a5 5 0 0 0 5 5z"/>'),
    rampart: I('<path d="M3 21V8h3V5h3v3h2V5h2v3h2V5h3v3h3v13z"/><path d="M10 21v-5h4v5"/>'),
    thorn: I('<path d="M12 21s7-3.5 7-9V6l-7-3-7 3v6c0 5.5 7 9 7 9z"/><path d="M3 9l2 1M21 9l-2 1M12 1v2M5 18l2-1M19 18l-2-1"/>'),
    coin: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5h4.5a2 2 0 0 1 0 4H9.5a2 2 0 0 0 0 4H15"/>'),
    bomb: I('<circle cx="11" cy="14" r="7"/><path d="M15.5 8.5 18 6M18 6l1-1M20 3l1-1M19 7l2 0M17 3v-1"/>'),
    leech: I('<path d="M5 4c3 3 3 8 0 11M19 4c-3 3-3 8 0 11"/><path d="M12 13s-3 3-3 5a3 3 0 0 0 6 0c0-2-3-5-3-5z"/>'),
    rage: I('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1-2-.2-3.8 2-5 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.2.3 1.6 1.3 2.7 2.5 2.7z"/>'),
    focus: I('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    frost: I('<path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19M9 3l3 3 3-3M9 21l3-3 3 3"/>'),
    bolt: I('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
    rewind: I('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'),
    aegis: I('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m12 7 1.5 3 3.3.5-2.4 2.3.6 3.2-3-1.6-3 1.6.6-3.2-2.4-2.3 3.3-.5z"/>'),
    hammer: I('<path d="m15 12-8.5 8.5a2.1 2.1 0 0 1-3-3L12 9"/><path d="M17.6 15 22 10.6M20 8.5l-5.5-5.5-4 4 5.5 5.5"/>'),
    mirror: I('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 7l-2 4M13 6l-5 9"/>'),
    gamble: I('<rect x="2" y="8" width="11" height="11" rx="2"/><path d="M13 12l5-6 4 4-5 6"/><circle cx="5.5" cy="11.5" r=".8" fill="currentColor"/><circle cx="9.5" cy="15.5" r=".8" fill="currentColor"/>'),
    tonic: I('<path d="M10 2h4M10 2v5L5 17a3 3 0 0 0 2.7 4h8.6a3 3 0 0 0 2.7-4L14 7V2"/><path d="M7 14h10"/>'),
    spark: I('<path d="M12 2c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z"/><path d="M5 20h14"/>'),
    vault: I('<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M3 9a9 6 0 0 1 18 0M3 13h18M12 12v3"/>'),
    order: I('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 4h5M18 7h3M20 10h1"/>'),
    flurry: I('<path d="M4 20 16 8M8 20 20 8M12 4l2 2M16 4h4v4"/>'),
    midas: I('<path d="M7 11V5a1.5 1.5 0 0 1 3 0v5M10 9V4a1.5 1.5 0 0 1 3 0v5M13 9V5a1.5 1.5 0 0 1 3 0v6M16 10a1.5 1.5 0 0 1 3 0v3a8 8 0 0 1-8 8h-1a7 7 0 0 1-5-2l-3-4a1.5 1.5 0 0 1 2.4-2L7 15"/>'),
    bastion: I('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M8 12h8M13 9l3 3-3 3"/>'),
    quake: I('<path d="M2 18h4l2-5 3 8 3-12 3 9 2-4h3"/><path d="M4 6l3 2M20 6l-3 2M12 2v3"/>'),
    venom: I('<path d="M12 22a6 6 0 0 0 6-6c0-4-6-12-6-12S6 12 6 16a6 6 0 0 0 6 6z"/><path d="M10 14l4 4M14 14l-4 4"/>'),
    link: I('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><circle cx="10" cy="11" r="2.5"/><circle cx="14" cy="13" r="2.5"/>'),
    pierce: I('<path d="M3 21 17 7"/><path d="M14 4h6v6"/><path d="M7 11l6 6" stroke-dasharray="2 2"/>'),
    blood: I('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M19 15c1 1.5 2 2.6 2 3.7a2 2 0 0 1-4 0c0-1.1 1-2.2 2-3.7z"/>'),
    cleanse: I('<path d="M12 2.7 6.3 8.9a8 8 0 1 0 11.4 0z"/><path d="M9 14l2 2 4-4"/>'),
  };
  const RICONS = {
    whet: I('<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l4 4"/>'),
    shell: I('<path d="M3 15a9 9 0 0 1 18 0z"/><path d="M8 15 9.5 8M16 15 14.5 8M12 15V6"/><path d="M5 18h14"/>'),
    clover: I('<path d="M12 12c-4-1-6-4-4-6s5 0 4 6zm0 0c1-4 4-6 6-4s0 5-6 4zm0 0c4 1 6 4 4 6s-5 0-4-6zm0 0c-1 4-4 6-6 4s0-5 6-4z"/><path d="M12 12l3 9"/>'),
    sixth: I('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="7.5" r="1" fill="currentColor"/><circle cx="8" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="16.5" r="1" fill="currentColor"/><circle cx="16" cy="7.5" r="1" fill="currentColor"/><circle cx="16" cy="12" r="1" fill="currentColor"/><circle cx="16" cy="16.5" r="1" fill="currentColor"/>'),
    chalice: I('<path d="M6 3h12v4a6 6 0 0 1-12 0z"/><path d="M12 13v5M8 21h8"/><path d="M9 7c1 1 5 1 6 0"/>'),
    vine: I('<path d="M4 20c4-2 4-6 8-8s4-6 8-8"/><path d="M7 15 5 13M10 12l-1-3M14 10l2 2M17 6l2-2"/>'),
    weight: I('<path d="M6 8h12l3 13H3z"/><circle cx="12" cy="5" r="2"/>'),
    jar: I('<path d="M8 3h8M9 3v3L5 10v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9l-4-4V3"/><circle cx="10" cy="14" r="1.5"/><circle cx="14" cy="17" r="1"/>'),
    plate: I('<path d="M4 5c3 0 5-2 8-2s5 2 8 2v7c0 5-4 9-8 10-4-1-8-5-8-10z"/><path d="M12 3v19M4 10h16"/>'),
    comet: I('<path d="M15 9 21 3M12 8l6-6M16 12l6-6"/><circle cx="8" cy="16" r="5"/>'),
    heart: I('<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/><path d="M12 9v6M9 12h6"/>'),
    lens: I('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    ring: I('<circle cx="8" cy="12" r="5"/><circle cx="16" cy="12" r="5"/>'),
    purse: I('<path d="M6 8h12l2 12H4z"/><path d="M9 8c0-3 1-5 3-5s3 2 3 5"/><path d="M10 14h4"/>'),
    glass: I('<path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10"/>'),
    charm: I('<path d="M6 3h12v18l-6-4-6 4z"/><path d="M9 8h6M9 12h6"/>'),
    phoenix: I('<path d="M20 4C10 4 4 10 4 20c4-6 8-8 12-8-3-1-5 0-7 1 2-5 6-8 11-9z"/>'),
    loaded: I('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="8" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="16" r="1" fill="currentColor"/><circle cx="16" cy="8" r="1" fill="currentColor"/><circle cx="16" cy="12" r="1" fill="currentColor"/><circle cx="16" cy="16" r="1" fill="currentColor"/><path d="M3 21l18-18" opacity=".5"/>'),
    fang: I('<path d="M4 4h16c0 6-2 9-4 9l-2 7-2-7-2 7-2-7c-2 0-4-3-4-9z"/>'),
    coupon: I('<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>'),
  };
  const UIC = {
    atk: I('<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6M16 16l4 4M19 21l2-2"/>'),
    multi: I('<path d="M14.5 17.5 3 6V3h3l11.5 11.5M9.5 17.5 21 6V3h-3L6.5 14.5"/><path d="M13 19l6-6M11 19l-6-6"/>'),
    block: ICONS.shield, heal: I('<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>'),
    buff: I('<path d="M12 19V5M5 12l7-7 7 7"/>'), poison: ICONS.sting,
    seal: I('<path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10"/><path d="M9 4l3 2.5L15 4M9 20l3-2.5 3 2.5M3.6 10.6l3.8-.4-1.5-3.6M20.4 13.4l-3.8.4 1.5 3.6M3.6 13.4l3.8.4-1.5 3.6M20.4 10.6l-3.8-.4 1.5-3.6"/>'),
    lock: I('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    menu: I('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    snd: I('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
    mute: I('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    reroll: I('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
    end: I('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    str: I('<path d="M12 19V5M5 12l7-7 7 7"/>'), weak: ICONS.frost, charge: ICONS.focus, thorns: RICONS.vine,
    gold: I('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H15"/>'),
    chain: RICONS.ring, skull: I('<path d="M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14z"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="15" cy="11" r="1.6" fill="currentColor"/><path d="M10 20v-2M14 20v-2"/>'),
    crown: I('<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>'),
    star: I('<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/>'),
    stageMap: I('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
    fight: ICONS.blade, shop: I('<path d="M3 9l2-5h14l2 5"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v8h14v-8"/><path d="M10 21v-5h4v5"/>'),
    rest: I('<path d="M12 3c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 2 2 2 0-2-1-4 0-6z"/><path d="M4 21l16-4M4 17l16 4"/>'),
    event: I('<path d="M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.6V15"/><circle cx="12" cy="19" r=".8" fill="currentColor"/><circle cx="12" cy="12" r="10"/>'),
    elite: I('<path d="M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14z"/><circle cx="9" cy="11" r="1.6" fill="currentColor"/><circle cx="15" cy="11" r="1.6" fill="currentColor"/>'),
    upgrade: I('<path d="M12 19V5M6 11l6-6 6 6"/><path d="M5 21h14"/>'),
    rune: I('<path d="M12 2l7 6-2 12H7L5 8z"/><path d="M12 7v9M9 10l3 2 3-2"/>'),
    hand: I('<rect x="3" y="7" width="10" height="10" rx="2"/><path d="M9 4.5 17.5 3a2 2 0 0 1 2.3 1.6l1.6 8.6a2 2 0 0 1-1.6 2.3L16 16"/><circle cx="6" cy="10" r=".9" fill="currentColor"/><circle cx="10" cy="14" r=".9" fill="currentColor"/>'),
    slot: I('<rect x="4" y="4" width="16" height="16" rx="4" stroke-dasharray="3 3"/><path d="M12 9v6M9 12h6"/>'),
    play: I('<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor"/>'),
    gear: I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>'),
    help: I('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4V14"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>'),
    sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    cal: I('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    globe: I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>'),
    tower: I('<path d="M6 21V9l-2-2V3h3v2h2V3h6v2h2V3h3v4l-2 2v12z"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>'),
    boon: I('<path d="M12 2l2.2 6.8H21l-5.5 4 2.1 6.7L12 15.4l-5.6 4.1 2.1-6.7-5.5-4h6.8z"/>'),
    trophy: I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
    remove: I('<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>'),
    spikes: RICONS.vine, regen: I('<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 4h14"/>'), armor: ICONS.shield, enrage: ICONS.rage,
  };
