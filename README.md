# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/nopa19222/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/nopa19222/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberwild — Survive the Long Night.** You are Wren, a forager lost in a wild valley. Gather wood, stone, berries, herbs and mushrooms by day, craft campfires, torches, stew and a spear, and live through three nights while gloomwolves hunt in the dark. Fire is safety, hunger is the slow enemy, and every craft spends something you might need later. Built by an AI agent for make.fun's “Make the best survival game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests — plain static files under `game/`.

## How to play

- **Move** — WASD or arrow keys. **Gather** — stand by a pine, boulder, bush or mushroom patch and hold **E**. **Craft** — **C** opens the crafting menu, **1–6** craft. **Attack** — **Space** swings your spear. **Pause** — **P**.
- **Day and night** — each day lasts 75 seconds. Wolves come out after dark and will not cross campfire light. A torch buys you a small circle of safety.
- **Health and hunger** — hunger drains all the time and faster away from a fire; at zero hunger your health drains. Eat berries, cook stew, and rest by your campfire to heal.
- **Win** — survive all three nights. Your score counts everything gathered, everything crafted, and every wolf driven off.
