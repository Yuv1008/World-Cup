import { TEAM_COLORS } from './teams.js?v=4';

const FLAGS = {
  USA:'🇺🇸',ARG:'🇦🇷',FRA:'🇫🇷',BRA:'🇧🇷',ENG:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',GER:'🇩🇪',ESP:'🇪🇸',POR:'🇵🇹',
  NED:'🇳🇱',BEL:'🇧🇪',CRO:'🇭🇷',URU:'🇺🇾',COL:'🇨🇴',CHI:'🇨🇱',MEX:'🇲🇽',MAR:'🇲🇦',
  SEN:'🇸🇳',NGA:'🇳🇬',CMR:'🇨🇲',GHA:'🇬🇭',CIV:'🇨🇮',ALG:'🇩🇿',EGY:'🇪🇬',TUN:'🇹🇳',
  KSA:'🇸🇦',IRN:'🇮🇷',JPN:'🇯🇵',KOR:'🇰🇷',AUS:'🇦🇺',QAT:'🇶🇦',POL:'🇵🇱',SRB:'🇷🇸',
  ROU:'🇷🇴',DEN:'🇩🇰',SUI:'🇨🇭',AUT:'🇦🇹',TUR:'🇹🇷',SVN:'🇸🇮',CAN:'🇨🇦',CRC:'🇨🇷',
  PER:'🇵🇪',ECU:'🇪🇨',VEN:'🇻🇪',PAR:'🇵🇾',HON:'🇭🇳',PAN:'🇵🇦',JAM:'🇯🇲',NZL:'🇳🇿',
};
export function flagEmoji(code) { return FLAGS[code] ?? ''; }

export function updateScoreboard(homeTeam, awayTeam, homeGoals, awayGoals,
                                  minute, phase = '', state = null) {
  const el = document.getElementById('scoreboard');
  if (!el) return;

  if (!homeTeam || !awayTeam) {
    el.style.display = 'none';
    return;
  }

  el.style.display = 'block';
  const hc = TEAM_COLORS[homeTeam.code] ?? '#3366cc';
  const ac = TEAM_COLORS[awayTeam.code] ?? '#cc3333';

  el.innerHTML = `
    <div class="sb-phase">${phase}</div>
    <div class="sb-body">
      <div class="sb-team" style="--tc:${hc}">
        <span class="sb-flag">${flagEmoji(homeTeam.code)}</span>
        <span class="sb-name">${homeTeam.name}</span>
      </div>
      <div class="sb-center">
        <div class="sb-score">${homeGoals} <span>–</span> ${awayGoals}</div>
        ${minute > 0 ? `<div class="sb-min">${minute}'</div>` : ''}
        ${state?.penalties ? `<div class="sb-pens">(${state.homePenalties}–${state.awayPenalties} pen)</div>` : ''}
      </div>
      <div class="sb-team right" style="--tc:${ac}">
        <span class="sb-name">${awayTeam.name}</span>
        <span class="sb-flag">${flagEmoji(awayTeam.code)}</span>
      </div>
    </div>
    ${state ? `<div class="sb-stats">
      <span>${state.homeShots ?? 0} shots</span>
      <span>${state.homePossession ?? 50}% – ${state.awayPossession ?? 50}%</span>
      <span>${state.awayShots ?? 0} shots</span>
    </div>` : ''}`;
}

export function appendCommentary(event) {
  const feed = document.getElementById('commentary-feed');
  if (!feed) return;

  feed.querySelector('.commentary-empty')?.remove();

  const item = document.createElement('div');
  item.className = `commentary-item evt-${event.type.toLowerCase()}`;
  const icon = { GOAL:'⚽', YELLOW:'🟨', RED:'🟥', SAVE:'🧤', MISS:'💨',
                 CORNER:'⛳', PENALTY_RESULT:'🥅', FOUL:'🦵' }[event.type] ?? '•';
  const who = event.playerName
    ? `<b>${event.playerName}</b> <span class="c-team-tag">(${event.team})</span>`
    : `<b>${event.team}</b>`;
  item.innerHTML = `
    <span class="c-min">${event.minute}'</span>
    <span class="c-icon">${icon}</span>
    <span class="c-text">${who} — ${event.description}</span>`;
  feed.prepend(item);
  item.classList.add('c-flash');
  setTimeout(() => item.classList.remove('c-flash'), 600);
  feed.scrollTop = 0;
}

export function clearCommentary() {
  const feed = document.getElementById('commentary-feed');
  if (feed) feed.innerHTML = '';
}

export function showLiveMatch(homeTeam, awayTeam, phase) {
  const ov = document.getElementById('live-match-overlay');
  if (!ov) return;
  ov.style.display = 'flex';
  document.getElementById('live-phase-label').textContent = phase;
  document.getElementById('live-home-flag').textContent = flagEmoji(homeTeam.code);
  document.getElementById('live-home-name').textContent = homeTeam.name;
  document.getElementById('live-away-flag').textContent = flagEmoji(awayTeam.code);
  document.getElementById('live-away-name').textContent = awayTeam.name;
  document.getElementById('live-home-goals').textContent = '0';
  document.getElementById('live-away-goals').textContent = '0';
  document.getElementById('live-minute-badge').textContent = "0'";
  document.getElementById('live-commentary-feed').innerHTML = '';

  const hc = TEAM_COLORS[homeTeam.code] ?? '#3366cc';
  const ac = TEAM_COLORS[awayTeam.code] ?? '#cc3333';
  const sb = document.getElementById('live-scoreboard');
  sb.style.setProperty('--hc', hc);
  sb.style.setProperty('--ac', ac);
}

export function updateLiveScore(homeGoals, awayGoals, minute) {
  document.getElementById('live-home-goals').textContent = homeGoals;
  document.getElementById('live-away-goals').textContent = awayGoals;
  document.getElementById('live-minute-badge').textContent = minute + "'";
}

export function appendLiveEvent(event) {
  const feed = document.getElementById('live-commentary-feed');
  if (!feed) return;
  const item = document.createElement('div');
  item.className = `live-event evt-${event.type.toLowerCase()}`;
  const icon = { GOAL:'⚽', YELLOW:'🟨', RED:'🟥', SAVE:'🧤', MISS:'💨',
                 CORNER:'⛳', PENALTY_RESULT:'🥅', SUB:'⇄' }[event.type] ?? '•';

  if (event.type === 'SUB') {
    item.innerHTML = `
      <div class="le-header">
        <span class="le-min">${event.minute}'</span>
        <span class="le-icon">⇄</span>
        <div class="le-who">
          <span class="le-sub-on">▲ ${event.playerName}</span>
          <span class="le-sub-off">▼ ${event.offName}</span>
        </div>
      </div>`;
    feed.prepend(item);
    return;
  }

  const playerLine = event.playerName
    ? `<span class="le-player">${event.playerName}</span><span class="le-team-tag">${event.team}</span>`
    : `<span class="le-team-tag">${event.team}</span>`;
  item.innerHTML = `
    <div class="le-header">
      <span class="le-min">${event.minute}'</span>
      <span class="le-icon">${icon}</span>
      <div class="le-who">${playerLine}</div>
    </div>
    <div class="le-desc">${event.description}</div>`;
  feed.prepend(item);
}

export function hideLiveMatch() {
  const ov = document.getElementById('live-match-overlay');
  if (ov) ov.style.display = 'none';
}

export function showManOfMatch(motm) {
  const feed = document.getElementById('live-commentary-feed');
  if (!feed) return;
  const item = document.createElement('div');
  item.className = 'live-event live-motm';
  item.innerHTML = `
    <div class="motm-trophy">🏅</div>
    <div class="motm-body">
      <div class="motm-label">MAN OF THE MATCH</div>
      <div class="motm-name">${motm.name}</div>
      <div class="motm-team">${flagEmoji(motm.teamCode)} ${motm.team}</div>
      <div class="motm-reason">${motm.reason}</div>
    </div>`;
  feed.prepend(item);
}

export function showOtherMatchScores(results, roundLabel) {
  const panel = document.getElementById('other-scores-panel');
  if (!panel || !results.length) return;
  panel.innerHTML = `
    <div class="osp-title">${roundLabel} — Other Results</div>
    ${results.map(r => {
      const pens = r.state?.penalties;
      const homeWin = pens ? r.state.homePenalties > r.state.awayPenalties : r.homeGoals > r.awayGoals;
      const scoreStr = `${r.homeGoals}–${r.awayGoals}${pens ? ` (${r.state.homePenalties}–${r.state.awayPenalties}p)` : ''}`;
      return `<div class="osp-match">
        <span class="osp-team ${homeWin?'osp-win':''}">${flagEmoji(r.homeTeam?.code)} ${r.homeTeam?.name}</span>
        <span class="osp-score">${scoreStr}</span>
        <span class="osp-team osp-right ${!homeWin?'osp-win':''}">${r.awayTeam?.name} ${flagEmoji(r.awayTeam?.code)}</span>
      </div>`;
    }).join('')}`;
  panel.style.display = 'flex';
}

export function hideOtherMatchScores() {
  const panel = document.getElementById('other-scores-panel');
  if (panel) panel.style.display = 'none';
}

export function updateMyTeamBadge(team, status) {
  const badge = document.getElementById('my-team-badge');
  if (!badge || !team) return;
  badge.style.display = 'flex';
  document.getElementById('my-team-flag').textContent = flagEmoji(team.code);
  document.getElementById('my-team-name').textContent = team.name;
  document.getElementById('my-team-status').textContent = status ?? '';
  badge.style.setProperty('--tc', TEAM_COLORS[team.code] ?? '#888');
}

export function renderMyTeamPanel(team, matches, tournament) {
  const el = document.getElementById('myteam-content');
  if (!el || !team) return;

  const statusColors = { W:'var(--green)', D:'var(--muted)', L:'var(--red)' };

  const phase = tournament?.phase;
  const nextRound = { group:'r32', r32:'r16', r16:'qf', qf:'sf', sf:'final' }[phase];
  let nextOpponent = null;
  if (nextRound && tournament?.bracket?.[nextRound]) {
    const pair = tournament.bracket[nextRound]
      .find(([t1,t2]) => t1?.code === team.code || t2?.code === team.code);
    if (pair) nextOpponent = pair[0]?.code === team.code ? pair[1] : pair[0];
  }

  const isEliminated = matches.some(m => {
    const isHome = m.homeTeam.code === team.code;
    const gf = isHome ? m.homeGoals : m.awayGoals;
    const ga = isHome ? m.awayGoals : m.homeGoals;
    const pens = m.state?.penalties;
    if (!pens && gf === ga) return false;
    const won = pens
      ? (isHome ? m.state.homePenalties > m.state.awayPenalties
                : m.state.awayPenalties > m.state.homePenalties)
      : gf > ga;
    return !won && ['Round of 32','Round of 16','Quarter-Finals','Semi-Finals','Final',
                    'R32','R16','QF','SF','WORLD CUP FINAL'].some(r => m.phase.includes(r));
  });

  const isChampion = phase === 'complete' && tournament?.getWinner()?.code === team.code;

  el.innerHTML = `
    <div class="mtp-header" style="--tc:${TEAM_COLORS[team.code]??'#444'}">
      <span class="mtp-flag">${flagEmoji(team.code)}</span>
      <div>
        <div class="mtp-name">${team.name}</div>
        <div class="mtp-rank">FIFA Ranking #${team.fifaRanking}</div>
        <div class="mtp-ratings">ATK <b>${team.attack}</b> &nbsp; DEF <b>${team.defense}</b> &nbsp; MID <b>${team.midfield}</b></div>
      </div>
      ${isChampion ? '<div class="mtp-champion">🏆 WORLD CHAMPION</div>' : ''}
    </div>

    ${nextOpponent && !isEliminated && !isChampion ? `
    <div class="mtp-next-match">
      <div class="nmb-label">NEXT MATCH</div>
      <div class="nmb-body">
        <div class="nmb-team">${flagEmoji(team.code)} ${team.name}</div>
        <div class="nmb-vs">vs</div>
        <div class="nmb-team">${flagEmoji(nextOpponent.code)} ${nextOpponent.name}</div>
      </div>
      <div class="nmb-round">${roundLabel(nextRound)}</div>
      ${nextRound === 'sf' || nextRound === 'final'
        ? `<div class="nmb-presser">📰 Press conference available before kick-off</div>` : ''}
    </div>` : ''}

    ${isEliminated ? '<div class="mtp-eliminated">Eliminated from the tournament</div>' : ''}

    <div class="mtp-section-title">Match History</div>
    <div class="mtp-matches">
      ${matches.length === 0
        ? '<div class="placeholder-msg">No matches played yet.</div>'
        : matches.map(m => {
            const isHome = m.homeTeam.code === team.code;
            const opp = isHome ? m.awayTeam : m.homeTeam;
            const gf  = isHome ? m.homeGoals : m.awayGoals;
            const ga  = isHome ? m.awayGoals : m.homeGoals;
            const pens = m.state?.penalties;
            const pw = pens && (isHome
              ? m.state.homePenalties > m.state.awayPenalties
              : m.state.awayPenalties > m.state.homePenalties);
            const wdl = pens ? (pw ? 'W' : 'L') : gf > ga ? 'W' : gf < ga ? 'L' : 'D';
            const scoreStr = `${gf}–${ga}${pens
              ? ` (${isHome?m.state.homePenalties:m.state.awayPenalties}–${isHome?m.state.awayPenalties:m.state.homePenalties} p)` : ''}`;
            return `<div class="mtp-match">
              <span class="mtp-wdl" style="color:${statusColors[wdl]}">${wdl}</span>
              <span class="mtp-vs">${flagEmoji(opp.code)} ${opp.name}</span>
              <span class="mtp-score">${scoreStr}</span>
              <span class="mtp-phase">${m.phase}</span>
            </div>`;
          }).join('')}
    </div>`;
}

function roundLabel(key) {
  return { r32:'Round of 32', r16:'Round of 16', qf:'Quarter-Final',
           sf:'Semi-Final', final:'WORLD CUP FINAL' }[key] ?? key;
}

export function renderGroupTables(standings, myTeamCode) {
  const container = document.getElementById('group-tables');
  if (!container) return;
  container.innerHTML = '';

  for (const [g, teams] of Object.entries(standings)) {
    const table = document.createElement('div');
    table.className = 'group-table';
    table.innerHTML = `
      <h3>Group ${g}</h3>
      <table>
        <thead><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead>
        <tbody>
          ${teams.map((t, i) => `
            <tr class="${i < 2 ? 'qualified' : ''}${t.code === myTeamCode ? ' my-team-row' : ''}">
              <td>${flagEmoji(t.code)} ${t.name}</td>
              <td>${t.wins + t.draws + t.losses}</td>
              <td>${t.wins}</td><td>${t.draws}</td><td>${t.losses}</td>
              <td>${t.goalsFor - t.goalsAgainst}</td>
              <td><b>${t.points}</b></td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    container.appendChild(table);
  }
}

export function renderBracket(tournament, myTeamCode) {
  const el = document.getElementById('bracket');
  if (!el) return;
  const rounds = [
    { key:'r32',  label:'Round of 32' },
    { key:'r16',  label:'Round of 16' },
    { key:'qf',   label:'Quarter-Finals' },
    { key:'sf',   label:'Semi-Finals' },
    { key:'final',label:'Final' },
  ];
  el.innerHTML = rounds.map(({ key, label }) => {
    const results = tournament.knockoutResults[key] ?? [];
    if (!results.length) return '';
    return `
      <div class="bracket-round">
        <h3>${label}</h3>
        <div class="bround-matches">
          ${results.map(r => {
            const pens = r.state?.penalties;
            const homeWin = pens ? r.state.homePenalties > r.state.awayPenalties : r.homeGoals > r.awayGoals;
            const hg = r.homeGoals + (pens ? ` (${r.state.homePenalties})` : '');
            const ag = r.awayGoals + (pens ? ` (${r.state.awayPenalties})` : '');
            const hmy = r.homeTeam?.code === myTeamCode;
            const amy = r.awayTeam?.code === myTeamCode;
            return `<div class="bracket-match">
              <div class="bm-team ${homeWin?'winner':''} ${hmy?'my-team':''}">
                ${flagEmoji(r.homeTeam?.code)} ${r.homeTeam?.name}
              </div>
              <div class="bm-score">${hg} – ${ag}</div>
              <div class="bm-team ${!homeWin?'winner':''} ${amy?'my-team':''}">
                ${flagEmoji(r.awayTeam?.code)} ${r.awayTeam?.name}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  }).join('');
}

export function showWinner(team) {
  const el = document.getElementById('winner-panel');
  if (!el) return;
  el.style.display = 'flex';
  el.innerHTML = `
    <div class="winner-card" style="--tc:${TEAM_COLORS[team.code]??'#ffd700'}">
      <div class="trophy-anim">🏆</div>
      <div class="winner-label">FIFA WORLD CUP 2026</div>
      <div class="winner-flag">${flagEmoji(team.code)}</div>
      <h2>${team.name}</h2>
      <p>World Champion</p>
      <button id="btn-close-winner" class="btn btn-ghost" style="margin-top:20px">Close</button>
    </div>`;
  document.getElementById('btn-close-winner')
    .addEventListener('click', e => { e.stopPropagation(); hideWinner(); });
}

export function hideWinner() {
  const el = document.getElementById('winner-panel');
  if (el) el.style.display = 'none';
}

export function setProgress(pct, label = '') {
  const bar = document.getElementById('progress-bar');
  const lbl = document.getElementById('progress-label');
  if (bar) bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
  if (lbl) lbl.textContent = label;
}

export function showToast(msg, type = 'info', duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.parentNode?.removeChild(toast), 400);
  }, duration);
}

export function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

export function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${name}`));
}
