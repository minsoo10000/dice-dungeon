# Dice Dungeon: actionable follow-up, 21 December 2026

Baseline: deployed `0ce52c7e084336cdd5397f0370fdde95b2023666`.

## Confirmed choice-clarity gap repaired

New-card rewards and shop cards used to list the incoming effect but not the competing
demand for the same die faces. At six slots, a high-looking damage card can silently
remove the last broad-face outlet or the last defensive card. This is especially hard
to judge on a phone while the incoming card and current cards scroll separately.

The new planning aid shows the current attack/guard/heal/utility composition, six face
coverage counts, the incoming card's exact acceptable faces and overlapping existing
cards. The replacement picker shows the **actual before/after** role counts and any
faces left without a matching card. It deliberately does not rank cards by damage or
claim that a single-face card is always worse than a generalist.

The displayed model is explicitly limited to one fresh die before used cards, seals,
rerolls, relics and chains. It is not a prediction of a future turn or of dice odds
after rerolls. Variants retain their own visible descriptions; no invented variant
damage estimate is included. Opening, cancelling and reading the aid cannot change
the run, random stream, rewards, checkpoints or input log.

## Tradeoff evidence and boundaries

Replacing the only Blade with Bomb preserves the attack-card count but can leave
faces 1–5 with no accepting card. Adding Shield instead gives a different role mix.
The aid exposes both without changing the 34-card rules or handing out a stronger
starting deck. Automated tests compare 4,624 actual card/slot configurations against
the same engine conditions and check exact state and random-stream preservation.

This is improved decision clarity, not new route content and not proof of improved
human retention. A build-diversity change to balance or reward generation needs an
explicit versioned rule migration for existing deterministic Daily/Weekly/share
codes; changing current rewards blindly would invalidate fair comparisons. Next
substantial content work should test genuinely different early builds and authored
elite counters under a new rule version, not add permanent power to make every run
easier.

## Other reviewed areas

- End-turn HP forecast and actual upgrade effects already exist; preserve them.
- Daily, Weekly, Friend, Adventure and ten-floor checkpoints already have separate
  validation/slots. Preserve old, malformed and quota-failed values and rerun offline
  migration after any release. New cache version is 2026-12-21.17.
- New advice stays inside scrolling reward/picker/shop sheets, never on the battle
  board and never sticky. Test Korean/English at 320/390/1216 widths in both engines.
- Original engine, save schema, challenge inputs, card stats and prices are unchanged.
- Actual iPhone, audio quality, low-end sustained load and observed first-player
  hesitation/retry/build preferences remain unverified. No automated run is a human
  engagement or market-demand measurement.

No publication, external analytics, ads, SDK, account or privacy changes in this pass.
