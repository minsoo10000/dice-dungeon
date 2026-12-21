  // ---------- original projected meshes, hand-authored icons and rooms ----------
  const O = '#1b1020';
  const SW = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const lg = (id, a, b, x2, y2) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2 == null ? 0 : x2}" y2="${y2 == null ? 1 : y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const rg = (id, a, b) => `<radialGradient id="${id}" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
  const eye = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c || '#fff'}" stroke="none"/>`;
  const glowEye = (x, y, r, c) => `<g class="geye"><circle cx="${x}" cy="${y}" r="${r * 2.2}" fill="${c}" opacity=".35" stroke="none"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="none"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .35}" fill="#fff" stroke="none"/></g>`;
  const svg = (body, vb) => `<svg viewBox="${vb || '0 0 120 120'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;

  // Character silhouettes are generated from original, closed xyz meshes.
  // The existing floor, cards and icons retain their authored SVG vocabulary.
  /*MODELS3D*/
  const SPRITES = Object.fromEntries(DICE_MODELS3D.names.map(id => [id, () => DICE_MODELS3D.render(id)]));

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
