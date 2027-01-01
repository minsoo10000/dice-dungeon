/* English game data for 주사위 던전 (Dice Dungeon).
 * Plain browser script, no build step. Load it after engine.js; it sets window.DD_EN.
 * Every table mirrors the Korean table of the same name in src/engine.js (same ids, same keys, same
 * function arguments and the same numbers), so the UI can swap a field one for one:
 *   DD.CARDS[id].desc(lv)  ->  DD_EN.cards[id].desc(lv)
 * Rules and numbers stay in engine.js; this file only holds words.
 * Checked by tools/i18n-data-check.js (every key present, no Korean left, same numbers as the Korean text,
 * every non-ASCII character already in the font subset fonts/bhs-chars.txt).
 *
 * Wording conventions (keep the UI text in step with these):
 *   die       the face value of the die placed on a card (Korean 눈): "Damage = die+3", "Block = die", "Heal die÷2+1"
 *   fixed     amounts that are not from the die: "Deal 16 damage", "Gain 8 block", "Heal 2 HP", "+2 rerolls"
 *   Block (방어), Poison (독), Chain (연계), Reroll (다시 굴리기), Strength (힘), Weak (약화), Seal (봉인),
 *   Thorns (반격), ignores block (방어 무시), Relic (유물), Gold (골드), HP / Max HP (체력 / 최대 체력),
 *   Upgrade (강화), Elite (정예), Blessing (축복), Stage (스테이지), Floor (층), Tower (탑), Runes (룬)
 */
(function (G) {
  'use strict';
  const plural = (n, one, many) => (n === 1 ? one : many);
  // engine.js healAt(L): STAGE_HEAL 0.15, so 1 - 0.85 * 0.93^L (not exported by the engine, so copied here)
  const healAt = L => 1 - (1 - 0.15) * Math.pow(0.93, L);

  const EN = {
    // engine COND[id].label
    cond: { any: 'Any', even: 'Even', odd: 'Odd', low: '1–3', high: '4–6', six: 'Only 6', one: 'Only 1' },

    // engine CARDS[id].name / .desc(lv)
    cards: {
      blade:   { name: 'Blade', desc: lv => `Damage = die${lv > 1 ? ' +' + (lv - 1) * 2 : ''}` },
      shield:  { name: 'Shield', desc: lv => `Block = die${lv > 1 ? ' +' + (lv - 1) * 2 : ''}` },
      herb:    { name: 'Herb', desc: lv => `Heal ${'die÷2+' + lv}` },
      great:   { name: 'Greatsword', desc: lv => `Damage = die×2${lv > 1 ? ' +' + (lv - 1) * 3 : ''}` },
      dagger:  { name: 'Dagger', desc: lv => `Damage = die+${2 + lv}` },
      twin:    { name: 'Twin Edge', desc: lv => `Damage = die${lv > 1 ? '+' + (lv - 1) : ''}, twice` },
      sting:   { name: 'Stinger', desc: lv => `Poison ${'die÷2+' + lv} (−1 each turn)` },
      rampart: { name: 'Rampart', desc: lv => `Block = die×2${lv > 1 ? ' +' + (lv - 1) * 3 : ''}` },
      thorn:   { name: 'Thorn Mail', desc: lv => `Block = die, Thorns ${1 + lv} this turn` },
      coin:    { name: 'Lucky Coin', desc: lv => `+${lv + 1} rerolls` },
      bomb:    { name: 'Hex Bomb', desc: lv => `Deal ${12 + lv * 4} damage` },
      leech:   { name: 'Leech Spike', desc: lv => `Damage = die, heal ${lv >= 2 ? 'half' : '1/3'} of it` },
      rage:    { name: 'Rage', desc: lv => `+${lv} Strength this fight (attacks +${lv})` },
      focus:   { name: 'Focus', desc: lv => `Next attack +die${lv > 1 ? '+' + (lv - 1) * 2 : ''}` },
      frost:   { name: 'Frost', desc: lv => `Weak ${lv} ${plural(lv, 'turn', 'turns')} (enemy hits −40%)` },
      bolt:    { name: 'Lightning', desc: lv => `Damage = die+${lv * 2}, ignores block` },
      rewind:  { name: 'Rewind', desc: lv => `+${lv} ${plural(lv, 'reroll', 'rerolls')}, gain ${lv * 2} block` },
      aegis:   { name: 'Aegis Crest', desc: lv => `Block = die${lv > 1 ? '+' + (lv - 1) : ''}; on a 6, ${12 + lv * 3}` },
      hammer:  { name: 'Hammer Down', desc: lv => `Damage = die${lv > 1 ? '+' + (lv - 1) * 2 : ''}, smash enemy block` },
      mirror:  { name: 'Mirror Shield', desc: lv => `Block = die, ×${lv + 1} vs attacks` },
      gamble:  { name: 'High Roller', desc: lv => `5–6: damage = die×3${lv > 1 ? ' +' + (lv - 1) * 3 : ''}, else die÷2` },
      tonic:   { name: 'Tonic', desc: lv => `Heal ${lv + 1} HP, gain ${lv + 1} block` },
      spark:   { name: 'Ember', desc: lv => `Deal ${4 + lv * 2} damage, poison ${lv + 1}` },
      vault:   { name: 'Treasure Chest', desc: lv => `Gain ${6 + lv * 2} block, +1 Strength` },
      order:   { name: 'Sword of Order', desc: lv => `Damage = die, +${2 + lv} per chain` },
      flurry:  { name: 'Flurry', desc: lv => `Damage = die+${lv}, again if chaining` },
      midas:   { name: 'Midas Touch', desc: lv => `+${10 + lv * 5} gold, deal ${3 + lv * 3} damage` },
      bastion: { name: 'Bulwark Charge', desc: lv => `Damage = die + ${lv >= 3 ? 'all' : 'half'} your block${lv === 2 ? ' +2' : ''}` },
      quake:   { name: 'Quake', desc: lv => `Damage = die${lv > 1 ? '+' + (lv - 1) * 2 : ''}, Weak 1 turn` },
      venom:   { name: 'Venom', desc: lv => `Double enemy poison${lv > 1 ? ' +' + (lv - 1) * 2 : ''} (min ${2 + lv})` },
      link:    { name: 'Chain Mail', desc: lv => `Block = die, +${1 + lv} per chain` },
      pierce:  { name: 'Skewer', desc: lv => `Damage = die+${2 + lv * 2}, ignores block` },
      blood:   { name: 'Blood Blade', desc: lv => `Lose 3 HP, damage = die×2${lv > 1 ? '+' + (lv - 1) * 3 : ''}` },
      cleanse: { name: 'Cleanse', desc: lv => `Remove your poison, heal ${lv + 2} HP` },
    },

    // engine CARDS[id].dw: the words of a map run that keeps growing the card past level 3
    cardsw: { bastion: lv => `Damage = die + ${lv >= 3 ? 'all' : 'half'} your block${lv > 1 ? ' +' + (lv - 1) * 2 : ''}` },

    // engine CARDS[id].d3 / RELICS[id].d3 / SYN[id].d3 / HEROES[id].p3: the map's balance 3 words
    cards3: {
      herb: lv => `Heal ${'die÷2+' + (lv + 2)}`, sting: lv => `Poison ${'die÷2+' + lv}, times your hand`, thorn: lv => `Block = die, Thorns ${6 + lv * 5} this turn`,
      dagger: lv => `Damage = die+${3 + lv * 2}`, coin: lv => `+${lv + 1} rerolls, gain ${12 + lv * 5} block`, leech: lv => `Damage = die${lv > 1 ? '+' + (lv - 1) : ''}, heal 1/3 of it (up to 10% of max HP)`,
      rage: lv => `+${lv * 2 + 1} Strength this fight (attacks +${lv * 2 + 1})`, focus: lv => `Next attack +die×2${lv > 1 ? '+' + (lv - 1) * 3 : ''}`, frost: lv => `Weak 1 turn (enemy hits −40%)${lv > 1 ? ', gain ' + (lv - 1) * 3 + ' block' : ''}`,
      rewind: lv => `+${lv} ${plural(lv, 'reroll', 'rerolls')}, gain ${2 + lv * 3} block`, mirror: lv => `Block = die, ×2 vs attacks${lv > 1 ? ' +' + (lv - 1) * 3 : ''}`, tonic: lv => `Heal ${lv + 1}, gain ${3 + lv * 2} block`,
      spark: lv => `Deal ${12 + lv * 4} damage, poison ${lv + 3}`, flurry: lv => `Damage = die+${1 + lv * 2}, again if chaining`, midas: lv => `Deal ${8 + lv * 5} damage, +1 reroll`,
      quake: lv => `Damage = die${lv > 1 ? '+' + (lv - 1) * 2 : ''}, this enemy attack −20%`, cleanse: lv => `Remove your poison, heal ${lv + 2}, gain ${lv + 3} block`,
    },
    relics3: { whet: 'All attack damage +30%', shell: 'Start each fight with block worth 35% of max HP', clover: '+2 rerolls each turn', chalice: 'Heal 20% HP after each fight', vine: 'Return 60% of every hit you take',
      weight: 'Your dice never roll a 1, attack damage +15%', jar: 'Every poison you apply is doubled', plate: 'Keep half your block each turn, block gained +20%', comet: 'First die placed each turn +4', heart: 'Max HP +35%',
      ring: 'Chain bonus +3', glass: 'End turn: 6 block per unused die', charm: 'Your dice cannot be sealed, block gained +35%', loaded: 'First two dice each turn roll a 6', fang: 'Heal 6% HP on any hit over 1/8 of the enemy’s HP' },
    syn3: { iron: '+2 whenever you gain block', goldrush: 'Not used in this mode', twinfang: 'Vampire Fang triggers on smaller hits too', crown: 'Thorns damage +5', sand: 'Hourglass gives 8 block per die', starwhet: 'Shooting Star gives your first die +6', ironheart: 'Fights start with 15% of max HP more block' },
    perks3: { guardian: 'Start every fight with block worth 8% of max HP', gambler: '+1 reroll each turn, attack damage +12%', alchemist: 'Every poison you apply gets +2' },

    // engine HEROES[id].name / .perk / .unlock.text (unlock is null where the Korean unlock is null)
    heroes: {
      wanderer:  { name: 'Wanderer', perk: 'No tricks, just a balanced start', unlock: null },
      guardian:  { name: 'Guardian', perk: 'Start every fight with 5 block', unlock: 'Reach floor 4 in a Daily or Weekly Challenge, or beat the Chapter 1 boss on the map' },
      gambler:   { name: 'Gambler', perk: '+1 reroll each turn, 15% off in shops', unlock: 'Reach floor 7 in a Daily or Weekly Challenge, or beat the Chapter 2 boss on the map' },
      alchemist: { name: 'Alchemist', perk: 'Every poison you apply gets +1', unlock: 'Clear a Daily or Weekly Challenge once, or beat the Chapter 3 boss on the map' },
    },

    // engine RELICS[id].name / .desc
    relics: {
      whet:    { name: 'Dull Whetstone', desc: 'All attacks +1 damage' },
      shell:   { name: 'Turtle Shell', desc: 'Start each fight with 8 block' },
      clover:  { name: 'Four-Leaf Clover', desc: '+1 reroll each turn' },
      sixth:   { name: 'The Sixth Die', desc: 'Roll 6 dice' },
      chalice: { name: 'Blood Chalice', desc: 'Heal 6 HP after each fight' },
      vine:    { name: 'Thorny Vine', desc: 'Thorns 2 whenever you are hit' },
      weight:  { name: 'Heavy Weight', desc: 'Your dice never roll a 1' },
      jar:     { name: 'Poison Jar', desc: '+2 to every poison you apply' },
      plate:   { name: 'Iron Plate', desc: 'Keep half your block each turn' },
      comet:   { name: 'Shooting Star', desc: 'First die placed each turn +2' },
      heart:   { name: "Giant's Heart", desc: 'Max HP +12' },
      lens:    { name: 'Oracle Lens', desc: 'Enemy intents −20%' },
      ring:    { name: 'Chain Ring', desc: 'Chain bonus +1, max chain +2' },
      purse:   { name: 'Coin Purse', desc: '+50% gold from fights' },
      glass:   { name: 'Hourglass', desc: 'End turn: 3 block per unused die' },
      charm:   { name: 'Ward Charm', desc: 'Your dice cannot be sealed' },
      phoenix: { name: 'Phoenix Feather', desc: 'Once, revive at 30% HP' },
      coupon:  { name: 'Loyalty Card', desc: 'Shop prices −25%' },
      loaded:  { name: 'Loaded Die', desc: 'First die each turn rolls a 6' },
      fang:    { name: 'Vampire Fang', desc: 'Heal 2 HP on a hit of 12+' },
    },

    // engine ENEMIES[id].name (the engine also copies it into s.e.name and the 'combat' / 'kill' events: look it up by id)
    enemies: {
      slime: 'Jelly Blob', rat: 'Moss Rat', bat: 'Cave Bat', archer: 'Skeleton Archer', knight: 'Rusty Knight',
      toad: 'Venom Toad', shroom: 'Mushroom Shaman', bandit: 'Cave Bandit', wolf: 'Shadow Wolf', golem: 'Stone Giant',
      wisp: 'Will-o\'-Wisp', spider: 'Spider Brood Queen', guard: 'Iron-Mask Warden', snake: 'Two-Headed Serpent',
      crystal: 'Crystal Golem', mimic: 'Chest Mimic', lord: 'The Dice Lord', witch: 'The Clocktower Witch',
    },

    // engine TRAITS[id](n)
    traits: {
      armor: n => `Starts each fight with ${n} block`,
      regen: n => `Heals ${n} HP every turn`,
      spikes: n => `Hitting it costs you ${n} HP`,
      enrage: n => `Below half HP: +${n} Strength`,
    },

    // engine ZONES (index = floor of the 10-floor run; index 0 is null)
    zones: [null, 'Mossy Caves', 'Mossy Caves', 'Mossy Caves', 'Forgotten Catacombs', 'Forgotten Catacombs', 'Forgotten Catacombs',
      'Burning Abyss', 'Burning Abyss', 'Burning Abyss', "The Lord's Throne"],

    // engine ROOM_NAMES
    rooms: { fight: 'Fight', elite: 'Elite', shop: 'Shop', rest: 'Campfire', event: 'Mystery' },

    // engine SYN[id].name / .desc (combos)
    syn: {
      poison:    { name: 'Poisoned Edge', desc: 'Attacks +2 damage vs poisoned foes' },
      iron:      { name: 'Iron Wall', desc: '+1 whenever you gain block' },
      lucky:     { name: 'Lucky Hands', desc: '+2 rerolls on the first turn of a fight' },
      thunder:   { name: 'Thunder Chain', desc: 'Lightning +4 damage while chaining' },
      frostbite: { name: 'Frostbite', desc: 'Weak foes take +2 poison damage' },
      fury:      { name: 'Boiling Blood', desc: 'Blood Blade also gives +1 Strength this fight' },
      pact:      { name: 'Blood Pact', desc: 'Leech Spike heals +2' },
      goldrush:  { name: 'Gold Rush', desc: 'Midas Touch +10 gold' },
      phalanx:   { name: 'Phalanx', desc: 'Bulwark Charge always adds all your block' },
      twinfang:  { name: 'Twin Fangs', desc: 'Vampire Fang triggers on 8+ damage' },
      crown:     { name: 'Crown of Thorns', desc: 'Thorns damage +2' },
      hexbomb:   { name: 'Blessing of Six', desc: 'Hex Bomb +6 damage' },
      sand:      { name: 'Slow Sand', desc: 'Hourglass gives 4 block per die' },
      chainmail: { name: 'Linked Armor', desc: 'Chain Mail: +2 more block per chain' },
      starwhet:  { name: 'Honed Star', desc: 'Shooting Star gives your first die +4' },
      ironheart: { name: 'Iron Heart', desc: '8 more block when a fight starts' },
      luckring:  { name: 'Lucky Loop', desc: 'Chain bonus +1 more' },
      poisonjar: { name: 'Poison Garden', desc: 'Thorns also add 1 poison' },
    },

    // engine HANDS[id].name (dice hands in map runs)
    hands: {
      none: 'No hand', pair: 'Pair', two: 'Two Pair', three: 'Three of a Kind', run4: 'Straight',
      full: 'Full House', run5: 'Big Straight', four: 'Four of a Kind', five: 'Five Dice',
    },

    // engine VARIANTS / SHINE / SEASONS (round 11): card prefixes, the shining relic, and the four seasons
    vars: {
      keen: { name: 'Keen', d: 'On use, next attack +3' },
      sturdy: { name: 'Sturdy', d: 'On use, block 3' },
      fresh: { name: 'Fresh', d: 'On use, heal 2 HP' },
      lucky: { name: 'Lucky', d: 'On use, +1 reroll' },
      bright: { name: 'Bright', d: 'Clear a stage: runes +15%' },
    },
    shine: { name: 'Shining', d: 'Damage +8%' },
    seasons: {
      sp: { name: 'Spring', d: 'Clear a stage: heal 5% more HP' },
      su: { name: 'Summer', d: 'Every hand: damage +1' },
      au: { name: 'Autumn', d: 'Runes earned +15%' },
      wi: { name: 'Winter', d: 'Block gained +15%' },
    },

    // engine MUTS[id].name / .desc (weekly twists)
    muts: {
      swift: { name: 'Quick Hands', desc: '+1 reroll each turn, but enemies +8% HP' },
      glass: { name: 'Glass Cannon', desc: 'All attacks +3 damage, but max HP −40%' },
      chain: { name: 'Chain Festival', desc: 'Max chain +3, chain bonus +1, but enemies +20% HP' },
      rich:  { name: 'Rich Start', desc: 'Start with 120 gold, but shop prices +25%' },
      relic: { name: 'Relic Hunt', desc: 'Start with two random relics, but max HP −15' },
      heavy: { name: 'Heavy Dice', desc: 'Dice never roll 1 or 2, but enemy attacks +15%' },
    },

    // engine EVENTS[id]: .name, .text, .opts(s)[i].t (same order; 'ok' stays in the engine),
    // and .results: one entry per text that EVENTS[id].pick(s, i) can return. The engine stores that text in
    // s.event.result in Korean; misc.eventResult(id, koText) turns a stored result into English.
    events: {
      fate: {
        name: 'Die of Fate', text: 'A die as big as your head sits on a stone altar.',
        opts: s => [{ t: 'Roll it · 1–2: −8 HP, 3–4: +40 gold, 5–6: a relic' }, { t: 'Walk on' }],
        results: {
          skip: 'You leave the die be and walk on.',
          hurt: r => `Rolled a ${r}. The die tumbles into you: lose 8 HP.`,
          gold: r => `Rolled a ${r}. You find 40 gold on the floor.`,
          gold60: r => `Rolled a ${r}. You get 60 gold.`,
          relic: (r, relicName) => `Rolled a ${r}! You found the relic ${relicName}.`,
        },
      },
      altar: {
        name: 'Blood Altar', text: 'A red altar glows softly, pulsing like a heartbeat.',
        opts: s => [{ t: 'Offer 7 HP · Upgrade two cards' }, { t: 'Walk on' }],
        results: {
          skip: 'You pass the altar by.',
          nothing: 'No card left to upgrade, so you take 30 gold.',
          upgraded: cardNames => `Upgraded: ${cardNames.join(', ')}.`,
        },
      },
      spring: {
        name: 'Clear Spring', text: 'Cold water bubbles up through the moss.',
        opts: s => [{ t: 'Drink · Heal 40% HP' }, { t: 'Take a dip · Max HP +5' }],
        results: {
          drink: 'You feel light on your feet again.',
          soak: 'Your max HP grows by 5.',
        },
      },
      armory: {
        name: 'Abandoned Armory', text: 'Among the rusty junk, something still looks usable.',
        // engine: the first label depends on s.cards.length >= MAX_SLOTS
        opts: s => [{ t: s.cards.length >= ((G.DD && G.DD.MAX_SLOTS) || 6) ? 'Sharpen a weapon · Upgrade a random attack card' : 'Grab a weapon · A random attack card' }, { t: 'Sell the scrap · +45 gold' }],
        results: {
          scrap: 'You sell the scrap for 45 gold.',
          none: 'Nothing worth sharpening, so you take 30 gold.',
          honed: cardName => `Upgraded ${cardName}.`,
          took: cardName => `New card: ${cardName}.`,
        },
      },
      gambler: {
        name: 'Skeleton Gambler', text: 'A skeleton rattles a dice cup and grins. "Fancy a round?"',
        opts: s => [{ t: 'Bet 25 gold · Roll 4+ to win 60' }, { t: 'Walk on' }],
        results: {
          skip: '"Coward," the skeleton grumbles.',
          win: r => `${r}! You win 60 gold.`,
          lose: r => `${r}… You lose 25 gold.`,
        },
      },
      smith: {
        name: 'Wandering Smith', text: 'A dwarf at an anvil raises a hammer. "Pay up and I\'ll fix you right."',
        opts: s => [{ t: '35 gold · Upgrade your weakest card by 2 levels' }, { t: 'Pay 4 HP · Upgrade your weakest card' }, { t: 'Walk on' }],
        results: {
          skip: '"See you around," the smith says with a wave.',
          done: (cardName, lv) => `${cardName} is now level ${lv}.`,
        },
      },
      chest: {
        name: 'Suspicious Chest', text: 'A gold-trimmed chest sits all alone. Did the lid just twitch?',
        opts: s => [{ t: 'Open it · A relic… or a monster' }, { t: 'Give it a kick · +15 gold' }],
        results: {
          kick: 'The chest creaks and spits out coins. 15 gold.',
          relic: relicName => `Inside the chest: the relic ${relicName}!`,
          mimic: 'The chest bares its teeth! A Mimic! Win and a relic is yours for sure.',
        },
      },
    },

    // engine BOONS[id].t (start-of-run blessings)
    boons: {
      relic: { t: 'A random relic' },
      gold:  { t: '60 gold' },
      maxhp: { t: 'Max HP +8' },
      forge: { t: 'Upgrade a random starting card' },
      card:  { t: 'A random card' },
      pact:  { t: 'Max HP −10, but two relics' },
      dice:  { t: '+1 reroll on floors 1–5' },
    },

    // engine CHAPTERS[i].name (same order; chapter n is chapters[n - 1])
    chapters: [
      { name: 'Mossy Caves' },
      { name: 'Forgotten Catacombs' },
      { name: 'Burning Abyss' },
      { name: "Clocktower's Shadow" },
      { name: "The Lord's Throne" },
      { name: 'Tower of Chaos' },
    ],

    // engine GOALS[id].t(v) (stage star goals)
    goals: {
      chain:    { t: v => `Make a chain of ${v}` },
      big:      { t: v => `Deal ${v} damage in one hit` },
      turns:    { t: v => `Clear it within ${v} turns` },
      flawless: { t: () => 'Win a fight without losing HP' },
    },

    // engine TOWER.name (not exported; it is what DD.chapterAt(n) returns past the last chapter)
    tower: { name: 'The Endless Tower' },

    // engine UPG[id].name / .d / .t(L) (permanent rune upgrades)
    upg: {
      atk:  { name: 'Attack', d: 'All damage', t: L => `+${L * 10}%` },
      hp:   { name: 'Max HP', d: 'Max HP', t: L => `+${L * 10}%` },
      def:  { name: 'Defense', d: 'Block gained', t: L => `+${L * 10}%` },
      heal: { name: 'Recovery', d: 'Heal after each stage', t: L => `${Math.round(healAt(L) * 100)}%` },
      rune: { name: 'Rune Finder', d: 'Runes earned', t: L => `+${L * 10}%` },
      slot: { name: 'Relic Slots', d: 'Relic slots', t: L => `${5 + L} slots` },
    },

    // text the engine builds inside functions, not in a data table
    misc: {
      // engine stageName(x): '2-5', or '탑 3층' in the endless tower -> 'Tower 3'
      stageName: x => {
        const D = G.DD, d = D && D.stageAt(x);
        return !d ? '' : d.tower ? 'Tower ' + (d.idx - D.STAGES.length + 1) : d.id;
      },
      // the tower part of engine stageName ('탑 ' + n + '층')
      towerFloor: n => `Tower ${n}`,
      // engine stageGoalText(g): the goal of a stage def (DD.stageAt(id).goal), '' for the tower
      stageGoalText: g => (g ? EN.goals[g.k].t(g.v) : ''),
      // engine EVENTS[id].pick(s, i) result, read back from the Korean text stored in s.event.result.
      // Returns the English text, or null for a text it does not know (show the Korean then).
      eventResult: (id, ko) => translateResult(id, ko),
    },
  };

  // ---------- reading a stored Korean event result ----------
  const byKoName = (table, ko, en) => {
    const T = G.DD && G.DD[table];
    if (T) for (const id in T) if (T[id].name === ko && en[id]) return en[id].name;
    return ko;
  };
  const card = ko => byKoName('CARDS', ko, EN.cards), relic = ko => byKoName('RELICS', ko, EN.relics);
  const N = '([0-9][0-9.e+]*)'; // a die roll or a card level
  const R = id => EN.events[id].results;
  const RESULT_RX = {
    fate: [
      [/^주사위를 두고 지나갔어요\.$/, () => R('fate').skip],
      [new RegExp('^' + N + '(?:이|가) 나왔어요\\. 주사위가 굴러와 체력 8을 잃었어요\\.$'), m => R('fate').hurt(+m[1])],
      [new RegExp('^' + N + '(?:이|가) 나왔어요\\. 바닥에서 골드 40을 찾았어요\\.$'), m => R('fate').gold(+m[1])],
      [new RegExp('^' + N + '(?:이|가) 나왔어요\\. 골드 60을 얻었어요\\.$'), m => R('fate').gold60(+m[1])],
      [new RegExp('^' + N + '(?:이|가) 나왔어요! 유물 「(.+)」을 얻었어요\\.$'), m => R('fate').relic(+m[1], relic(m[2]))],
    ],
    altar: [
      [/^제단을 지나쳤어요\.$/, () => R('altar').skip],
      [/^강화할 카드가 없어 골드 30을 받았어요\.$/, () => R('altar').nothing],
      [/^「(.+)」 카드가 강화됐어요\.$/, m => R('altar').upgraded(m[1].split('」, 「').map(card))],
    ],
    spring: [
      [/^몸이 가벼워졌어요\.$/, () => R('spring').drink],
      [/^최대 체력이 5 늘었어요\.$/, () => R('spring').soak],
    ],
    armory: [
      [/^고철을 팔아 골드 45를 얻었어요\.$/, () => R('armory').scrap],
      [/^손질할 무기가 없어 골드 30을 받았어요\.$/, () => R('armory').none],
      [/^「(.+)」을 강화했어요\.$/, m => R('armory').honed(card(m[1]))],
      [/^「(.+)」 카드를 얻었어요\.$/, m => R('armory').took(card(m[1]))],
    ],
    gambler: [
      [/^"겁쟁이 같으니\." 해골이 투덜거려요\.$/, () => R('gambler').skip],
      [new RegExp('^' + N + '! 골드 60을 땄어요\\.$'), m => R('gambler').win(+m[1])],
      [new RegExp('^' + N + '… 골드 25를 잃었어요\\.$'), m => R('gambler').lose(+m[1])],
    ],
    smith: [
      [/^"다음에 또 보자고\." 대장장이가 손을 흔들어요\.$/, () => R('smith').skip],
      [new RegExp('^「(.+)」 카드가 ' + N + '레벨이 됐어요\\.$'), m => R('smith').done(card(m[1]), +m[2])],
    ],
    chest: [
      [/^상자가 끽 소리를 내며 동전을 토해 냈어요\. 골드 15\.$/, () => R('chest').kick],
      [/^상자 안에 유물 「(.+)」이 있었어요!$/, m => R('chest').relic(relic(m[1]))],
      [/^상자가 이빨을 드러냈어요! 미믹이에요\. 이기면 유물을 꼭 얻어요\.$/, () => R('chest').mimic],
    ],
  };
  function translateResult(id, ko) {
    const list = RESULT_RX[id];
    if (!list || typeof ko !== 'string') return null;
    for (const [rx, f] of list) { const m = rx.exec(ko); if (m) return f(m); }
    return null;
  }

  G.DD_EN = EN;
})(typeof window !== 'undefined' ? window : globalThis);
