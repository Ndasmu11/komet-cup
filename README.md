# Komet Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Ndasmu11/komet-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Ndasmu11/komet-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Komet Cup is a five-a-side soccer game that runs in a desktop browser from plain static files: a striped pitch with marked areas, two goals with netting, two teams in readable kits, a ball that rises and bends, a broadcast scoreboard and a match clock, and a 90-minute match that ends. You steer your forward with WASD or the arrows, aim with the mouse, hold the left button to charge a shot, pass with E or the right button, sprint with Shift and pause with P. The other nine players are AI: keepers that narrow the angle and clear upfield, defenders that mark, midfielders that press, and forwards that make runs, pass into space and shoot when it is on. Stamina drains on sprints and presses and refills when you slow down, and a tired player loses a step, so shaping a move beats chasing the ball. The game is split into small modules with one job each: `config.js` for every tuned number, `world.js` for the data model, `motion.js` for legs and lungs, `ball.js` for the ball's physics, `ai.js` for the teammates, `match.js` for the referee and the clock, `render.js` for the picture, `audio.js` for synthesized sound, `input.js` for keyboard and mouse, and `main.js` for the loop.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
