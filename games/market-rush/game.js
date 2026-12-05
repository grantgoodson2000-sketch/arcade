// Market Rush — a pretend stock market. No real money, made-up companies.
// Prices move randomly ("random walk"), and news headlines push them up or down.
// Clear each level's money goal to move on; rival traders play the same market.

// ---- Setup ----
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height; // 480 x 860

// ---- Game settings (tweak these to change the feel) ----
const START_CASH = 10000;
const DAY_SECONDS = 4;       // real seconds per trading day
const TICKS_PER_DAY = 16;    // price updates per day (more = smoother chart)
const HISTORY = 120;         // how many price points the chart shows
const DIVIDEND_EVERY = 5;    // dividends are paid every 5 days
const BANK_RATE = 0.0005;    // spare cash earns 0.05% a day

// Each level: more days, a bigger goal, wilder prices and more news.
function levelInfo(n) {
  return {
    days: Math.min(40, 20 + 5 * (n - 1)),
    goal: Math.round(START_CASH * (1.10 + 0.05 * (n - 1))),
    volMul: 1 + 0.15 * (n - 1),
    newsChance: Math.min(0.85, 0.5 + 0.07 * (n - 1)),
  };
}

const SECTORS = {
  tech:   { name: "Tech",   color: "#6cf" },
  food:   { name: "Food",   color: "#f9a" },
  energy: { name: "Energy", color: "#7d7" },
  travel: { name: "Travel", color: "#fb6" },
  health: { name: "Health", color: "#c9f" },
};

// The made-up companies. vol = typical daily swing (0.06 = about 6%),
// drift = slow daily trend, div = dividend paid every 5 days (0.01 = 1% of the price).
const COMPANIES = [
  { ticker: "PIXL", name: "Pixel Pets",   sector: "tech",   price: 18,  vol: 0.09,  drift: 0.002, div: 0 },
  { ticker: "BYTE", name: "Bytewave",     sector: "tech",   price: 140, vol: 0.05,  drift: 0.005, div: 0 },
  { ticker: "COZY", name: "Cozy Coffee",  sector: "food",   price: 45,  vol: 0.025, drift: 0.002, div: 0.012 },
  { ticker: "MNCH", name: "Munch Box",    sector: "food",   price: 28,  vol: 0.035, drift: 0.003, div: 0.008 },
  { ticker: "GRUN", name: "Green Grid",   sector: "energy", price: 75,  vol: 0.04,  drift: 0.004, div: 0.005 },
  { ticker: "SOLR", name: "Sunray Power", sector: "energy", price: 22,  vol: 0.065, drift: 0.003, div: 0 },
  { ticker: "ROKT", name: "Rocket Rides", sector: "travel", price: 120, vol: 0.06,  drift: 0.004, div: 0 },
  { ticker: "JETZ", name: "Jetz Air",     sector: "travel", price: 36,  vol: 0.045, drift: 0.001, div: 0.006 },
  { ticker: "HEAL", name: "Healwell",     sector: "health", price: 95,  vol: 0.03,  drift: 0.003, div: 0.01 },
  { ticker: "BIOX", name: "Biox Labs",    sector: "health", price: 12,  vol: 0.10,  drift: 0.000, div: 0 },
];

// News. {n} becomes a company name. move = instant % jump, push = extra daily trend for 3 days.
const COMPANY_NEWS = {
  good: [
    { text: "{n} smashes sales records!",     move: 0.10, push: 0.03 },
    { text: "{n} launches a hit new product", move: 0.07, push: 0.02 },
    { text: "Experts say {n} is a must-buy",  move: 0.05, push: 0.02 },
    { text: "{n} wins a giant contract",      move: 0.12, push: 0.03 },
  ],
  bad: [
    { text: "{n} misses its sales target",    move: -0.08, push: -0.02 },
    { text: "{n} recalls faulty products",    move: -0.12, push: -0.03 },
    { text: "{n} boss quits suddenly",        move: -0.06, push: -0.02 },
    { text: "Rumours of trouble at {n}",      move: -0.05, push: -0.015 },
  ],
};
const SECTOR_NEWS = {
  tech:   { good: "Gadget craze lifts all tech stocks",     bad: "Hacking scare hits tech stocks" },
  food:   { good: "Snack sales boom across the country",     bad: "Bad harvest squeezes food makers" },
  energy: { good: "Heatwave sends energy demand soaring",    bad: "Energy prices slump" },
  travel: { good: "Holiday rush fills every seat",           bad: "Storms ground travel for a week" },
  health: { good: "Health stocks jump on new cure hopes",    bad: "New rules hit health companies" },
};
const MARKET_NEWS = {
  good: { text: "Markets cheer: the economy is booming!",  move: 0.06,  push: 0.015 },
  bad:  { text: "Market panic! Everything is falling",     move: -0.09, push: -0.02 },
};

const BADGES = [
  { id: "first",   icon: "🛒", name: "First Trade",        how: "Make your first trade" },
  { id: "dip",     icon: "📉", name: "Bought the Dip",     how: "Buy a stock that's down 5%+ today" },
  { id: "short",   icon: "🐻", name: "Bear Hunter",        how: "Make $500+ on one short" },
  { id: "jackpot", icon: "💎", name: "Jackpot",            how: "Make $1,000+ on one trade" },
  { id: "divs",    icon: "💰", name: "Dividend Collector", how: "Earn $100+ dividends in a level" },
  { id: "spread",  icon: "🧺", name: "Diversified",        how: "Own stocks in 4 sectors at once" },
  { id: "crash",   icon: "🛡️", name: "Crash Survivor",     how: "Profit in a level with a panic" },
  { id: "top",     icon: "🏆", name: "Top of the Table",   how: "Beat all 3 rivals in a level" },
  { id: "double",  icon: "🚀", name: "Doubled Up",         how: "Reach $20,000 net worth" },
  { id: "legend",  icon: "👑", name: "Market Legend",      how: "Clear level 5" },
];

// ---- Saved on this device ----
const save = {
  best: Number(localStorage.getItem("marketRushBestRun")) || 0,
  bestLevel: Number(localStorage.getItem("marketRushBestLevel")) || 0,
  badges: JSON.parse(localStorage.getItem("marketRushBadges") || "[]"),
  muted: localStorage.getItem("marketRushMuted") === "1",
};

// ---- Game state ----
let state = "title";   // "title" | "playing" | "paused" | "report"
let level = 1, runProfit = 0, L;
let stocks = [], rivals = [], cash = 0, selected = 0, day = 1;
let tickTimer = 0, tickCount = 0;
let headline = "", headlineGood = true, headlineAge = 99;
let flash = "", flashGood = true, flashAge = 99;
let trades = [], worthHistory = [], earnedDiv = 0, earnedInterest = 0, hadPanic = false;
let newBadges = [], toasts = [], report = null;

function startLevel() {
  L = levelInfo(level);
  stocks = COMPANIES.map(c => {
    const start = c.price * (0.85 + Math.random() * 0.3); // a bit different every level
    const s = { ...c, color: SECTORS[c.sector].color, price: start, start, history: [],
      long: 0, spent: 0,        // shares you own, and what you paid for them
      short: 0, shortGot: 0,    // shares you've shorted, and what you sold them for
      news: 0, newsDays: 0, dayOpen: start };
    // Make up past prices so the chart isn't empty, then wind back to the start price.
    for (let i = 0; i < HISTORY; i++) stepPrice(s);
    const k = start / s.price;
    s.history = s.history.map(v => v * k);
    s.price = start;
    return s;
  });
  cash = START_CASH; selected = 0; day = 1; tickTimer = 0; tickCount = 0;
  headline = `Level ${level}: reach ${money(L.goal)} in ${L.days} days!`; headlineGood = true; headlineAge = 0;
  flash = ""; flashAge = 99;
  trades = []; worthHistory = [START_CASH]; earnedDiv = 0; earnedInterest = 0; hadPanic = false;
  newBadges = []; report = null;
  rivals = makeRivals();
  state = "playing";
}

function shortValue() { return stocks.reduce((t, s) => t + s.short * s.price, 0); }
function netWorth() { return cash + stocks.reduce((t, s) => t + (s.long - s.short) * s.price, 0); }

// Random number with a bell-curve shape (most values near 0).
function gauss() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

// ---- Prices ----
function stepPrice(s) {
  const trend = (s.drift + s.news) / TICKS_PER_DAY;
  const wobble = s.vol * L.volMul / Math.sqrt(TICKS_PER_DAY) * gauss();
  s.price = Math.max(1, s.price * Math.exp(trend + wobble));
  s.history.push(s.price);
  if (s.history.length > HISTORY) s.history.shift();
}

function newDay() {
  for (const r of rivals) r.think(r);   // rivals react to how yesterday went
  day++;
  for (const s of stocks) {
    s.dayOpen = s.price;
    if (s.newsDays > 0 && --s.newsDays === 0) s.news = 0;
  }
  // Bank interest on spare cash (and interest owed if cash is below zero).
  const interest = cash * BANK_RATE;
  cash += interest;
  if (interest > 0) earnedInterest += interest;
  for (const r of rivals) r.cash *= 1 + BANK_RATE;

  if ((day - 1) % DIVIDEND_EVERY === 0) payDividends();
  worthHistory.push(netWorth());
  if (netWorth() >= START_CASH * 2) unlock("double");

  if (netWorth() <= 0) return endLevel(true);
  if (day > L.days) return endLevel(false);
  if (Math.random() < L.newsChance) makeNews();
}

function payDividends() {
  let got = 0;
  for (const s of stocks) {
    if (!s.div) continue;
    const perShare = s.price * s.div;
    got += (s.long - s.short) * perShare;   // short sellers have to pay the dividend
    for (const r of rivals) r.cash += (r.hold[stocks.indexOf(s)] || 0) * perShare;
  }
  if (Math.abs(got) < 0.5) return;
  cash += got;
  if (got > 0) { earnedDiv += got; sfx.coin(); }
  say((got > 0 ? "💰 Dividends paid you " : "You paid dividends on shorts ") + money(Math.abs(got)), got > 0);
  if (earnedDiv >= 100) unlock("divs");
}

function makeNews() {
  const roll = Math.random();
  const good = Math.random() < 0.5;
  if (roll < 0.12) {
    const n = MARKET_NEWS[good ? "good" : "bad"];
    for (const s of stocks) applyNews(s, n.move, n.push);
    headline = n.text;
    if (!good) hadPanic = true;
  } else if (roll < 0.35) {
    const keys = Object.keys(SECTORS);
    const sec = keys[Math.floor(Math.random() * keys.length)];
    for (const s of stocks) if (s.sector === sec) applyNews(s, good ? 0.06 : -0.06, good ? 0.02 : -0.02);
    headline = SECTOR_NEWS[sec][good ? "good" : "bad"] + "  (" + SECTORS[sec].name + ")";
  } else {
    const s = stocks[Math.floor(Math.random() * stocks.length)];
    const list = COMPANY_NEWS[good ? "good" : "bad"];
    const n = list[Math.floor(Math.random() * list.length)];
    applyNews(s, n.move, n.push);
    headline = n.text.replace("{n}", s.name) + "  (" + s.ticker + ")";
  }
  headlineGood = good; headlineAge = 0;
  good ? sfx.goodNews() : sfx.badNews();
}

function applyNews(s, move, push) {
  s.price = Math.max(1, s.price * (1 + move * (0.7 + Math.random() * 0.6)));
  s.news = push;
  s.newsDays = 3;
}

// ---- Rival traders (computer players using the same market) ----
function makeRivals() {
  const r = [
    { name: "Steady Sam",   style: "buys dividend stocks and holds", think: sam },
    { name: "Momentum Mia", style: "chases yesterday's winner",      think: mia },
    { name: "Lucky Lou",    style: "trades at random",               think: lou },
  ];
  for (const x of r) { x.cash = START_CASH; x.hold = {}; x.think(x, true); }
  return r;
}
function rivalWorth(r) { return r.cash + Object.entries(r.hold).reduce((t, [i, n]) => t + n * stocks[i].price, 0); }
function rivalBuy(r, i, amount) {
  const n = Math.floor(Math.min(amount, r.cash) / stocks[i].price);
  r.cash -= n * stocks[i].price;
  r.hold[i] = (r.hold[i] || 0) + n;
}
function rivalSellAll(r) {
  for (const [i, n] of Object.entries(r.hold)) r.cash += n * stocks[i].price;
  r.hold = {};
}
function sam(r, first) {
  if (!first) return;
  const payers = stocks.map((s, i) => i).filter(i => stocks[i].div);
  for (const i of payers) rivalBuy(r, i, START_CASH / payers.length);
}
function mia(r) {
  rivalSellAll(r);
  let bestI = 0, bestGain = -Infinity;
  stocks.forEach((s, i) => { const g = s.price / s.dayOpen; if (g > bestGain) { bestGain = g; bestI = i; } });
  rivalBuy(r, bestI, r.cash);
}
function lou(r, first) {
  if (!first && Math.random() > 0.4) return;
  rivalSellAll(r);
  const picks = 1 + Math.floor(Math.random() * 3);
  const budget = r.cash / picks;
  for (let k = 0; k < picks; k++) rivalBuy(r, Math.floor(Math.random() * stocks.length), budget);
}
function leaderboard() {
  return [{ name: "You", worth: netWorth(), you: true }, ...rivals.map(r => ({ name: r.name, worth: rivalWorth(r) }))]
    .sort((a, b) => b.worth - a.worth);
}

// ---- Trading ----
function buy(count) {
  const s = stocks[selected];
  const n = Math.min(count, Math.floor(Math.max(0, cash) / s.price));
  if (n <= 0) { say("Not enough cash!", false); sfx.error(); return; }
  cash -= n * s.price; s.spent += n * s.price; s.long += n;
  say("Bought " + n + " " + s.ticker + " @ $" + s.price.toFixed(2), true);
  sfx.buy(); unlock("first");
  if (s.price / s.dayOpen - 1 <= -0.05) unlock("dip");
  if (new Set(stocks.filter(x => x.long > 0).map(x => x.sector)).size >= 4) unlock("spread");
}

function sell(count) {
  const s = stocks[selected];
  const n = Math.min(count, s.long);
  if (n <= 0) { say("You don't own any " + s.ticker, false); sfx.error(); return; }
  const avg = s.spent / s.long;
  const profit = (s.price - avg) * n;
  cash += n * s.price; s.spent -= avg * n; s.long -= n;
  closedTrade("Sold", s, n, profit);
}

// Short selling: borrow shares and sell them now, hoping to buy them back cheaper.
function shortSell(count) {
  const s = stocks[selected];
  const room = Math.floor(Math.max(0, netWorth() - shortValue()) / s.price); // can't short more than you're worth
  const n = Math.min(count, room);
  if (n <= 0) { say("Short limit reached (max = your net worth)", false); sfx.error(); return; }
  cash += n * s.price; s.shortGot += n * s.price; s.short += n;
  say("Shorted " + n + " " + s.ticker + " @ $" + s.price.toFixed(2), true);
  sfx.sell(); unlock("first");
}

function cover(count) {
  const s = stocks[selected];
  const n = Math.min(count, s.short);
  if (n <= 0) { say("You haven't shorted " + s.ticker, false); sfx.error(); return; }
  const avg = s.shortGot / s.short;
  const profit = (avg - s.price) * n;
  cash -= n * s.price; s.shortGot -= avg * n; s.short -= n;
  closedTrade("Covered", s, n, profit);
  if (profit >= 500) unlock("short");
}

function closedTrade(verb, s, n, profit) {
  trades.push({ text: verb + " " + n + " " + s.ticker, profit });
  say(verb + " " + n + " " + s.ticker + "  " + signed(profit), profit >= 0);
  profit >= 0 ? sfx.profit() : sfx.loss();
  if (profit >= 1000) unlock("jackpot");
}

function say(text, good) { flash = text; flashGood = good; flashAge = 0; }

// ---- Badges ----
function unlock(id) {
  if (save.badges.includes(id)) return;
  save.badges.push(id);
  localStorage.setItem("marketRushBadges", JSON.stringify(save.badges));
  newBadges.push(id);
  const b = BADGES.find(x => x.id === id);
  toasts.push({ text: b.icon + "  Badge unlocked: " + b.name, age: 0 });
  sfx.badge();
}

// ---- End of a level ----
function traderTitle(p) {
  if (p >= 0.5)   return "Wolf of Pixel Street";
  if (p >= 0.25)  return "Market Wizard";
  if (p >= 0.1)   return "Smart Investor";
  if (p >= 0.02)  return "Steady Saver";
  if (p >= -0.05) return "Coin Flipper";
  if (p >= -0.2)  return "Paper Hands";
  return "Bag Holder";
}

function endLevel(bankrupt) {
  const worth = netWorth();
  const profit = worth - START_CASH;
  const passed = !bankrupt && worth >= L.goal;
  runProfit += profit;
  const board = leaderboard();
  if (board[0].you) unlock("top");
  if (hadPanic && profit > 0) unlock("crash");
  if (passed && level >= 5) unlock("legend");
  const sorted = [...trades].sort((a, b) => b.profit - a.profit);
  report = {
    passed, bankrupt, worth, profit, board, age: 0,
    best: sorted[0], worst: sorted.length > 1 ? sorted[sorted.length - 1] : null,
    title: traderTitle(profit / START_CASH),
    badges: newBadges.slice(), history: worthHistory.slice(), goal: L.goal,
    divs: earnedDiv, interest: earnedInterest, level, run: runProfit,
  };
  if (runProfit > save.best) { save.best = runProfit; localStorage.setItem("marketRushBestRun", Math.round(save.best)); }
  const cleared = passed ? level : level - 1;
  if (cleared > save.bestLevel) { save.bestLevel = cleared; localStorage.setItem("marketRushBestLevel", cleared); }
  state = "report";
  passed ? sfx.clear() : sfx.fail();
}

function continueFromReport() {
  if (report.age < 1) return;  // small delay so a stray tap doesn't skip the report
  if (report.passed) { level++; startLevel(); }
  else { level = 1; runProfit = 0; state = "title"; }
}

// ---- Sound effects (made with code, no sound files) ----
let audio = null;
function initAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
  if (audio.state === "suspended") audio.resume();
}
function tone(freq, dur, { type = "sine", vol = 0.12, to = null, delay = 0 } = {}) {
  if (!audio || save.muted) return;
  const t = audio.currentTime + delay;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
const arp = (notes, gap, opts) => notes.forEach((f, i) => tone(f, 0.25, { ...opts, delay: i * gap }));
const sfx = {
  buy:      () => tone(520, 0.08, { type: "square", vol: 0.05 }),
  sell:     () => tone(440, 0.08, { type: "square", vol: 0.05, to: 330 }),
  profit:   () => { tone(1320, 0.12, { type: "triangle" }); tone(1760, 0.3, { type: "triangle", delay: 0.08 }); },
  loss:     () => tone(170, 0.3, { type: "sawtooth", vol: 0.08, to: 70 }),
  goodNews: () => { tone(880, 0.3, { vol: 0.08 }); tone(1175, 0.4, { vol: 0.08, delay: 0.12 }); },
  badNews:  () => { tone(660, 0.3, { vol: 0.08 }); tone(440, 0.45, { vol: 0.08, delay: 0.14 }); },
  coin:     () => { tone(988, 0.07, { type: "square", vol: 0.04 }); tone(1319, 0.2, { type: "square", vol: 0.04, delay: 0.07 }); },
  badge:    () => arp([523, 659, 784, 1047], 0.08, { type: "triangle" }),
  clear:    () => arp([523, 659, 784, 1047, 1319], 0.11, { type: "triangle" }),
  fail:     () => arp([392, 330, 262, 196], 0.15, { type: "sawtooth", vol: 0.06 }),
  error:    () => tone(120, 0.12, { type: "square", vol: 0.05 }),
};
function toggleMute() {
  save.muted = !save.muted;
  localStorage.setItem("marketRushMuted", save.muted ? "1" : "0");
}

// ---- Keyboard ----
addEventListener("keydown", e => {
  initAudio();
  const k = e.key.toLowerCase();
  if ([" ", "arrowup", "arrowdown"].includes(k)) e.preventDefault();
  if (k === "n") { toggleMute(); return; }

  if (state === "title") { if (k === " " || k === "enter") startLevel(); return; }
  if (state === "report") { if (k === " " || k === "enter") continueFromReport(); return; }
  if (k === "p" || k === "escape") { state = state === "paused" ? "playing" : "paused"; return; }
  if (state === "paused") { if (k === " " || k === "enter") state = "playing"; return; }

  if (k >= "0" && k <= "9") selected = (Number(k) + 9) % 10;   // 1–9 then 0 for the 10th
  if (k === "arrowup")   selected = (selected + stocks.length - 1) % stocks.length;
  if (k === "arrowdown") selected = (selected + 1) % stocks.length;
  for (const b of BUTTONS) if (k === b.key.toLowerCase()) b.act();
});

// Pause by itself if you switch away from the game.
document.addEventListener("visibilitychange", () => { if (document.hidden && state === "playing") state = "paused"; });

// ---- Layout (where things sit on screen) ----
const CHART = { x: 16, y: 116, w: W - 32, h: 150 };
const HEADLINE_Y = 300;
const ROW_Y = 340, ROW_H = 40;
const BTN_W = 109, BTN_H = 50;
const BUTTONS = [
  { label: "BUY 1",     key: "B", x: 16,  y: 750, act: () => buy(1),             color: "#2e7d4f" },
  { label: "BUY MAX",   key: "M", x: 129, y: 750, act: () => buy(Infinity),      color: "#2e7d4f" },
  { label: "SELL 1",    key: "S", x: 242, y: 750, act: () => sell(1),            color: "#8a3340" },
  { label: "SELL ALL",  key: "A", x: 355, y: 750, act: () => sell(Infinity),     color: "#8a3340" },
  { label: "SHORT 1",   key: "X", x: 16,  y: 806, act: () => shortSell(1),        color: "#7a5418" },
  { label: "SHORT MAX", key: "Z", x: 129, y: 806, act: () => shortSell(Infinity), color: "#7a5418" },
  { label: "COVER 1",   key: "C", x: 242, y: 806, act: () => cover(1),            color: "#3c4a8a" },
  { label: "COVER ALL", key: "V", x: 355, y: 806, act: () => cover(Infinity),     color: "#3c4a8a" },
];
const PAUSE_BTN = { x: W - 52, y: 8, w: 40, h: 36 };
const MUTE_BTN  = { x: W - 100, y: 8, w: 40, h: 36 };

// ---- Mouse / touch ----
canvas.addEventListener("pointerdown", e => {
  initAudio();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width);
  const y = (e.clientY - r.top) * (H / r.height);

  if (state !== "title" && inside(x, y, MUTE_BTN)) { toggleMute(); return; }
  if (state === "title") { startLevel(); return; }
  if (state === "report") { continueFromReport(); return; }
  if (state === "paused") { state = "playing"; return; }

  if (inside(x, y, PAUSE_BTN)) { state = "paused"; return; }
  for (let i = 0; i < stocks.length; i++) {
    if (y >= ROW_Y + i * ROW_H && y < ROW_Y + (i + 1) * ROW_H) selected = i;
  }
  for (const b of BUTTONS) if (inside(x, y, { x: b.x, y: b.y, w: BTN_W, h: BTN_H })) b.act();
});
function inside(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

// ---- Update: move things (dt = seconds since last frame) ----
function update(dt) {
  headlineAge += dt; flashAge += dt;
  for (const t of toasts) t.age += dt;
  toasts = toasts.filter(t => t.age < 3);
  if (report) report.age += dt;
  if (state !== "playing") return;

  tickTimer += dt;
  const tickLen = DAY_SECONDS / TICKS_PER_DAY;
  while (tickTimer >= tickLen && state === "playing") {
    tickTimer -= tickLen;
    for (const s of stocks) stepPrice(s);
    if (++tickCount % TICKS_PER_DAY === 0) newDay();
  }
}

// ---- Draw: paint the screen ----
const money = v => (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
const signed = v => (v >= 0 ? "+" : "-") + money(Math.abs(v));
const pct = v => (v >= 0 ? "+" : "") + (v * 100).toFixed(1) + "%";
const GREEN = "#5d5", RED = "#f66", GOLD = "#ffd54a", SHORT_COL = "#fb6";

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (state === "title") { drawTitle(); drawToasts(); return; }

  drawTopBar();
  drawChart();
  drawHeadline();
  drawRows();
  drawButtons();
  drawFlash();

  if (state === "paused") drawPause();
  if (state === "report") drawReport();
  drawToasts();
}

function drawTopBar() {
  // Left 100px is kept clear for the "◀ Arcade" button.
  ctx.textAlign = "left"; ctx.fillStyle = "#99a"; ctx.font = "12px sans-serif";
  ctx.fillText("DAY", 104, 20);
  ctx.fillText("CASH", 170, 20);
  ctx.fillText("NET WORTH", 270, 20);
  ctx.fillStyle = "#fff"; ctx.font = "bold 17px sans-serif";
  ctx.fillText(Math.min(day, L.days) + "/" + L.days, 104, 41);
  ctx.fillStyle = cash < 0 ? RED : "#fff";
  ctx.fillText(money(cash), 170, 41);
  const worth = netWorth();
  ctx.fillStyle = Math.round(worth) >= START_CASH ? GREEN : RED;
  ctx.fillText(money(worth), 270, 41);

  drawIconButton(MUTE_BTN, save.muted ? "🔇" : "🔊");
  drawIconButton(PAUSE_BTN, "");
  ctx.fillStyle = "#fff";
  ctx.fillRect(PAUSE_BTN.x + 13, PAUSE_BTN.y + 10, 5, 16);
  ctx.fillRect(PAUSE_BTN.x + 23, PAUSE_BTN.y + 10, 5, 16);

  // Level goal bar: how close your net worth is to the goal
  ctx.fillStyle = "#99a"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "left";
  ctx.fillText("LEVEL " + level, 16, 70);
  const gx = 80, gw = 250, gy = 61;
  const reach = Math.max(0, Math.min(1, (worth - START_CASH) / (L.goal - START_CASH)));
  ctx.fillStyle = "#2a2d40"; roundRect(gx, gy, gw, 12, 6); ctx.fill();
  if (reach > 0) { ctx.fillStyle = reach >= 1 ? GREEN : GOLD; roundRect(gx, gy, Math.max(12, gw * reach), 12, 6); ctx.fill(); }
  ctx.fillStyle = reach >= 1 ? "#063" : "#fff"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
  ctx.fillText((reach >= 1 ? "GOAL REACHED ✓ " : "GOAL ") + money(L.goal), gx + gw / 2, gy + 10);

  // Your rank against the rivals
  const rank = leaderboard().findIndex(p => p.you) + 1;
  ctx.textAlign = "right"; ctx.font = "bold 13px sans-serif";
  ctx.fillStyle = rank === 1 ? GOLD : "#ccd";
  ctx.fillText("🏆 Rank " + rank + " of 4", W - 16, 71);

  // Thin bar showing how far through the level we are
  const progress = state === "report" ? 1 : Math.min(1, ((day - 1) + (tickCount % TICKS_PER_DAY) / TICKS_PER_DAY) / L.days);
  ctx.fillStyle = "#2a2d40"; ctx.fillRect(16, 82, W - 32, 3);
  ctx.fillStyle = "#6cf"; ctx.fillRect(16, 82, (W - 32) * progress, 3);
}

function drawIconButton(b, icon) {
  ctx.fillStyle = "rgba(255,255,255,.12)";
  roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill();
  if (icon) { ctx.fillStyle = "#fff"; ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.fillText(icon, b.x + b.w / 2, b.y + 25); }
}

function drawChart() {
  const s = stocks[selected];
  const c = CHART;
  ctx.fillStyle = "#14151f"; roundRect(c.x, c.y - 20, c.w, c.h + 28, 10); ctx.fill();

  ctx.textAlign = "left"; ctx.fillStyle = s.color; ctx.font = "bold 15px sans-serif";
  ctx.fillText(s.ticker + "  ·  " + s.name, c.x + 10, c.y - 2);
  ctx.textAlign = "right"; ctx.fillStyle = "#889"; ctx.font = "11px sans-serif";
  ctx.fillText(SECTORS[s.sector].name + (s.div ? "  ·  pays " + (s.div * 100).toFixed(1) + "% every " + DIVIDEND_EVERY + " days" : ""), c.x + c.w - 10, c.y - 2);

  const lo = Math.min(...s.history), hi = Math.max(...s.history);
  const pad = (hi - lo) * 0.1 || s.price * 0.05;
  const min = lo - pad, max = hi + pad;
  const top = c.y + 8, h = c.h - 10;
  const toY = v => top + h - ((v - min) / (max - min)) * h;
  const toX = i => c.x + 8 + (i / (HISTORY - 1)) * (c.w - 80);

  // Dashed lines: what you paid (long) and what you shorted at
  const marker = (price, label, color) => {
    if (price <= min || price >= max) return;
    ctx.strokeStyle = color + "99"; ctx.setLineDash([6, 5]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(c.x + 8, toY(price)); ctx.lineTo(c.x + c.w - 72, toY(price)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color; ctx.font = "11px sans-serif"; ctx.textAlign = "left";
    ctx.fillText(label + " $" + price.toFixed(2), c.x + 12, toY(price) - 5);
  };
  if (s.long > 0) marker(s.spent / s.long, "you paid", GOLD);
  if (s.short > 0) marker(s.shortGot / s.short, "you shorted at", SHORT_COL);

  // Price line: green if up over the chart window, red if down
  const up = s.price >= s.history[0];
  ctx.strokeStyle = up ? GREEN : RED; ctx.lineWidth = 2.5; ctx.lineJoin = "round";
  ctx.beginPath();
  s.history.forEach((v, i) => i ? ctx.lineTo(toX(i), toY(v)) : ctx.moveTo(toX(i), toY(v)));
  ctx.stroke();

  const ty = toY(s.price);
  ctx.fillStyle = up ? GREEN : RED;
  ctx.beginPath(); ctx.arc(toX(HISTORY - 1), ty, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = "bold 14px sans-serif"; ctx.textAlign = "left";
  ctx.fillText("$" + s.price.toFixed(2), c.x + c.w - 66, Math.max(top + 10, Math.min(top + h, ty + 5)));
}

function drawHeadline() {
  const y = HEADLINE_Y;
  ctx.fillStyle = headlineAge < 0.6 && Math.floor(headlineAge * 10) % 2 ? "#333650" : "#202233";
  roundRect(16, y - 20, W - 32, 34, 8); ctx.fill();
  ctx.textAlign = "left"; ctx.font = "bold 12px sans-serif";
  ctx.fillStyle = headlineGood ? GREEN : RED;
  ctx.fillText(headlineGood ? "▲ NEWS" : "▼ NEWS", 26, y + 2);
  ctx.fillStyle = "#eee"; ctx.font = "13px sans-serif";
  ctx.fillText(fit(headline, W - 120), 92, y + 2);
}

function drawRows() {
  ctx.font = "11px sans-serif"; ctx.fillStyle = "#778"; ctx.textAlign = "left";
  ctx.fillText("STOCK", 40, ROW_Y - 6);
  ctx.textAlign = "right";
  ctx.fillText("PRICE", 262, ROW_Y - 6);
  ctx.fillText("TODAY", 334, ROW_Y - 6);
  ctx.fillText("YOURS", 464, ROW_Y - 6);

  stocks.forEach((s, i) => {
    const y = ROW_Y + i * ROW_H;
    const sel = i === selected;
    ctx.fillStyle = sel ? "#2a2d48" : "#1f2130";
    roundRect(16, y + 2, W - 32, ROW_H - 4, 7); ctx.fill();
    if (sel) { ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.stroke(); }

    const mid = y + ROW_H / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = "#667"; ctx.font = "11px sans-serif"; ctx.fillText((i + 1) % 10, 24, mid + 4);
    ctx.fillStyle = s.color; ctx.font = "bold 14px sans-serif"; ctx.fillText(s.ticker, 40, mid - 1);
    ctx.fillStyle = "#99a"; ctx.font = "10px sans-serif";
    ctx.fillText(s.name + (s.div ? "  💰" : ""), 40, mid + 12);

    ctx.textAlign = "right";
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif";
    ctx.fillText("$" + s.price.toFixed(2), 262, mid + 5);

    const today = s.price / s.dayOpen - 1;
    ctx.fillStyle = today >= 0 ? GREEN : RED; ctx.font = "13px sans-serif";
    ctx.fillText(pct(today), 334, mid + 5);

    // What you hold: shares owned (white) and/or shorted (orange), with gain or loss
    const parts = [];
    if (s.long > 0) parts.push({ text: s.long + " sh", color: "#fff", gain: s.long * s.price - s.spent });
    if (s.short > 0) parts.push({ text: "short " + s.short, color: SHORT_COL, gain: s.shortGot - s.short * s.price });
    if (!parts.length) {
      ctx.fillStyle = "#556"; ctx.font = "13px sans-serif"; ctx.fillText("—", 464, mid + 5);
    } else {
      const gain = parts.reduce((t, p) => t + p.gain, 0);
      ctx.font = "bold 12px sans-serif";
      ctx.fillStyle = parts.length > 1 ? "#fff" : parts[0].color;
      ctx.fillText(parts.map(p => p.text).join(" / "), 464, mid - 1);
      ctx.fillStyle = gain >= 0 ? GREEN : RED; ctx.font = "10px sans-serif";
      ctx.fillText(signed(gain), 464, mid + 12);
    }
  });
}

function drawButtons() {
  for (const b of BUTTONS) {
    ctx.fillStyle = b.color; roundRect(b.x, b.y, BTN_W, BTN_H, 9); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "bold 14px sans-serif";
    ctx.fillText(b.label, b.x + BTN_W / 2, b.y + 24);
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = "10px sans-serif";
    ctx.fillText("key " + b.key, b.x + BTN_W / 2, b.y + 40);
  }
}

// Short message after each trade, shown over the bottom of the chart
function drawFlash() {
  if (flashAge >= 2.2 || !flash) return;
  ctx.globalAlpha = Math.min(1, 2.2 - flashAge);
  ctx.font = "bold 13px sans-serif";
  const w = ctx.measureText(flash).width + 24;
  ctx.fillStyle = "rgba(10,10,20,.85)"; roundRect(W / 2 - w / 2, 248, w, 24, 12); ctx.fill();
  ctx.fillStyle = flashGood ? GOLD : RED; ctx.textAlign = "center";
  ctx.fillText(flash, W / 2, 265);
  ctx.globalAlpha = 1;
}

function drawToasts() {
  toasts.forEach((t, i) => {
    const slide = Math.min(1, t.age * 5, (3 - t.age) * 4);
    ctx.globalAlpha = Math.max(0, slide);
    const y = 100 + i * 42;
    ctx.fillStyle = "#3a2f0a"; roundRect(40, y, W - 80, 34, 10); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = GOLD; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(t.text, W / 2, y + 22);
    ctx.globalAlpha = 1;
  });
}

function drawPause() {
  ctx.fillStyle = "rgba(0,0,0,0.8)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center"; ctx.fillStyle = "#fff";
  ctx.font = "bold 36px sans-serif"; ctx.fillText("PAUSED", W / 2, 260);
  ctx.font = "15px sans-serif"; ctx.fillStyle = "#ccd";
  helpLines().forEach((l, i) => ctx.fillText(l, W / 2, 310 + i * 26));
  ctx.fillStyle = "#fff"; ctx.font = "bold 17px sans-serif";
  ctx.fillText("Tap or press P to keep trading", W / 2, 560);
}

function helpLines() {
  return [
    "Pick a stock: tap it, or keys 1–9, 0, ↑↓",
    "B buy 1 · M buy max · S sell 1 · A sell all",
    "SHORT = bet a stock will FALL:",
    "X short 1 · Z short max · C cover 1 · V cover all",
    "P pause · N sound on/off",
  ];
}

function drawTitle() {
  // A little decorative wiggly chart behind the title
  ctx.strokeStyle = "#1f4f35"; ctx.lineWidth = 3; ctx.beginPath();
  let v = 0;
  for (let x = 0; x <= W; x += 12) {
    v += Math.sin(x * 0.07) * 9 + Math.sin(x * 0.023 + performance.now() / 900) * 6 - 1.6;
    x ? ctx.lineTo(x, 200 + v) : ctx.moveTo(x, 200 + v);
  }
  ctx.stroke();

  ctx.textAlign = "center"; ctx.fillStyle = "#fff";
  ctx.font = "bold 44px sans-serif"; ctx.fillText("📈 MARKET RUSH", W / 2, 90);
  ctx.fillStyle = "#99a"; ctx.font = "15px sans-serif";
  ctx.fillText("Pretend money. Made-up companies. Real nerves.", W / 2, 120);

  const lines = [
    "Start each level with " + money(START_CASH) + ". Hit the money goal",
    "before the days run out to reach the next level.",
    "News moves prices. Some stocks pay dividends 💰,",
    "and spare cash earns a little bank interest.",
    "Beat your rivals: Steady Sam, Momentum Mia, Lucky Lou.",
  ];
  ctx.fillStyle = "#dde"; ctx.font = "15px sans-serif";
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 250 + i * 24));
  ctx.fillStyle = "#99a"; ctx.font = "13px sans-serif";
  helpLines().forEach((l, i) => ctx.fillText(l, W / 2, 392 + i * 20));

  // Badge collection
  ctx.fillStyle = GOLD; ctx.font = "bold 15px sans-serif";
  ctx.fillText("BADGES  " + save.badges.length + " / " + BADGES.length, W / 2, 522);
  BADGES.forEach((b, i) => {
    const bx = 24 + (i % 5) * 88, by = 536 + Math.floor(i / 5) * 92;
    const got = save.badges.includes(b.id);
    ctx.fillStyle = got ? "#2e2a14" : "#1f2130"; roundRect(bx, by, 80, 84, 10); ctx.fill();
    if (got) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.globalAlpha = got ? 1 : 0.3;
    ctx.font = "26px sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(b.icon, bx + 40, by + 34);
    ctx.globalAlpha = 1;
    ctx.fillStyle = got ? "#fff" : "#778"; ctx.font = "bold 10px sans-serif";
    const nextY = wrap(b.name, bx + 40, by + 52, 74, 12);
    ctx.fillStyle = "#889"; ctx.font = "9px sans-serif";
    if (!got) wrap(b.how, bx + 40, nextY + 12, 76, 10);
  });

  ctx.font = "14px sans-serif"; ctx.fillStyle = GOLD;
  if (save.bestLevel || save.best) ctx.fillText("Best run: " + signed(save.best) + "  ·  Levels cleared: " + save.bestLevel, W / 2, 750);
  ctx.fillStyle = "#fff"; ctx.font = "bold 20px sans-serif";
  if (Math.floor(performance.now() / 600) % 2) ctx.fillText("Tap or press Space to start", W / 2, 800);
}

function drawReport() {
  const r = report;
  ctx.fillStyle = "rgba(8,9,16,0.94)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.font = "bold 32px sans-serif";
  ctx.fillStyle = r.passed ? GREEN : RED;
  ctx.fillText(r.passed ? "LEVEL " + r.level + " CLEARED!" : r.bankrupt ? "BANKRUPT!" : "GOAL MISSED", W / 2, 60);
  ctx.fillStyle = GOLD; ctx.font = "italic bold 18px sans-serif";
  ctx.fillText("“" + r.title + "”", W / 2, 92);

  // Net worth over the level, with the goal as a dashed line
  const c = { x: 30, y: 116, w: W - 60, h: 140 };
  ctx.fillStyle = "#14151f"; roundRect(c.x - 10, c.y - 10, c.w + 20, c.h + 36, 10); ctx.fill();
  const vals = [...r.history, r.goal, START_CASH];
  const lo = Math.min(...vals) * 0.98, hi = Math.max(...vals) * 1.02;
  const toY = v => c.y + c.h - ((v - lo) / (hi - lo)) * c.h;
  const toX = i => c.x + (i / Math.max(1, r.history.length - 1)) * c.w;
  ctx.setLineDash([5, 5]); ctx.lineWidth = 1;
  ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.moveTo(c.x, toY(r.goal)); ctx.lineTo(c.x + c.w, toY(r.goal)); ctx.stroke();
  ctx.strokeStyle = "#556"; ctx.beginPath(); ctx.moveTo(c.x, toY(START_CASH)); ctx.lineTo(c.x + c.w, toY(START_CASH)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = r.profit >= 0 ? GREEN : RED; ctx.lineWidth = 2.5;
  ctx.beginPath(); r.history.forEach((v, i) => i ? ctx.lineTo(toX(i), toY(v)) : ctx.moveTo(toX(i), toY(v))); ctx.stroke();
  ctx.font = "10px sans-serif"; ctx.textAlign = "left";
  ctx.fillStyle = GOLD; ctx.fillText("goal", c.x + 2, toY(r.goal) - 4);
  ctx.fillStyle = "#889"; ctx.fillText("start", c.x + 2, toY(START_CASH) - 4);
  ctx.textAlign = "center"; ctx.fillText("Your net worth, day by day", W / 2, c.y + c.h + 18);

  // Stats
  const stats = [
    ["Final worth", money(r.worth) + "  (" + pct(r.profit / START_CASH) + ")", r.profit >= 0 ? GREEN : RED],
    ["Best trade", r.best ? r.best.text + "  " + signed(r.best.profit) : "no trades", r.best && r.best.profit >= 0 ? GREEN : "#ccd"],
    ["Worst trade", r.worst ? r.worst.text + "  " + signed(r.worst.profit) : "—", r.worst && r.worst.profit < 0 ? RED : "#ccd"],
    ["Dividends + interest", money(r.divs) + " + " + money(r.interest), GOLD],
  ];
  stats.forEach(([label, value, color], i) => {
    const y = 320 + i * 28;
    ctx.textAlign = "left"; ctx.fillStyle = "#99a"; ctx.font = "14px sans-serif"; ctx.fillText(label, 40, y);
    ctx.textAlign = "right"; ctx.fillStyle = color; ctx.font = "bold 14px sans-serif"; ctx.fillText(value, W - 40, y);
  });

  // Leaderboard
  ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = "bold 15px sans-serif";
  ctx.fillText("LEADERBOARD", W / 2, 452);
  r.board.forEach((p, i) => {
    const y = 466 + i * 34;
    ctx.fillStyle = p.you ? "#2a2d48" : "#1b1d2a"; roundRect(40, y, W - 80, 28, 7); ctx.fill();
    if (p.you) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.textAlign = "left"; ctx.fillStyle = p.you ? GOLD : "#ddd"; ctx.font = "bold 14px sans-serif";
    ctx.fillText(["🥇", "🥈", "🥉", "4."][i] + "  " + p.name, 52, y + 19);
    ctx.textAlign = "right"; ctx.fillStyle = p.worth >= START_CASH ? GREEN : RED;
    ctx.fillText(money(p.worth), W - 52, y + 19);
  });

  // New badges
  ctx.textAlign = "center";
  if (r.badges.length) {
    ctx.fillStyle = GOLD; ctx.font = "bold 14px sans-serif";
    ctx.fillText("New badges!", W / 2, 625);
    ctx.font = "13px sans-serif"; ctx.fillStyle = "#fff";
    const names = r.badges.map(id => { const b = BADGES.find(x => x.id === id); return b.icon + " " + b.name; });
    wrap(names.join("   "), W / 2, 648, W - 60, 20);
  }

  ctx.fillStyle = "#ccd"; ctx.font = "14px sans-serif";
  ctx.fillText("Run total so far: " + signed(r.run), W / 2, 730);
  if (r.age > 1 && Math.floor(r.age / 0.6) % 2 === 0) {
    ctx.fillStyle = "#fff"; ctx.font = "bold 19px sans-serif";
    ctx.fillText(r.passed ? "Tap or press Space for Level " + (r.level + 1) : "Tap or press Space to try again", W / 2, 790);
  }
}

// ---- Small drawing helpers ----
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fit(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  while (text.length && ctx.measureText(text + "…").width > maxW) text = text.slice(0, -1);
  return text + "…";
}
// Draw centred text over several lines so it fits a width.
function wrap(text, x, y, maxW, lineH) {
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = word; y += lineH; }
    else line = test;
  }
  ctx.fillText(line, x, y);
  return y;  // where the last line went, so the next text can sit under it
}

// ---- Main loop ----
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
