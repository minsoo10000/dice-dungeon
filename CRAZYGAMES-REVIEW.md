# Dice Dungeon: CrazyGames readiness, 20 December 2026

Baseline: public commit `116e3a139901843d9aebf85e200570b46763abda`.
This is a product audit and a first improvement, not a claim of audience demand.

## Judgment

There is a credible niche: tactile dice placement, card conditions and ascending/same-face chains make each turn a small puzzle, while a phone-friendly interface distinguishes it from desktop-only dice deck builders. It is not yet defensible to predict a popular CrazyGames launch. The current hierarchy communicates a feature-rich project more readily than a single striking promise; the small cast and generic dungeon imagery are less distinctive than the mechanics.

## Reference frame

- [CrazyGames Basic Launch guide](https://docs.crazygames.com/resources/basic-launch-metrics/): assess average play time, day-one return, page-to-one-minute-play conversion and cover CTR. The platform's published examples (10+ minute average play, 10–15% D1, 80%+ conversion, category-relative CTR) are directional examples, not guaranteed acceptance criteria.
- [Die in the Dungeon](https://www.crazygames.com/game/die-in-the-dungeon): close dice/deck-building turn-based comparison; its current official page lists desktop-only. The lesson is mechanical identity, not copying its character art or dice system.
- [Dungeon Crawl Theater](https://www.crazygames.com/game/dungeon-crawl-theater): explicit card/die assignment and battle planning; desktop-only on the official page. Dice Dungeon can differentiate with one-hand touch and shorter encounters.
- [One-Path Dungeon](https://www.crazygames.com/game/one-path-dungeon): adjacent rather than equivalent. Its promise, one-of-three loot decisions and return progression are described simply. Dice Dungeon should sell the actual active dice puzzle, not imitate auto-battle content volume.

Official descriptions were read; competitors' gameplay quality, retention and performance were not measured. Ratings are not proof of revenue or direct audience fit.

## Findings and priority

| Area | Current observation | Priority / next action |
|---|---|---|
| One-line hook | 'Roll, Place, Chain' has rhythm but does not explain the decision. | Addressed: first Play subtitle states dice → cards → stronger chains. |
| First decision | Enemy intent shows raw hit(s), while the consequence after block, poison, relics and next-turn healing is mental arithmetic. | Addressed: read-only exact end-turn HP/outcome preview. It teaches consequence without choosing the player's move. |
| Start friction | One Play click enters a real encounter; no sign-in or external assets required. | Preserve. Scripted cold browser readiness is seconds, not a slow intro. |
| Title hierarchy | Eight secondary buttons compete with the primary run, but are useful to returning players. | Further iteration: test progressive grouping on genuinely new players before hiding familiar controls. |
| Onboarding | Action-driven coach and skip exist, no forced reading gate. | Preserve; observe first die/card hesitation in a human test. |
| Tactical readability | Placement outcomes, hand preview/lock, enemy intent and real damage now support planning. | Added forecast makes defensive choices interpretable; no buffs or difficulty reduction. |
| Phone/iframe | Single-column phone and side-by-side desktop; all dice visible; separate action rail. | Chromium/WebKit 320/390px and actual cross-origin 1216×684 iframe checks. Physical iPhone remains untested. |
| Mid-run variation | Cards, relics, first boss stance, stage goals and six chapters provide different decisions. | Do not inflate raw counts. Playtest whether builds feel different in the first ten minutes. |
| Failure/retry | Seed/share and persistent unlocks retain learning; rebalanced bonuses already avoid an obvious win button. | Need human loss/retry observation, not another blanket easing. |
| D1 reason | Saved expedition, daily/weekly seeded runs, heroes and collection already exist. | Their existence is not retention. Make only the next relevant goal visible after observing real first-session exit. |
| Identity/art | Readable 2D characters and dungeon framing; slime/dungeon theme familiar. | Future original character/key-art pass should foreground a die physically transforming a card attack. Not a false 3D/combat promise. |
| Feedback/audio | Placement, chain and hit audiovisual systems exist. | Sound quality not judged on physical speakers; leave volume/privacy untouched. |
| Cover/video | No tested CrazyGames creative/CTR evidence. | Prepare truthful die→card→combo cover and short action-first preview; compare small-size silhouettes. Do not infer CTR from preference. |
| Technical packaging | No publisher ID loads external ads; embedded portfolio link is absent. | Basic Launch should stay ad-free; test actual uploaded ZIP/SDK lifecycle separately before submission. |
| Save continuity | Existing serialized engine and storage schema unchanged. | New helper copies state; golden replay and old14→new15 offline-save checks retained. |
| Analytics/privacy | No actual platform cohort or external telemetry. | Use official Basic Launch dashboard if user chooses to submit. No added tracking or automatic submission. |

## First implemented iteration

`previewEndTurn` restores a separate state copy and runs the existing end-turn rules. It exposes only resulting HP/cap, defeat, fall and revival, not the next random dice. Reading it cannot change the live seed, input log, events or saved run. UI hides it during enemy/end-turn animation and updates as legal card choices change the state. Text distinguishes fall/revival/defeat and includes actual final HP, rather than calling raw attack intent actual damage.

Validation before independent review: 1,732 forecast comparisons against actual end-turn execution across legacy/map/daily/weekly states and targeted block, multihit, poison, relic, death and revive conditions; repeated reads preserve serialized live state and event queue. Six real-browser fresh-game variants plus two genuine cross-origin iframe variants. Browser timing is scripted and excludes real network download; it is not a player comprehension measure.

## Decision boundary for further iteration

No amount of code-only iteration proves 'many people will play'. Before asserting readiness for scale, need at least a small fresh-player observation round and then the platform's Basic Launch cohort. Prioritize observed hesitation, misunderstanding, unfair deaths or lack of replay over decorative changes. Keep before/after cases and preserve saves and seed fairness each round. No submission, ads, account changes or public deployment are part of this candidate.

## Second iteration: repair the real return path

The old browser overwrote the 10-floor checkpoint when Daily started,
then overwrote Daily when Weekly started. Adventure used a different key and
was not overwritten in that sequence. The new build gives Daily, Weekly and
friend runs separately resumable checkpoints; existing title controls expose
the real shared-dice/personal-best goal and weekly mutation. An older saved
weekly run resumes its original rule after the calendar rolls over.
No points, economy, challenge generation or same-seed rules were changed.

Legacy seeded runs in the previous two slots are readable in place. A normal
start reclaims its legacy slot only after exact readback in an empty or
identical destination. Invalid, unrelated or concurrent different values
are preserved. A same-mode record missing render-critical data does not
become a broken Resume button; trying its blocked slot shows a visible
Settings/backup recovery option. Other modes remain playable. Play remains
available when web storage is unavailable, but duplicate-tab or failed writes
report failure on explicit save rather than claiming success.

Game Box integration: append diceDungeon.dailyRun, diceDungeon.weeklyRun
and diceDungeon.challengeRun to the Dice backup key list alongside
diceDungeon.v1, diceDungeon.run and diceDungeon.map. The game's backup and
reader recognize all six; older Dice backups do not clear the new slots by
omission. This repo does not update the separately owned Game Box registry.
Fresh platform users still need to be observed to establish whether the
surfaced goals actually motivate next-day play.
