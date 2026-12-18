# Starfall Caravan

A deckbuilding card duel aboard a flying night market. You are Captain Miso,
sailing a lantern-lit caravan through eight nights of floating islands,
duelling the keepers of the markets — a moth merchant, a tortoise older than
three calendars, a storm witch, the Princess of the Moon — until the sky
itself wakes up: the Starfall Whale the whole market is built upon.

## The Lantern Chain

Four suits sail the night: **Ember ✹, Tide ≈, Bloom ❀, Star ✦**. Every turn
the moon favours one of them. Play favoured cards — or keep matching the suit
you just played — and each lantern you light adds +2 to the next card. A chain
of four turns a paper lantern into a comet. Sequencing your hand, not raw
numbers, is how voyages are won.

- **32 original cards**, each painted: Comet Fox, Lightning Koi, the Teapot
  Golem, Maple Phoenix, Aurora Stag, the Sun Beetle City and friends.
- **Duels with intent**: the rival's hand sits face down across the felt, but
  their next move is always shown. Block it, frost it weaker, burn them down,
  or finish first. Burn, Frost, Vulnerable, Strength, Block, energy, draw.
- **Eight nights on a painted map**, with a choice of harbours on some nights:
  duels, elites, the Night Market (cards, relics, hundred-year tea), quiet
  rests (heal, gild a card, sell the story), and the finale.
- **Six relics, card upgrades, gold, score, seeds.** `?seed=1234` replays a
  voyage exactly; the Daily Seed button deals today's.
- **Victory and defeat chronicles** with final score, the deck that sailed,
  best chain, and both captains' fates.
- **Three modes**: the eight-night Voyage, Boss Rush (all five rivals back to
  back), and Endless Voyage after the whale; plus a collection screen showing
  all 32 cards (64 forms with gilded upgrades), five keywords (Burn, Frost,
  Vulnerable, Block, Strength) and honours to earn (Chain ×5, Whale Waker,
  Rich Captain, Untouched, Boss Rush Champion).

## Controls

Click cards, or press `1`–`8`. `Space` ends the turn. `D` deck, `H` help,
`M` mute. Sound is synthesised plucked strings and lantern chimes — chains
ring higher as they grow.

## Running it

Static files, no build step, no network requests:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

Deep links: `?screen=duel`, `?screen=map`, `?screen=market`,
`?screen=victory`, `?seed=42`.

## Layout

- `game/src/data.js` — suits, the thirty-two cards, rivals, relics, the route.
- `game/src/game.js` — canvas renderer, duel engine, map, market, chronicle.
- `game/art/` — the painted sheets: the caravan, the islands, cards, cast.
- `main.ts` — hand-in program; writes `dossier.json` via the kit vendor file.
- `screenshots/` — real renders of the game in a browser.

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/edt254/starfall-caravan/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/edt254/starfall-caravan/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
