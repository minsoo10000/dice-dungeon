(function (G) {
  'use strict';
  // ---------- RNG ----------
  function rng(seed) {
    let a = seed >>> 0;
    const f = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.int = n => Math.floor(f() * n);
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.state = () => a; f.setState = v => { a = v >>> 0; };
    return f;
  }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------- conditions ----------
  const COND = {
    any: { label: '아무 눈', ok: v => true, faces: [1, 2, 3, 4, 5, 6] },
    even: { label: '짝수', ok: v => v % 2 === 0, faces: [2, 4, 6] },
    odd: { label: '홀수', ok: v => v % 2 === 1, faces: [1, 3, 5] },
    low: { label: '3 이하', ok: v => v <= 3, faces: [1, 2, 3] },
    high: { label: '4 이상', ok: v => v >= 4, faces: [4, 5, 6] },
    six: { label: '6일 때', ok: v => v === 6, faces: [6] },
    one: { label: '1일 때', ok: v => v === 1, faces: [1] },
  };

  // ---------- cards ----------
  // kind: atk / def / heal / util ; fx(s, v, lv). v already includes chain and relic bonuses.
  const CARDS = {
    blade:   { name: '칼날', kind: 'atk', cond: 'any', desc: lv => `눈만큼 피해${lv > 1 ? ' +' + (lv - 1) * 2 : ''}`, fx: (s, v, lv) => hit(s, v + (lv - 1) * 2) },
    shield:  { name: '방패', kind: 'def', cond: 'any', desc: lv => `눈만큼 방어${lv > 1 ? ' +' + (lv - 1) * 2 : ''}`, fx: (s, v, lv) => guard(s, v + (lv - 1) * 2) },
    herb:    { name: '약초', kind: 'heal', cond: 'even', desc: lv => `체력 ${'눈÷2+' + lv} 회복`, fx: (s, v, lv) => heal(s, hp3(s, Math.floor(v / 2) + lv + (b3(s) ? 2 : 0))) },
    great:   { name: '대검', kind: 'atk', cond: 'high', desc: lv => `눈×2 피해${lv > 1 ? ' +' + (lv - 1) * 3 : ''}`, fx: (s, v, lv) => hit(s, v * 2 + (lv - 1) * 3) },
    dagger:  { name: '단검', kind: 'atk', cond: 'low', desc: lv => `눈+${2 + lv} 피해`, fx: (s, v, lv) => hit(s, b3(s) ? v + 3 + lv * 2 : v + 2 + lv) },
    twin:    { name: '쌍날', kind: 'atk', cond: 'even', desc: lv => `눈${lv > 1 ? '+' + (lv - 1) : ''} 피해를 두 번`, fx: (s, v, lv) => { hit(s, v + lv - 1); hit(s, v + lv - 1); } },
    sting:   { name: '독침', kind: 'atk', cond: 'odd', desc: lv => `독 ${'눈÷2+' + lv} (매 턴 피해, 1씩 줄어듦)`, fx: (s, v, lv) => poisonE(s, Math.floor(v / 2) + lv, true) },
    rampart: { name: '성벽', kind: 'def', cond: 'high', desc: lv => `눈×2 방어${lv > 1 ? ' +' + (lv - 1) * 3 : ''}`, fx: (s, v, lv) => guard(s, v * 2 + (lv - 1) * 3) },
    thorn:   { name: '가시 갑옷', kind: 'def', cond: 'odd', desc: lv => `눈만큼 방어, 이번 턴 반격 ${1 + lv}`, fx: (s, v, lv) => { guard(s, v); s.p.thornsTurn += b3(s) ? 6 + lv * 5 : 1 + lv; } },
    coin:    { name: '행운 동전', kind: 'util', cond: 'one', desc: lv => `다시 굴리기 +${lv + 1}`, fx: (s, v, lv) => { s.rerolls += lv + 1; ev(s, 'reroll+', lv + 1); if (b3(s)) guard(s, 12 + lv * 5); } },
    bomb:    { name: '육각 폭탄', kind: 'atk', cond: 'six', desc: lv => `${12 + lv * 4} 피해`, fx: (s, v, lv) => hit(s, 12 + lv * 4 + (sy(s, 'hexbomb') ? 6 : 0)) },
    leech:   { name: '흡혈 송곳', kind: 'atk', cond: 'any', desc: lv => `눈만큼 피해, 준 피해의 ${lv >= 2 ? '절반' : '3분의 1'} 회복`, fx: (s, v, lv) => { const d = hit(s, b3(s) ? v + lv - 1 : v); if (b3(s)) heal(s, Math.min(Math.floor(d / 3), hp3(s, 5 + (sy(s, 'pact') ? 2 : 0)))); else heal(s, Math.floor(d / (lv >= 2 ? 2 : 3)) + (sy(s, 'pact') ? 2 : 0)); } },
    rage:    { name: '분노', kind: 'util', cond: 'low', desc: lv => `이번 전투 힘 +${lv} (공격 피해 +${lv})`, fx: (s, v, lv) => { const n = b3(s) ? lv * 2 + 1 : lv; s.p.str += n; ev(s, 'str', n); } },
    focus:   { name: '집중', kind: 'util', cond: 'any', desc: lv => `다음 공격 피해 +눈${lv > 1 ? '+' + (lv - 1) * 2 : ''}`, fx: (s, v, lv) => { const n = b3(s) ? v * 2 + (lv - 1) * 3 : v + (lv - 1) * 2; s.p.charge += n; ev(s, 'charge', n); } },
    frost:   { name: '서리', kind: 'util', cond: 'even', desc: lv => `적 약화 ${lv}턴 (적 공격 −40%)`, fx: (s, v, lv) => { const n = b3(s) ? 1 : lv; s.e.weak += n; ev(s, 'weak', n); if (b3(s) && lv > 1) guard(s, (lv - 1) * 3); } },
    bolt:    { name: '번개', kind: 'atk', cond: 'odd', desc: lv => `방어 무시 눈+${lv * 2} 피해`, fx: (s, v, lv) => hit(s, v + lv * 2 + (s.chain > 0 && sy(s, 'thunder') ? 4 : 0), true) },
    rewind:  { name: '되감기', kind: 'util', cond: 'low', desc: lv => `다시 굴리기 +${lv}, 방어 ${lv * 2}`, fx: (s, v, lv) => { s.rerolls += lv; guard(s, b3(s) ? 2 + lv * 3 : lv * 2); ev(s, 'reroll+', lv); } },
    aegis:   { name: '수호 문장', kind: 'def', cond: 'any', desc: lv => `눈${lv > 1 ? '+' + (lv - 1) : ''}만큼 방어, 6이면 ${12 + lv * 3}`, fx: (s, v, lv, raw) => guard(s, raw === 6 ? 12 + lv * 3 : v + (lv - 1)) },
    hammer:  { name: '망치질', kind: 'atk', cond: 'high', desc: lv => `눈${lv > 1 ? '+' + (lv - 1) * 2 : ''} 피해, 적 방어 모두 부숨`, fx: (s, v, lv) => { if (s.e.block) ev(s, 'break', s.e.block); s.e.block = 0; hit(s, v + (lv - 1) * 2); } },
    mirror:  { name: '거울 방패', kind: 'def', cond: 'even', desc: lv => `눈만큼 방어, 적 공격 의도면 ${lv + 1}배`, fx: (s, v, lv) => guard(s, b3(s) ? (isAttackIntent(s.e.intent) ? v * 2 : v) + (lv - 1) * 3 : isAttackIntent(s.e.intent) ? v * (lv + 1) : v) },
    gamble:  { name: '도박꾼', kind: 'atk', cond: 'any', desc: lv => `5~6이면 눈×3${lv > 1 ? ' +' + (lv - 1) * 3 : ''}, 아니면 눈÷2 피해`, fx: (s, v, lv, raw) => hit(s, raw >= 5 ? v * 3 + (lv - 1) * 3 : Math.ceil(v / 2)) },
    tonic:   { name: '강장제', kind: 'heal', cond: 'odd', desc: lv => `체력 ${lv + 1} 회복, 방어 ${lv + 1}`, fx: (s, v, lv) => { heal(s, hp3(s, lv + 1)); guard(s, b3(s) ? 3 + lv * 2 : lv + 1); } },
    spark:   { name: '불씨', kind: 'atk', cond: 'one', desc: lv => `${4 + lv * 2} 피해, 독 ${lv + 1}`, fx: (s, v, lv) => { hit(s, b3(s) ? 12 + lv * 4 : 4 + lv * 2); poisonE(s, b3(s) ? lv + 3 : lv + 1, true); } },
    vault:   { name: '보물상자', kind: 'util', cond: 'six', desc: lv => `방어 ${6 + lv * 2}, 힘 +1`, fx: (s, v, lv) => { guard(s, 6 + lv * 2); s.p.str += 1; ev(s, 'str', 1); } },
    // new in v2
    order:   { name: '순서의 검', kind: 'atk', cond: 'any', desc: lv => `눈 피해, 연계마다 +${2 + lv}`, fx: (s, v, lv) => hit(s, v + s.chain * (2 + lv)) },
    flurry:  { name: '연타', kind: 'atk', cond: 'low', desc: lv => `눈+${lv} 피해, 연계 중이면 한 번 더`, fx: (s, v, lv) => { const n = b3(s) ? v + 1 + lv * 2 : v + lv; hit(s, n); if (s.chain > 0 && s.e.hp > 0) hit(s, n); } },
    midas:   { name: '황금 손', kind: 'util', cond: 'six', desc: lv => `골드 +${10 + lv * 5}, ${3 + lv * 3} 피해`, fx: (s, v, lv) => { if (b3(s)) { hit(s, 8 + lv * 5); s.rerolls += 1; ev(s, 'reroll+', 1); return; } gainGold(s, 10 + lv * 5 + (sy(s, 'goldrush') ? 10 : 0)); hit(s, 3 + lv * 3); } },
    bastion: { name: '방벽 돌격', kind: 'atk', cond: 'high', desc: lv => `눈 + 내 방어의 ${lv >= 3 ? '전부' : '절반'} 만큼 피해${lv === 2 ? ' +2' : ''}`, fx: (s, v, lv) => hit(s, v + (lv >= 3 || sy(s, 'phalanx') ? s.p.block : Math.floor(s.p.block / 2)) + (wallUp(s) ? (lv - 1) * 2 : lv === 2 ? 2 : 0)) },
    // new in v4: earned through achievements (see LOCKED_CARDS)
    quake:   { name: '지진', kind: 'atk', cond: 'high', desc: lv => `눈${lv > 1 ? '+' + (lv - 1) * 2 : ''} 피해, 적 약화 1턴`, fx: (s, v, lv) => { hit(s, v + (lv - 1) * 2); if (s.e.hp <= 0) return; if (b3(s)) { const it = s.e.intent; if (isAttackIntent(it)) { it.v = Math.max(1, Math.floor(it.v * 0.8)); ev(s, 'dull', 20); } } else { s.e.weak += 1; ev(s, 'weak', 1); } } },
    venom:   { name: '맹독', kind: 'atk', cond: 'even', desc: lv => `적에게 걸린 독만큼 독 추가${lv > 1 ? ' +' + (lv - 1) * 2 : ''} (최소 ${2 + lv})`, fx: (s, v, lv) => poisonE(s, Math.max(2 + lv, s.e.poison + (lv - 1) * 2), s.e.poison <= 0) },
    link:    { name: '사슬 갑옷', kind: 'def', cond: 'any', desc: lv => `눈만큼 방어, 연계마다 +${1 + lv}`, fx: (s, v, lv) => guard(s, v + s.chain * (1 + lv + (sy(s, 'chainmail') ? 2 : 0))) },
    pierce:  { name: '관통창', kind: 'atk', cond: 'high', desc: lv => `방어 무시 눈+${2 + lv * 2} 피해`, fx: (s, v, lv) => hit(s, v + 2 + lv * 2, true) },
    blood:   { name: '피의 칼', kind: 'atk', cond: 'any', desc: lv => `체력 3을 잃고 눈×2${lv > 1 ? '+' + (lv - 1) * 3 : ''} 피해`, fx: (s, v, lv) => { const l = Math.min(3, s.p.hp - 1); if (l > 0) { s.p.hp -= l; ev(s, 'ehurt', l); } hit(s, v * 2 + (lv - 1) * 3); if (sy(s, 'fury')) { s.p.str += 1; ev(s, 'str', 1); } } },
    cleanse: { name: '정화', kind: 'heal', cond: 'even', desc: lv => `내 독 모두 제거, 체력 ${lv + 2} 회복`, fx: (s, v, lv) => { if (s.p.poison) ev(s, 'cleanse', s.p.poison); s.p.poison = 0; heal(s, hp3(s, lv + 2)); if (b3(s)) guard(s, lv + 3); } },
  };
  const STARTER = ['blade', 'blade', 'shield', 'herb'];
  // cards that only join the reward/shop pool once an achievement unlocks them (opts.unlocked)
  const LOCKED_CARDS = ['quake', 'venom', 'link', 'pierce', 'blood'];
  const cardPool = s => Object.keys(CARDS).filter(id => !STARTER.includes(id) && (!LOCKED_CARDS.includes(id) || (s.unlocked || []).includes(id)));
  // starting characters: hp, starting cards, a perk, and how to unlock (checked by the UI against saved records)
  const HEROES = {
    wanderer:  { name: '모험가', hp: 50, cards: ['blade', 'blade', 'shield', 'herb'], perk: '특별한 능력 없이 균형 잡힌 시작', unlock: null },
    guardian:  { name: '수호기사', hp: 54, cards: ['blade', 'blade', 'shield', 'thorn'], perk: '전투를 시작할 때 방어 5', unlock: { best: 4, text: '오늘의 판이나 이번 주 도전에서 4층까지 가거나 모험 지도 1장 보스를 쓰러뜨리면 열려요' } },
    gambler:   { name: '도박사', hp: 42, cards: ['gamble', 'blade', 'shield', 'coin'], perk: '턴마다 다시 굴리기 +1, 상점 15% 할인', unlock: { best: 7, text: '오늘의 판이나 이번 주 도전에서 7층까지 가거나 모험 지도 2장 보스를 쓰러뜨리면 열려요' } },
    alchemist: { name: '연금술사', hp: 40, cards: ['sting', 'blade', 'shield', 'herb'], perk: '독을 걸 때마다 +1', unlock: { wins: 1, text: '오늘의 판이나 이번 주 도전을 한 번 끝까지 깨거나 모험 지도 3장 보스를 쓰러뜨리면 열려요' } },
  };
  const MAX_SLOTS = 6, MAX_LV = 3, CHAIN_MAX = 4;

  // ---------- relics ----------
  const RELICS = {
    whet:    { name: '무딘 숫돌', desc: '모든 공격 피해 +1' },
    shell:   { name: '거북 등껍질', desc: '전투 시작 시 방어 8' },
    clover:  { name: '네잎 클로버', desc: '턴마다 다시 굴리기 +1' },
    sixth:   { name: '여섯째 주사위', desc: '주사위가 6개' },
    chalice: { name: '피의 성배', desc: '전투가 끝나면 체력 6 회복' },
    vine:    { name: '가시 덩굴', desc: '맞을 때마다 반격 2' },
    weight:  { name: '무거운 추', desc: '주사위에 1이 나오지 않음' },
    jar:     { name: '독 항아리', desc: '독을 걸 때 +2' },
    plate:   { name: '철갑', desc: '턴이 바뀌어도 방어 절반 유지' },
    comet:   { name: '별똥별', desc: '턴마다 처음 놓는 주사위 +2' },
    heart:   { name: '거인의 심장', desc: '최대 체력 +12' },
    lens:    { name: '예언 렌즈', desc: '적 의도의 수치 −20%' },
    // new in v2
    ring:    { name: '사슬 고리', desc: '연계 효과 +1, 연계 최대치 +2' },
    purse:   { name: '금화 주머니', desc: '전투에서 얻는 골드 +50%' },
    glass:   { name: '모래시계', desc: '턴을 끝낼 때 안 쓴 주사위마다 방어 3' },
    charm:   { name: '봉인 부적', desc: '주사위가 봉인되지 않음' },
    phoenix: { name: '불사조 깃털', desc: '한 번 쓰러져도 체력 30%로 일어남' },
    coupon:  { name: '단골 쿠폰', desc: '상점 가격 25% 할인' },
    // new in v4
    loaded:  { name: '납 주사위', desc: '턴마다 첫 주사위가 6으로 나옴' },
    fang:    { name: '흡혈 이빨', desc: '한 번에 12 이상 피해를 주면 체력 2 회복' },
  };

  // ---------- enemies ----------
  // intents: atk v | multi v n | block v | buff v | heal v | poison v | atkblock a b | seal n
  // traits: armor (block at combat start), regen (heals each turn), spikes (you lose HP when you hit it), enrage (strength once at half HP)
  const ENEMIES = {
    slime:   { name: '젤리 덩어리', hp: 22, pat: [['atk', 6], ['block', 5], ['atk', 8]] },
    rat:     { name: '이끼 쥐', hp: 18, pat: [['multi', 3, 3], ['atk', 7]] },
    bat:     { name: '동굴 박쥐', hp: 20, pat: [['atk', 5], ['poison', 3], ['atk', 7]] },
    archer:  { name: '해골 궁수', hp: 28, pat: [['atk', 9], ['multi', 3, 3], ['block', 6]] },
    knight:  { name: '녹슨 기사', hp: 32, armor: 6, pat: [['block', 8], ['atk', 12], ['atkblock', 6, 6]] },
    toad:    { name: '독두꺼비', hp: 30, pat: [['poison', 3], ['atk', 7], ['atk', 9]] },
    shroom:  { name: '버섯 주술사', hp: 26, regen: 2, pat: [['buff', 2], ['atk', 8], ['seal', 1], ['atk', 7]] },
    bandit:  { name: '동굴 도적', hp: 30, pat: [['atk', 8], ['multi', 4, 2], ['block', 7]] },
    wolf:    { name: '그림자 늑대', hp: 38, pat: [['multi', 4, 3], ['atk', 13], ['buff', 2]] },
    golem:   { name: '돌 거인', hp: 48, armor: 10, pat: [['block', 12], ['atk', 18], ['atk', 10]] },
    wisp:    { name: '유령 불꽃', hp: 34, pat: [['atk', 11], ['seal', 1], ['poison', 4], ['multi', 5, 2]] },
    spider:  { name: '거미 새끼 여왕', hp: 42, pat: [['poison', 4], ['atkblock', 8, 8], ['seal', 1], ['multi', 3, 4]] },
    guard:   { name: '철가면 수문장', hp: 48, elite: 1, armor: 8, pat: [['block', 10], ['atk', 13], ['buff', 2], ['atk', 10]] },
    snake:   { name: '쌍두 뱀', hp: 60, elite: 1, pat: [['multi', 5, 2], ['poison', 4], ['atk', 15], ['heal', 8]] },
    crystal: { name: '수정 골렘', hp: 64, elite: 1, spikes: 1, pat: [['block', 12], ['atk', 17], ['seal', 2], ['multi', 5, 3], ['buff', 2]] },
    mimic:   { name: '보물상자 미믹', hp: 40, armor: 4, pat: [['atk', 9], ['block', 8], ['multi', 4, 3], ['buff', 2]] },
    lord:    { name: '주사위 군주', hp: 120, boss: 1, enrage: 3, pat: [['atk', 14], ['multi', 4, 4], ['seal', 2], ['block', 14], ['buff', 3], ['atk', 22]] },
    witch:   { name: '시계탑 마녀', hp: 110, boss: 1, enrage: 2, pat: [['poison', 5], ['atk', 16], ['seal', 2], ['heal', 12], ['multi', 6, 3], ['atkblock', 12, 10]] },
  };
  const TRAITS = {
    armor: n => `전투 시작 방어 ${n}`, regen: n => `매 턴 체력 ${n} 회복`,
    spikes: n => `때릴 때마다 내 체력 −${n}`, enrage: n => `체력 절반 이하면 힘 +${n}`,
  };
  const FLOOR_POOL = {
    1: ['slime', 'rat', 'bat'], 2: ['slime', 'rat', 'bat'], 3: ['guard'],
    4: ['archer', 'knight', 'toad', 'shroom', 'bandit'], 5: ['archer', 'knight', 'toad', 'shroom', 'bandit'], 6: ['snake'],
    7: ['wolf', 'golem', 'wisp', 'spider'], 8: ['wolf', 'golem', 'wisp', 'spider'], 9: ['crystal'], 10: ['lord', 'witch'],
  };
  const ELITE_DOOR = { 4: ['guard'], 5: ['guard'], 7: ['snake'], 8: ['snake'] };
  const FLOORS = 10;
  const ZONES = [null, '이끼 동굴', '이끼 동굴', '이끼 동굴', '잊힌 지하묘지', '잊힌 지하묘지', '잊힌 지하묘지', '불타는 심연', '불타는 심연', '불타는 심연', '군주의 왕좌'];
  let HPMUL = 1.1; // v4: +10% enemy HP to balance the start blessing

  // ---------- rules versions ----------
  // rv 1: the rules behind share code DD1 (launch to round 5). Never change them: old codes replay with them.
  // rv 2 (round 6): card and relic combos, weekly rules, share code DD2 for every kind of run.
  // A run saved without rv is rv 1. Any later rule change adds rv 3 and DD3 and keeps the older paths.
  const RULES = 2;
  const rvOf = s => s.rv || 1;
  // combos (rv 2): having all the listed cards in the deck and relics in the bag turns on a small bonus
  const SYN = {
    poison:    { name: '독 묻은 칼', cards: ['sting', 'blade'], desc: '독이 걸린 적에게 공격 피해 +2' },
    iron:      { name: '철벽', cards: ['shield', 'rampart'], desc: '방어를 얻을 때마다 +1' },
    lucky:     { name: '행운의 손', cards: ['coin', 'gamble'], desc: '전투 첫 턴에 다시 굴리기 +2' },
    thunder:   { name: '천둥 연계', cards: ['bolt', 'order'], desc: '연계 중에 쓰는 번개 피해 +4' },
    frostbite: { name: '동상', cards: ['frost', 'sting'], desc: '약해진 적은 독 피해 +2' },
    fury:      { name: '피 끓는 분노', cards: ['rage', 'blood'], desc: '피의 칼을 쓰면 이번 전투 힘 +1' },
    pact:      { name: '피의 계약', cards: ['leech'], relics: ['chalice'], desc: '흡혈 송곳 회복 +2' },
    goldrush:  { name: '황금광', cards: ['midas'], relics: ['purse'], desc: '황금 손 골드 +10' },
    phalanx:   { name: '방진 돌격', cards: ['bastion'], relics: ['plate'], desc: '방벽 돌격이 늘 내 방어 전부만큼 피해' },
    twinfang:  { name: '쌍둥이 이빨', cards: ['twin'], relics: ['fang'], desc: '흡혈 이빨이 8 이상 피해에도 발동' },
    crown:     { name: '가시 왕관', cards: ['thorn'], relics: ['vine'], desc: '반격 피해 +2' },
    hexbomb:   { name: '여섯의 축복', cards: ['bomb'], relics: ['sixth'], desc: '육각 폭탄 피해 +6' },
    sand:      { name: '느린 모래', cards: ['rewind'], relics: ['glass'], desc: '모래시계 방어가 주사위마다 4' },
    chainmail: { name: '사슬 갑주', cards: ['link'], relics: ['ring'], desc: '사슬 갑옷이 연계마다 방어 +2 더' },
    // round 10: relic pairs, only in the adventure map (map: true), so the 10-floor rules stay as they were
    starwhet:  { name: '날 선 별', relics: ['whet', 'comet'], desc: '별똥별이 첫 주사위를 +4', map: true },
    ironheart: { name: '강철 심장', relics: ['heart', 'shell'], desc: '전투 시작 방어 8 더', map: true },
    luckring:  { name: '행운의 고리', relics: ['clover', 'ring'], desc: '연계 효과 +1 더', map: true },
    poisonjar: { name: '독 정원', relics: ['jar', 'vine'], desc: '반격할 때 독 1도 걸어요', map: true },
  };
  const sy = (s, id) => rvOf(s) >= 2 && !!(s.syn && s.syn.indexOf(id) >= 0);
  // weekly rules (rv 2): one twist per week, the same for everyone. The order is part of DD2: never reorder.
  const MUTS = {
    swift: { name: '서두르는 손', desc: '턴마다 다시 굴리기 +1, 대신 적 체력 +8%' },
    glass: { name: '유리 대포', desc: '모든 공격 피해 +3, 대신 최대 체력 40% 감소' },
    chain: { name: '연계 축제', desc: '연계 최대치 +3, 연계 효과 +1, 대신 적 체력 +20%' },
    rich:  { name: '부자 출발', desc: '골드 120으로 시작, 대신 상점 가격 +25%' },
    relic: { name: '유물 사냥', desc: '무작위 유물 둘로 시작, 대신 최대 체력 −15' },
    heavy: { name: '무거운 주사위', desc: '주사위에 1과 2가 나오지 않음, 대신 적 공격 +15%' },
  };
  const MUT_ORDER = ['chain', 'glass', 'rich', 'heavy', 'swift', 'relic'];
  const mut = (s, id) => rvOf(s) >= 2 && s.mut === id;
  // early floors hit harder than the base curve so the first zones are not a free walk
  const TUNE = { dmg: [1, 1.7, 1.7, 1.28, 1.7, 1.6, 1.0, 1, 1, 1, 0.82], hp: [1, 1.4, 1.4, 1.15, 1.35, 1.3, 0.92, 1, 1, 1, 0.84] };
  function isFork(f) { return f > 1 && f < FLOORS && f % 3 !== 0; }

  // ---------- balance 3 words: what the changed cards, relics, combos and heroes say on the map ----------
  const D3 = {
    herb: lv => `체력 ${'눈÷2+' + (lv + 2)} 회복`, sting: lv => `독 ${'눈÷2+' + lv}, 좋은 족보일수록 더 세요`, thorn: lv => `눈만큼 방어, 이번 턴 반격 ${6 + lv * 5}`,
    dagger: lv => `눈+${3 + lv * 2} 피해`, coin: lv => `다시 굴리기 +${lv + 1}, 방어 ${12 + lv * 5}`, leech: lv => `눈${lv > 1 ? '+' + (lv - 1) : ''} 피해, 준 피해의 3분의 1 회복 (최대 체력 10%까지)`,
    rage: lv => `이번 전투 힘 +${lv * 2 + 1} (공격 피해 +${lv * 2 + 1})`, focus: lv => `다음 공격 피해 +눈×2${lv > 1 ? '+' + (lv - 1) * 3 : ''}`, frost: lv => `적 약화 1턴 (적 공격 −40%)${lv > 1 ? ', 방어 ' + (lv - 1) * 3 : ''}`,
    rewind: lv => `다시 굴리기 +${lv}, 방어 ${2 + lv * 3}`, mirror: lv => `눈만큼 방어, 적 공격 의도면 2배${lv > 1 ? ' +' + (lv - 1) * 3 : ''}`, tonic: lv => `체력 ${lv + 1} 회복, 방어 ${3 + lv * 2}`,
    spark: lv => `${12 + lv * 4} 피해, 독 ${lv + 3}`, flurry: lv => `눈+${1 + lv * 2} 피해, 연계 중이면 한 번 더`, midas: lv => `${8 + lv * 5} 피해, 다시 굴리기 +1`,
    quake: lv => `눈${lv > 1 ? '+' + (lv - 1) * 2 : ''} 피해, 이번 적 공격 −20%`, cleanse: lv => `내 독 모두 제거, 체력 ${lv + 2} 회복, 방어 ${lv + 3}`,
  };
  for (const id in D3) CARDS[id].d3 = D3[id];
  const R3 = { whet: '모든 공격 피해 +30%', shell: '전투 시작 시 최대 체력의 35%만큼 방어', clover: '턴마다 다시 굴리기 +2', chalice: '전투가 끝나면 체력 20% 회복', vine: '맞을 때마다 그 피해의 60%를 되돌려요',
    weight: '주사위에 1이 나오지 않고 공격 피해 +15%', jar: '거는 독이 두 배', plate: '턴이 바뀌어도 방어 절반 유지, 얻는 방어 +20%', comet: '턴마다 처음 놓는 주사위 +4', heart: '최대 체력 +35%',
    ring: '연계 효과 +3', glass: '턴을 끝낼 때 안 쓴 주사위마다 방어 6', charm: '주사위가 봉인되지 않고 얻는 방어 +35%', loaded: '턴마다 첫 주사위 둘이 6으로 나옴', fang: '적 체력의 8분의 1을 넘는 한 방마다 체력 6% 회복' };
  for (const id in R3) RELICS[id].d3 = R3[id];
  const S3 = { iron: '방어를 얻을 때마다 +2', goldrush: '이 모드에서는 쓰이지 않아요', twinfang: '흡혈 이빨이 더 작은 한 방에도 발동', crown: '반격 피해 +5', sand: '모래시계 방어가 주사위마다 8', starwhet: '별똥별이 첫 주사위를 +6', ironheart: '전투 시작 방어가 최대 체력의 15%만큼 더' };
  for (const id in S3) SYN[id].d3 = S3[id];
  HEROES.guardian.p3 = '전투를 시작할 때 최대 체력의 8%만큼 방어'; HEROES.gambler.p3 = '턴마다 다시 굴리기 +1, 공격 피해 +12%'; HEROES.alchemist.p3 = '독을 걸 때마다 +2';
  // the words for the rules in play: the map (and the menus around it) uses balance 3; the 10-floor run and older map saves keep theirs
  const words3 = s => !s || b3(s);
  // Bulwark Charge used to stop growing at level 3, where the 10-floor run ends. Map runs started with `wall` keep growing it (+2 a level);
  // older saves and shared codes do not have the flag and play exactly as before.
  CARDS.bastion.dw = lv => `눈 + 내 방어의 ${lv >= 3 ? '전부' : '절반'} 만큼 피해${lv > 1 ? ' +' + (lv - 1) * 2 : ''}`;
  const cardDesc = (s, C, lv) => (C.dw && (!s || wallUp(s)) ? C.dw : C.d3 && words3(s) ? C.d3 : C.desc)(lv);
  const itemDesc = (s, R) => (R.d3 && words3(s) ? R.d3 : R.desc);
  const heroPerk = (s, H) => (H.p3 && words3(s) ? H.p3 : H.perk);
  // the number an enemy trait really has in this fight
  function traitN(s, k) {
    const d = ENEMIES[s.e.id], n = d[k]; if (!b3(s) || !n) return n;
    const M = stageMul(s);
    return k === 'armor' ? Math.round(n * M.hp * 0.6) : k === 'regen' ? Math.round(s.e.maxHp * 0.05) : k === 'spikes' ? Math.max(1, Math.round(n * M.dmg * 0.6)) : Math.max(1, Math.round(n * M.dmg));
  }

  // ---------- helpers ----------
  // Round 9: nothing in the adventure map has a top value. Numbers can grow past what a phone can show, so every
  // big value is kept finite (the largest number JavaScript holds) and saves never hold Infinity or NaN.
  const BIG = Number.MAX_VALUE;
  function fin(x) { return x > BIG ? BIG : x < -BIG ? -BIG : x === x ? x : 0; }
  // ---------- math that gives the same bits in every browser (round 11) ----------
  // Math.pow, Math.exp and Math.log may round the last bit differently in Safari, Chrome, Firefox or a browser of 2040.
  // A share code is checked by playing the run again, so everything that can change a result uses only + - * / and
  // Math.round / Math.floor, which every browser must round the same way (IEEE 754). Never use Math.pow, exp, log,
  // sin, cos, tan, atan, hypot or cbrt in this file: tests/golden-test.js looks for them.
  function ipow(x, n) { // x to a whole power n >= 0, by squaring
    n = Math.floor(n); if (!(n > 0)) return 1;
    let r = 1, b = x;
    while (n > 0) { if (n % 2 === 1) { r *= b; if (!(r < Infinity) || r === 0) return r; } n = Math.floor(n / 2); if (n > 0) b *= b; }
    return r;
  }
  const LN2 = 0.6931471805599453, TWO64 = 18446744073709551616, INV64 = 5.421010862427522e-20;
  function dlog(x) { // natural log, x > 0
    if (!(x > 0)) return x === 0 ? -Infinity : NaN;
    if (x === Infinity) return Infinity;
    let e = 0;
    while (x >= TWO64) { x /= TWO64; e += 64; }
    while (x < INV64) { x *= TWO64; e -= 64; }
    while (x >= 1.4142135623730951) { x /= 2; e++; }
    while (x < 0.7071067811865476) { x *= 2; e--; }
    const z = (x - 1) / (x + 1), z2 = z * z; let t = z, s = 0;
    for (let k = 1; k < 40; k += 2) { s += t / k; t *= z2; }
    return e * LN2 + 2 * s;
  }
  function dexp(y) {
    if (y !== y) return NaN;
    if (y > 710) return Infinity;
    if (y < -746) return 0;
    const k = Math.round(y / LN2), r = y - k * LN2, a = Math.floor(Math.abs(k) / 2), b = Math.abs(k) - a;
    let t = 1, s = 1;
    for (let i = 1; i < 30; i++) { t = t * r / i; s += t; }
    return k >= 0 ? s * ipow(2, a) * ipow(2, b) : s / ipow(2, a) / ipow(2, b);
  }
  function dpow(x, y) { return x === 0 ? (y > 0 ? 0 : 1) : dexp(y * dlog(x)); } // x > 0
  // card level and chain have no top in the adventure map; the 10-floor run keeps its rules (share codes replay them)
  function capLv(s) { return s && s.stage ? Infinity : MAX_LV; }
  function isHandBalance(s) { return !!(s && s.stage && s.stage.balance >= 2); }

  // Leech's only level-sensitive effect is the Lv.2 recovery tier. Fresh b2
  // rolls must not consume coins, health, or a reward slot on a dead upgrade.
  function canMeaningfullyUpgrade(s, c, steps = 1) {
    return !!(c && c.lv < capLv(s) && (!isHandBalance(s) || b3(s) || c.id !== 'leech' || c.lv + steps <= 2));
  }
  function altarHasTwoUpgrades(s) {
    if (!isHandBalance(s)) return true;
    return s.cards.reduce((n,c) => n + (canMeaningfullyUpgrade(s, c, 2) ? 2 : canMeaningfullyUpgrade(s,c) ? 1 : 0), 0) >= 2;
  }
  function ev(s, type, v, extra) { s.events.push(Object.assign({ type, v }, extra || {})); }
  function has(s, r) { return s.relics.includes(r); }
  function isAttackIntent(it) { return it && (it.t === 'atk' || it.t === 'multi' || it.t === 'atkblock'); }
  function hit(s, raw, pierce) {
    const add = s.p.str + (has(s, 'whet') && !b3(s) ? 1 : 0) + s.p.charge + (mut(s, 'glass') ? 3 : 0) + (sy(s, 'poison') && s.e.poison > 0 ? 2 : 0);
    let d = raw + add; s.p.charge = 0;
    d = Math.max(0, d);
    let calc = null;
    if (s.stage) { // the adventure map: the turn's dice hand adds to the base and multiplies it, then permanent power
      const h = handVal(s, s.hand ? s.hand.id : 'none'), pa = (s.pw ? s.pw.atk : 1) * (1 + RELIC_SHINE * shineN(s)) * (b3(s) ? (has(s, 'whet') ? 1.3 : 1) * (has(s, 'weight') ? 1.15 : 1) * (s.hero === 'gambler' ? 1.12 : 1) : 1);
      if (s.hand && LEGEND.includes(s.hand.id)) pierce = true; // a legendary hand: every hit this turn ignores block
      calc = { base: raw, add, hb: h.b, hm: h.m, pw: pa, hand: s.hand ? s.hand.id : 'none' };
      const gx = s.stage.gx ? 2 : 1; // round 13: the golden die's double damage for this turn
      if (gx > 1) calc.hm = fin(h.m * gx);
      d = fin(Math.round((d + h.b) * h.m * gx * pa));
    } else if (s.pw) d = fin(Math.round(d * s.pw.atk));
    if (s.stage && s.stage.tactics === 1 && s.e.intent && s.e.intent.tactic === 'open') { d = fin(Math.round(d * 1.3)); if (calc) calc.hm *= 1.3; }
    let dealt = d;
    if (!pierce && s.e.block > 0) { const b = Math.min(s.e.block, d); s.e.block -= b; dealt = d - b; }
    const hp0 = s.e.hp; // round 12: a finishing hit that lands on exactly the HP left is marked, for the "spot on" praise
    s.e.hp = Math.max(0, s.e.hp - dealt);
    s.stats.dmg += dealt; if (dealt > (s.stats.bigHit || 0)) s.stats.bigHit = dealt;
    if (s.stage && dealt > s.stage.pk.bigHit) s.stage.pk.bigHit = dealt;
    const xt = dealt > 0 && dealt === hp0 ? { exact: true } : null;
    ev(s, 'hit', dealt, Object.assign(calc ? { raw: d, calc } : { raw: d }, xt));
    if (b3(s) ? dealt * (sy(s, 'twinfang') ? 14 : 8) >= s.e.maxHp && has(s, 'fang') && s.p.hp < s.p.maxHp : dealt >= (sy(s, 'twinfang') ? 8 : 12) && has(s, 'fang') && s.p.hp < s.p.maxHp) heal(s, b3(s) ? Math.round(s.p.maxHp * 0.06) : 2);
    const sp = ENEMIES[s.e.id].spikes;
    if (sp && s.p.hp > 1) { const l = Math.min(b3(s) ? Math.max(1, Math.round(sp * stageMul(s).dmg * 0.6)) : sp, s.p.hp - 1); s.p.hp -= l; ev(s, 'spikes', l); }
    checkEnrage(s);
    return dealt;
  }
  function guard(s, v) { if (sy(s, 'iron')) v += b3(s) ? 2 : 1; if (s.pw) v = fin(Math.round(v * s.pw.def * (b3(s) ? (has(s, 'charm') ? 1.35 : 1) * (has(s, 'plate') ? 1.2 : 1) : 1) * (s.stage && s.stage.ss === 'wi' ? 1.15 : 1))); s.p.block = fin(s.p.block + v); ev(s, 'block', v); }
  function heal(s, v) { const before = s.p.hp; s.p.hp = Math.min(s.p.maxHp, fin(s.p.hp + v)); ev(s, 'heal', s.p.hp - before); }
  function poisonE(s, v, handed) {
    // balance 3: poison grows with the turn's dice hand like every other hit, and the jar doubles it
    if (b3(s) && handed) v = Math.round(v * handVal(s, s.hand ? s.hand.id : 'none').m);
    const n = b3(s) ? Math.round((v + (s.hero === 'alchemist' ? 2 : 0)) * (has(s, 'jar') ? 2 : 1)) : v + (has(s, 'jar') ? 2 : 0) + (s.hero === 'alchemist' ? 1 : 0); s.e.poison += n; ev(s, 'poison', n); }
  function gainGold(s, n) { s.gold += n; ev(s, 'gold', n); }
  function checkEnrage(s) {
    const d = ENEMIES[s.e.id];
    if (d.enrage && !s.e.enraged && s.e.hp > 0 && s.e.hp <= s.e.maxHp / 2) { s.e.enraged = true; const n = b3(s) ? Math.max(1, Math.round(d.enrage * stageMul(s).dmg)) : d.enrage; s.e.str += n; ev(s, 'enrage', n); }
  }
  // ---------- balance 3 (Dec 22): what the map's small fixed numbers are worth ----------
  // Upgrades and dice hands make cards and enemies grow by multiplying, so a fixed "+8 block" or "heal 6" meant nothing
  // after the first chapter. In balance 3 relics and healing count in shares of max HP or of damage, a few cards that
  // outgrew the rest are held back, the weak ones do more, and enemy strength follows one smooth line (see MAP3).
  // Balance 1 and 2 (older saves and share codes) keep every old number.
  function b3(s) { return !!(s.stage && s.stage.balance === 3); }
  function wallUp(s) { return !!(s.stage && s.stage.wall === 1); }
  function hp3(s, v) { return b3(s) ? Math.max(1, Math.round(v * s.p.maxHp / 50)) : v; }
  function dead(s) {
    if (s.p.hp > 0) return false;
    if (has(s, 'phoenix') && !s.p.revived) { s.p.revived = true; s.p.hp = Math.round(s.p.maxHp * 0.3); ev(s, 'revive', s.p.hp); return false; }
    s.phase = 'lost'; ev(s, 'lost'); return true;
  }

  function scaleIntent(s, it) {
    const f = s.stage ? stageMul(s, s.e.id).dmg : (1 + 0.08 * s.asc + (s.floor - 1) * 0.04) * TUNE.dmg[s.floor] * (mut(s, 'heavy') ? 1.15 : 1);
    const m = v => fin(Math.max(1, Math.round(v * f)));
    const out = { t: it[0] };
    if (it[0] === 'multi') { out.v = m(it[1]); out.n = it[2]; }
    else if (it[0] === 'atkblock') { out.v = m(it[1]); out.b = m(it[2]); }
    else if (b3(s) && it[0] === 'buff') out.v = m(it[1]);
    else if (b3(s) && it[0] === 'poison') out.v = it[1] + Math.floor(stageDef(s).idx / 5);
    else if (it[0] === 'buff' || it[0] === 'poison') { out.v = it[1] + Math.floor(s.asc / 2); }
    else if (it[0] === 'seal') { out.v = it[1]; }
    else out.v = m(it[1]);
    return out;
  }
  function intentDamage(s, it) { // per hit after buffs/weak/lens
    if (!isAttackIntent(it)) return 0;
    let v = it.v + s.e.str;
    if (s.e.weak > 0) v = Math.floor(v * 0.6);
    if (has(s, 'lens')) v = Math.floor(v * 0.8);
    return Math.max(0, v);
  }
  function intentTotal(s, it) { const per = intentDamage(s, it); return it && it.t === 'multi' ? per * it.n : per; }

  // ---------- run lifecycle ----------
  function newRun(seed, opts) {
    opts = opts || {};
    const s = {
      seed: seed >>> 0, asc: opts.asc || 0, daily: !!opts.daily, hero: HEROES[opts.hero] ? opts.hero : 'wanderer', path: [],
      floor: 1, phase: 'turn', turn: 0, events: [], log: [], gold: 0,
      p: { hp: 0, maxHp: 0, block: 0, str: 0, charge: 0, thornsTurn: 0, poison: 0, sealNext: 0, revived: false },
      cards: [],
      relics: [], dice: [], rerolls: 0, firstPlaced: false, chain: 0, lastV: null,
      e: null, rewards: null, doors: null, shop: null, event: null, room: null,
      stats: { dmg: 0, turns: 0, kills: 0, gold: 0, bestChain: 0, bigHit: 0, poisonDmg: 0, elites: 0, shops: 0, flawless: 0 }, inp: '',
      unlocked: (opts.unlocked || []).filter(id => LOCKED_CARDS.includes(id)), boons: null,
      rv: opts.rv === 1 ? 1 : RULES,
    };
    if (s.rv >= 2) { s.syn = []; if (MUTS[opts.mut]) s.mut = opts.mut; }
    s.rng = rng(s.seed);
    const H = HEROES[s.hero];
    s.p.hp = s.p.maxHp = H.hp;
    s.cards = H.cards.map(id => ({ id, lv: 1, used: false }));
    if (s.asc >= 3) { s.p.maxHp -= 5; s.p.hp -= 5; }
    if (mut(s, 'glass')) s.p.hp = s.p.maxHp = Math.round(s.p.maxHp * 0.6);
    if (mut(s, 'rich')) s.gold = 120;
    if (mut(s, 'relic')) { s.p.hp = s.p.maxHp -= 15; for (let k = 0; k < 2; k++) addRelic(s, s.rng.pick(Object.keys(RELICS).filter(r => r !== 'phoenix' && !s.relics.includes(r)))); }
    refreshSyn(s);
    if (opts.boon === 'stage') {}
    else if (opts.boon === false) startCombat(s);
    else { s.phase = 'boon'; s.boons = makeBoons(s); }
    return s;
  }
  function makeEnemy(s, forceId) {
    const id = forceId || s.rng.pick(FLOOR_POOL[s.floor]);
    const d = ENEMIES[id];
    const hpF = s.stage ? stageMul(s, id).hp : HPMUL * TUNE.hp[s.floor] * (1 + 0.07 * s.asc) * (1 + ((s.floor - 1) % 3) * 0.08) * (d.elite && !(s.floor % 3 === 0) ? 0.9 : 1);
    const routeHp = s.stage && s.stage.routes === 1 && s.stage.i === 0 && Number.isInteger(s.stage.route) && routeStage(s) ? ENEMIES[stageDef(s).fights[0].id].hp : d.hp;
    const hp = fin(Math.round((b3(s) ? d.hp : routeHp) * hpF * (mut(s, 'swift') ? 1.08 : mut(s, 'chain') ? 1.2 : 1)));
    return { id, name: d.name, maxHp: hp, hp, block: b3(s) ? Math.round((d.armor || 0) * hpF * 0.6) : d.armor || 0, str: 0, poison: 0, weak: 0, step: s.rng.int(d.boss ? 1 : d.pat.length), intent: null, elite: !!d.elite, boss: !!d.boss, enraged: false };
  }
  function nextIntent(s) {
    const d = ENEMIES[s.e.id];
    s.e.intent = scaleIntent(s, d.pat[s.e.step % d.pat.length]);
    s.e.step++;
    // Fresh tactical campaigns only. A clear alternating shield/opening rewards
    // breaking armor or saving high dice; historical specs consume no new RNG.
    if (s.stage && s.stage.tactics === 1 && stageDef(s).n === 8 && s.e.id === 'guard') {
      s.e.intent.tactic = s.e.step % 2 ? 'shield' : 'open';
      if (s.e.intent.tactic === 'shield') s.e.block = Math.max(s.e.block, 12);
    }
  }
  function startCombat(s, forceId) {
    s.room = 'fight';
    s.e = makeEnemy(s, forceId);
    if (s.stage && s.stage.tactics === 1 && stageDef(s).n === 8 && s.e.id === 'guard') s.e.step = 0;
    s.p.block = b3(s) ? Math.round(s.p.maxHp * ((has(s, 'shell') ? 0.35 : 0) + (sy(s, 'ironheart') ? 0.15 : 0) + (s.hero === 'guardian' ? 0.08 : 0))) : (has(s, 'shell') ? 8 : 0) + (sy(s, 'ironheart') ? 8 : 0) + (s.hero === 'guardian' ? 5 : 0); s.p.str = 0; s.p.charge = 0; s.p.poison = 0; s.p.sealNext = 0;
    s.turn = 0; s.phase = 'turn'; s.fightHp0 = s.p.hp;
    nextIntent(s);
    s.path.push(s.e.boss ? 'boss' : s.e.elite ? 'elite' : 'fight');
    ev(s, 'combat', s.floor, { name: s.e.name, id: s.e.id });
    startTurn(s);
  }
  function rollDie(s) { let v = 1 + s.rng.int(6); if (has(s, 'weight') && v === 1) v = 2 + s.rng.int(5); if (v <= 2 && mut(s, 'heavy')) v = 3 + s.rng.int(4); return v; }
  function startTurn(s) {
    s.turn++; s.stats.turns++;
    s.p.thornsTurn = 0; s.firstPlaced = false; s.chain = 0; s.lastV = null; if (s.stage) { s.hand = null; s.stage.gx = 0; }
    const n = has(s, 'sixth') ? 6 : 5;
    s.dice = []; for (let i = 0; i < n; i++) s.dice.push({ v: rollDie(s), lock: false, used: false, seal: false });
    if (has(s, 'loaded')) { s.dice[0].v = 6; if (b3(s)) s.dice[1].v = 6; } // balance 3: two sixes, so a pair at least
    // round 13: a player's very first run starts with a pair on the first two rolls, so the first hand scores at once
    if (s.stage && s.stage.nb && !s.stage.done.length && s.stage.i === 0 && s.turn <= 2 && handOf(s.dice.map(x => x.v)) === 'none') s.dice[1].v = s.dice[0].v;
    const seal = has(s, 'charm') ? 0 : Math.min(s.p.sealNext, n - 2);
    if (s.p.sealNext && has(s, 'charm')) ev(s, 'charm', s.p.sealNext);
    s.p.sealNext = 0;
    for (let k = 0; k < seal; k++) { const free = s.dice.map((d, i) => i).filter(i => !s.dice[i].seal); s.dice[s.rng.pick(free)].seal = true; }
    if (seal) ev(s, 'sealed', seal);
    s.rerolls = 2 + (has(s, 'clover') ? (b3(s) ? 2 : 1) : 0) + (s.hero === 'gambler' ? 1 : 0) + (s.diceBoon && s.floor <= s.diceBoon ? 1 : 0) + (mut(s, 'swift') ? 1 : 0) + (s.turn === 1 && sy(s, 'lucky') ? 2 : 0);
    s.cards.forEach(c => c.used = false);
    ev(s, 'roll');
  }
  function toggleLock(s, i) { const d = s.dice[i]; if (!d || d.used || d.seal || s.phase !== 'turn') return false; d.lock = !d.lock; return true; }
  function reroll(s) {
    if (s.phase !== 'turn' || s.rerolls <= 0) return false;
    const free = s.dice.filter(d => !d.used && !d.lock && !d.seal);
    if (!free.length) return false;
    free.forEach(d => d.v = rollDie(s));
    s.rerolls--; ev(s, 'roll');
    return true;
  }
  function chainFor(s, v) { return s.lastV != null && (v === s.lastV || v === s.lastV + 1); }
  function canPlace(s, di, ci) {
    const d = s.dice[di], c = s.cards[ci];
    if (s.phase !== 'turn' || !d || !c || d.used || d.seal || c.used) return false;
    return COND[CARDS[c.id].cond].ok(d.v);
  }
  function place(s, di, ci, previewOnly) {
    if (!canPlace(s, di, ci)) return false;
    const d = s.dice[di], c = s.cards[ci];
    const raw = d.v;
    if (s.stage && !s.firstPlaced) { s.hand = { id: handOf(s.dice.filter(x => !x.seal).map(x => x.v)) }; if (s.stage.tactics === 1) s.hand.values = s.dice.filter(x => !x.seal).map(x => x.v); s.stage.hc = s.stage.hc || {}; s.stage.hc[s.hand.id] = (s.stage.hc[s.hand.id] || 0) + 1; ev(s, 'hand', 0, { id: s.hand.id }); if (LEGEND.includes(s.hand.id)) ev(s, 'legend', 0, { id: s.hand.id }); }
    const cmax = s.stage ? Infinity : CHAIN_MAX + (has(s, 'ring') ? 2 : 0) + (mut(s, 'chain') ? 3 : 0);
    s.chain = chainFor(s, raw) ? Math.min(cmax, s.chain + 1) : 0;
    s.lastV = raw;
    s.stats.bestChain = Math.max(s.stats.bestChain, s.chain);
    if (s.stage && s.chain > s.stage.pk.bestChain) s.stage.pk.bestChain = s.chain;
    let v = raw + (s.chain ? s.chain + (has(s, 'ring') ? (b3(s) ? 3 : 1) : 0) + (mut(s, 'chain') ? 1 : 0) + (sy(s, 'luckring') ? 1 : 0) : 0);
    if (has(s, 'comet') && !s.firstPlaced) v += (sy(s, 'starwhet') ? 4 : 2) + (b3(s) ? 2 : 0);
    s.firstPlaced = true;
    d.used = true; d.lock = false; c.used = true;
    ev(s, 'place', v, { card: c.id, ci, di, chain: s.chain, raw });
    if (s.stage && c.vt) varFx(s, c.vt);
    CARDS[c.id].fx(s, v, c.lv, raw);
    if (s.e.hp <= 0 && !previewOnly) win(s);
    return true;
  }
  // Isolated immediate effects only: never run victory/loot or consume hidden randomness.
  function previewPlacement(s, di, ci) {
    if (!s || !Number.isInteger(di) || !Number.isInteger(ci)) return null;
    try {
      if (!canPlace(s, di, ci)) return null;
      const copy = restore(serialize(s));
      if (!copy) return null;
      const forbid = () => { throw new Error('conditional preview'); };
      copy.rng = Object.assign(forbid, { int: forbid, pick: forbid, state: forbid });
      try { place(copy, di, ci, true); }
      catch (e) { return { conditional: true }; }
      return {
        conditional: false, chain: copy.chain,
        damage: Math.max(0, s.e.hp - copy.e.hp), block: Math.max(0, copy.p.block - s.p.block),
        heal: Math.max(0, copy.p.hp - s.p.hp), selfDamage: Math.max(0, s.p.hp - copy.p.hp),
        poison: Math.max(0, copy.e.poison - s.e.poison), str: Math.max(0, copy.p.str - s.p.str),
        charge: Math.max(0, copy.p.charge - s.p.charge), rerolls: Math.max(0, copy.rerolls - s.rerolls),
        lethal: copy.e.hp <= 0
      };
    } catch (e) { return null; }
  }
  // Read-only consequence of ending this turn, using the same rules as the real action.
  // The copied RNG, event queue and input history never escape to the live run.
  // The next die and card for the "place for me" button: looks at whole orders of the dice left (the chain bonus depends
  // on the order), keeping the best few at every step, and weighs damage done against damage taken this turn.
  // It reads only what the player can see: any chance effect is judged by its middle outcome, never by the real dice to come.
  // Returns { di, ci } or null when nothing useful is left to place. Placing it is an ordinary place() by the caller.
  const MIDDLE = () => Object.assign(() => 0.5, { int: n => Math.floor(n / 2), pick: a => a[Math.floor(a.length / 2)], state: () => 1 });
  function weigh(s, start) {
    if (s.e.hp <= 0) return 1e6 + 1000 * s.p.hp / s.p.maxHp;
    const cut = Math.max(0, intentTotal(s, s.e.intent) - s.p.block) + s.p.poison, hp = s.p.hp - cut, atk = s.pw ? s.pw.atk : 1, big = Math.max(1, start.e.maxHp);
    const done = start.e.hp - s.e.hp + 0.4 * Math.max(0, start.e.block - s.e.block), poison = s.e.poison * Math.min(4, (s.e.poison + 1) / 2) * atk;
    return (hp <= 0 ? -1e5 : 0) + 100 * Math.min(1, (done + Math.min(poison, s.e.hp)) / big) + 90 * hp / s.p.maxHp + 4 * (s.p.str - start.p.str) + 2 * (s.rerolls - start.rerolls)
      + 14 * (s.e.weak - start.e.weak) + Math.min(6, 40 * s.p.charge * atk / big) + 0.01 * s.chain;
  }
  function suggest(s) {
    if (!s || s.phase !== 'turn' || !s.e) return null;
    const json = serialize(s), copyOf = x => { const o = JSON.parse(x); o.rng = MIDDLE(); o.events = []; return o; };
    let best = null, front = [{ json, first: null }];
    try {
      const start = copyOf(json), idle = weigh(start, start);
      for (let depth = 0; depth < 8 && front.length; depth++) {
        const next = [], seen = new Set();
        for (const f of front) {
          const at = copyOf(f.json), tried = new Set();
          at.dice.forEach((d, di) => at.cards.forEach((c, ci) => {
            const move = d.v + ':' + c.id + ':' + c.lv + ':' + (c.vt || '');   // same face on an equal card is the same move
            if (!canPlace(at, di, ci) || tried.has(move)) return;
            tried.add(move);
            const to = copyOf(f.json); place(to, di, ci, true);
            const score = weigh(to, start), first = f.first || { di, ci }, key = to.cards.map(x => x.used ? 1 : 0).join('') + to.dice.map(x => x.used ? 0 : x.v).sort().join('') + to.lastV + ':' + to.chain + ':' + Math.round(score);
            if (seen.has(key)) return; seen.add(key);
            if (!best || score > best.score + 1e-9) best = { score, first };
            if (to.e.hp > 0) next.push({ json: null, to, first, score });
          }));
        }
        next.sort((a, b) => b.score - a.score);
        front = next.slice(0, 14).map(n => ({ json: JSON.stringify(Object.assign({}, n.to, { rng: 0, events: 0 })), first: n.first }));
      }
      return best && best.score > idle + 1e-9 ? best.first : null;
    } catch (e) { return null; }
  }
  function previewEndTurn(s) {
    if (!s || s.phase !== 'turn' || !s.e) return null;
    try {
      const copy = restore(serialize(s));
      if (!copy) return null;
      endTurn(copy);
      return { hp: copy.p.hp, maxHp: copy.p.maxHp, lost: copy.phase === 'lost',
        defeated: copy.e.hp <= 0, revived: !s.p.revived && !!copy.p.revived };
    } catch (e) { return null; }
  }
  function endTurn(s) {
    if (s.phase !== 'turn') return false;
    if (has(s, 'glass')) { const n = s.dice.filter(d => !d.used && !d.seal).length; if (n) guard(s, b3(s) ? n * (sy(s, 'sand') ? 8 : 6) : n * (sy(s, 'sand') ? 4 : 3)); }
    // enemy poison ticks at end of player turn
    if (s.e.poison > 0) { const pd = fin(Math.round((s.e.poison + (s.e.weak > 0 && sy(s, 'frostbite') ? 2 : 0)) * (s.pw ? s.pw.atk : 1))); s.e.hp = Math.max(0, s.e.hp - pd); ev(s, 'epoison', pd); s.stats.dmg += pd; s.stats.poisonDmg = (s.stats.poisonDmg || 0) + pd; s.e.poison--; if (s.e.hp <= 0) { win(s); return true; } checkEnrage(s); }
    enemyAct(s);
    if (dead(s)) return true;
    if (s.e.hp <= 0) { win(s); return true; }
    // player poison
    if (s.p.poison > 0) { s.p.hp = Math.max(0, s.p.hp - s.p.poison); ev(s, 'ppoison', s.p.poison); s.p.poison--; if (dead(s)) return true; }
    s.p.block = has(s, 'plate') ? Math.floor(s.p.block / 2) : 0;
    if (s.e.weak > 0) s.e.weak--;
    nextIntent(s);
    startTurn(s);
    return true;
  }
  function takeHit(s, dmg) {
    const b = Math.min(s.p.block, dmg); s.p.block -= b; const d = dmg - b;
    s.p.hp = Math.max(0, s.p.hp - d);
    ev(s, 'hurt', d, { blocked: b });
    let th = s.p.thornsTurn + (has(s, 'vine') && !b3(s) ? 2 : 0); if (th > 0 && sy(s, 'crown')) th += b3(s) ? 5 : 2; if (s.pw) th = fin(Math.round(th * s.pw.atk));
    if (b3(s) && has(s, 'vine')) th = fin(th + Math.round(dmg * 0.6 * s.pw.atk));
    if (th > 0 && s.e.hp > 0) { s.e.hp = Math.max(0, s.e.hp - th); ev(s, 'thorns', th); if (sy(s, 'poisonjar') && s.e.hp > 0) { s.e.poison += 1; ev(s, 'poison', 1); } checkEnrage(s); }
  }
  function enemyAct(s) {
    const it = s.e.intent; s.e.block = 0;
    const d = ENEMIES[s.e.id];
    if (d.regen && s.e.hp < s.e.maxHp) { const b = s.e.hp; s.e.hp = Math.min(s.e.maxHp, s.e.hp + (b3(s) ? Math.round(s.e.maxHp * 0.05) : d.regen)); ev(s, 'eheal', s.e.hp - b); }
    const per = intentDamage(s, it);
    switch (it.t) {
      case 'atk': takeHit(s, per); break;
      case 'multi': for (let i = 0; i < it.n && s.p.hp > 0 && s.e.hp > 0; i++) takeHit(s, per); break;
      case 'atkblock': takeHit(s, per); s.e.block += it.b; ev(s, 'eblock', it.b); break;
      case 'block': s.e.block += it.v; ev(s, 'eblock', it.v); break;
      case 'buff': s.e.str += it.v; ev(s, 'ebuff', it.v); break;
      case 'heal': { const b = s.e.hp; s.e.hp = Math.min(s.e.maxHp, s.e.hp + it.v); ev(s, 'eheal', s.e.hp - b); break; }
      case 'poison': s.p.poison += it.v; ev(s, 'epoisonp', it.v); break;
      case 'seal': s.p.sealNext += it.v; ev(s, 'seal', it.v); break;
    }
  }
  function win(s) {
    if (s.phase !== 'turn') return;
    s.stats.kills++;
    if (s.e.elite) s.stats.elites++;
    const fl = s.p.hp >= s.fightHp0;
    if (fl) s.stats.flawless++;
    ev(s, 'kill', s.floor, { name: s.e.name, id: s.e.id, flawless: fl });
    if (has(s, 'chalice')) heal(s, b3(s) ? Math.round(s.p.maxHp * 0.2) : 6);
    if (s.stage) { // the adventure map: stages in a row, a reward after every fight, no gold and no forks
      const D = stageDef(s);
      s.stage.i++; s.lastGold = 0;
      if (s.stage.i < D.fights.length) { s.phase = 'reward'; s.rewards = makeRewards(s); return; }
      const bits = stageBits(s);
      const pk = s.stage.pk;
      const xp = stageRunes(D.idx), got = fin(Math.round(xp * (s.pw ? s.pw.rune : 1) * (1 + (s.stage.ss === 'au' ? 0.15 : 0) + 0.15 * s.cards.filter(c => c.vt === 'bright').length)));
      s.stage.done.push([D.id, bits]); s.stage.runes = (s.stage.runes || 0) + got; s.stage.xp = (s.stage.xp || 0) + xp;
      ev(s, 'stageClear', bits, { id: D.id, chain: pk.bestChain, big: pk.bigHit, turns: s.stats.turns - s.stage.b.turns, flawless: s.stats.flawless - s.stage.b.flawless, runes: got, xp });
      if (D.idx === STAGES.length - 1) ev(s, 'mapClear', STAGES.length); // the 48 stages are done; the endless tower goes on
      const nx = stageAt(D.idx + 1);
      heal(s, Math.round(s.p.maxHp * Math.min(1, (D.n === 8 ? Math.max(BOSS_HEAL, s.pw ? s.pw.heal : 0) : (s.pw ? s.pw.heal : STAGE_HEAL)) + (s.stage.ss === 'sp' ? 0.05 : 0))));
      s.stage.id = nx.id; stageBegin(s);
      s.phase = 'reward'; s.rewards = makeRewards(s, D.n === 8); return;
    }
    if (s.floor >= FLOORS) { s.phase = 'won'; ev(s, 'won'); return; }
    const g = Math.round((s.e.elite ? 26 + s.rng.int(10) : 9 + s.rng.int(8) + s.floor) * (has(s, 'purse') ? 1.5 : 1));
    gainGold(s, g); s.stats.gold += g; s.lastGold = g;
    s.phase = 'reward';
    s.rewards = makeRewards(s);
  }
  // max HP from the reward an unhurt hero is offered in place of a rest: a fixed step (it never compounds), scaled only by the permanent HP upgrades
  const vigorOf = s => Math.max(1, fin(Math.round(4 * (s.pw ? s.pw.hp : 1))));
  function makeRewards(s, boss) {
    const opts = [];
    const pool = cardPool(s);
    const heavy = b3(s) && s.stage.routes === 1 && s.stage.route === 0 && s.stage.i === 1 && routeStage(s); // balance 3: the tougher door always guards a relic
    const elite = boss || heavy || s.e.elite || s.e.id === 'mimic'; // v4: a mimic always guards a relic
    if (pool.length) opts.push(vary(s, { kind: 'card', id: s.rng.pick(pool) }));
    const rpool = Object.keys(RELICS).filter(r => !s.relics.includes(r) && !(s.stage && MAP_NO_RELIC.includes(r)));
    if ((elite || s.rng() < 0.3) && rpool.length) opts.push(vary(s, { kind: 'relic', id: s.rng.pick(rpool) }));
    else if (s.stage && s.rng() < 0.65) opts.push({ kind: 'hand', id: s.rng.pick(HAND_BOOK) });
    else { const p2 = pool.filter(id => !opts.some(o => o.id === id)); if (p2.length) opts.push(vary(s, { kind: 'card', id: s.rng.pick(p2) })); }
    const up = s.cards.map((c, i) => i).filter(i => canMeaningfullyUpgrade(s, s.cards[i]));
    if (up.length && s.rng() < 0.6) opts.push({ kind: 'upgrade', ci: s.rng.pick(up) });
    else if (s.stage && s.stage.vigor && s.p.maxHp - s.p.hp < (s.stage.vigor === 2 ? vigorOf(s) : 1)) opts.push({ kind: 'vigor', v: vigorOf(s) }); // nothing to heal, or (vigor 2) less than a training step gives back: such a rest took a third of the choice
    else opts.push({ kind: 'heal', v: Math.round(s.p.maxHp * 0.3) });
    return opts;
  }
  function addCard(s, id, replaceIdx, vt) {
    const c = { id, lv: 1, used: false }; if (vt && VARIANTS[vt]) c.vt = vt;
    if (s.cards.length >= MAX_SLOTS) {
      if (replaceIdx == null || !s.cards[replaceIdx]) return false;
      s.cards[replaceIdx] = c;
    } else s.cards.push(c);
    refreshSyn(s);
    return true;
  }
  // relic slots (round 10, adventure map only): 5 to start, one more for each level of the 'slot' upgrade
  function relicSlots(s) { return s.stage ? fin(5 + lvOf(s.stage.up, 'slot')) : Infinity; }
  function relicsFull(s) { return s.relics.length >= relicSlots(s); }
  function dropRelic(s, i) {
    const id = s.relics[i]; if (!id) return;
    s.relics.splice(i, 1);
    if (s.stage && s.stage.shine) s.stage.shine = s.stage.shine.filter(r => r !== id);
    if (id === 'heart') { s.p.maxHp = Math.max(1, s.p.maxHp - (b3(s) ? s.stage.hrt || 0 : 12)); s.p.hp = Math.min(s.p.hp, s.p.maxHp); }
    ev(s, 'relicOut', 0, { id }); refreshSyn(s);
  }
  const MAP_NO_RELIC = ['purse', 'coupon']; // the map has no gold
  function addRelic(s, id) {
    s.relics.push(id);
    if (id === 'heart') { const n = b3(s) ? s.stage.hrt = Math.round(s.p.maxHp * 0.35) : 12; s.p.maxHp += n; s.p.hp += n; }
    ev(s, 'relic', 0, { id });
    refreshSyn(s);
  }
  // turns combos on or off after the deck or the relics change; a newly complete combo sends a 'syn' event
  function refreshSyn(s) {
    if (rvOf(s) < 2) return;
    const ids = s.cards.map(c => c.id), was = s.syn || [];
    s.syn = Object.keys(SYN).filter(k => (!SYN[k].map || !!s.stage) && (SYN[k].cards || []).every(c => ids.includes(c)) && (SYN[k].relics || []).every(r => s.relics.includes(r)));
    s.syn.forEach(k => { if (!was.includes(k)) ev(s, 'syn', 0, { id: k }); });
  }
  function pickReward(s, i, replaceIdx) {
    if (s.phase !== 'reward') return false;
    const o = s.rewards[i]; if (!o) return false;
    if (o.kind === 'card') { if (!addCard(s, o.id, replaceIdx, s.stage && o.vt)) return false; if (o.vt) ev(s, 'variant', 0, { vt: o.vt, id: o.id }); }
    else if (o.kind === 'relic') { if (relicsFull(s)) { if (replaceIdx == null || !s.relics[replaceIdx]) return false; dropRelic(s, replaceIdx); } addRelic(s, o.id); if (s.stage && o.shine) { s.stage.shine = (s.stage.shine || []).concat(o.id); ev(s, 'variant', 0, { vt: 'shine', id: o.id }); } }
    else if (o.kind === 'hand') { if (!s.stage) return false; s.stage.hl[o.id] = handLv(s, o.id) + 1; ev(s, 'handUp', s.stage.hl[o.id], { id: o.id }); }
    else if (o.kind === 'upgrade') { const c = s.cards[o.ci]; if (isHandBalance(s) && !canMeaningfullyUpgrade(s, c)) return false; c.lv++; }
    else if (o.kind === 'heal') { s.p.hp = Math.min(s.p.maxHp, s.p.hp + o.v); }
    else if (o.kind === 'vigor') { if (!s.stage) return false; s.p.maxHp = fin(s.p.maxHp + o.v); s.p.hp = Math.min(s.p.maxHp, fin(s.p.hp + o.v)); }
    return nextFloor(s);
  }
  function skipReward(s) { if (s.phase !== 'reward') return false; return nextFloor(s); }
  function nextFloor(s) {
    if (s.stage) { s.rewards = null; stageFight(s); return true; }
    s.floor++; s.rewards = null; s.shop = null; s.event = null;
    if (isFork(s.floor)) { s.phase = 'map'; s.room = null; s.doors = makeDoors(s); ev(s, 'map', s.floor); return true; }
    s.doors = null; startCombat(s); return true;
  }

  // ---------- forks: choose the next room ----------
  const ROOM_NAMES = { fight: '전투', elite: '정예', shop: '상점', rest: '모닥불', event: '수수께끼' };
  function makeDoors(s) {
    const pool = ['fight', 'fight', 'fight', 'event', 'event', 'shop', 'shop', 'rest', 'rest'];
    if (ELITE_DOOR[s.floor]) pool.push('elite', 'elite');
    const a = s.rng.pick(pool); let b = a, guardN = 20;
    while (b === a && guardN--) b = s.rng.pick(pool);
    if (b === a) b = a === 'fight' ? 'rest' : 'fight';
    return [a, b].map(t => {
      const d = { t };
      if (t === 'fight') d.enemy = s.rng.pick(FLOOR_POOL[s.floor]);
      if (t === 'elite') d.enemy = s.rng.pick(ELITE_DOOR[s.floor]);
      return d;
    });
  }
  function chooseDoor(s, i) {
    if (s.phase !== 'map' || !s.doors || !s.doors[i]) return false;
    const d = s.doors[i];
    if (s.stage && s.stage.routes === 1 && routeStage(s) && s.stage.i === 0 && s.stage.route == null) {
      const choices = routeDoors(s); if (i < 0 || i > 1 || d.enemy !== choices[i].enemy) return false;
      s.stage.route = i; s.doors = null; stageFight(s); return true;
    }
    s.doors = null; s.room = d.t;
    if (d.t === 'fight' || d.t === 'elite') { startCombat(s, d.enemy); return true; }
    if (d.t === 'shop') { s.phase = 'shop'; s.shop = makeShop(s); s.stats.shops++; }
    else if (d.t === 'rest') { s.phase = 'rest'; }
    else if (d.t === 'event') { s.phase = 'event'; s.event = makeEvent(s); }
    s.path.push(d.t);
    ev(s, 'room', 0, { t: d.t });
    return true;
  }
  function leaveRoom(s) {
    if (s.phase !== 'shop' && s.phase !== 'rest' && s.phase !== 'event') return false;
    if (s.phase === 'event' && s.event && s.event.fight) { const id = s.event.fight; s.event = null; startCombat(s, id); return true; }
    return nextFloor(s);
  }

  // ---------- shop ----------
  function price(s, v) { return Math.round(v * (has(s, 'coupon') ? 0.75 : 1) * (s.hero === 'gambler' ? 0.85 : 1) * (mut(s, 'rich') ? 1.25 : 1)); }
  function makeShop(s) {
    const pool = cardPool(s);
    const items = [];
    for (let k = 0; k < 3; k++) { const left = pool.filter(id => !items.some(o => o.id === id)); items.push({ kind: 'card', id: s.rng.pick(left), price: price(s, 36 + s.rng.int(4) * 5) }); }
    const rpool = Object.keys(RELICS).filter(r => !s.relics.includes(r));
    if (rpool.length) items.push({ kind: 'relic', id: s.rng.pick(rpool), price: price(s, 90 + s.rng.int(4) * 10) });
    items.push({ kind: 'upgrade', price: price(s, 45) });
    items.push({ kind: 'remove', price: price(s, 30) });
    items.push({ kind: 'heal', v: 15, price: price(s, 28) });
    return { items };
  }
  function canBuy(s, i) {
    if (s.phase !== 'shop') return false;
    const it = s.shop.items[i]; if (!it || it.sold || s.gold < it.price) return false;
    if (it.kind === 'upgrade') return s.cards.some(c => canMeaningfullyUpgrade(s, c));
    if (it.kind === 'remove') return s.cards.length > 3;
    if (it.kind === 'heal') return s.p.hp < s.p.maxHp;
    return true;
  }
  // arg: replace index (card when slots are full) or target card index (upgrade, remove)
  function buy(s, i, arg) {
    if (!canBuy(s, i)) return false;
    const it = s.shop.items[i];
    if (it.kind === 'card') { if (!addCard(s, it.id, arg)) return false; }
    else if (it.kind === 'relic') addRelic(s, it.id);
    else if (it.kind === 'upgrade') { const c = s.cards[arg]; if (!canMeaningfullyUpgrade(s, c)) return false; c.lv++; }
    else if (it.kind === 'remove') { if (!s.cards[arg]) return false; s.cards.splice(arg, 1); refreshSyn(s); }
    else if (it.kind === 'heal') { heal(s, it.v); }
    s.gold -= it.price; it.sold = true;
    ev(s, 'buy', it.price, { kind: it.kind });
    return true;
  }

  // ---------- rest ----------
  function rest(s, what, ci) {
    if (s.phase !== 'rest') return false;
    if (what === 'heal') heal(s, Math.round(s.p.maxHp * 0.35));
    else if (what === 'upgrade') { const c = s.cards[ci]; if (!canMeaningfullyUpgrade(s, c)) return false; c.lv++; ev(s, 'upgrade', c.lv, { ci }); }
    else return false;
    return nextFloor(s);
  }

  // ---------- events ----------
  const EVENTS = {
    fate: { name: '운명의 주사위', text: '돌 제단 위에 사람 머리만 한 주사위가 놓여 있어요.',
      opts: s => [{ t: '굴린다 · 1~2 체력 −8, 3~4 골드 +40, 5~6 유물', ok: true }, { t: '지나간다', ok: true }],
      pick: (s, i) => {
        if (i !== 0) return '주사위를 두고 지나갔어요.';
        const r = 1 + s.rng.int(6), IGA = ['', '이', '가', '이', '가', '가', '이']; s.event.roll = r;   // 1이, 2가, 3이 …
        if (r <= 2) { s.p.hp = Math.max(1, s.p.hp - 8); ev(s, 'ehurt', 8); return `${r}${IGA[r]} 나왔어요. 주사위가 굴러와 체력 8을 잃었어요.`; }
        if (r <= 4) { gainGold(s, 40); return `${r}${IGA[r]} 나왔어요. 바닥에서 골드 40을 찾았어요.`; }
        const rp = Object.keys(RELICS).filter(x => !s.relics.includes(x));
        if (!rp.length) { gainGold(s, 60); return `${r}${IGA[r]} 나왔어요. 골드 60을 얻었어요.`; }
        const id = s.rng.pick(rp); addRelic(s, id); return `${r}${IGA[r]} 나왔어요! 유물 「${RELICS[id].name}」을 얻었어요.`;
      } },
    altar: { name: '피의 제단', text: '붉은 제단이 조용히 맥박처럼 빛나요.',
      opts: s => [{ t: '체력 7을 바쳐 카드 둘을 강화', ok: s.p.hp > 7 && altarHasTwoUpgrades(s) }, { t: '지나간다', ok: true }],
      pick: (s, i) => {
        if (i !== 0) return '제단을 지나쳤어요.';
        s.p.hp -= 7; ev(s, 'ehurt', 7);
        const names = [];
        for (let k = 0; k < 2; k++) { const up = s.cards.map((c, j) => j).filter(j => canMeaningfullyUpgrade(s, s.cards[j])); if (!up.length) break; const j = s.rng.pick(up); s.cards[j].lv++; names.push(CARDS[s.cards[j].id].name); }
        if (!names.length) { gainGold(s, 30); return '강화할 카드가 없어 골드 30을 받았어요.'; }
        return `「${names.join('」, 「')}」 카드가 강화됐어요.`;
      } },
    spring: { name: '맑은 샘', text: '이끼 사이로 차가운 샘물이 솟아요.',
      opts: s => [{ t: '마신다 · 체력 40% 회복', ok: true }, { t: '몸을 담근다 · 최대 체력 +5', ok: true }],
      pick: (s, i) => {
        if (i === 0) { heal(s, Math.round(s.p.maxHp * 0.4)); return '몸이 가벼워졌어요.'; }
        s.p.maxHp += 5; s.p.hp += 5; ev(s, 'heal', 5); return '최대 체력이 5 늘었어요.';
      } },
    armory: { name: '버려진 무기고', text: '녹슨 무기 사이에 아직 쓸 만한 게 보여요.',
      opts: s => [{ t: s.cards.length >= MAX_SLOTS ? '무기를 손질한다 · 무작위 공격 카드 강화' : '무기를 챙긴다 · 무작위 공격 카드', ok: !isHandBalance(s) || s.cards.length < MAX_SLOTS || s.cards.some(c => CARDS[c.id].kind === 'atk' && canMeaningfullyUpgrade(s, c)) }, { t: '고철을 판다 · 골드 +45', ok: true }],
      pick: (s, i) => {
        if (i === 1) { gainGold(s, 45); return '고철을 팔아 골드 45를 얻었어요.'; }
        if (s.cards.length >= MAX_SLOTS) {
          const up = s.cards.map((c, j) => j).filter(j => canMeaningfullyUpgrade(s, s.cards[j]) && CARDS[s.cards[j].id].kind === 'atk');
          if (!up.length) { gainGold(s, 30); return '손질할 무기가 없어 골드 30을 받았어요.'; }
          const j = s.rng.pick(up); s.cards[j].lv++; return `「${CARDS[s.cards[j].id].name}」을 강화했어요.`;
        }
        const atk = cardPool(s).filter(id => CARDS[id].kind === 'atk');
        const id = s.rng.pick(atk); addCard(s, id); return `「${CARDS[id].name}」 카드를 얻었어요.`;
      } },
    gambler: { name: '해골 도박꾼', text: '해골이 주사위 컵을 흔들며 웃어요. "한 판 할 텐가?"',
      opts: s => [{ t: '골드 25를 건다 · 4 이상이면 +60', ok: s.gold >= 25 }, { t: '지나간다', ok: true }],
      pick: (s, i) => {
        if (i !== 0) return '"겁쟁이 같으니." 해골이 투덜거려요.';
        const r = 1 + s.rng.int(6); s.event.roll = r;
        if (r >= 4) { gainGold(s, 60); return `${r}! 골드 60을 땄어요.`; }
        s.gold -= 25; ev(s, 'buy', 25); return `${r}… 골드 25를 잃었어요.`;
      } },
  };
  EVENTS.smith = { name: '떠돌이 대장장이', text: '모루 앞의 난쟁이가 망치를 들어 보여요. "골드만 내면 제대로 손봐 주지."',
    opts: s => [{ t: '골드 35 · 가장 약한 카드를 2단계 강화', ok: s.gold >= 35 && s.cards.some(c => canMeaningfullyUpgrade(s, c, 2)) }, { t: '체력 4를 내고 가장 약한 카드 강화', ok: s.p.hp > 4 && s.cards.some(c => canMeaningfullyUpgrade(s, c)) }, { t: '지나간다', ok: true }],
    pick: (s, i) => {
      if (i === 2) return '"다음에 또 보자고." 대장장이가 손을 흔들어요.';
      const up = s.cards.map((c, j) => j).filter(j => canMeaningfullyUpgrade(s, s.cards[j], i === 0 ? 2 : 1));
      const j = up.reduce((m, k) => s.cards[k].lv < s.cards[m].lv ? k : m, up[0]);
      const c = s.cards[j];
      if (i === 0) { s.gold -= 35; ev(s, 'buy', 35); c.lv = Math.min(capLv(s), c.lv + 2); }
      else { s.p.hp -= 4; ev(s, 'ehurt', 4); c.lv++; }
      ev(s, 'upgrade', c.lv, { ci: j });
      return `「${CARDS[c.id].name}」 카드가 ${c.lv}레벨이 됐어요.`;
    } };
  EVENTS.chest = { name: '수상한 보물상자', text: '금테 두른 상자가 혼자 덩그러니 놓여 있어요. 뚜껑이 살짝 들썩인 것 같기도 하고요.',
    opts: s => [{ t: '연다 · 유물일 수도, 괴물일 수도', ok: true }, { t: '발로 차 본다 · 골드 +15', ok: true }],
    pick: (s, i) => {
      if (i === 1) { gainGold(s, 15); return '상자가 끽 소리를 내며 동전을 토해 냈어요. 골드 15.'; }
      const rp = Object.keys(RELICS).filter(x => !s.relics.includes(x));
      if (s.rng() < 0.5 && rp.length) { const id = s.rng.pick(rp); addRelic(s, id); return `상자 안에 유물 「${RELICS[id].name}」이 있었어요!`; }
      s.event.fight = 'mimic'; return '상자가 이빨을 드러냈어요! 미믹이에요. 이기면 유물을 꼭 얻어요.';
    } };
  function makeEvent(s) { const id = s.rng.pick(Object.keys(EVENTS)); return { id, done: false, result: null, roll: null }; }
  function eventOptions(s) { return s.event ? EVENTS[s.event.id].opts(s) : []; }
  function eventChoose(s, i) {
    if (s.phase !== 'event' || !s.event || s.event.done) return false;
    const o = eventOptions(s)[i]; if (!o || !o.ok) return false;
    s.event.result = EVENTS[s.event.id].pick(s, i); s.event.done = true;
    ev(s, 'eventdone', i);
    return true;
  }

  // ---------- start-of-run blessing: pick one of three ----------
  const BOONS = {
    relic: { t: '무작위 유물 하나', ok: s => Object.keys(RELICS).some(r => r !== 'phoenix' && !s.relics.includes(r)) },
    gold:  { t: '골드 60', ok: () => true },
    maxhp: { t: '최대 체력 +8', ok: () => true },
    forge: { t: '무작위 시작 카드 하나 강화', ok: () => true },
    card:  { t: '무작위 카드 하나', ok: s => s.cards.length < MAX_SLOTS },
    pact:  { t: '최대 체력 −10, 대신 유물 둘', ok: s => s.p.maxHp > 30 },
    dice:  { t: '1~5층 동안 다시 굴리기 +1', ok: () => true },
  };
  function makeBoons(s) {
    const keys = Object.keys(BOONS).filter(k => BOONS[k].ok(s)), out = [];
    while (out.length < 3 && keys.length) out.push(keys.splice(s.rng.int(keys.length), 1)[0]);
    return out;
  }
  function chooseBoon(s, i) {
    if (s.phase !== 'boon' || !s.boons || !s.boons[i]) return false;
    const k = s.boons[i];
    const relicPool = () => Object.keys(RELICS).filter(r => r !== 'phoenix' && !s.relics.includes(r));
    if (k === 'relic') addRelic(s, s.rng.pick(relicPool()));
    else if (k === 'gold') gainGold(s, 60);
    else if (k === 'maxhp') { s.p.maxHp += 8; s.p.hp += 8; ev(s, 'heal', 8); }
    else if (k === 'forge') { const idx = s.cards.map((c, j) => j); for (let n = 0; n < 1 && idx.length; n++) { const j = idx.splice(s.rng.int(idx.length), 1)[0]; s.cards[j].lv++; } }
    else if (k === 'card') { const id = s.rng.pick(cardPool(s)); addCard(s, id); ev(s, 'gotcard', 0, { id }); }
    else if (k === 'pact') { s.p.maxHp -= 10; s.p.hp = Math.min(s.p.hp, s.p.maxHp); addRelic(s, s.rng.pick(relicPool())); addRelic(s, s.rng.pick(relicPool())); }
    else if (k === 'dice') s.diceBoon = 5;
    s.boon = k; s.boons = null;
    ev(s, 'boon', 0, { k });
    startCombat(s);
    return true;
  }

  // ---------- save / score ----------
  function serialize(s) {
    const o = {};
    for (const k in s) if (k !== 'rng' && k !== 'events') o[k] = s[k];
    o.v = 3; o.rngState = s.rng.state();
    return JSON.stringify(o, (k, v) => typeof v === 'number' ? fin(v) : v);
  }
  function restore(json) {
    try {
      const o = typeof json === 'string' ? JSON.parse(json) : json;
      if (!o || o.v !== 3 || !o.p || !Array.isArray(o.cards) || !o.phase || o.phase === 'won' || o.phase === 'lost') return null;
      // These values cannot be reconstructed from a seed or a later phase. Never
      // turn an incomplete checkpoint into a different deterministic expedition.
      if (!Number.isInteger(o.rngState) || o.rngState < 0 || o.rngState > 0xffffffff) return null;
      if (o.stage && (!o.stage.run || !stageAt(o.stage.id) || !Array.isArray(o.stage.done) || !o.stage.b || !o.stage.pk ||
          !Number.isInteger(o.stage.i) || o.stage.i < 0 || o.stage.i >= stageAt(o.stage.id).fights.length ||
          !o.pw || ['atk','hp','def','heal','rune'].some(k => !Number.isFinite(o.pw[k])))) return null; // a single-stage try from round 7
      const s = Object.assign({}, o); delete s.v; delete s.rngState;
      if (s.stage && s.stage.routes !== undefined && (s.stage.routes !== 1 || (s.stage.route != null && s.stage.route !== 0 && s.stage.route !== 1))) return null;
      if (s.stage && s.stage.tactics !== undefined && s.stage.tactics !== 1) return null;
      if (s.stage && s.stage.vigor !== undefined && s.stage.vigor !== 1 && s.stage.vigor !== 2) return null;
      if (s.stage && s.stage.wall !== undefined && s.stage.wall !== 1) return null;
      if (s.stage && s.stage.balance !== undefined && !mapBalanced(s.stage.balance)) return null;
      if (s.stage) { s.stage.hl = s.stage.hl || {}; s.stage.hc = s.stage.hc || {}; } // runs saved before round 10
      s.events = []; s.rng = rng(s.seed); s.rng.setState(o.rngState);
      if (!HEROES[s.hero]) s.hero = 'wanderer';
      if (!s.path) s.path = [];
      s.stats = Object.assign({ bigHit: 0, poisonDmg: 0, elites: 0, shops: 0, flawless: 0 }, s.stats);
      if (!s.unlocked) s.unlocked = [];
      if (s.fightHp0 == null) s.fightHp0 = s.p.hp;
      if (typeof s.inp !== 'string') s.inp = null; // a run saved before input logging cannot make a share code
      return s;
    } catch (e) { return null; }
  }
  function score(s) {
    const won = s.phase === 'won';
    return Math.max(0, (won ? 10 : s.floor - 1) * 100 + s.stats.kills * 20 + s.stats.bestChain * 25 + Math.floor(s.stats.gold / 2) + (won ? 300 + s.p.hp * 5 : 0) + s.asc * 100 * (won ? 2 : 1));
  }

  // second wind: one extra life per run, offered by the UI (e.g. after a rewarded ad)
  function canRevive(s) { return !!s && s.phase === 'lost' && !s.secondWind; }
  function revive(s) {
    if (!canRevive(s)) return false;
    s.secondWind = true; s.phase = 'turn';
    s.p.hp = Math.max(1, Math.round(s.p.maxHp * 0.5)); s.p.poison = 0; s.p.block = 0;
    ev(s, 'revive', s.p.hp, { second: true });
    if (s.e.hp <= 0) { win(s); return true; }
    if (s.e.weak > 0) s.e.weak--;
    nextIntent(s);
    startTurn(s);
    return true;
  }

  function drain(s) { const e = s.events; s.events = []; return e; }
  // ---------- today's run: the same run for everyone on the same date (device date) ----------
  function dayKey(date) { const d = date || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function validDay(k) { const y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100, d = k % 100, t = new Date(y, m - 1, d); return y >= 2000 && y <= 9999 && t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d; }
  function daySeed(k) { return hashStr('dd-daily-' + k); }
  function dailySeed(date) { return daySeed(dayKey(date)); }
  // The rules of a daily run. newDaily(k) with no rv is the DD1 daily: never change it. The game plays rv 2 dailies (DD2).
  function newDaily(k, rv) { const s = newRun(daySeed(k), { daily: true, hero: 'wanderer', asc: 0, unlocked: [], rv: rv === 2 ? 2 : 1 }); s.dayKey = k; return s; }
  // ---------- this week's challenge (rv 2): weeks start on Monday (device date) ----------
  function keyDate(k) { return new Date(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100); }
  function weekOf(k) { const d = keyDate(k); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7)); }
  function weekKey(date) { return weekOf(dayKey(date)); }
  function isMonday(k) { return validDay(k) && keyDate(k).getDay() === 1; }
  // the twist rotates through MUT_ORDER, counted in whole weeks from Monday 2026-12-14
  function weekMut(wk) { const d = keyDate(wk), n = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 14)) / 6048e5); return MUT_ORDER[((n % MUT_ORDER.length) + MUT_ORDER.length) % MUT_ORDER.length]; }
  function newWeekly(wk) { const s = newRun(hashStr('dd-weekly-' + wk), { hero: 'wanderer', asc: 0, unlocked: [], rv: 2, mut: weekMut(wk) }); s.weekly = true; s.weekKey = wk; return s; }

  // ---------- the adventure map: 6 chapters × 8 short stages, played as one run ----------
  // Round 8: one run starts at 1-1 and goes stage after stage until the hero falls or 6-8 is cleared.
  // HP, cards, upgrades and relics carry over. Each stage is 1 to 3 fights with a reward after every fight;
  // after a stage the hero gets back a little HP (half after a chapter boss, whose reward also holds a relic).
  // A new run always starts again at 1-1; the UI passes a small start bonus earned from stars and bosses.
  // s.floor holds the strength tier of the current fight (1-10, the same scale as the 10-floor run).
  // Stars per stage: 1 clear · 2 cleared with at least a third of HP left · 4 the stage goal. Stored as a bit mask.
  // Stage ids ('1-1' .. '6-8') are saved in records: never rename them, only add chapters at the end.
  const CHAPTERS = [
    { name: '이끼 동굴', zone: 1, tiers: [1, 1, 1, 2, 2, 2, 3, 3], boss: 'guard', hp: 1.00, dmg: 0.90 },
    { name: '잊힌 지하묘지', zone: 2, tiers: [4, 4, 4, 5, 5, 5, 6, 6], boss: 'snake', hp: 1.00, dmg: 0.95 },
    { name: '불타는 심연', zone: 3, tiers: [7, 7, 7, 8, 8, 8, 9, 9], boss: 'crystal', hp: 1.00, dmg: 0.95 },
    { name: '시계탑 그늘', zone: 3, tiers: [7, 8, 8, 8, 9, 9, 9, 10], boss: 'witch', hp: 1.00, dmg: 1.00 },
    { name: '군주의 왕좌', zone: 4, tiers: [8, 8, 9, 9, 9, 10, 10, 10], boss: 'lord', hp: 1.05, dmg: 1.00 },
    { name: '혼돈의 탑', zone: 4, tiers: [9, 9, 9, 10, 10, 10, 10, 10], boss: 'lord', hp: 1.10, dmg: 1.05 },
  ];
  // fights per stage position: 1 or 2 fights, an elite at 6 and 7, the chapter boss at 8
  const STAGE_SHAPE = [['f'], ['f'], ['f', 'f'], ['f', 'f'], ['f', 'f'], ['f', 'e'], ['f', 'f', 'e'], ['b']];
  const GOALS = {
    chain:    { t: v => `연계 ${v} 만들기`, of: s => s.stage.pk.bestChain },
    big:      { t: v => `한 번에 ${v} 피해 주기`, of: s => s.stage.pk.bigHit },
    turns:    { t: v => `${v}턴 안에 깨기`, of: s => s.stats.turns - s.stage.b.turns, under: true },
    flawless: { t: () => '체력을 잃지 않고 전투 한 번 이기기', of: s => s.stats.flawless - s.stage.b.flawless },
  };
  const STAGE_TUNE = [ // tools/stage-tune.js: strength factor : goal : value, stages 1-1 .. 6-8 in order
    '1.6:turns:2', '1.6:flawless:1', '1.6:big:16', '3.237:big:14', '2.172:turns:4', '1.375:chain:3', '1.499:chain:3', '1.183:turns:5',
    '4.798:flawless:1', '2.717:big:14', '3.21:big:16', '2.608:turns:6', '2.373:flawless:1', '1.555:chain:3', '1.608:big:19', '1.784:big:17',
    '4.413:chain:3', '3.222:big:17', '1.997:turns:7', '3.29:flawless:1', '2.862:chain:3', '2.038:big:19', '1.72:turns:15', '2.359:turns:6',
    '6.593:big:18', '5.369:turns:5', '2.842:flawless:1', '4.66:chain:3', '2.776:big:23', '2.859:turns:10', '2.933:chain:4', '1.857:big:23',
    '6.999:turns:5', '6.1:flawless:1', '4.461:chain:3', '3.233:big:23', '2.895:turns:9', '3.181:flawless:1', '2.591:chain:4', '1.721:turns:8',
    '4.973:chain:3', '4.195:chain:3', '4.566:big:25', '2.902:turns:10', '4.256:flawless:1', '2.586:chain:4', '2.74:big:25', '1.696:turns:22',
  ];
  // a stage's strength factor k grows enemy damage faster than enemy HP, so later fights get sharper, not longer
  const K_HP = 0.5, K_DMG = 0.75;
  const ELITE_OF = t => t <= 3 ? 'guard' : t <= 6 ? 'snake' : 'crystal';
  // Round 9: enemies grow a little with every stage (DEPTH per stage, for HP and for damage), so a first run with
  // no upgrades falls around a quarter of the way. Runes from every stage buy permanent upgrades with no top
  // level, and heroes level up with no top level, so the same walls fall in one or two hits later on.
  // After 6-8 the endless tower ('T1', 'T2', ...) goes on with the last chapter's stages and keeps growing.
  const DEPTH = { hp: 1.032, dmg: 1.026 };
  const TOWER = { name: '끝없는 탑', zone: 4, hp: 1.10, dmg: 1.05 };
  const STAGES = [], STAGE_BY_ID = {};
  function makeStage(idx) {
    const tower = idx >= CHAPTERS.length * 8, ch = Math.floor(idx / 8) + 1, n = idx % 8 + 1;
    const id = tower ? 'T' + (idx - CHAPTERS.length * 8 + 1) : ch + '-' + n;
    const tc = tower ? CHAPTERS.length : ch, C = tower ? TOWER : CHAPTERS[ch - 1], r = rng(hashStr('dd-stage-' + id)), t = CHAPTERS[tc - 1].tiers[n - 1];
    const fights = STAGE_SHAPE[n - 1].map(k => k === 'b' ? { id: tc === 6 ? 'witch' : C.boss, f: 10 } : k === 'e' ? { id: ELITE_OF(t), f: t } : { id: r.pick(FLOOR_POOL[t >= 10 ? 8 : t % 3 === 0 ? t - 1 : t]), f: t });
    if (tc === 6 && n === 8) fights.push({ id: 'lord', f: 10 });
    const T = (STAGE_TUNE[tower ? (tc - 1) * 8 + n - 1 : idx] || '1:chain:3').split(':'), k = +T[0], step = 1 + 0.025 * (n - 1);
    const def = { id, idx, ch, n, fights, goal: tower ? null : { k: T[1], v: +T[2] }, k, tower,
      hp: fin(C.hp * step * dpow(k, K_HP) * ipow(DEPTH.hp, idx)), dmg: fin(C.dmg * step * dpow(k, K_DMG) * ipow(DEPTH.dmg, idx)), zone: C.zone };
    STAGE_BY_ID[id] = def;
    return def;
  }
  for (let i = 0; i < CHAPTERS.length * 8; i++) STAGES.push(makeStage(i));
  // a stage by its id ('1-1' .. '6-8', 'T1' ..) or by its place in the run (0 = 1-1); the tower is made as it is reached
  function stageAt(x) {
    if (typeof x === 'number') return x >= 0 && Number.isSafeInteger(x) ? STAGE_BY_ID[x < STAGES.length ? STAGES[x].id : 'T' + (x - STAGES.length + 1)] || makeStage(x) : null;
    if (STAGE_BY_ID[x]) return STAGE_BY_ID[x];
    const m = /^T([1-9]\d{0,15})$/.exec(x || ''); return m && Number.isSafeInteger(STAGES.length + +m[1]) ? makeStage(STAGES.length + +m[1] - 1) : null;
  }
  function chapterAt(ch) { return CHAPTERS[ch - 1] || TOWER; }
  // what the player reads: '2-5', or '탑 3층' in the endless tower
  function stageName(x) { const d = stageAt(x); return !d ? '' : d.tower ? '탑 ' + (d.idx - STAGES.length + 1) + '층' : d.id; }
  function stageDef(s) { return stageAt(s.stage.id); }
  // enemy strength in a stage: the chapter's level, a little more for each stage and for each tier
  // HAND_HP (round 10): dice hands make every hit bigger, so map enemies have this much more HP to match
  const HAND_HP = 1.4;
  // balance 3: one smooth line for the whole map. MAP3 holds an ordinary enemy's HP and its average damage a turn at the
  // start of each chapter; between two chapters it grows by the same share every stage. Every enemy is first brought to
  // that line (FOE3 leaves each its character: a golem is tougher and slower, a wolf quicker), then the last stages of a
  // chapter climb to its boss, which is now the hardest fight of the chapter.
  const MAP3 = { hp: [35, 105, 205, 345, 480, 620, 800], dmg: [9.8, 17.5, 29, 46, 64, 84, 108] };
  const FOE3 = { slime: [1, 0.95], rat: [0.85, 1.1], bat: [0.95, 0.9], archer: [0.9, 1.05], knight: [1.15, 0.9], toad: [1, 0.95], shroom: [0.95, 0.9], bandit: [0.95, 1.05],
    wolf: [0.9, 1.1], golem: [1.2, 0.95], wisp: [0.95, 0.95], spider: [1.05, 0.95], guard: [1.8, 0.95], snake: [1.8, 0.95], crystal: [1.8, 0.95], mimic: [1.2, 1], witch: [1, 1], lord: [1, 1] };
  const SHAPE3 = [0.92, 0.96, 0.92, 0.98, 0.96, 1.02, 0.98, 1];
  const DPT = {};
  for (const id in ENEMIES) DPT[id] = ENEMIES[id].pat.reduce((t, i) => t + (i[0] === 'atk' || i[0] === 'atkblock' ? i[1] : i[0] === 'multi' ? i[1] * i[2] : 0), 0) / ENEMIES[id].pat.length;
  function line3(a, idx) { const c = Math.min(5, Math.floor(idx / 8)), x = (idx - c * 8) / 8; return fin(a[c] * dpow(a[c + 1] / a[c], x)); }
  function mul3(D, id) {
    const f = FOE3[id] || [1, 1], boss = D.n === 8, k = SHAPE3[D.n - 1];
    return { hp: fin(line3(MAP3.hp, D.idx) * k * (boss ? (D.fights.length > 1 ? 1.9 : 2.9) : f[0]) / ENEMIES[id].hp), dmg: fin(line3(MAP3.dmg, D.idx) * k * (boss ? 1.12 : f[1]) / DPT[id]) };
  }
  function stageMul(s, id) {
    const D = stageDef(s), t = s.floor - 1;
    if (s.stage.balance === 3) return mul3(D, id || (s.e && s.e.id) || D.fights[0].id);
    // Balance revision 1 is opt-in at a fresh map start. Old saves/specs keep every original number.
    // The second boss previously jumped to a floor-10 attack; soften that wall and its immediate transition.
    const k = mapBalanced(s.stage.balance) ? (D.id === '2-8' ? 0.85 : D.id === '3-1' ? 0.9 : 1) : 1;
    return { hp: fin(D.hp * HAND_HP * (1 + 0.05 * t) * k), dmg: fin(D.dmg * (1 + 0.035 * t) * k) };
  }
  function stageGoalText(g) { return g ? GOALS[g.k].t(g.v) : ''; }
  function stageGoalNow(s) { const g = stageDef(s).goal; return g ? GOALS[g.k].of(s) : 0; }
  // stars for the stage just won (called when its last fight ends). The tower has no goal, so at most two.
  function stageBits(s) {
    const g = stageDef(s).goal, G = g && GOALS[g.k], v = G ? G.of(s) : 0;
    return 1 | (s.p.hp * 3 >= s.p.maxHp ? 2 : 0) | (G && (G.under ? v <= g.v : v >= g.v) ? 4 : 0);
  }
  function stageBegin(s) { if (s.stage.routes === 1) s.stage.route = null; s.stage.i = 0; s.stage.b = { turns: s.stats.turns, flawless: s.stats.flawless }; s.stage.pk = { bestChain: 0, bigHit: 0 }; }
  function routeStage(s) { const n = stageDef(s).n; return n === 2 || n === 4 || n === 6; }
  function routeDoors(s) {
    const t = stageDef(s).fights[0].f;
    return [{ t:'fight', enemy:t <= 3 ? 'knight' : 'golem', route:0 },
      { t:'fight', enemy:t <= 3 ? 'rat' : 'wolf', route:1 }];
  }
  function stageFight(s) {
    const f = stageDef(s).fights[s.stage.i];
    if (s.stage.routes === 1 && s.stage.i === 0 && routeStage(s) && s.stage.route == null) {
      s.phase = 'map'; s.doors = routeDoors(s); s.floor = f.f; return;
    }
    goldPlan(s);
    s.floor = f.f; startCombat(s, s.stage.routes === 1 && s.stage.i === 0 && routeStage(s) ? routeDoors(s)[s.stage.route].enemy : f.id);
  }
  // ---------- golden die (round 13, adventure map only) ----------
  // Every two or three fights a golden die drifts across the screen; a tap on it gives one small gift for that turn.
  // Which fights have one comes from a hash of the seed and the fight number, never from the dice rng, so the rolls stay
  // the same whether or not it is tapped. Missing it costs nothing.
  const GOLD_KINDS = ['x2', 'roll'];
  function goldPlan(s) {
    const st = s.stage, n = st.gf = fin((st.gf || 0) + 1), gap = n - (st.gl || 0);
    const due = n >= 2 && gap >= 2 && (gap >= 3 || hashStr('gold.' + s.seed + '.' + n) % 2 === 0);
    st.gold = due ? 1 : 0;
    if (due) { st.gl = n; st.gk = GOLD_KINDS[hashStr('goldk.' + s.seed + '.' + n) % GOLD_KINDS.length]; }
  }
  function goldTap(s) {
    const st = s.stage;
    if (!st || st.gold !== 1 || s.phase !== 'turn' || !s.e || s.e.hp <= 0) return false;
    st.gold = 2;
    if (st.gk === 'roll') { s.rerolls += 2; ev(s, 'reroll+', 2); }
    else st.gx = 1; // every hit this turn deals double
    ev(s, 'gold', 0, { kind: st.gk });
    return true;
  }
  const STAGE_HEAL = 0.15, BOSS_HEAL = 0.5;
  // ---------- dice hands (round 10, adventure map only) ----------
  // The dice of a turn make a hand (pair, straight, ...). It is set when the first die is placed, and every hit that
  // turn adds the hand's base and multiplies by its multiplier. Rewards level a hand up for the rest of the run, with no top.
  const HANDS = {
    none:  { name: '족보 없음', b: 0, m: 1, db: 0, dm: 0 },
    pair:  { name: '원 페어', b: 1, m: 1.2, db: 1, dm: 0.1 },
    two:   { name: '투 페어', b: 2, m: 1.4, db: 1, dm: 0.15 },
    three: { name: '트리플', b: 3, m: 1.6, db: 2, dm: 0.2 },
    run4:  { name: '스트레이트', b: 4, m: 1.8, db: 2, dm: 0.25 },
    full:  { name: '풀하우스', b: 4, m: 2, db: 2, dm: 0.25 },
    run5:  { name: '큰 스트레이트', b: 6, m: 2.4, db: 3, dm: 0.3 },
    four:  { name: '포카드', b: 6, m: 2.6, db: 3, dm: 0.35 },
    five:  { name: '파이브 다이스', b: 10, m: 3.5, db: 5, dm: 0.5 },
  };
  // New maps opt in explicitly; older saves and DD3 map specs retain their recorded rules.
  const COMMON_HAND_B2 = { pair: { b: 1, m: 1.10, db: 1, dm: 0.05 }, two: { b: 2, m: 1.22, db: 1, dm: 0.08 } };
  function mapBalanced(version) { return version === 1 || version === 2 || version === 3; }
  const HAND_ORDER = ['none', 'pair', 'two', 'three', 'run4', 'full', 'run5', 'four', 'five'];
  const HAND_BOOK = ['pair', 'pair', 'two', 'two', 'three', 'three', 'run4', 'full', 'run5', 'four', 'five'];
  // legendary hands (round 11): the rare top hands get their own moment, and every hit that turn ignores block
  const LEGEND = ['run5', 'four', 'five'];
  // ---------- variants (round 11, adventure map only) ----------
  // A reward card can come with a prefix that adds a little when the card is used, and a reward relic can shine
  // (8% more damage). The same 34 cards and 20 relics make many more builds without a longer list. The keys are part of
  // share code DD3 and of saved records: never rename them, only add new ones at the end.
  const VARIANTS = {
    keen:   { name: '날카로운', d: '쓸 때 다음 공격 +3' },
    sturdy: { name: '단단한', d: '쓸 때 방어 3' },
    fresh:  { name: '싱그러운', d: '쓸 때 체력 2 회복' },
    lucky:  { name: '행운의', d: '쓸 때 다시 굴리기 +1' },
    bright: { name: '빛나는', d: '스테이지를 깨면 룬 +15%' },
  };
  const VAR_ORDER = ['keen', 'sturdy', 'fresh', 'lucky', 'bright'];
  const SHINE = { name: '반짝이는', d: '피해 +8%' }, RELIC_SHINE = 0.08;
  function vary(s, o) {
    if (!s.stage) return o; // the 10-floor run keeps its rules (share code DD2)
    if (o.kind === 'card' && s.rng() < 0.18) o.vt = s.rng.pick(VAR_ORDER);
    if (o.kind === 'relic' && s.rng() < 0.15) o.shine = true;
    return o;
  }
  function varFx(s, vt) {
    if (vt === 'keen') s.p.charge += 3;
    else if (vt === 'sturdy') guard(s, 3);
    else if (vt === 'fresh') heal(s, 2);
    else if (vt === 'lucky') { s.rerolls++; ev(s, 'reroll+', 1); }
  }
  function shineN(s) { return s.stage && s.stage.shine ? s.stage.shine.filter(r => s.relics.includes(r)).length : 0; }
  // ---------- seasons (round 11): from the date alone, the same for everyone, no server ----------
  // Spring is March to May, summer June to August, autumn September to November, winter December to February.
  // A season is named by the year it starts in ('2026wi' runs from December 2026 to February 2027).
  // The season a map run starts in stays with that run (s.stage.ss) and is part of its share code.
  const SEASONS = {
    sp: { name: '봄', d: '스테이지를 깨면 체력 5% 더 회복' },
    su: { name: '여름', d: '모든 족보 피해 +1' },
    au: { name: '가을', d: '얻는 룬 +15%' },
    wi: { name: '겨울', d: '얻는 방어 +15%' },
  };
  const SEASON_ORDER = ['sp', 'su', 'au', 'wi']; // part of DD3: only ever append
  function seasonOfDay(k) {
    const y = Math.floor(k / 10000), m = Math.floor(k / 100) % 100;
    const key = m >= 3 && m <= 5 ? 'sp' : m >= 6 && m <= 8 ? 'su' : m >= 9 && m <= 11 ? 'au' : 'wi';
    const y0 = key === 'wi' && m <= 2 ? y - 1 : y, start = key === 'wi' ? y0 * 10000 + 1201 : y0 * 10000 + ({ sp: 3, su: 6, au: 9 })[key] * 100 + 1;
    const end = key === 'wi' ? (y0 + 1) * 10000 + 301 : key === 'au' ? y0 * 10000 + 1201 : y0 * 10000 + ({ sp: 6, su: 9 })[key] * 100 + 1;
    return { key, id: y0 + key, year: y0, start, end };
  }
  function seasonOf(date) { return seasonOfDay(dayKey(date)); }
  function handOf(vals) {
    const n = [0, 0, 0, 0, 0, 0, 0]; vals.forEach(v => { if (v >= 1 && v <= 6) n[v]++; });
    const c = n.slice(1).sort((a, b) => b - a);
    let run = 0, best = 0; for (let v = 1; v <= 6; v++) { run = n[v] ? run + 1 : 0; best = Math.max(best, run); }
    if (c[0] >= 5) return 'five';
    if (c[0] >= 4) return 'four';
    if (best >= 5) return 'run5';
    if (c[0] >= 3 && c[1] >= 2) return 'full';
    if (best >= 4) return 'run4';
    if (c[0] >= 3) return 'three';
    if (c[0] >= 2 && c[1] >= 2) return 'two';
    if (c[0] >= 2) return 'pair';
    return 'none';
  }
  function handLv(s, id) { const v = s.stage && s.stage.hl && s.stage.hl[id]; return v > 0 ? v : 1; }
  function handVal(s, id, lv) {
    const H = (s.stage && s.stage.balance >= 2 && COMMON_HAND_B2[id]) || HANDS[id] || HANDS.none;
    const L = (lv == null ? handLv(s, id) : lv) - 1;
    return { b: fin(H.b + H.db * L + (id !== 'none' && HANDS[id] && s.stage && s.stage.ss === 'su' ? 1 : 0)), m: fin(H.m + H.dm * L), lv: L + 1 };
  }
  // what the dice make right now: the set hand once a die is placed, else what the free dice would make
  function handNow(s) { return s.hand ? s.hand.id : handOf(s.dice.filter(x => !x.seal).map(x => x.v)); }
  // ---------- growth with no top level (round 9) ----------
  // Runes: every cleared stage gives some, more the further the run got. They are kept when the hero falls.
  function stageRunes(idx) { return fin(Math.round((3 + idx * 0.6) * ipow(1.045, idx))); }
  // Five upgrades; each level costs a little more than the one before, and none of them has a last level.
  const UPG = {
    atk:  { name: '공격력', d: '모든 피해', base: 12, grow: 1.15, t: L => `+${L * 10}%` },
    hp:   { name: '최대 체력', d: '최대 체력', base: 12, grow: 1.15, t: L => `+${L * 10}%` },
    def:  { name: '방어', d: '얻는 방어', base: 16, grow: 1.16, t: L => `+${L * 10}%` },
    heal: { name: '회복', d: '스테이지마다 회복', base: 20, grow: 1.17, t: L => `${Math.round(healAt(L, 3) * 100)}%` },
    rune: { name: '룬 찾기', d: '얻는 룬', base: 30, grow: 1.2, t: L => `+${L * 10}%` },
    slot: { name: '유물 칸', d: '유물 칸', base: 120, grow: 2.2, t: L => `${5 + L}칸` },
  };
  const UPG_ORDER = ['atk', 'hp', 'def', 'heal', 'rune', 'slot'];
  const lvOf = (up, id) => { const v = up && +up[id]; return v > 0 ? Math.floor(fin(v)) : 0; };
  function upgCost(id, L) { const U = UPG[id]; return fin(Math.round(U.base * ipow(U.grow, L) + L * 2)); }
  function healAt(L, b) { return 1 - (1 - STAGE_HEAL) * ipow(b === 3 ? 0.93 : 0.96, L); }
  // hero level: XP is the runes a stage gives before upgrades. Each level adds 4% damage and 4% max HP.
  // Reaching level L takes XP_K * (L - 1)^2.6 XP in all, a closed form, so even a huge XP finds its level at once.
  const XP_K = 14;
  function xpTo(L) { return fin(XP_K * dpow(Math.max(0, L - 1), 2.6)); }
  function heroNeed(lv) { return fin(xpTo(lv + 1) - xpTo(lv)); } // XP from level lv to lv + 1
  function heroLevel(xp) {
    xp = fin(Math.max(0, +xp || 0));
    let lv = Math.max(1, Math.floor(1 + dpow(xp / XP_K, 1 / 2.6)));
    for (let k = 0; k < 4 && lv > 1 && xpTo(lv) > xp; k++) lv--;
    for (let k = 0; k < 4 && xpTo(lv + 1) <= xp && lv + 1 > lv; k++) lv++;
    const need = heroNeed(lv);
    return { lv, into: Math.max(0, Math.min(need, Math.floor(xp - xpTo(lv)))), need };
  }
  function power(up, lv, b) {
    const h = 1 + 0.04 * Math.max(0, Math.floor(fin(+lv || 1)) - 1);
    return { atk: fin((1 + 0.1 * lvOf(up, 'atk')) * h), hp: fin((1 + 0.1 * lvOf(up, 'hp')) * h), def: fin(1 + 0.1 * lvOf(up, 'def')), heal: healAt(lvOf(up, 'heal'), b), rune: fin(1 + 0.1 * lvOf(up, 'rune')) };
  }
  // a run of the adventure map. opts: { hero, seed, unlocked, bonus: { hp, ups, relics }, up: { atk, hp, ... }, lv }
  // The bonus is the start bonus from stars and bosses; up and lv are the permanent upgrades and the hero's level.
  function newChain(opts) {
    opts = opts || {};
    const B = opts.bonus || {}, cl = v => v > 0 ? Math.floor(fin(+v)) : 0;
    const bonus = { hp: cl(B.hp), ups: cl(B.ups), relics: cl(B.relics) };
    const s = newRun(opts.seed == null ? hashStr('dd-chain') : opts.seed, { hero: opts.hero, asc: 0, unlocked: opts.unlocked || [], rv: 2, boon: 'stage' });
    s.boons = null;
    const up = {}; UPG_ORDER.forEach(id => { up[id] = lvOf(opts.up, id); });
    const lv = Math.max(1, Math.floor(fin(+opts.lv || 1)));
    s.pw = power(up, lv, opts.balance);
    s.stage = { id: STAGES[0].id, i: 0, run: 1, done: [], bonus, up, lv, runes: 0, xp: 0, hl: {}, hc: {}, shine: [] };
    if (SEASONS[opts.season]) s.stage.ss = opts.season;
    if (opts.first) s.stage.nb = 1;
    if (mapBalanced(opts.balance)) s.stage.balance = opts.balance;
    if (opts.tactics === 1) s.stage.tactics = 1;
    if (opts.routes === 1) s.stage.routes = 1;
    if (opts.vigor === 1 || opts.vigor === 2) s.stage.vigor = opts.vigor; // 1 = only an unhurt hero trains, 2 = a barely hurt one too
    if (opts.wall === 1) s.stage.wall = 1;
    s.p.maxHp = fin(Math.round((Math.max(s.p.maxHp, 50) + bonus.hp) * s.pw.hp)); s.p.hp = s.p.maxHp; // every hero starts with at least 50 HP
    for (let k = 0; k < Math.min(bonus.ups, 64); k++) s.cards[s.rng.int(s.cards.length)].lv++; // card levels have no top here
    if (bonus.ups > 64) s.cards.forEach((c, j) => { c.lv = fin(c.lv + Math.floor((bonus.ups - 64) / s.cards.length) + (j < (bonus.ups - 64) % s.cards.length ? 1 : 0)); });
    for (let k = 0; k < Math.min(bonus.relics, relicSlots(s), Object.keys(RELICS).length - 1 - MAP_NO_RELIC.length); k++) addRelic(s, s.rng.pick(Object.keys(RELICS).filter(r => r !== 'phoenix' && !MAP_NO_RELIC.includes(r) && !s.relics.includes(r))));
    refreshSyn(s);
    stageBegin(s); stageFight(s);
    return s;
  }
  // how far a run got: stages cleared (48 = all of the map, more in the tower)
  function chainCleared(s) { return s && s.stage && s.stage.done ? s.stage.done.length : 0; }
  // ---------- run specs (DD2): enough to rebuild the very same start anywhere ----------
  // d<YYYYMMDD> daily · w<YYYYMMDD of Monday> weekly · s<seed base36>.<hero>.<ascension>.<unlocked cards bits>
  const HERO_ORDER = ['wanderer', 'guardian', 'gambler', 'alchemist']; // part of DD2: only ever append
  // map runs (DD3): m<seed>.<hero>.<unlocked bits>.<start bonus hp.ups.relics>.<upgrades atk.hp.def.heal.rune.slot>.<hero level>.<season>
  // every number in base 36; season 0 = none, 1.. = SEASON_ORDER. A number past 2^53 has no exact digits, so no code then.
  const MAP_NUMS = ['hp', 'ups', 'relics'];
  function mapSpecOf(s) {
    const st = s.stage, nums = MAP_NUMS.map(k => st.bonus[k]).concat(UPG_ORDER.map(k => st.up[k]), [st.lv]);
    if (st.routes !== undefined && st.routes !== 1) return null;
    if (st.tactics !== undefined && st.tactics !== 1) return null;
    if (st.vigor !== undefined && st.vigor !== 1 && st.vigor !== 2) return null;
    if (st.wall !== undefined && st.wall !== 1) return null;
    if (!nums.every(n => Number.isSafeInteger(n) && n >= 0) || HERO_ORDER.indexOf(s.hero) < 0 || (st.balance !== undefined && !mapBalanced(st.balance))) return null;
    const mask = LOCKED_CARDS.reduce((m, id, i) => m | ((s.unlocked || []).includes(id) ? 1 << i : 0), 0);
    return 'm' + (s.seed >>> 0).toString(36) + '.' + HERO_ORDER.indexOf(s.hero) + '.' + mask.toString(36) + '.' + nums.map(n => n.toString(36)).join('.') + '.' + (SEASON_ORDER.indexOf(st.ss) + 1) + (st.nb ? '.1' : '') + (mapBalanced(st.balance) ? '.b' + st.balance : '') + (st.tactics === 1 ? '.t1' : '') + (st.routes === 1 ? '.r1' : '') + (st.vigor ? '.v' + st.vigor : '') + (st.wall === 1 ? '.w1' : '');
  }
  function fromMapSpec(spec) {
    const p = /^m([0-9a-z]{1,7})((?:\.[0-9a-z]{1,11}){13})(\.1)?(?:\.b([123]))?(\.t1)?(\.r1)?(\.v[12])?(\.w1)?$/.exec(spec || ''); // round 13: '.1' at the end = a first run
    if (!p) return null;
    const v = p[2].slice(1).split('.'), n = v.map(x => parseInt(x, 36));
    const seed = parseInt(p[1], 36), hero = HERO_ORDER[n[0]], mask = n[1], ss = n[12] ? SEASON_ORDER[n[12] - 1] : null;
    if (!(seed <= 0xffffffff) || !hero || v[0].length > 1 || mask >= 1 << LOCKED_CARDS.length || !n.every(Number.isSafeInteger) || (n[12] && !ss) || n[11] < 1) return null;
    const up = {}; UPG_ORDER.forEach((k, i) => { up[k] = n[5 + i]; });
    return newChain({ seed, hero, unlocked: LOCKED_CARDS.filter((id, i) => mask & (1 << i)), bonus: { hp: n[2], ups: n[3], relics: n[4] }, up, lv: n[11], season: ss, first: !!p[3], balance: p[4] ? +p[4] : undefined, tactics: p[5] ? 1 : undefined, routes: p[6] ? 1 : undefined, vigor: p[7] ? +p[7].slice(2) : undefined, wall: p[8] ? 1 : undefined });
  }
  // the score of a map run: stages cleared count most, then stars and fights won
  function mapScore(s) {
    if (!s || !s.stage) return 0;
    const stars = s.stage.done.reduce((t, d) => t + (d[1] & 1) + ((d[1] >> 1) & 1) + ((d[1] >> 2) & 1), 0);
    return fin(chainCleared(s) * 100 + stars * 20 + s.stats.kills * 5);
  }
  function specOf(s) {
    if (!s) return null;
    if (s.stage) return mapSpecOf(s);

    if (rvOf(s) < 2) return s.daily && s.dayKey ? 'd' + s.dayKey : null;
    if (s.weekly) return 'w' + s.weekKey;
    if (s.daily) return 'd' + s.dayKey;
    const mask = LOCKED_CARDS.reduce((m, id, i) => m | ((s.unlocked || []).includes(id) ? 1 << i : 0), 0);
    return 's' + (s.seed >>> 0).toString(36) + '.' + HERO_ORDER.indexOf(s.hero) + '.' + s.asc + '.' + mask.toString(36);
  }
  function fromSpec(spec) {
    let m = /^d(\d{8})$/.exec(spec || '');
    if (m) return validDay(+m[1]) ? newDaily(+m[1], 2) : null;
    if ((m = /^w(\d{8})$/.exec(spec || ''))) return isMonday(+m[1]) ? newWeekly(+m[1]) : null;
    if ((m = /^s([0-9a-z]{1,7})\.(\d)\.(\d{1,2})\.([0-9a-v])$/.exec(spec || ''))) {
      const seed = parseInt(m[1], 36), hero = HERO_ORDER[+m[2]], asc = +m[3], mask = parseInt(m[4], 36);
      if (!(seed <= 0xffffffff) || !hero || asc > 10) return null;
      return newRun(seed, { hero, asc, rv: 2, unlocked: LOCKED_CARDS.filter((id, i) => mask & (1 << i)) });
    }
    return null;
  }
  // a fresh run for a code's version and spec (DD1 = the old daily rules)
  function runFor(ver, spec) {
    if (ver === 'DD1') { const k = +String(spec || '').replace(/^d/, ''); return /^d?\d{8}$/.test(spec || '') && validDay(k) ? newDaily(k, 1) : null; }
    if (ver === 'DD2') return fromSpec(spec);
    if (ver === 'DD3') return fromMapSpec(spec);
    return null;
  }

  // ---------- input log: every successful player action is written to s.inp ----------
  // One letter per action, then a fixed number of base-36 digits ('_' = no value).
  // Replaying the same letters on the same seed gives the same run, so a result can be checked.
  const ACTS = {
    O: [1, (s, a) => chooseBoon(s, a[0])],
    L: [1, (s, a) => toggleLock(s, a[0])],
    R: [0, s => reroll(s)],
    P: [2, (s, a) => place(s, a[0], a[1])],
    E: [0, s => endTurn(s)],
    W: [2, (s, a) => pickReward(s, a[0], a[1])],
    S: [0, s => skipReward(s)],
    D: [1, (s, a) => chooseDoor(s, a[0])],
    X: [0, s => leaveRoom(s)],
    B: [2, (s, a) => buy(s, a[0], a[1])],
    H: [0, s => rest(s, 'heal')],
    G: [0, s => goldTap(s)], // round 13: the golden die
    U: [1, (s, a) => rest(s, 'upgrade', a[0])],
    V: [1, (s, a) => eventChoose(s, a[0])],
    Z: [0, s => revive(s)],
  };
  const encN = n => n == null ? '_' : (Number.isInteger(n) && n >= 0 && n < 36 ? n.toString(36) : null);
  function act(s, code, args) {
    const A = ACTS[code]; if (!A) return false;
    const a = (args || []).slice(0, A[0]); while (a.length < A[0]) a.push(undefined);
    const enc = a.map(encN); if (enc.some(x => x == null)) return false;
    const ok = A[1](s, a);
    if (ok && s.inp !== null) s.inp = (s.inp || '') + code + enc.join('');
    return ok;
  }
  // replay a log on a fresh run; returns the run, or null if any step is not allowed
  function replay(s, inp) {
    let i = 0;
    while (i < inp.length) {
      const code = inp[i++], A = ACTS[code]; if (!A || i + A[0] > inp.length) return null;
      const a = []; for (let n = 0; n < A[0]; n++) { const c = inp[i++]; if (c === '_') a.push(undefined); else { const v = parseInt(c, 36); if (!(v >= 0)) return null; a.push(v); } }
      if (!act(s, code, a)) return null;
      s.events = [];
    }
    return s;
  }
  // share codes. The check only catches copy mistakes; the replay is the real proof.
  //  DD1-<YYYYMMDD>-<score>-<inputs>-<check>   daily runs with rv 1 rules (launch to round 5)
  //  DD2-<spec>-<score>-<inputs>-<check>       any run with rv 2 rules (daily, weekly or free; see specOf)
  //  DD3-<spec>-<score>-<inputs>-<check>       an adventure-map run (round 11; see mapSpecOf, mapScore)
  const CODE_V = 'DD2', MAP_CODE_V = 'DD3', MAX_INP = 400000;
  const codeCheck = body => (hashStr(body) % 1679616).toString(36).padStart(4, '0');
  function shareCode(s) {
    if (!s || typeof s.inp !== 'string' || (s.phase !== 'won' && s.phase !== 'lost')) return null;
    let body;
    if (rvOf(s) < 2) { if (!s.daily || !s.dayKey) return null; body = ['DD1', s.dayKey, score(s), s.inp].join('-'); }
    else if (s.stage) { const sp = mapSpecOf(s); if (!sp || s.inp.length > MAX_INP || !Number.isSafeInteger(mapScore(s))) return null; body = ['DD3', sp, mapScore(s), s.inp].join('-'); }
    else { const sp = specOf(s); if (!sp) return null; body = ['DD2', sp, score(s), s.inp].join('-'); }
    return body + '-' + codeCheck(body);
  }
  // Pure: no DOM, no storage. A future server can run this same function on a pasted code.
  function verifyCode(code) {
    const m = /^(DD\d+)-([0-9a-z.]{1,200})-(\d{1,17})-([0-9a-z_A-Z]{0,400000})-([0-9a-z]{4})$/.exec(String(code || '').trim());
    if (!m) return { ok: false, err: 'form' };
    const [, ver, spec, sc, inp, chk] = m;
    if (ver !== 'DD1' && ver !== 'DD2' && ver !== 'DD3') return { ok: false, err: 'version', ver };
    if ((ver !== 'DD3' && (spec.length > 40 || sc.length > 7 || inp.length > 20000)) || (ver === 'DD3' && spec[0] !== 'm')) return { ok: false, err: 'form' };
    if (ver === 'DD1' && !/^\d{8}$/.test(spec)) return { ok: false, err: 'form' };
    if (codeCheck([ver, spec, sc, inp].join('-')) !== chk) return { ok: false, err: 'check' };
    const dm = /^d?(\d{8})$/.exec(spec), day = dm && (ver === 'DD1' || spec[0] === 'd') ? +dm[1] : undefined;
    const s = runFor(ver, spec);
    if (!s) return { ok: false, err: /^[dw]?\d{8}$/.test(spec) ? 'date' : 'form' };
    if (!replay(s, inp)) return { ok: false, err: 'replay', day };
    if (s.phase !== 'won' && s.phase !== 'lost') return { ok: false, err: 'unfinished', day };
    const real = ver === 'DD3' ? mapScore(s) : score(s);
    if (real !== +sc) return { ok: false, err: 'score', day, claimed: +sc, score: real };
    if (ver === 'DD3') return { ok: true, ver, spec, kind: 'map', hero: s.hero, score: real, cleared: chainCleared(s), at: s.stage.id, season: s.stage.ss || null,
      stars: s.stage.done.reduce((t, d) => t + (d[1] & 1) + ((d[1] >> 1) & 1) + ((d[1] >> 2) & 1), 0), kills: s.stats.kills, bestChain: s.stats.bestChain, up: Object.assign({}, s.stage.up), lv: s.stage.lv };
    return { ok: true, ver, spec: ver === 'DD1' ? spec : spec, kind: s.weekly ? 'weekly' : s.daily ? 'daily' : 'free', day, week: s.weekKey, mut: s.mut, hero: s.hero, asc: s.asc,
      score: real, floor: s.floor, won: s.phase === 'won', kills: s.stats.kills, bestChain: s.stats.bestChain, path: s.path.slice() };
  }

  G.DD = { rng, hashStr, COND, CARDS, RELICS, ENEMIES, TRAITS, EVENTS, FLOOR_POOL, FLOORS, ZONES, MAX_SLOTS, MAX_LV, CHAIN_MAX, STARTER, ROOM_NAMES, HEROES,
    serialize, restore, score, canRevive, LOCKED_CARDS, BOONS,
    newRun, canPlace, previewPlacement, previewEndTurn, suggest, drain, intentDamage, intentTotal, isAttackIntent, dailySeed, dayKey, daySeed, validDay, newDaily,
    isFork, canBuy, eventOptions, chainFor, cardDesc, itemDesc, heroPerk, traitN, b3, _stageMul: stageMul,
    // player actions (recorded into s.inp)
    act, replay, GOLD_KINDS, shareCode, verifyCode, CODE_V, MAP_CODE_V, RULES, ipow, dpow, dexp, dlog, LEGEND, VARIANTS, VAR_ORDER, SHINE, RELIC_SHINE, shineN, SEASONS, SEASON_ORDER, seasonOf, seasonOfDay, mapScore, mapSpecOf, fromMapSpec, healAt, CHAPTERS, STAGES, STAGE_BY_ID, GOALS, K_HP, K_DMG, DEPTH, newChain, chainCleared, capLv, canMeaningfullyUpgrade, fin, HANDS, HAND_ORDER, handOf, handLv, handVal, handNow, relicSlots, relicsFull, stageAt, chapterAt, stageName, stageRunes, UPG, UPG_ORDER, upgCost, heroNeed, heroLevel, power, stageGoalText, stageGoalNow, SYN, MUTS, MUT_ORDER, HERO_ORDER, specOf, fromSpec, runFor, weekKey, weekOf, isMonday, weekMut, newWeekly,
    chooseBoon: (s, i) => act(s, 'O', [i]), toggleLock: (s, i) => act(s, 'L', [i]), reroll: s => act(s, 'R'),
    place: (s, di, ci) => act(s, 'P', [di, ci]), endTurn: s => act(s, 'E'), pickReward: (s, i, r) => act(s, 'W', [i, r]),
    skipReward: s => act(s, 'S'), chooseDoor: (s, i) => act(s, 'D', [i]), leaveRoom: s => act(s, 'X'), buy: (s, i, a) => act(s, 'B', [i, a]),
    rest: (s, what, ci) => what === 'heal' ? act(s, 'H') : what === 'upgrade' ? act(s, 'U', [ci]) : false,
    eventChoose: (s, i) => act(s, 'V', [i]), revive: s => act(s, 'Z'), goldTap: s => act(s, 'G'),
    _setHpMul: v => { HPMUL = v; }, _tune: TUNE };
})(typeof window !== 'undefined' ? window : globalThis);
