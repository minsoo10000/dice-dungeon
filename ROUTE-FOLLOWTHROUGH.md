# Tactical encounter routes: follow-through

This change is a versioned fresh-Adventure addition, not a rebalance of existing
runs or evidence of human retention.

## Implemented
- New Adventures carry the .r1 DD3 spec flag. Existing Adventure, Daily, Weekly,
  friend codes and 10-floor runs retain their recorded rules.
- Before the first fight at chapter stage positions 2, 4 and 6, choose an armored
  foe or a multiple-hit foe. Only that first foe changes; later encounters,
  stage goals, rewards, healing and permanent progression are unchanged.
- Both alternatives use the original encounter's base HP, with the same existing
  stage scaling. Intent patterns and starting armor are real existing enemy
  mechanics: Knight/Rat early, Golem/Wolf later. Neither path is labeled best.
- Choices use the existing D input opcode, stored checkpoint and DD3 replay.
  No input log or stored checkpoint is silently converted into the new rule.
- Upgrade selection now states the unchanged die requirement and gives an explicit
  reason for capped cards. A maximum card no longer advertises a nonexistent next
  level. Existing historical effect tiers are not silently retuned.

## Evidence and boundaries
The new rules test replays sixteen seeded adventures through the first chapter
and checks every encountered route, both alternatives' equal base HP and exact
full-state replay. A separate fixed-deck test shows different time/health outcomes
across forty-eight seeds; these are scripted comparisons, not proof that either
path is balanced or more enjoyable for players. Native C/W tests resume an actual
recorded route, choose a door, cold-reload the chosen fight, and inspect max-level
and requirement previews in both languages at 320/390/1216 widths.

The overall early golden and historical share-code tests remain in npm test.
New branch content beyond the first-foe substitutions, human loss/retry behavior,
physical iPhone interaction and long-term deck dominance remain separate research
items. No generic win-rate easing or additional permanent stat inflation was
applied. No submission, new tracking, or public deployment is included.
