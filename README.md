# Gridfall Tactics — Best Turn-Based Tactics Game

[![make.fun · best-turn-based-tactics-game-20261214-1600](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/hermansto/makefun-best-turn-based-tactics-game-20261214-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/hermansto/makefun-best-turn-based-tactics-game-20261214-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)

Game taktik turn-based di browser: pimpin Knight, Spear, Archer, dan Mage di
grid 10x7 berterrain (hutan dan bukit memberi pertahanan, sungai dan batu
memblokir jalan). Klik unit biru untuk melihat jangkauan gerak, klik musuh
berbingkai merah untuk menyerang — yang selamat bisa membalas. Kalahkan AI
musuh yang maju mengincar unit terdekat dan berdarah rendah. Satu file JS
mandiri di `game/src/tactics-game.js`, tanpa library dan tanpa request jaringan.

## Cara main

Klik unit biru, klik petak hijau untuk bergerak, klik musuh merah untuk
menyerang. Tombol Wait mengakhiri aksi unit terpilih, End Turn (atau Space)
menyerahkan giliran ke AI, R untuk restart. Habisi semua unit merah untuk menang.

## Cara jalan

Entry untuk [make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Main lokal: `node serve.ts`, lalu buka http://localhost:8080.
