# Emberfall Duel — 36 cards, 4 suits × 1-9, 12 named gambits, 1 intent-reading rival

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/tukangfitnah/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/tukangfitnah/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card duel against the Ash Warden, in one static page, offline.

- **36 cards**: Ember, Thorn, Tide and Star, values 1-9 each.
- **Suit wheel**: Ember beats Thorn, Thorn beats Tide, Tide beats Ember
  (+3 effective value); Star is wild (+2 against everything).
- **12 named gambits**: every 7, 8 and 9 fires an effect when played —
  Emberfall burns 5 through shield, Worldroot shields 8, Tide Mother
  heals 8, Falling Crown draws 2 and adds +2 to its clash, and eight more.
- **Intent reading**: the Warden telegraphs the suit it leans toward each
  clash, so every turn is a decision — counter the suit cheaply, outbid
  with a gambit, or fold a low card and keep your powder dry.
- **Damage** equals the clash margin (max 6), shields soak it, gambit
  burn pierces. 26 life each; first to 0 falls, higher life wins if the
  deck runs dry. The rival AI commits blind to its telegraphed
  suit, hoards its 9s while healthy, and spends them when cornered.

Play: open `game/index.html` in desktop Chrome. Click a card or press
1-9; Enter starts and rematches; M mutes the WebAudio blips. No network,
no libraries, no build step.

Hand in: `node main.ts` copies `game/` and `screenshots/` to `/output`
(or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored
make.fun library. Screenshots are real headless-Chrome renders staged
with `?shot=title|table|win|loss`.
