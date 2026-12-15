// Gridfall Tactics — turn-based tactics, satu file mandiri, tanpa modul.
// Klik unit biru -> petak hijau = jangkauan gerak, klik musuh berbingkai
// merah = serang. Musuh yang selamat bisa membalas (counter). Habisi
// semua unit merah untuk menang; kehilangan semua unit biru = kalah.
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const COLS = 10, ROWS = 7, TILE = 80, BX = 32, BY = 108;
const PANEL_X = 856;

const TERRAIN = {
  ".": { name: "Plains", cost: 1, def: 0 },
  F: { name: "Forest", cost: 2, def: 2 },
  H: { name: "Hill", cost: 2, def: 1 },
  W: { name: "River", cost: Infinity, def: 0 },
  R: { name: "Rock", cost: Infinity, def: 0 },
};
const MAP = [
  "..F....F..",
  ".H..WW..H.",
  "...F..F...",
  "R...HH...R",
  "...F..F...",
  ".H..WW..H.",
  "..F....F..",
];

const TYPES = {
  Knight: { hp: 26, atk: 8, def: 3, move: 3, range: 1, icon: "K", desc: "Armored frontline" },
  Spear:  { hp: 24, atk: 7, def: 2, move: 4, range: 1, icon: "S", desc: "Fast flanker" },
  Archer: { hp: 18, atk: 6, def: 1, move: 3, range: 3, icon: "A", desc: "Long-range bow" },
  Mage:   { hp: 16, atk: 10, def: 0, move: 3, range: 2, icon: "M", desc: "Glass cannon" },
};

let units = [], selected = null, reachable = new Map(), hover = null;
let turn = "player", round = 1, log = [], floats = [], winner = null;
let aiBusy = false, lastMove = null;

function makeUnit(type, side, x, y) {
  const t = TYPES[type];
  return { type, side, x, y, hp: t.hp, maxHp: t.hp, atk: t.atk, def: t.def,
           move: t.move, range: t.range, icon: t.icon, acted: false, moved: false };
}
function unitAt(x, y) { return units.find(u => u.hp > 0 && u.x === x && u.y === y) || null; }
function alive(side) { return units.filter(u => u.side === side && u.hp > 0); }
function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function terrainAt(x, y) { return TERRAIN[MAP[y][x]]; }
function say(msg) { log.unshift(msg); log = log.slice(0, 6); }

function reset(shot) {
  units = [
    makeUnit("Knight", "player", 1, 1), makeUnit("Spear", "player", 1, 3),
    makeUnit("Archer", "player", 0, 2), makeUnit("Mage", "player", 0, 4),
    makeUnit("Knight", "enemy", 8, 1), makeUnit("Spear", "enemy", 8, 3),
    makeUnit("Archer", "enemy", 9, 2), makeUnit("Mage", "enemy", 9, 4),
  ];
  selected = null; reachable = new Map(); turn = "player"; round = 1;
  winner = null; aiBusy = false; floats = []; lastMove = null;
  log = ["Round 1 — your move. Click a blue unit."];
  if (shot === "play") {
    round = 3;
    const p = alive("player"), e = alive("enemy");
    Object.assign(p[0], { x: 3, y: 2, hp: 19 });
    Object.assign(p[1], { x: 4, y: 4, hp: 24 });
    Object.assign(p[2], { x: 2, y: 3, hp: 18 });
    Object.assign(p[3], { x: 1, y: 5, hp: 12 });
    Object.assign(e[0], { x: 6, y: 2, hp: 15 });
    Object.assign(e[1], { x: 5, y: 4, hp: 17 });
    Object.assign(e[2], { x: 7, y: 3, hp: 18 });
    Object.assign(e[3], { x: 8, y: 5, hp: 9 });
    log = ["Archer selected — red frames can be shot.",
           "Mage hit enemy Mage for 9.", "Enemy Knight countered for 3.",
           "Round 3 — your move."];
    select(p[2]);
  }
  if (shot === "end") {
    round = 6;
    const p = alive("player");
    Object.assign(p[0], { x: 6, y: 2, hp: 14 });
    Object.assign(p[1], { x: 7, y: 4, hp: 18 });
    Object.assign(p[2], { x: 5, y: 3, hp: 11 });
    Object.assign(p[3], { x: 4, y: 5, hp: 8 });
    alive("enemy").forEach(u => { u.hp = 0; });
    winner = "player";
    log = ["All enemy units defeated.", "Victory in round 6!"];
  }
  syncButtons();
}

// Jangkauan gerak: BFS berbobot biaya terrain; musuh memblokir jalan.
function computeReachable(u) {
  const seen = new Map([[u.x + "," + u.y, 0]]);
  const queue = [{ x: u.x, y: u.y, c: 0 }];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const step = terrainAt(x, y).cost;
      if (!isFinite(step)) continue;
      const occ = unitAt(x, y);
      if (occ && occ.side !== u.side) continue;
      const c = cur.c + step, key = x + "," + y;
      if (c <= u.move && (seen.get(key) === undefined || c < seen.get(key))) {
        seen.set(key, c); queue.push({ x, y, c });
      }
    }
  }
  for (const key of [...seen.keys()]) {
    const [x, y] = key.split(",").map(Number);
    if (unitAt(x, y) && !(x === u.x && y === u.y)) seen.delete(key);
  }
  return seen;
}

function select(u) {
  selected = u;
  reachable = (u && !u.moved && !u.acted) ? computeReachable(u) : new Map();
  syncButtons();
}
function canAttack(u, target) {
  return u && target && target.side !== u.side && target.hp > 0 &&
         !u.acted && dist(u, target) <= u.range;
}
function damageOf(att, def) {
  const hill = MAP[att.y][att.x] === "H" ? 1 : 0;
  return Math.max(1, att.atk + hill - def.def - terrainAt(def.x, def.y).def);
}
function floatText(x, y, text, color) {
  floats.push({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + 18, text, color, t: 0 });
}
function strike(att, def, isCounter) {
  let dmg = damageOf(att, def);
  if (isCounter) dmg = Math.max(1, Math.floor(dmg / 2));
  def.hp = Math.max(0, def.hp - dmg);
  floatText(def.x, def.y, "-" + dmg, def.side === "player" ? "#ff8a80" : "#ffd54f");
  say((isCounter ? "Counter: " : "") + att.type + " hits " + def.type + " for " + dmg +
      (def.hp === 0 ? " — defeated!" : " (HP " + def.hp + ")"));
  checkWinner();
}
function attack(att, def) {
  strike(att, def, false);
  att.acted = true; att.moved = true;
  if (def.hp > 0 && dist(att, def) <= def.range && !winner) strike(def, att, true);
  if (selected === att) select(null);
  syncButtons();
}
function checkWinner() {
  if (alive("enemy").length === 0) { winner = "player"; say("Victory! All enemies defeated."); }
  else if (alive("player").length === 0) { winner = "enemy"; say("Defeat. Your squad has fallen."); }
  syncButtons();
}

function endPlayerTurn() {
  if (turn !== "player" || winner || aiBusy) return;
  select(null); turn = "enemy"; aiBusy = true; syncButtons();
  say("Enemy turn — brace yourself.");
  const queue = alive("enemy");
  let i = 0;
  const step = () => {
    if (winner || i >= queue.length) {
      aiBusy = false;
      if (!winner) {
        turn = "player"; round++;
        alive("player").forEach(u => { u.acted = false; u.moved = false; });
        say("Round " + round + " — your move.");
      }
      syncButtons(); return;
    }
    const u = queue[i++];
    if (u.hp > 0) aiAct(u);
    setTimeout(step, 520);
  };
  setTimeout(step, 420);
}
function aiAct(u) {
  const targets = alive("player").sort((a, b) => dist(u, a) - dist(u, b));
  if (!targets.length) return;
  let target = targets.find(t => dist(u, t) <= u.range);
  if (!target) {
    const reach = computeReachable(u);
    let best = null, bestScore = Infinity;
    for (const key of reach.keys()) {
      const [x, y] = key.split(",").map(Number);
      const d = Math.min(...targets.map(t => Math.abs(x - t.x) + Math.abs(y - t.y)));
      const score = d * 10 - terrainAt(x, y).def;
      if (score < bestScore) { bestScore = score; best = { x, y }; }
    }
    if (best && (best.x !== u.x || best.y !== u.y)) {
      lastMove = { x: u.x, y: u.y }; u.x = best.x; u.y = best.y; u.moved = true;
      say("Enemy " + u.type + " advances.");
    }
    target = alive("player").filter(t => dist(u, t) <= u.range)
             .sort((a, b) => a.hp - b.hp)[0];
  }
  if (target && !winner) attack(u, target);
  u.acted = true;
}

canvas.addEventListener("click", ev => {
  if (winner || turn !== "player" || aiBusy) return;
  const r = canvas.getBoundingClientRect();
  const px = (ev.clientX - r.left) * canvas.width / r.width;
  const py = (ev.clientY - r.top) * canvas.height / r.height;
  const x = Math.floor((px - BX) / TILE), y = Math.floor((py - BY) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
  const clicked = unitAt(x, y);
  if (selected && clicked && canAttack(selected, clicked)) { attack(selected, clicked); return; }
  if (clicked && clicked.side === "player" && !clicked.acted) { select(clicked); return; }
  if (selected && !selected.moved && reachable.has(x + "," + y)) {
    lastMove = { x: selected.x, y: selected.y };
    selected.x = x; selected.y = y; selected.moved = true;
    say(selected.type + " moves to " + terrainAt(x, y).name + ".");
    reachable = new Map(); syncButtons(); return;
  }
  select(null);
});
canvas.addEventListener("mousemove", ev => {
  const r = canvas.getBoundingClientRect();
  const px = (ev.clientX - r.left) * canvas.width / r.width;
  const py = (ev.clientY - r.top) * canvas.height / r.height;
  const x = Math.floor((px - BX) / TILE), y = Math.floor((py - BY) / TILE);
  hover = (x >= 0 && y >= 0 && x < COLS && y < ROWS) ? { x, y } : null;
});
document.addEventListener("keydown", ev => {
  if (ev.code === "Space") { ev.preventDefault(); endPlayerTurn(); }
  if (ev.key === "r" || ev.key === "R") reset(shotMode());
});

const btnEnd = document.getElementById("btn-end");
const btnWait = document.getElementById("btn-wait");
const btnRestart = document.getElementById("btn-restart");
btnEnd.addEventListener("click", endPlayerTurn);
btnWait.addEventListener("click", () => {
  if (selected) { selected.acted = true; selected.moved = true; say(selected.type + " waits."); select(null); }
});
btnRestart.addEventListener("click", () => reset(shotMode()));
function syncButtons() {
  btnEnd.disabled = !(turn === "player" && !winner && !aiBusy);
  btnWait.disabled = !selected || !!winner;
  btnEnd.textContent = winner ? (winner === "player" ? "Victory!" : "Defeat")
    : turn === "player" ? "End Turn (Space)" : "Enemy Turn...";
}

// ---------- Gambar ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function drawTerrain(x, y) {
  const px = BX + x * TILE, py = BY + y * TILE, ch = MAP[y][x];
  const base = { ".": (x + y) % 2 ? "#3d5a3a" : "#44663f", F: "#2c4a2e",
                 H: "#6b5b3e", W: "#24507a", R: "#4a4a52" }[ch];
  ctx.fillStyle = base; ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
  ctx.save(); ctx.translate(px + TILE / 2, py + TILE / 2);
  if (ch === "F") {
    for (const [ox, oy, s] of [[-16, 6, 1], [14, 10, .8], [0, -12, .9]]) {
      ctx.fillStyle = "#1d3a22";
      ctx.beginPath(); ctx.moveTo(ox, oy - 22 * s);
      ctx.lineTo(ox - 13 * s, oy + 12 * s); ctx.lineTo(ox + 13 * s, oy + 12 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#5a4030"; ctx.fillRect(ox - 2, oy + 10 * s, 4, 8);
    }
  } else if (ch === "H") {
    ctx.fillStyle = "#857049";
    ctx.beginPath(); ctx.moveTo(-28, 18); ctx.lineTo(0, -20); ctx.lineTo(28, 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8e0cc";
    ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(0, -20); ctx.lineTo(8, -9);
    ctx.closePath(); ctx.fill();
  } else if (ch === "W") {
    ctx.strokeStyle = "rgba(160,210,255,.75)"; ctx.lineWidth = 3;
    for (const oy of [-14, 2, 18]) {
      ctx.beginPath();
      for (let i = -30; i <= 30; i += 6) ctx.lineTo(i, oy + Math.sin(i / 9) * 3);
      ctx.stroke();
    }
  } else if (ch === "R") {
    ctx.fillStyle = "#666670";
    ctx.beginPath(); ctx.moveTo(-24, 20); ctx.lineTo(-14, -14); ctx.lineTo(8, -22);
    ctx.lineTo(26, 4); ctx.lineTo(20, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.18)";
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(8, -22); ctx.lineTo(2, 2);
    ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawUnit(u) {
  const cx = BX + u.x * TILE + TILE / 2, cy = BY + u.y * TILE + TILE / 2;
  const mine = u.side === "player";
  ctx.save();
  if (mine && u.acted) ctx.globalAlpha = .55;
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 26, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createRadialGradient(cx - 8, cy - 12, 6, cx, cy, 30);
  grad.addColorStop(0, mine ? "#7ec3ff" : "#ff9a8a");
  grad.addColorStop(1, mine ? "#1d5fa8" : "#a8231d");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = mine ? "#cfe9ff" : "#ffd2c9"; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = "bold 26px Georgia, serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(u.icon, cx, cy - 3);
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.fillText(u.type.toUpperCase(), cx, cy + 15);
  // Bar HP
  const w = 56, ratio = u.hp / u.maxHp;
  ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fillRect(cx - w / 2, cy - 40, w, 8);
  ctx.fillStyle = ratio > .5 ? "#69d66f" : ratio > .25 ? "#ffb84d" : "#ff5252";
  ctx.fillRect(cx - w / 2 + 1, cy - 39, (w - 2) * ratio, 6);
  ctx.fillStyle = "#fff"; ctx.font = "bold 10px system-ui, sans-serif";
  ctx.fillText(u.hp + "/" + u.maxHp, cx, cy - 44);
  ctx.restore();
  if (selected === u) {
    ctx.strokeStyle = "#ffd54f"; ctx.lineWidth = 4;
    rr(BX + u.x * TILE + 3, BY + u.y * TILE + 3, TILE - 6, TILE - 6, 10); ctx.stroke();
  }
}
function draw() {
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, "#141a26"); bg.addColorStop(1, "#0d1017");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "#f2e7c9"; ctx.font = "bold 40px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("GRIDFALL TACTICS", BX, 58);
  ctx.font = "16px system-ui, sans-serif"; ctx.fillStyle = "#aeb9c9";
  ctx.fillText("Move, strike, hold the field. Forest & hills protect; rivers and rocks block.", BX, 84);
  // Pil giliran
  ctx.fillStyle = winner ? "#8a6d1f" : turn === "player" ? "#1d5fa8" : "#a8231d";
  rr(PANEL_X, 24, 392, 46, 23); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "bold 21px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(winner ? (winner === "player" ? "VICTORY" : "DEFEAT")
    : "ROUND " + round + " — " + (turn === "player" ? "YOUR TURN" : "ENEMY TURN"),
    PANEL_X + 196, 54);
  ctx.textAlign = "left";
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(x, y);
  if (lastMove) {
    ctx.fillStyle = "rgba(255,213,79,.25)";
    ctx.fillRect(BX + lastMove.x * TILE, BY + lastMove.y * TILE, TILE, TILE);
  }
  for (const key of reachable.keys()) {
    const [x, y] = key.split(",").map(Number);
    if (selected && x === selected.x && y === selected.y) continue;
    ctx.fillStyle = "rgba(120,255,150,.30)";
    ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = "rgba(220,255,225,.9)";
    ctx.beginPath(); ctx.arc(BX + x * TILE + TILE / 2, BY + y * TILE + TILE / 2, 5, 0, Math.PI * 2); ctx.fill();
  }
  if (hover) {
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 2;
    ctx.strokeRect(BX + hover.x * TILE + 1, BY + hover.y * TILE + 1, TILE - 2, TILE - 2);
  }
  units.filter(u => u.hp > 0).forEach(drawUnit);
  if (selected) for (const e of alive("enemy")) if (canAttack(selected, e)) {
    ctx.strokeStyle = "#ff5252"; ctx.lineWidth = 4;
    rr(BX + e.x * TILE + 4, BY + e.y * TILE + 4, TILE - 8, TILE - 8, 10); ctx.stroke();
  }
  // Panel kanan
  ctx.fillStyle = "rgba(255,255,255,.06)"; rr(PANEL_X, BY, 392, 432, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.stroke();
  let py = BY + 36;
  ctx.fillStyle = "#f2e7c9"; ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(selected ? selected.type + " — " + TYPES[selected.type].desc
    : "Squad status", PANEL_X + 20, py); py += 30;
  ctx.font = "16px system-ui, sans-serif"; ctx.fillStyle = "#d7dee9";
  if (selected) {
    const t = terrainAt(selected.x, selected.y);
    const lines = [
      "HP " + selected.hp + "/" + selected.maxHp + "   ATK " + selected.atk +
        "   DEF " + selected.def,
      "Move " + selected.move + "   Range " + selected.range +
        "   Terrain: " + t.name + (t.def ? " (+" + t.def + " def)" : ""),
      selected.acted ? "Already acted this round."
        : selected.moved ? "Moved — now attack or Wait."
        : "Green tiles: move. Red frames: attack.",
    ];
    for (const line of lines) { ctx.fillText(line, PANEL_X + 20, py); py += 26; }
  } else {
    ctx.fillText("Blue: " + alive("player").length + " standing    Red: " +
                 alive("enemy").length + " standing", PANEL_X + 20, py); py += 26;
    ctx.fillText("Click a blue unit to command it.", PANEL_X + 20, py); py += 26;
    ctx.fillText("Units that survive may counterattack.", PANEL_X + 20, py); py += 26;
  }
  py += 12;
  ctx.fillStyle = "#f2e7c9"; ctx.font = "bold 17px Georgia, serif";
  ctx.fillText("Battle log", PANEL_X + 20, py); py += 26;
  ctx.font = "14.5px system-ui, sans-serif"; ctx.fillStyle = "#b9c4d4";
  for (const line of log) { ctx.fillText("• " + line, PANEL_X + 20, py); py += 23; }
  py += 14;
  ctx.fillStyle = "#8fa0b5"; ctx.font = "13.5px system-ui, sans-serif";
  for (const line of ["K Knight · S Spear · A Archer · M Mage",
                      "Forest +2 def · Hill +1 def, +1 atk from it",
                      "Space = end turn · R = restart"]) {
    ctx.fillText(line, PANEL_X + 20, py); py += 21;
  }
  // Teks melayang kerusakan
  floats = floats.filter(f => f.t < 60);
  for (const f of floats) {
    f.t++; ctx.globalAlpha = 1 - f.t / 60;
    ctx.fillStyle = f.color; ctx.font = "bold 24px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.fillText(f.text, f.x, f.y - f.t * .7);
    ctx.globalAlpha = 1; ctx.textAlign = "left";
  }
  if (winner) {
    ctx.fillStyle = "rgba(8,10,16,.62)"; ctx.fillRect(BX, BY, COLS * TILE, ROWS * TILE);
    ctx.textAlign = "center";
    ctx.fillStyle = winner === "player" ? "#ffd54f" : "#ff8a80";
    ctx.font = "bold 76px Georgia, serif";
    ctx.fillText(winner === "player" ? "VICTORY" : "DEFEAT", BX + COLS * TILE / 2, BY + 250);
    ctx.fillStyle = "#eef1f5"; ctx.font = "22px system-ui, sans-serif";
    ctx.fillText(winner === "player"
      ? "The field is yours in " + round + " rounds. Press R to play again."
      : "Your squad has fallen. Press R to try again.", BX + COLS * TILE / 2, BY + 300);
    ctx.textAlign = "left";
  }
  requestAnimationFrame(draw);
}

function shotMode() {
  const s = new URLSearchParams(location.search).get("shot");
  return ["start", "play", "end"].includes(s) ? s : null;
}
reset(shotMode());
window.__TACTICS_STATE__ = () => ({ turn, round, winner,
  player: alive("player").length, enemy: alive("enemy").length });
draw();
