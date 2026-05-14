import { SQUADS } from './teams.js?v=4';

class SeededRandom {
  constructor(seed = Date.now()) {
    this.seed = seed >>> 0;
  }
  next() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 0xFFFFFFFF;
  }
  range(min, max) { return min + this.next() * (max - min); }
  int(min, max)   { return Math.floor(this.range(min, max + 1)); }
  pick(arr)       { return arr[this.int(0, arr.length - 1)]; }
}

function pickPlayer(teamCode, roles, rng) {
  const squad = SQUADS?.[teamCode];
  if (!squad) return null;
  if (roles.includes('GK')) return squad['GK']?.[0] ?? null;
  const pool = roles.flatMap(r => squad[r] ?? []);
  return pool.length ? rng.pick(pool) : null;
}

function calcAttackStrength(team, state, isHome) {
  const base = team.attack / 100;
  const homeBoost = isHome ? 1.08 : 1.0;
  const redPenalty = (isHome ? state.homeReds : state.awayReds) * 0.08;
  return Math.max(0.1, base * homeBoost - redPenalty);
}

function calcDefenseStrength(team) {
  return Math.max(0.1, team.defense / 100);
}

function calcXG(attackStr, defStr, distance, angleDeg) {
  const distFactor = Math.exp(-distance / 20);
  const angleFactor = (angleDeg / 90) * 0.7 + 0.3;
  const ratio = attackStr / defStr;
  return Math.max(0.02, Math.min(0.85, distFactor * angleFactor * (0.4 + ratio * 0.4)));
}

function generateMinuteEvents(home, away, state, minute, rng) {
  const events = [];
  const homeAtk = calcAttackStrength(home, state, true);
  const awayAtk = calcAttackStrength(away, state, false);
  const homeDef = calcDefenseStrength(home);
  const awayDef = calcDefenseStrength(away);
  const shotBase = 0.18;

  if (rng.next() < homeAtk * shotBase) {
    const sx = rng.range(30, 52.5);
    const sy = rng.range(-15, 15);
    const dist = Math.hypot(52.5 - sx, sy);
    const angle = Math.atan2(3.66, Math.max(1, dist)) * 180 / Math.PI;
    const xg = calcXG(homeAtk, awayDef, dist, angle);
    const scorer = pickPlayer(home.code, ['FWD','MID'], rng);
    const awayGK = pickPlayer(away.code, ['GK'], rng);
    if (rng.next() < xg) {
      const desc = scorer ? rng.pick([
        `${scorer} fires it home! The net is bulging!`,
        `${scorer} with a clinical finish — ${awayGK ?? 'the keeper'} had no chance!`,
        `GOOOAL! ${scorer} makes no mistake from close range!`,
        `${scorer} buries it! ${home.name} take the lead!`,
        `What a strike from ${scorer}! World Cup magic!`,
      ]) : "GOOOAL! What a finish!";
      events.push({ minute, type:"GOAL", team:home.name, teamCode:home.code,
                    playerName:scorer, saveGK:awayGK, description:desc, xg, x:sx, y:sy });
    } else {
      const onTarget = rng.next() < 0.35;
      if (onTarget) {
        const desc = awayGK ? rng.pick([
          `${awayGK} with a stunning save — denies ${scorer ?? 'the striker'}!`,
          `${awayGK} tips it over! Brilliant stop!`,
          `${awayGK} spreads himself well — ${scorer ?? 'the attacker'} can't believe it!`,
          `Incredible from ${awayGK}! He keeps ${away.name} in it!`,
        ]) : "The keeper pulls off a stunning save!";
        events.push({ minute, type:"SAVE", team:away.name, teamCode:away.code,
                      playerName:awayGK, attackerName:scorer, description:desc, xg, x:sx, y:sy });
      } else {
        const desc = scorer ? rng.pick([
          `${scorer} blazes it over the bar! Head in hands.`,
          `${scorer} can't believe it — wide from close range!`,
          `Off the post! ${scorer} is so unlucky!`,
          `${scorer} fires straight at the wall — chance wasted!`,
        ]) : "Over the bar! A real chance wasted.";
        events.push({ minute, type:"MISS", team:home.name, teamCode:home.code,
                      playerName:scorer, description:desc, xg, x:sx, y:sy });
      }
    }
  }

  if (rng.next() < awayAtk * shotBase) {
    const sx = rng.range(-52.5, -30);
    const sy = rng.range(-15, 15);
    const dist = Math.hypot(-52.5 - sx, sy);
    const angle = Math.atan2(3.66, Math.max(1, dist)) * 180 / Math.PI;
    const xg = calcXG(awayAtk, homeDef, dist, angle);
    const scorer = pickPlayer(away.code, ['FWD','MID'], rng);
    const homeGK = pickPlayer(home.code, ['GK'], rng);
    if (rng.next() < xg) {
      const desc = scorer ? rng.pick([
        `${scorer} fires it home! The net is bulging!`,
        `${scorer} with a clinical finish — ${homeGK ?? 'the keeper'} had no chance!`,
        `GOOOAL! ${scorer} makes no mistake from close range!`,
        `${scorer} buries it! ${away.name} take the lead!`,
        `What a strike from ${scorer}! World Cup magic!`,
      ]) : "GOOOAL! What a finish!";
      events.push({ minute, type:"GOAL", team:away.name, teamCode:away.code,
                    playerName:scorer, saveGK:homeGK, description:desc, xg, x:sx, y:sy });
    } else {
      const onTarget = rng.next() < 0.35;
      if (onTarget) {
        const desc = homeGK ? rng.pick([
          `${homeGK} with a stunning save — denies ${scorer ?? 'the striker'}!`,
          `${homeGK} tips it over! Brilliant stop!`,
          `${homeGK} spreads himself well — ${scorer ?? 'the attacker'} can't believe it!`,
          `Incredible from ${homeGK}! He keeps ${home.name} in it!`,
        ]) : "The keeper pulls off a stunning save!";
        events.push({ minute, type:"SAVE", team:home.name, teamCode:home.code,
                      playerName:homeGK, attackerName:scorer, description:desc, xg, x:sx, y:sy });
      } else {
        const desc = scorer ? rng.pick([
          `${scorer} blazes it over the bar! Head in hands.`,
          `${scorer} can't believe it — wide from close range!`,
          `Off the post! ${scorer} is so unlucky!`,
          `${scorer} fires straight at the wall — chance wasted!`,
        ]) : "Over the bar! A real chance wasted.";
        events.push({ minute, type:"MISS", team:away.name, teamCode:away.code,
                      playerName:scorer, description:desc, xg, x:sx, y:sy });
      }
    }
  }

  if (rng.next() < 0.015) {
    const isHome = rng.next() < 0.5;
    const t = isHome ? home : away;
    const player = pickPlayer(t.code, ['DEF','MID','FWD'], rng);
    const desc = player ? rng.pick([
      `${player} (${t.name}) is booked — late challenge.`,
      `Yellow card for ${player}! ${t.name} living dangerously.`,
      `${player} goes into the book for a cynical foul.`,
    ]) : "Booked! Yellow card shown.";
    events.push({ minute, type:"YELLOW", team:t.name, teamCode:t.code,
                  playerName:player, description:desc });
  }

  if (rng.next() < 0.0015) {
    const isHome = rng.next() < 0.5;
    const t = isHome ? home : away;
    const player = pickPlayer(t.code, ['DEF','MID','FWD'], rng);
    const desc = player ? rng.pick([
      `${player} (${t.name}) sees red! Down to ten men!`,
      `${player} is sent off — ${t.name} are in trouble!`,
      `Straight red for ${player}! Shocking challenge.`,
    ]) : "Straight red card! Down to ten men!";
    events.push({ minute, type:"RED", team:t.name, teamCode:t.code,
                  playerName:player, description:desc });
  }

  if (rng.next() < 0.12) {
    const isHome = rng.next() < 0.5;
    const t = isHome ? home : away;
    events.push({ minute, type:"CORNER", team:t.name, teamCode:t.code,
                  description:"Corner kick awarded.", x:isHome?52.5:-52.5, y:rng.next()<0.5?34:-34 });
  }

  return events;
}

function simulatePenalties(home, away, rng) {
  let homeP = 0, awayP = 0;
  const homeSkill = home.overall / 100;
  const awaySkill = away.overall / 100;
  for (let i = 0; i < 5; i++) {
    if (rng.next() < 0.72 + homeSkill * 0.05) homeP++;
    if (rng.next() < 0.72 + awaySkill * 0.05) awayP++;
  }
  let extra = 0;
  while (homeP === awayP && extra < 20) {
    if (rng.next() < 0.72) homeP++;
    if (rng.next() < 0.72) awayP++;
    extra++;
  }
  return { homeP, awayP };
}

export function simulateMatch(home, away, knockout = false, seed = null) {
  const rng = new SeededRandom(seed ?? Date.now());
  const state = {
    minute: 0,
    homeGoals: 0, awayGoals: 0,
    homeShots: 0, awayShots: 0,
    homeShotsOnTarget: 0, awayShotsOnTarget: 0,
    homeYellows: 0, awayYellows: 0,
    homeReds: 0, awayReds: 0,
    homeXG: 0, awayXG: 0,
    homePossession: Math.round(Math.max(30, Math.min(70,
      45 + (home.midfield - away.midfield) / 5))),
    extraTime: false,
    penalties: false,
    homePenalties: 0, awayPenalties: 0,
    events: [],
  };
  state.awayPossession = 100 - state.homePossession;

  for (let min = 1; min <= 90; min++) {
    const evts = generateMinuteEvents(home, away, state, min, rng);
    for (const e of evts) {
      state.events.push(e);
      if (e.type === "GOAL") {
        if (e.team === home.name) { state.homeGoals++; state.homeXG += e.xg||0; }
        else { state.awayGoals++; state.awayXG += e.xg||0; }
      } else if (e.type === "SAVE" || e.type === "MISS") {
        if (e.team === home.name) { state.homeShots++; if(e.type==="SAVE") state.homeShotsOnTarget++; }
        else { state.awayShots++; if(e.type==="SAVE") state.awayShotsOnTarget++; }
      } else if (e.type === "YELLOW") {
        if (e.team === home.name) state.homeYellows++;
        else state.awayYellows++;
      } else if (e.type === "RED") {
        if (e.team === home.name) state.homeReds++;
        else state.awayReds++;
      }
    }
  }

  if (knockout && state.homeGoals === state.awayGoals) {
    state.extraTime = true;
    for (let min = 91; min <= 120; min++) {
      const evts = generateMinuteEvents(home, away, state, min, rng);
      for (const e of evts) {
        state.events.push(e);
        if (e.type === "GOAL") {
          if (e.team === home.name) state.homeGoals++;
          else state.awayGoals++;
        }
      }
    }
    if (state.homeGoals === state.awayGoals) {
      state.penalties = true;
      const { homeP, awayP } = simulatePenalties(home, away, rng);
      state.homePenalties = homeP;
      state.awayPenalties = awayP;
      state.events.push({
        minute: 120, type:"PENALTY_RESULT",
        team: homeP > awayP ? home.name : away.name,
        teamCode: homeP > awayP ? home.code : away.code,
        description: `${home.name} ${homeP} – ${awayP} ${away.name} (Penalties)`,
      });
    }
  }

  return {
    homeTeam: home, awayTeam: away,
    homeGoals: state.homeGoals, awayGoals: state.awayGoals,
    state,
  };
}

export function getMatchWinner(result) {
  if (result.state.penalties) {
    return result.state.homePenalties > result.state.awayPenalties
      ? result.homeTeam : result.awayTeam;
  }
  if (result.homeGoals > result.awayGoals) return result.homeTeam;
  if (result.awayGoals > result.homeGoals) return result.awayTeam;
  return null;
}
