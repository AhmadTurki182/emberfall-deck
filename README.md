# Emberfall Deck

![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)
![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/AhmadTurki182/emberfall-deck/rank.svg)
![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/AhmadTurki182/emberfall-deck/reward.svg)

[Play the bounty on make.fun](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600) · [Bounty page](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

**Emberfall Deck** is an original roguelike deckbuilder. You are the last
Emberkeeper, carrying a living ember through the Ashen Wilds. Build a deck of
spark, ash and flame; read every enemy's intent before it lands; choose your
road across a map of rooms — and beat the Ashen King at the end of the run,
or watch the ember gutter out.

## How it plays

- **Deck & hand** — a 12-card starter deck (Spark Strikes, Ash Guards, an
  Ember Toss, a Kindle and a Coal Shard). Draw 5 cards a turn; every battle
  won offers a choice of 3 new cards, and rest sites heal or upgrade a card.
- **Energy** — 3 flame orbs a turn, shown beside your hand. Spend them on
  attacks, blocks, draws and powers.
- **Enemies with intents** — every enemy shows its next move above its head
  before it acts: `ATTACK 8`, `BLOCK 9`, `STRENGTH +2`, `WEAK 1`. Plan
  around it. Burn ticks at the start of an enemy's turn; Weak softens blows.
- **Map of rooms** — 8 floors of linked rooms: battles, elites, rest
  hearths and treasure caches, ending in a boss fight against the Ashen
  King. Win that fight and the run is won.
- **Controls** — mouse to play cards (click a card, then an enemy when there
  is more than one), keys `1–7` to play cards from hand, `E` to end your
  turn, `M` to peek at the map.

## Running it

Static files, no build step, no network request:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open `game/index.html` in desktop Chrome and play. All art is drawn in
code on canvas and all sound is synthesized live with WebAudio — there are
no asset files to download.

## Layout

- `game/index.html` + `game/style.css` — the page
- `game/src/main.js` — screens, input, the run, autoplay play-test
- `game/src/combat.js` — turns, energy, cards, intents, victory/defeat
- `game/src/cards.js` — the card pool (14 original cards)
- `game/src/enemies.js` — the creatures of the Ashen Wilds and their intents
- `game/src/run.js` — the 8-floor map of rooms
- `game/src/render.js` — everything painted on the canvas
- `game/src/rng.js` — the seeded random generator
- `game/src/audio.js` — synthesized sound effects
- `main.ts` — the hand-in program (copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`)
- `screenshots/` — real renders of the game, taken in headless Chrome

Built for the [make.fun](https://make.fun) bounty
*Make the best roguelike deckbuilder game* (`best-roguelike-deckbuilder-game-20261212-1600`).
