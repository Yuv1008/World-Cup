import { getTeamsByGroup } from './teams.js?v=4';
import { simulateMatch, getMatchWinner } from './matchSimulation.js?v=4';

export class Tournament {
  constructor() {
    this.groups = getTeamsByGroup();
    this.groupResults = {};
    this.knockoutResults = {};
    this.standings = {};
    this.bracket = {
      r32: [], r16: [], qf: [], sf: [], final: [],
      thirdPlace: null, winner: null,
    };
    this.phase = "group";
    Object.keys(this.groups).forEach(g => {
      this.groupResults[g] = [];
      this.knockoutResults[g] = [];
    });
    ['r32','r16','qf','sf','final','3rd'].forEach(r => this.knockoutResults[r] = []);
  }

  simulateGroups(onMatch) {
    this.phase = "group";
    for (const g of Object.keys(this.groups)) {
      const teams = this.groups[g];
      for (let i = 0; i < teams.length; i++) {
        for (let j = i + 1; j < teams.length; j++) {
          const result = simulateMatch(teams[i], teams[j], false);
          this.groupResults[g].push(result);
          updateGroupTeam(teams[i], result, true);
          updateGroupTeam(teams[j], result, false);
          onMatch && onMatch(result, `Group ${g}`);
        }
      }
      this.standings[g] = sortGroup(teams);
    }
    this.phase = "r32";
  }

  buildR32Bracket() {
    const qualifiers = [];
    for (const g of Object.keys(this.groups)) {
      const sorted = this.standings[g];
      qualifiers.push(sorted[0], sorted[1]);
    }
    const thirdPlaceTeams = Object.keys(this.groups).map(g => this.standings[g][2]).filter(Boolean);
    thirdPlaceTeams.sort((a,b) => compareTeams(b, a));
    const best8 = thirdPlaceTeams.slice(0, 8);
    qualifiers.push(...best8);

    this.bracket.r32 = [];
    for (let i = 0; i < qualifiers.length; i += 2) {
      if (qualifiers[i+1]) {
        this.bracket.r32.push([qualifiers[i], qualifiers[i+1]]);
      }
    }
    return this.bracket.r32;
  }

  simulateKnockoutRound(roundKey, onMatch) {
    const pairs = this.bracket[roundKey];
    const nextKey = { r32:"r16", r16:"qf", qf:"sf", sf:"final" }[roundKey];
    const results = [];

    for (const [t1, t2] of pairs) {
      const result = simulateMatch(t1, t2, true);
      results.push(result);
      this.knockoutResults[roundKey].push(result);
      const winner = getMatchWinner(result);
      if (winner && nextKey) {
        if (!this.bracket[nextKey]) this.bracket[nextKey] = [];
        const lastPair = this.bracket[nextKey][this.bracket[nextKey].length - 1];
        if (!lastPair || lastPair.length === 2) {
          this.bracket[nextKey].push([winner]);
        } else {
          lastPair.push(winner);
        }
      }
      if (roundKey === "sf") {
        const loser = getMatchWinner(result) === t1 ? t2 : t1;
        this.bracket.thirdPlacePair = this.bracket.thirdPlacePair || [];
        this.bracket.thirdPlacePair.push(loser);
      }
      onMatch && onMatch(result, roundKey.toUpperCase());
    }

    if (roundKey === "sf" && this.bracket.thirdPlacePair?.length === 2) {
      const [a, b] = this.bracket.thirdPlacePair;
      const thirdResult = simulateMatch(a, b, true);
      this.bracket.thirdPlace = getMatchWinner(thirdResult);
      this.knockoutResults['3rd'].push(thirdResult);
      onMatch && onMatch(thirdResult, "3rd Place");
    }

    if (roundKey === "final" && pairs[0]) {
      const finalResult = results[0];
      this.bracket.winner = getMatchWinner(finalResult);
    }

    this.phase = nextKey || "complete";
    return results;
  }

  simulateFull(onMatch) {
    this.simulateGroups(onMatch);
    this.buildR32Bracket();
    this.simulateKnockoutRound("r32", onMatch);
    this.simulateKnockoutRound("r16", onMatch);
    this.simulateKnockoutRound("qf", onMatch);
    this.simulateKnockoutRound("sf", onMatch);
    this.simulateKnockoutRound("final", onMatch);
    this.phase = "complete";
    return this.bracket.winner;
  }

  _simulatePair(roundKey, pair) {
    const [t1, t2] = pair;
    const result = simulateMatch(t1, t2, true);
    this.knockoutResults[roundKey].push(result);
    this._pushWinner(roundKey, getMatchWinner(result));
    this._pushLoser(roundKey, t1, t2, result);
    return result;
  }

  _injectResult(roundKey, homeTeam, awayTeam, result) {
    this.knockoutResults[roundKey].push(result);
    this._pushWinner(roundKey, getMatchWinner(result));
    this._pushLoser(roundKey, homeTeam, awayTeam, result);
  }

  _finaliseRound(roundKey) {
    const nextKey = { r32:'r16', r16:'qf', qf:'sf', sf:'final' }[roundKey];
    this.phase = nextKey || 'complete';
    if (roundKey === 'final') {
      const results = this.knockoutResults['final'];
      if (results.length) this.bracket.winner = getMatchWinner(results[results.length - 1]);
    }
  }

  _pushWinner(roundKey, winner) {
    if (!winner) return;
    const nextKey = { r32:'r16', r16:'qf', qf:'sf', sf:'final' }[roundKey];
    if (!nextKey) return;
    if (!this.bracket[nextKey]) this.bracket[nextKey] = [];
    const last = this.bracket[nextKey][this.bracket[nextKey].length - 1];
    if (!last || last.length === 2) this.bracket[nextKey].push([winner]);
    else last.push(winner);
  }

  _pushLoser(roundKey, t1, t2, result) {
    if (roundKey !== 'sf') return;
    const loser = getMatchWinner(result) === t1 ? t2 : t1;
    this.bracket.thirdPlacePair = this.bracket.thirdPlacePair || [];
    this.bracket.thirdPlacePair.push(loser);
  }

  getGroupStandings() { return this.standings; }
  getWinner()         { return this.bracket.winner; }
}

function updateGroupTeam(team, result, isHome) {
  const gf = isHome ? result.homeGoals : result.awayGoals;
  const ga = isHome ? result.awayGoals : result.homeGoals;
  team.goalsFor += gf;
  team.goalsAgainst += ga;
  if (gf > ga)      { team.wins++;   team.points += 3; }
  else if (gf < ga) { team.losses++; }
  else              { team.draws++;  team.points += 1; }
}

function compareTeams(a, b) {
  if (a.points !== b.points) return a.points - b.points;
  const gdA = a.goalsFor - a.goalsAgainst;
  const gdB = b.goalsFor - b.goalsAgainst;
  if (gdA !== gdB) return gdA - gdB;
  return a.goalsFor - b.goalsFor;
}

function sortGroup(teams) {
  return [...teams].sort((a,b) => compareTeams(b,a));
}
