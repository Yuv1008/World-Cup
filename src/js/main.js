import { StadiumRenderer } from './renderer3d.js?v=4';
import { Tournament } from './tournament.js?v=4';
import { WC2026_TEAMS, TEAM_COLORS, SQUADS } from './teams.js?v=4';
import {
  updateScoreboard, appendCommentary, clearCommentary,
  renderGroupTables, renderBracket, showWinner, hideWinner,
  showLiveMatch, updateLiveScore, appendLiveEvent, hideLiveMatch,
  updateMyTeamBadge, renderMyTeamPanel,
  showOtherMatchScores, hideOtherMatchScores, showManOfMatch,
  setProgress, showToast, initTabs, switchTab, flagEmoji,
} from './ui.js?v=4';

let renderer    = null;
let tournament  = null;
let myTeam      = null;
let myMatches   = [];
let simRunning  = false;
let skipLive    = false;
let matchSquad  = null;
let liveMinute  = 0;

const LIVE_EVENTS = new Set(['GOAL','YELLOW','RED','SAVE','PENALTY_RESULT']);

const EVENT_DELAY = {
  GOAL:             2800,
  YELLOW:           1600,
  RED:              2000,
  SAVE:             1400,
  PENALTY_RESULT:   3000,
};
const DEFAULT_DELAY = 1200;

window.addEventListener('DOMContentLoaded', () => {
  initTabs();
  document.getElementById('btn-new-tournament').addEventListener('click', openTeamPicker);
  document.getElementById('btn-sim-full').addEventListener('click',  simulateFull);
  document.getElementById('btn-sim-step').addEventListener('click',  simulateNextPhase);
  document.getElementById('btn-reset').addEventListener('click',     resetTournament);
  document.getElementById('winner-panel').addEventListener('click',  e => {
    if (e.target === e.currentTarget) hideWinner();
  });
  document.getElementById('btn-skip-live').addEventListener('click', () => { skipLive = true; });
  setProgress(0, 'Press New Tournament to begin');
  buildTeamPickerGrid();

  requestAnimationFrame(() => {
    try {
      renderer = new StadiumRenderer(document.getElementById('stadium-canvas'));
    } catch (e) {
      console.warn('Renderer error:', e.message);
    }
  });
});

function buildTeamPickerGrid() {
  const grid = document.getElementById('team-picker-grid');

  grid.innerHTML = WC2026_TEAMS.map(t => `
    <div class="picker-card" data-code="${t.code}"
         style="--tc:${TEAM_COLORS[t.code]??'#444'}">
      <div class="picker-flag">${flagEmoji(t.code)}</div>
      <div class="picker-name">${t.name}</div>
      <div class="picker-rank">#${t.fifaRanking}</div>
    </div>`).join('');

  grid.querySelectorAll('.picker-card').forEach(card => {
    card.addEventListener('click', () => {
      grid.querySelectorAll('.picker-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      document.getElementById('btn-pick-confirm').disabled = false;
      document.getElementById('btn-pick-confirm').dataset.code = card.dataset.code;
    });
  });

  document.getElementById('team-search').addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    grid.querySelectorAll('.picker-card').forEach(card => {
      card.style.display = card.querySelector('.picker-name')
        .textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  document.getElementById('btn-pick-confirm').addEventListener('click', () => {
    closePicker(document.getElementById('btn-pick-confirm').dataset.code);
  });
  document.getElementById('btn-pick-skip').addEventListener('click', () => closePicker(null));
}

function openTeamPicker() {
  document.getElementById('team-picker').classList.add('open');
}
function closePicker(teamCode) {
  document.getElementById('team-picker').classList.remove('open');
  startTournament(teamCode);
}

function startTournament(teamCode) {
  hideWinner(); clearCommentary(); myMatches = [];
  tournament = new Tournament();

  if (teamCode) {
    for (const teams of Object.values(tournament.groups)) {
      const found = teams.find(t => t.code === teamCode);
      if (found) { myTeam = found; break; }
    }
    updateMyTeamBadge(myTeam, 'Group Stage');
    showToast(`You're managing ${myTeam.name}!`, 'success', 4000);
    switchTab('myteam');
  } else {
    myTeam = null;
    document.getElementById('my-team-badge').style.display = 'none';
    switchTab('commentary');
  }

  updateScoreboard(null, null, 0, 0, 0);
  setProgress(0, 'Tournament ready — 48 teams, 12 groups');
  document.getElementById('btn-sim-full').disabled = false;
  document.getElementById('btn-sim-step').disabled = false;
}

async function simulateFull() {
  if (!tournament || simRunning) return;
  simRunning = true;
  try {
    setProgress(5, 'Simulating…');
    let count = 0;
    const total = 72 + 16 + 8 + 4 + 2 + 1;

    const winner = await new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          const w = tournament.simulateFull((result, phase) => {
            count++;
            setProgress(Math.round(count / total * 100),
              `${phase}: ${result.homeTeam.name} ${result.homeGoals}–${result.awayGoals} ${result.awayTeam.name}`);
            trackMyTeam(result, phase);
            addResultComment(result, phase);
          });
          resolve(w);
        } catch(err) { reject(err); }
      }, 20);
    });

    finaliseUI(winner);
  } catch(e) {
    console.error(e);
    showToast('Simulation error — see console', 'info');
  } finally {
    simRunning = false;
  }
}

async function simulateNextPhase() {
  if (!tournament || simRunning) return;
  simRunning = true;

  try {
    const phase = tournament.phase;
    const labels = { group:'Group Stage', r32:'Round of 32', r16:'Round of 16',
                     qf:'Quarter-Finals', sf:'Semi-Finals', final:'Final' };
    const pcts   = { group:25, r32:40, r16:55, qf:70, sf:85, final:100 };

    if (phase === 'group') {
      setProgress(10, 'Simulating group stage…');
      tournament.simulateGroups((result, label) => {
        trackMyTeam(result, label);
        addResultComment(result, label);
      });
      tournament.buildR32Bracket();
      renderGroupTables(tournament.getGroupStandings(), myTeam?.code);
      updateMyTeamBadge(myTeam, myTeam ? getMyTeamStatus() : '');
      renderMyTeamPanel(myTeam, myMatches, tournament);
      setProgress(25, 'Group stage complete — 32 qualify!');
      showToast('Group stage done!', 'success');
      switchTab(myTeam ? 'myteam' : 'groups');

    } else if (['r32','r16','qf','sf','final'].includes(phase)) {

      if (myTeam && (phase === 'sf' || phase === 'final')) {
        const myPair = findMyTeamMatch(phase);
        if (myPair) {
          await runPressConference(phase, myPair);
        }
      }

      const myRoundMatch = myTeam ? findMyTeamMatch(phase) : null;

      if (myRoundMatch) {
        await simulateRoundWithLive(phase, myRoundMatch);
      } else {
        tournament.simulateKnockoutRound(phase, (result, label) => {
          trackMyTeam(result, label);
          addResultComment(result, label);
          try { animateOn3D(result); } catch(_) {}
        });
      }

      renderGroupTables(tournament.getGroupStandings(), myTeam?.code);
      renderBracket(tournament, myTeam?.code);
      updateMyTeamBadge(myTeam, myTeam ? getMyTeamStatus() : '');
      renderMyTeamPanel(myTeam, myMatches, tournament);
      setProgress(pcts[phase], `${labels[phase]} done!`);
      showToast(`${labels[phase]} complete!`, 'success');
      switchTab(myTeam ? 'myteam' : 'bracket');

      if (phase === 'final') {
        const winner = tournament.getWinner();
        if (winner) finaliseUI(winner);
      }

    } else if (phase === 'complete') {
      showToast('Tournament complete! Press Reset to play again.', 'info');
    }
  } catch(e) {
    console.error(e);
    showToast('Error — see console', 'info');
  } finally {
    simRunning = false;
  }
}

const PRESS_CONF = {
  sf: {
    title: 'Semi-Final Press Conference',
    intro: 'The cameras are rolling. Journalists fill the room.',
    questions: [
      {
        q: 'How does it feel to reach the World Cup Semi-Final?',
        options: [
          { text: '"We worked incredibly hard for this. The whole nation is behind us."', mood:'humble' },
          { text: '"Honestly? We expected nothing less. This squad is ready for anything."', mood:'confident' },
          { text: '"It\'s an amazing feeling, but our focus is already on the next game."', mood:'tactical' },
        ],
      },
      {
        q: 'Your opponent is one of the tournament favourites. How will you approach them?',
        options: [
          { text: '"We\'ll press high from minute one and not let them settle."', mood:'tactical' },
          { text: '"We respect them greatly — but on the pitch, only results matter."', mood:'humble' },
          { text: '"They fear us more than we fear them. We\'ve earned our place here."', mood:'confident' },
        ],
      },
      {
        q: 'What message do you have for the fans watching back home?',
        options: [
          { text: '"We play for every single one of you. This is for the whole country."', mood:'humble' },
          { text: '"Keep the faith. We\'re going to the Final."', mood:'confident' },
          { text: '"Stay tuned — we have a plan and we\'re going to execute it perfectly."', mood:'tactical' },
        ],
      },
    ],
  },
  final: {
    title: 'World Cup Final — Pre-Match Press Conference',
    intro: 'This is the biggest stage in world football. The room is packed.',
    questions: [
      {
        q: 'You\'re in the World Cup Final. Let that sink in. How are you feeling?',
        options: [
          { text: '"I\'m trying not to think about it too much — focus on the job."', mood:'tactical' },
          { text: '"Words can\'t describe it. We\'ve dreamed of this our whole lives."', mood:'humble' },
          { text: '"Excited. Hungry. We didn\'t come here to finish second."', mood:'confident' },
        ],
      },
      {
        q: 'What will winning the World Cup mean for your nation?',
        options: [
          { text: '"Everything. Football means everything to our people."', mood:'humble' },
          { text: '"It would be the greatest moment in our football history."', mood:'confident' },
          { text: '"It\'s bigger than football — it would unite our entire country."', mood:'tactical' },
        ],
      },
      {
        q: 'Final words to your players before kick-off?',
        options: [
          { text: '"Leave everything on the pitch. No regrets."', mood:'confident' },
          { text: '"Play our game. Trust each other. This moment is ours."', mood:'humble' },
          { text: '"Be disciplined, be brave, be patient — and we will win."', mood:'tactical' },
        ],
      },
    ],
  },
};

async function runPressConference(phase, myPair) {
  const conf = PRESS_CONF[phase];
  if (!conf) return;
  const [t1, t2] = myPair;
  const opponent = t1.code === myTeam.code ? t2 : t1;

  return new Promise(resolve => {
    const overlay = document.getElementById('press-conf-overlay');
    const box     = document.getElementById('press-conf-box');

    overlay.classList.add('open');
    let qIndex = 0;
    const answers = [];

    function showQuestion() {
      if (qIndex >= conf.questions.length) {
        box.innerHTML = `
          <div class="pc-header">
            <div class="pc-badge">📰 Press Conference</div>
            <h2>${conf.title}</h2>
          </div>
          <div class="pc-body pc-end">
            <div class="pc-end-icon">🎙</div>
            <p>The press conference is over.</p>
            <p class="pc-next">Next up: <b>${flagEmoji(myTeam.code)} ${myTeam.name}</b> vs <b>${flagEmoji(opponent.code)} ${opponent.name}</b></p>
            <button class="btn btn-primary pc-btn" id="pc-kickoff">⚽ Kick Off!</button>
          </div>`;
        document.getElementById('pc-kickoff').addEventListener('click', () => {
          overlay.classList.remove('open');
          resolve();
        });
        return;
      }

      const q = conf.questions[qIndex];
      box.innerHTML = `
        <div class="pc-header">
          <div class="pc-badge">📰 Press Conference — ${phase === 'sf' ? 'Semi-Final' : 'World Cup Final'}</div>
          <div class="pc-progress">${qIndex + 1} / ${conf.questions.length}</div>
        </div>
        <div class="pc-body">
          ${qIndex === 0 ? `<p class="pc-intro">${conf.intro}</p>` : ''}
          <p class="pc-question">"${q.q}"</p>
          <div class="pc-options">
            ${q.options.map((opt, i) => `
              <button class="pc-option" data-i="${i}" data-mood="${opt.mood}">
                ${opt.text}
              </button>`).join('')}
          </div>
          <button class="pc-skip-btn" id="pc-skip-all">Skip press conference</button>
        </div>`;

      box.querySelectorAll('.pc-option').forEach(btn => {
        btn.addEventListener('click', () => {
          answers.push({ q: q.q, answer: btn.textContent.trim(), mood: btn.dataset.mood });
          btn.classList.add('selected');
          setTimeout(() => { qIndex++; showQuestion(); }, 600);
        });
      });

      document.getElementById('pc-skip-all').addEventListener('click', () => {
        overlay.classList.remove('open');
        resolve();
      });
    }

    showQuestion();
  });
}

function buildMatchSquad(team) {
  const s = SQUADS?.[team.code];
  if (!s) return null;
  return {
    GK:  s.GK[0],
    DEF: [...s.DEF.slice(0, 4)],
    MID: [...s.MID.slice(0, 3)],
    FWD: [...s.FWD.slice(0, 3)],
    bench: [
      { name: s.GK[1],  pos: 'GK'  },
      { name: s.DEF[4], pos: 'DEF' },
      { name: s.MID[3], pos: 'MID' },
      { name: s.MID[4], pos: 'MID' },
      { name: s.FWD[3], pos: 'FWD' },
    ].filter(p => p.name),
    subsUsed: 0,
  };
}

function posColor(pos) {
  return { GK:'#f59e0b', DEF:'#3b82f6', MID:'#10b981', FWD:'#ef4444' }[pos] ?? '#888';
}

async function showLineupScreen(team, opponent, phase) {
  matchSquad = buildMatchSquad(team);
  if (!matchSquad) return;

  return new Promise(resolve => {
    const overlay = document.getElementById('lineup-overlay');
    overlay.style.display = 'flex';
    let pendingSwap = null;

    function render() {
      const sq = matchSquad;
      const tc = TEAM_COLORS[team.code] ?? '#3366cc';
      document.getElementById('lineup-box').innerHTML = `
        <div class="lu-header" style="border-color:${tc}">
          <div class="lu-phase">${phase}</div>
          <div class="lu-matchup">
            <span>${flagEmoji(team.code)} ${team.name}</span>
            <span class="lu-vs">vs</span>
            <span>${flagEmoji(opponent.code)} ${opponent.name}</span>
          </div>
          <div class="lu-formation-tag">4–3–3</div>
        </div>
        <div class="lu-main">
          <div class="lu-pitch">
            <div class="lu-row">${sq.FWD.map((p,i)=>playerChip(p,'FWD',i,pendingSwap)).join('')}</div>
            <div class="lu-row">${sq.MID.map((p,i)=>playerChip(p,'MID',i,pendingSwap)).join('')}</div>
            <div class="lu-row">${sq.DEF.map((p,i)=>playerChip(p,'DEF',i,pendingSwap)).join('')}</div>
            <div class="lu-row lu-gk-row">${playerChip(sq.GK,'GK',0,pendingSwap)}</div>
          </div>
          <div class="lu-bench">
            <div class="lu-bench-title">SUBSTITUTES</div>
            ${sq.bench.map((p,i)=>`
              <div class="lu-bench-card${pendingSwap?.bi===i?' lu-bench-active':''}">
                <span class="lu-bc-pos" style="background:${posColor(p.pos)}">${p.pos}</span>
                <span class="lu-bc-name">${p.name}</span>
                <button class="lu-bc-btn" data-bi="${i}">${pendingSwap?.bi===i?'✕ Cancel':'⇄ Swap'}</button>
              </div>`).join('')}
            <div class="lu-bench-hint">${pendingSwap?`Now tap a ${pendingSwap.pos} above to replace`:'Tap Swap then tap a starter to change before kick-off'}</div>
          </div>
        </div>
        <button id="btn-lu-kickoff" class="btn btn-primary lu-kickoff">⚽ Kick Off!</button>`;

      overlay.querySelectorAll('.lu-bc-btn').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const bi = +btn.dataset.bi;
          pendingSwap = pendingSwap?.bi === bi ? null : { bi, pos: sq.bench[bi].pos };
          render();
        });
      });

      overlay.querySelectorAll('.lu-player.lu-swap-target').forEach(chip => {
        chip.addEventListener('click', () => {
          if (!pendingSwap) return;
          const pos = chip.dataset.pos, idx = +chip.dataset.idx;
          if (pos !== pendingSwap.pos) return;
          const incoming = sq.bench[pendingSwap.bi].name;
          let outgoing;
          if (pos==='GK')       { outgoing=sq.GK;      sq.GK=incoming; }
          else if (pos==='DEF') { outgoing=sq.DEF[idx]; sq.DEF[idx]=incoming; }
          else if (pos==='MID') { outgoing=sq.MID[idx]; sq.MID[idx]=incoming; }
          else                  { outgoing=sq.FWD[idx]; sq.FWD[idx]=incoming; }
          sq.bench[pendingSwap.bi] = { name: outgoing, pos };
          pendingSwap = null;
          render();
        });
      });

      document.getElementById('btn-lu-kickoff').addEventListener('click', () => {
        overlay.style.display = 'none';
        resolve();
      });
    }

    render();
  });
}

function playerChip(name, pos, idx, pendingSwap) {
  const isTarget = pendingSwap?.pos === pos;
  return `<div class="lu-player${isTarget?' lu-swap-target':''}" data-pos="${pos}" data-idx="${idx}" style="--pc:${posColor(pos)}">
    <span class="lu-p-pos">${pos}</span>
    <span class="lu-p-name">${name}</span>
  </div>`;
}

function openSubPicker() {
  if (!matchSquad || matchSquad.subsUsed >= 5) return;
  const panel = document.getElementById('sub-picker-panel');
  if (panel.style.display === 'block') { panel.style.display = 'none'; return; }

  const bench = matchSquad.bench.filter((_, i) => !matchSquad.bench[i]._used);
  if (!bench.length) { panel.style.display = 'none'; return; }

  panel.innerHTML = `
    <div class="sp-title">Select player coming ON:</div>
    <div class="sp-list">
      ${matchSquad.bench.map((p, i) => p._used ? '' : `
        <button class="sp-player-btn" data-bi="${i}" style="--pc:${posColor(p.pos)}">
          <span class="sp-pos">${p.pos}</span> ${p.name}
        </button>`).join('')}
    </div>
    <button class="sp-cancel-btn">Cancel</button>`;
  panel.style.display = 'block';

  panel.querySelectorAll('.sp-player-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const bi = +btn.dataset.bi;
      const incoming = matchSquad.bench[bi];
      showSubOffPicker(panel, incoming, bi);
    });
  });
  panel.querySelector('.sp-cancel-btn').addEventListener('click', () => {
    panel.style.display = 'none';
  });
}

function showSubOffPicker(panel, incoming, bi) {
  const pos = incoming.pos;
  let targets;
  if (pos==='GK')       targets = [{ name: matchSquad.GK, pos:'GK', idx:0 }];
  else if (pos==='DEF') targets = matchSquad.DEF.map((n,i)=>({ name:n, pos:'DEF', idx:i }));
  else if (pos==='MID') targets = matchSquad.MID.map((n,i)=>({ name:n, pos:'MID', idx:i }));
  else                  targets = matchSquad.FWD.map((n,i)=>({ name:n, pos:'FWD', idx:i }));

  panel.innerHTML = `
    <div class="sp-title">${incoming.name} ON for:</div>
    <div class="sp-list">
      ${targets.map(t => `
        <button class="sp-off-btn" data-pos="${t.pos}" data-idx="${t.idx}">
          ${t.name}
        </button>`).join('')}
    </div>
    <button class="sp-cancel-btn">Cancel</button>`;

  panel.querySelectorAll('.sp-off-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      executeSubstitution(incoming, bi, btn.dataset.pos, +btn.dataset.idx);
      panel.style.display = 'none';
    });
  });
  panel.querySelector('.sp-cancel-btn').addEventListener('click', () => {
    panel.style.display = 'none';
  });
}

function executeSubstitution(incoming, bi, pos, idx) {
  let outgoing;
  if (pos==='GK')       { outgoing=matchSquad.GK;      matchSquad.GK=incoming.name; }
  else if (pos==='DEF') { outgoing=matchSquad.DEF[idx]; matchSquad.DEF[idx]=incoming.name; }
  else if (pos==='MID') { outgoing=matchSquad.MID[idx]; matchSquad.MID[idx]=incoming.name; }
  else                  { outgoing=matchSquad.FWD[idx]; matchSquad.FWD[idx]=incoming.name; }
  matchSquad.bench[bi]._used = true;
  matchSquad.subsUsed++;
  updateSubBadge();

  appendLiveEvent({
    type: 'SUB',
    minute: liveMinute,
    team: myTeam?.name ?? '',
    playerName: incoming.name,
    offName: outgoing,
    description: `${incoming.name} comes on for ${outgoing}.`,
  });
}

function updateSubBadge() {
  const rem = 5 - (matchSquad?.subsUsed ?? 0);
  const badge = document.getElementById('subs-remaining-badge');
  if (badge) badge.textContent = `${rem} sub${rem!==1?'s':''} left`;
  const btn = document.getElementById('btn-make-sub');
  if (btn) btn.disabled = rem <= 0;
}

async function simulateRoundWithLive(roundKey, myMatchPair) {
  const labels = { r32:'Round of 32', r16:'Round of 16',
                   qf:'Quarter-Finals', sf:'Semi-Finals', final:'WORLD CUP FINAL' };

  const allPairs = tournament.bracket[roundKey] ?? [];
  const otherResults = [];
  for (const pair of allPairs) {
    if (pair === myMatchPair) continue;
    const r = tournament._simulatePair(roundKey, pair);
    otherResults.push(r);
    addResultComment(r, labels[roundKey]);
    try { animateOn3D(r); } catch(_) {}
  }

  const [t1, t2] = myMatchPair;
  const myTeamInMatch = t1.code === myTeam?.code ? t1 : t2;
  const opponent      = t1.code === myTeam?.code ? t2 : t1;
  await showLineupScreen(myTeamInMatch, opponent, labels[roundKey] ?? roundKey.toUpperCase());

  const result = await playLiveMatch(t1, t2, labels[roundKey] ?? roundKey.toUpperCase(), roundKey, otherResults);
  tournament._injectResult(roundKey, t1, t2, result);
  tournament._finaliseRound(roundKey);
}

function calcManOfMatch(result) {
  const scores = new Map();
  for (const evt of result.state.events) {
    if (!evt.playerName) continue;
    const key = `${evt.playerName}__${evt.teamCode}`;
    if (!scores.has(key)) {
      scores.set(key, { name: evt.playerName, team: evt.team, teamCode: evt.teamCode, pts: 0, goals: 0, saves: 0 });
    }
    const p = scores.get(key);
    if (evt.type === 'GOAL')        { p.pts += 3; p.goals++; }
    else if (evt.type === 'SAVE')   { p.pts += 2; p.saves++; }
    else if (evt.type === 'YELLOW') { p.pts -= 1; }
    else if (evt.type === 'RED')    { p.pts -= 3; }
  }
  if (!scores.size) return null;
  let best = [...scores.values()].reduce((a, b) => b.pts > a.pts ? b : a);
  if (best.pts <= 0) {
    const scorers = [...scores.values()].filter(p => p.goals > 0);
    if (scorers.length) best = scorers.reduce((a, b) => b.goals > a.goals ? b : a);
    else return null;
  }
  let reason = 'Outstanding performance';
  if (best.goals === 1)    reason = '1 goal scored';
  else if (best.goals > 1) reason = `${best.goals} goals scored`;
  else if (best.saves === 1) reason = '1 crucial save';
  else if (best.saves > 1)   reason = `${best.saves} saves made`;
  return { ...best, reason };
}

async function playLiveMatch(homeTeam, awayTeam, phase, roundKey = '', otherResults = []) {
  skipLive = false;

  const { simulateMatch } = await import('./matchSimulation.js?v=4');
  const isKnockout = ['r32','r16','qf','sf','final'].includes(roundKey);
  const result = simulateMatch(homeTeam, awayTeam, isKnockout);

  const keyEvents = result.state.events.filter(e => LIVE_EVENTS.has(e.type));

  showLiveMatch(homeTeam, awayTeam, phase);
  renderer?.updateTeamColors(homeTeam.code, awayTeam.code);
  showOtherMatchScores(otherResults, phase);

  const isMyTeamMatch = myTeam &&
    (homeTeam.code === myTeam.code || awayTeam.code === myTeam.code);
  const subControls = document.getElementById('live-sub-controls');
  const subBtn = document.getElementById('btn-make-sub');
  if (isMyTeamMatch && matchSquad) {
    subControls.style.display = 'flex';
    subBtn.disabled = false;
    updateSubBadge();
    subBtn.onclick = openSubPicker;
  } else {
    subControls.style.display = 'none';
  }
  document.getElementById('sub-picker-panel').style.display = 'none';

  let homeGoals = 0, awayGoals = 0;
  liveMinute = 0;

  for (const evt of keyEvents) {
    if (skipLive) break;

    await delay(EVENT_DELAY[evt.type] ?? DEFAULT_DELAY);
    if (skipLive) break;

    liveMinute = evt.minute;

    if (evt.type === 'GOAL') {
      if (evt.team === homeTeam.name) homeGoals++;
      else awayGoals++;
      renderer?.animateBallTo(evt.x ?? 0, evt.y ?? 0);
      await delay(600);
      renderer?.spawnGoalParticles(evt.x ?? 0, evt.y ?? 0, evt.teamCode);
    } else if (evt.type === 'SAVE') {
      renderer?.animateBallTo(evt.x ?? 0, evt.y ?? 0);
    }

    appendLiveEvent(evt);
    updateLiveScore(homeGoals, awayGoals, evt.minute);
  }

  updateLiveScore(result.homeGoals, result.awayGoals,
    result.state.penalties ? 120 : result.state.extraTime ? 120 : 90);

  if (result.state.penalties) {
    await delay(1200);
    appendLiveEvent({
      type: 'PENALTY_RESULT',
      minute: 120,
      team: result.state.homePenalties > result.state.awayPenalties ? homeTeam.name : awayTeam.name,
      description: `Penalty shootout: ${homeTeam.name} ${result.state.homePenalties}–${result.state.awayPenalties} ${awayTeam.name}`,
    });
  }

  trackMyTeam(result, phase);
  addResultComment(result, phase);
  renderMyTeamPanel(myTeam, myMatches, tournament);

  const motm = calcManOfMatch(result);
  if (motm) {
    await delay(1200);
    showManOfMatch(motm);
  }

  await delay(3200);
  hideLiveMatch();
  hideOtherMatchScores();
  if (subControls) subControls.style.display = 'none';
  document.getElementById('sub-picker-panel').style.display = 'none';

  return result;
}

function trackMyTeam(result, phase) {
  if (!myTeam) return;
  if (result.homeTeam.code === myTeam.code || result.awayTeam.code === myTeam.code) {
    myMatches.push({ ...result, phase });
  }
}

function getMyTeamStatus() {
  if (!myTeam || !tournament) return '';
  const phase = tournament.phase;
  if (phase === 'complete') {
    return tournament.getWinner()?.code === myTeam.code ? '🏆 Champions' : 'Eliminated';
  }
  const eliminated = Object.values(tournament.knockoutResults).flat().some(r => {
    const homeWin = r.state?.penalties
      ? r.state.homePenalties > r.state.awayPenalties
      : r.homeGoals > r.awayGoals;
    return (!homeWin && r.homeTeam?.code === myTeam.code) ||
           ( homeWin && r.awayTeam?.code === myTeam.code);
  });
  if (eliminated) return 'Eliminated';
  const phaseLabels = { group:'Group Stage', r32:'Round of 32', r16:'Round of 16',
                        qf:'Quarter-Final', sf:'Semi-Final', final:'Final', complete:'' };
  return phaseLabels[phase] ?? phase;
}

function findMyTeamMatch(roundKey) {
  return (tournament.bracket[roundKey] ?? [])
    .find(([t1, t2]) => t1?.code === myTeam?.code || t2?.code === myTeam?.code) ?? null;
}

function findNextOpponent() {
  if (!myTeam || !tournament) return null;
  const phase = tournament.phase;
  const nextRound = { group:'r32', r32:'r16', r16:'qf', qf:'sf', sf:'final' }[phase];
  if (!nextRound) return null;
  const pair = findMyTeamMatch(nextRound);
  if (!pair) return null;
  return pair[0]?.code === myTeam.code ? pair[1] : pair[0];
}

function addResultComment(result, phase) {
  const pens = result.state?.penalties;
  const homeWin = pens
    ? result.state.homePenalties > result.state.awayPenalties
    : result.homeGoals > result.awayGoals;
  const winner = result.homeGoals !== result.awayGoals || pens
    ? (homeWin ? result.homeTeam : result.awayTeam)
    : null;
  const pStr = pens
    ? ` (${result.state.homePenalties}–${result.state.awayPenalties} pens)` : '';
  appendCommentary({
    minute: result.state?.extraTime ? 120 : 90,
    type: 'GOAL',
    team: winner?.name ?? result.homeTeam.name,
    teamCode: winner?.code ?? result.homeTeam.code,
    description: `${phase}: ${result.homeTeam.name} ${result.homeGoals}–${result.awayGoals} ${result.awayTeam.name}${pStr}`,
  });
}

function animateOn3D(result) {
  if (!renderer) return;
  renderer.updateTeamColors(result.homeTeam.code, result.awayTeam.code);
  result.state.events.filter(e => e.type === 'GOAL').slice(0, 2).forEach((g, i) => {
    setTimeout(() => {
      renderer.animateBallTo(g.x ?? 0, g.y ?? 0);
      setTimeout(() => renderer.spawnGoalParticles(g.x ?? 0, g.y ?? 0, g.teamCode), 500);
    }, i * 1200);
  });
}

function finaliseUI(winner) {
  renderGroupTables(tournament.getGroupStandings(), myTeam?.code);
  renderBracket(tournament, myTeam?.code);
  renderMyTeamPanel(myTeam, myMatches, tournament);
  updateMyTeamBadge(myTeam, myTeam ? getMyTeamStatus() : '');
  setProgress(100, 'Tournament complete!');
  if (winner) {
    renderer?.spawnGoalParticles(0, 0, winner.code);
    renderer?.updateTeamColors(winner.code, winner.code);
    showWinner(winner);
    showToast(`🏆 ${winner.name} wins the World Cup 2026!`, 'goal', 8000);
  }
}

function resetTournament() {
  tournament = null; myTeam = null; myMatches = []; simRunning = false; skipLive = true;
  clearCommentary(); hideWinner(); hideLiveMatch();
  document.getElementById('press-conf-overlay')?.classList.remove('open');
  renderer?.cameraMatchView();
  updateScoreboard(null, null, 0, 0, 0);
  document.getElementById('my-team-badge').style.display = 'none';
  document.getElementById('group-tables').innerHTML   = '<div class="placeholder-msg">Simulate the group stage to see standings.</div>';
  document.getElementById('bracket').innerHTML        = '<div class="placeholder-msg">Complete the group stage to unlock the knockout bracket.</div>';
  document.getElementById('myteam-content').innerHTML = '<div class="placeholder-msg">Pick a team to track your World Cup journey.</div>';
  document.getElementById('btn-sim-full').disabled = true;
  document.getElementById('btn-sim-step').disabled = true;
  setProgress(0, 'Press New Tournament to begin');
  showToast('Tournament reset.', 'info');
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

export { findNextOpponent, myTeam as getMyTeam };
