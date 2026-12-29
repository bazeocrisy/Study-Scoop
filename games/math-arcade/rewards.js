// Rewards: stars earned by correct answers, things to unlock with them, and trophies for milestones.
// Pure data and rules; the screens are in app.js.

export const SHOP = [
  // Home Run Derby
  { id: 'stadium-sandlot', game: 'derby', slot: 'stadium', name: 'Sunny Sandlot', cost: 0, colors: ['#7fd4ff', '#4fb96a', '#c98a4b'] },
  { id: 'stadium-city', game: 'derby', slot: 'stadium', name: 'City Park', cost: 150, colors: ['#ffb36b', '#3fa35c', '#b97a45'] },
  { id: 'stadium-night', game: 'derby', slot: 'stadium', name: 'Friday Night Lights', cost: 400, colors: ['#1b2a5c', '#2f8f57', '#a96c3d'] },
  { id: 'stadium-dome', game: 'derby', slot: 'stadium', name: 'Champions Dome', cost: 900, colors: ['#5b3fa8', '#35a06b', '#c08a52'] },
  { id: 'bat-wood', game: 'derby', slot: 'bat', name: 'Classic Wood', cost: 0, colors: ['#d9a25e'] },
  { id: 'bat-bolt', game: 'derby', slot: 'bat', name: 'Blue Bolt', cost: 120, colors: ['#2f8cff'] },
  { id: 'bat-flame', game: 'derby', slot: 'bat', name: 'Flame Thrower', cost: 300, colors: ['#ff5a36'] },
  { id: 'bat-gold', game: 'derby', slot: 'bat', name: 'Golden Slugger', cost: 700, colors: ['#ffd23f'] },
  { id: 'jersey-blue', game: 'derby', slot: 'jersey', name: 'Blue Jays', cost: 0, colors: ['#2563eb', '#ffffff'] },
  { id: 'jersey-red', game: 'derby', slot: 'jersey', name: 'Red Rockets', cost: 100, colors: ['#e11d48', '#ffffff'] },
  { id: 'jersey-green', game: 'derby', slot: 'jersey', name: 'Green Machine', cost: 100, colors: ['#16a34a', '#fde047'] },
  { id: 'jersey-gold', game: 'derby', slot: 'jersey', name: 'All-Star Gold', cost: 500, colors: ['#f59e0b', '#1e293b'] },
  // Math Galaxy
  { id: 'ship-comet', game: 'galaxy', slot: 'ship', name: 'Comet', cost: 0, colors: ['#38bdf8', '#e2e8f0'] },
  { id: 'ship-falcon', game: 'galaxy', slot: 'ship', name: 'Star Falcon', cost: 150, colors: ['#f97316', '#fde68a'] },
  { id: 'ship-viper', game: 'galaxy', slot: 'ship', name: 'Neon Viper', cost: 400, colors: ['#22c55e', '#bbf7d0'] },
  { id: 'ship-titan', game: 'galaxy', slot: 'ship', name: 'Royal Titan', cost: 900, colors: ['#a855f7', '#fde047'] },
  { id: 'blaster-spark', game: 'galaxy', slot: 'blaster', name: 'Spark Blaster', cost: 0, colors: ['#7dd3fc'] },
  { id: 'blaster-plasma', game: 'galaxy', slot: 'blaster', name: 'Plasma Beam', cost: 200, colors: ['#f472b6'] },
  { id: 'blaster-sun', game: 'galaxy', slot: 'blaster', name: 'Sun Cannon', cost: 500, colors: ['#fde047'] },
  // Math Racers
  { id: 'car-zip', game: 'racers', slot: 'car', name: 'Zip', cost: 0, shape: 'hatch' },
  { id: 'car-bolt', game: 'racers', slot: 'car', name: 'Thunderbolt', cost: 150, shape: 'sport' },
  { id: 'car-rumble', game: 'racers', slot: 'car', name: 'Rumble Truck', cost: 400, shape: 'truck' },
  { id: 'car-rocket', game: 'racers', slot: 'car', name: 'Rocket Racer', cost: 900, shape: 'formula' },
  { id: 'paint-red', game: 'racers', slot: 'paint', name: 'Racing Red', cost: 0, colors: ['#ef4444'] },
  { id: 'paint-blue', game: 'racers', slot: 'paint', name: 'Electric Blue', cost: 80, colors: ['#3b82f6'] },
  { id: 'paint-lime', game: 'racers', slot: 'paint', name: 'Lime Zoom', cost: 80, colors: ['#84cc16'] },
  { id: 'paint-gold', game: 'racers', slot: 'paint', name: 'Champion Gold', cost: 500, colors: ['#fbbf24'] },
  { id: 'track-meadow', game: 'racers', slot: 'track', name: 'Meadow Loop', cost: 0, colors: ['#8fd3ff', '#5cc46b', '#59606e'] },
  { id: 'track-desert', game: 'racers', slot: 'track', name: 'Desert Dash', cost: 200, colors: ['#ffc680', '#e7b56a', '#6b5a4c'] },
  { id: 'track-city', game: 'racers', slot: 'track', name: 'Midnight City', cost: 450, colors: ['#1f2452', '#2b3566', '#3a3f58'] },
  { id: 'track-rainbow', game: 'racers', slot: 'track', name: 'Rainbow Speedway', cost: 900, colors: ['#3b1d6e', '#6d28d9', '#312e81'] },
  // Basketball Shootout (courts: floor, painted lane, wall; basketballs: color and seams, or three panels and seams)
  { id: 'court-gym', game: 'hoops', slot: 'court', name: 'School Gym', cost: 0, colors: ['#e3b27a', '#2563eb', '#334155'] },
  { id: 'court-park', game: 'hoops', slot: 'court', name: 'City Park', cost: 200, colors: ['#5b6474', '#16a34a', '#7dd3fc'] },
  { id: 'court-arena', game: 'hoops', slot: 'court', name: 'Big Arena', cost: 450, colors: ['#d9a066', '#7c3aed', '#1e1b4b'] },
  { id: 'court-championship', game: 'hoops', slot: 'court', name: 'Championship Night', cost: 900, colors: ['#c78f55', '#b91c1c', '#0b1026'] },
  { id: 'uniform-home', game: 'hoops', slot: 'uniform', name: 'Home White', cost: 0, colors: ['#f8fafc', '#1d4ed8'] },
  { id: 'uniform-royal', game: 'hoops', slot: 'uniform', name: 'Royal Blue', cost: 120, colors: ['#1d4ed8', '#fde047'] },
  { id: 'uniform-crimson', game: 'hoops', slot: 'uniform', name: 'Crimson Crew', cost: 250, colors: ['#b91c1c', '#ffffff'] },
  { id: 'uniform-gold', game: 'hoops', slot: 'uniform', name: 'All-Star Gold', cost: 600, colors: ['#f59e0b', '#111827'] },
  { id: 'ball-classic', game: 'hoops', slot: 'ball', name: 'Classic Orange', cost: 0, colors: ['#ea580c', '#1c1917'] },
  { id: 'ball-flag', game: 'hoops', slot: 'ball', name: 'Red, White and Blue', cost: 100, colors: ['#dc2626', '#f8fafc', '#2563eb', '#0f172a'] },
  { id: 'ball-glow', game: 'hoops', slot: 'ball', name: 'Glow Ball', cost: 300, colors: ['#22d3ee', '#0e7490'] },
  { id: 'ball-gold', game: 'hoops', slot: 'ball', name: 'Golden Ball', cost: 700, colors: ['#fbbf24', '#92400e'] },
];
export const SLOT_NAMES = { stadium: 'Stadiums', bat: 'Bats', jersey: 'Jerseys', ship: 'Ships', blaster: 'Blasters', car: 'Cars', paint: 'Paint', track: 'Tracks', court: 'Courts', uniform: 'Jerseys', ball: 'Basketballs' };
export const GAME_NAMES = { derby: 'Home Run Derby', galaxy: 'Math Galaxy', racers: 'Math Racers', hoops: 'Basketball Shootout' };
export const item = (id) => SHOP.find((i) => i.id === id);
// The game picture that shows a shop item (blasters and paint have none: they are drawn). The shop itself shows a small
// copy, art/thumb-<picture>.webp, made by scripts/make-arcade-thumbs.py.
export const SHOP_ART = { stadium: 'derby-stadium-', bat: 'derby-bat-', jersey: 'derby-batter-', ship: 'galaxy-ship-', car: 'racers-car-', track: 'racers-bg-', court: 'hoops-court-', ball: 'hoops-ball-' };
export const shopArtId = (it) => (it && Object.hasOwn(SHOP_ART, it.slot) ? SHOP_ART[it.slot] + it.id.slice(it.slot.length + 1) : '');

// Trophies match the work. `correct` counts answers given on your own (an answer copied from the coach earns stars for
// trying, not a trophy). The day trophies count different days with a finished daily challenge (`challengeDays`), so
// several challenges in one day count once. `challenges` still counts every finished challenge.
export const TROPHIES = [
  { id: 'first-hit', name: 'First Hit', how: 'Answer your first fact on your own.', test: (c) => c.correct >= 1 },
  { id: 'streak-5', name: 'On Fire', how: 'Get 5 right in a row.', test: (c) => c.bestStreak >= 5 },
  { id: 'streak-10', name: 'Unstoppable', how: 'Get 10 right in a row.', test: (c) => c.bestStreak >= 10 },
  { id: 'streak-20', name: 'Legend Streak', how: 'Get 20 right in a row.', test: (c) => c.bestStreak >= 20 },
  { id: 'hundred', name: 'Century Club', how: 'Answer 100 facts on your own.', test: (c) => c.correct >= 100 },
  { id: 'five-hundred', name: 'Fact Machine', how: 'Answer 500 facts on your own.', test: (c) => c.correct >= 500 },
  { id: 'slugger', name: 'Slugger', how: 'Hit 25 home runs.', test: (c) => c.homeRuns >= 25 },
  { id: 'space-ace', name: 'Space Ace', how: 'Blast 50 asteroids.', test: (c) => c.asteroids >= 50 },
  { id: 'explorer', name: 'Galaxy Explorer', how: 'Reach the fourth space sector.', test: (c) => c.sectors >= 3 },
  { id: 'checkered', name: 'Checkered Flag', how: 'Win a race.', test: (c) => c.wins >= 1 },
  { id: 'champion', name: 'Racing Champion', how: 'Win 10 races.', test: (c) => c.wins >= 10 },
  // Basketball Shootout: `baskets` counts baskets made on your own (a recovery shot is not one); `hoopsStreak` is the
  // longest run of them in a row (the personal record the scoreboard shows as BEST).
  { id: 'nothing-but-net', name: 'Nothing but Net', how: 'Make 25 baskets on your own.', test: (c) => (c.baskets || 0) >= 25 },
  { id: 'hot-hand', name: 'Hot Hand', how: 'Make 8 baskets in a row.', test: (c) => (c.hoopsStreak || 0) >= 8 },
  { id: 'daily-1', name: 'Challenge Accepted', how: 'Finish a daily challenge.', test: (c) => c.challenges >= 1 },
  { id: 'daily-5', name: 'Five-Day Star', how: 'Finish a daily challenge on 5 different days.', test: (c) => (c.challengeDays || 0) >= 5 },
  { id: 'daily-10', name: 'Winter Break Hero', how: 'Finish a daily challenge on 10 different days.', test: (c) => (c.challengeDays || 0) >= 10 },
  { id: 'master-12', name: 'Dozen Master', how: 'Master 12 facts.', test: (c, m) => m >= 12 },
  { id: 'master-72', name: 'Halfway Hero', how: 'Master 72 facts.', test: (c, m) => m >= 72 },
  { id: 'master-144', name: 'Multiplication Master', how: 'Master all 144 facts.', test: (c, m) => m >= 144 },
];

/**
 * Stars for one correct answer: more for an independent answer, a growing streak bonus, a little for a helped answer.
 *
 * Repeats. In a free-play round a fact that was already answered alone earlier in the same round is a repeat (app.js
 * marks it; it happens when an address names one fact many times, e.g. ?facts=7x8,7x8,7x8). The answer is still saved
 * in the fact's learning record, but as a reward it counts like a helped answer: 2 stars, no streak bonus, and it does
 * not add to the streak, to the round goal "on your own", or to the trophies that count answers and streaks. So stars
 * and streak trophies are earned by answering different facts, never by typing one answer ten times.
 */
export function starsFor({ kind, streak, repeat = false }) {
  if (kind === 'assisted') return 2;
  if (kind !== 'independent') return 0;
  if (repeat) return 2;
  return 10 + Math.min(10, Math.floor(streak / 3) * 2);
}
/** Streak bonus tier (0 none, 1 at 3 in a row, 2 at 5, 3 at 10): the games show bigger effects as it grows. */
export const tier = (streak) => (streak >= 10 ? 3 : streak >= 5 ? 2 : streak >= 3 ? 1 : 0);

/** Award any trophies now earned. Returns the new ones. */
export function checkTrophies(profile, masteredCount, when) {
  const fresh = [];
  for (const t of TROPHIES) if (!profile.trophies[t.id] && t.test(profile.counters, masteredCount)) { profile.trophies[t.id] = when; fresh.push(t); }
  return fresh;
}
export function buy(profile, id) {
  const it = item(id);
  if (!it || profile.owned.includes(id) || profile.stars < it.cost) return false;
  profile.stars -= it.cost; profile.owned.push(id); profile.equipped[it.slot] = id;
  return true;
}
export function equip(profile, id) {
  const it = item(id);
  if (!it || !profile.owned.includes(id)) return false;
  profile.equipped[it.slot] = id; return true;
}

// Round goals: a small target for each round, met only by answering facts (never by speed). `count` reads the round so
// far: solo = answered alone, best = longest run alone, saves = worked out with the coach, answered = questions done.
export const MISSION_STARS = 15;
const MISSIONS = {
  free: [
    { id: 'solo-7', text: 'Answer 7 on your own', goal: 7, count: (r) => r.solo },
    { id: 'streak-4', text: 'Get 4 right in a row', goal: 4, count: (r) => r.best },
    { id: 'finish-10', text: 'Finish all 10 questions', goal: 10, count: (r) => r.answered },
  ],
  daily: [
    { id: 'solo-12', text: 'Answer 12 on your own', goal: 12, count: (r) => r.solo },
    { id: 'streak-6', text: 'Get 6 right in a row', goal: 6, count: (r) => r.best },
    { id: 'steady-15', text: 'Answer 15 questions', goal: 15, count: (r) => r.answered },
  ],
};
export function pickMission(mode, seed = 0) { const list = MISSIONS[mode] || MISSIONS.free; return list[Math.abs(Math.floor(seed)) % list.length]; }
