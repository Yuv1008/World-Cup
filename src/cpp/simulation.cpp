#include "simulation.h"
#include <cmath>
#include <algorithm>
#include <sstream>

// ─── Commentary pools ────────────────────────────────────────────────────────
static const std::vector<std::string> goalCommentary = {
    "GOOOAL! What a finish!",
    "It's in the back of the net!",
    "Unstoppable! The crowd erupts!",
    "Clinical finish — no chance for the keeper!",
    "What a beautiful strike!",
    "The net is bulging! Incredible goal!",
    "World Cup magic right there!",
};
static const std::vector<std::string> missCommentary = {
    "Over the bar! So close!",
    "Off the post! Agonizing!",
    "The keeper pulls off a stunning save!",
    "Wide! The striker will be disappointed.",
    "Blazed over! A real chance wasted.",
};

// ─── MatchSimulator ───────────────────────────────────────────────────────────
MatchSimulator::MatchSimulator() : rng(std::random_device{}()) {}

float MatchSimulator::calcAttackStrength(const Team& t, const MatchState& s, bool isHome) {
    float base = t.attackRating / 100.0f;
    float homeBoost = isHome ? 1.08f : 1.0f;
    float redCardPenalty = (isHome ? s.homeReds : s.awayReds) * 0.08f;
    return std::max(0.1f, base * homeBoost - redCardPenalty);
}

float MatchSimulator::calcDefenseStrength(const Team& t, const MatchState& s) {
    float base = t.defenseRating / 100.0f;
    return std::max(0.1f, base);
}

float MatchSimulator::calcShotXG(float attackStr, float defStr, float distance, float angle) {
    // Base xG from distance and angle (simple model)
    float distFactor = std::exp(-distance / 20.0f);
    float angleFactor = (angle / 90.0f) * 0.7f + 0.3f;
    float xg = distFactor * angleFactor;
    // Adjust by team strength differential
    float strengthRatio = attackStr / defStr;
    xg *= (0.4f + strengthRatio * 0.4f);
    return std::clamp(xg, 0.02f, 0.85f);
}

MatchEvent MatchSimulator::createGoalEvent(const Team& scorer, int minute, float x, float y) {
    std::uniform_int_distribution<int> cd(0, (int)goalCommentary.size()-1);
    MatchEvent e;
    e.minute = minute;
    e.type = "GOAL";
    e.team = scorer.name;
    e.playerName = scorer.name; // simplified — no individual player lookup
    e.description = goalCommentary[cd(rng)];
    e.x = x; e.y = y;
    return e;
}

MatchEvent MatchSimulator::createShotEvent(const Team& shooter, const Team& keeper,
                                            int minute, float x, float y, float xG) {
    std::uniform_int_distribution<int> cd(0, (int)missCommentary.size()-1);
    MatchEvent e;
    e.minute = minute;
    e.type = "MISS";
    e.team = shooter.name;
    e.description = missCommentary[cd(rng)];
    e.xG = xG;
    e.x = x; e.y = y;
    return e;
}

std::vector<MatchEvent> MatchSimulator::generateMinuteEvents(
    const Team& home, const Team& away, const MatchState& s, int minute) {

    std::vector<MatchEvent> events;
    std::uniform_real_distribution<float> uni(0.0f, 1.0f);
    std::uniform_real_distribution<float> pitchX(-52.5f, 52.5f);
    std::uniform_real_distribution<float> pitchY(-34.0f, 34.0f);

    float homeAtk = calcAttackStrength(home, s, true);
    float awayAtk = calcAttackStrength(away, s, false);
    float homeDef = calcDefenseStrength(home, s);
    float awayDef = calcDefenseStrength(away, s);

    // Possession drives shot probability
    float homeShotProb = homeAtk * 0.18f;
    float awayShotProb = awayAtk * 0.18f;

    // Home shot
    if (uni(rng) < homeShotProb) {
        float sx = 30.0f + uni(rng) * 22.5f;   // attacking third
        float sy = (uni(rng) - 0.5f) * 30.0f;
        float dist = std::sqrt((52.5f-sx)*(52.5f-sx) + sy*sy);
        float angle = std::atan2(7.32f/2.0f, std::max(1.0f, dist)) * 180.0f / 3.14159f;
        float xg = calcShotXG(homeAtk, awayDef, dist, angle);
        if (uni(rng) < xg) {
            events.push_back(createGoalEvent(home, minute, sx, sy));
        } else {
            events.push_back(createShotEvent(home, away, minute, sx, sy, xg));
        }
    }

    // Away shot
    if (uni(rng) < awayShotProb) {
        float sx = -(30.0f + uni(rng) * 22.5f);
        float sy = (uni(rng) - 0.5f) * 30.0f;
        float dist = std::sqrt((-52.5f-sx)*(-52.5f-sx) + sy*sy);
        float angle = std::atan2(7.32f/2.0f, std::max(1.0f, dist)) * 180.0f / 3.14159f;
        float xg = calcShotXG(awayAtk, homeDef, dist, angle);
        if (uni(rng) < xg) {
            events.push_back(createGoalEvent(away, minute, sx, sy));
        } else {
            events.push_back(createShotEvent(away, home, minute, sx, sy, xg));
        }
    }

    // Yellow card (1.5% per minute base)
    if (uni(rng) < 0.015f) {
        MatchEvent e; e.minute = minute; e.type = "YELLOW";
        bool homeCard = uni(rng) < 0.5f;
        e.team = homeCard ? home.name : away.name;
        e.description = "Booked! Yellow card shown.";
        events.push_back(e);
    }

    // Red card (0.15% per minute)
    if (uni(rng) < 0.0015f) {
        MatchEvent e; e.minute = minute; e.type = "RED";
        bool homeCard = uni(rng) < 0.5f;
        e.team = homeCard ? home.name : away.name;
        e.description = "Straight red card! Down to ten men!";
        events.push_back(e);
    }

    return events;
}

bool MatchSimulator::simulatePenaltyShootout(const Team& home, const Team& away, MatchState& state) {
    std::uniform_real_distribution<float> uni(0.0f, 1.0f);
    int homeP = 0, awayP = 0;
    float homeSkill = home.overallRating / 100.0f;
    float awaySkill = away.overallRating / 100.0f;

    // 5 kicks each, then sudden death
    for (int i = 0; i < 5; i++) {
        if (uni(rng) < 0.72f + homeSkill * 0.05f) homeP++;
        if (uni(rng) < 0.72f + awaySkill * 0.05f) awayP++;
    }
    // Sudden death if tied
    while (homeP == awayP) {
        if (uni(rng) < 0.72f) homeP++;
        if (uni(rng) < 0.72f) awayP++;
    }
    state.homePenalties = homeP;
    state.awayPenalties = awayP;
    state.penalties = true;

    MatchEvent e;
    e.minute = 120;
    e.type = "PENALTY_RESULT";
    e.description = home.name + " " + std::to_string(homeP) + " - " +
                    std::to_string(awayP) + " " + away.name + " (Penalties)";
    state.events.push_back(e);

    return homeP > awayP;
}

MatchResult MatchSimulator::simulate(const Team& home, const Team& away, bool knockout) {
    MatchState state;
    state.homePossession = 45 + (int)((home.midfieldRating - away.midfieldRating) / 5.0f);
    state.homePossession = std::clamp(state.homePossession, 30, 70);
    state.awayPossession = 100 - state.homePossession;

    // Simulate 90 minutes
    for (int min = 1; min <= 90; min++) {
        auto events = generateMinuteEvents(home, away, state, min);
        for (auto& e : events) {
            state.events.push_back(e);
            if (e.type == "GOAL") {
                if (e.team == home.name) state.homeGoals++;
                else state.awayGoals++;
            } else if (e.type == "YELLOW") {
                if (e.team == home.name) state.homeYellows++;
                else state.awayYellows++;
            } else if (e.type == "RED") {
                if (e.team == home.name) state.homeReds++;
                else state.awayReds++;
            } else if (e.type == "MISS") {
                if (e.team == home.name) { state.homeShots++; }
                else { state.awayShots++; }
            }
        }
    }

    // Extra time for knockout draws
    if (knockout && state.homeGoals == state.awayGoals) {
        state.extraTime = true;
        for (int min = 91; min <= 120; min++) {
            auto events = generateMinuteEvents(home, away, state, min);
            for (auto& e : events) {
                state.events.push_back(e);
                if (e.type == "GOAL") {
                    if (e.team == home.name) state.homeGoals++;
                    else state.awayGoals++;
                }
            }
        }
        // Penalties if still level
        if (state.homeGoals == state.awayGoals) {
            simulatePenaltyShootout(home, away, state);
        }
    }

    state.isFinished = true;
    MatchResult r;
    r.homeTeam = home.name;
    r.awayTeam = away.name;
    r.homeGoals = state.homeGoals;
    r.awayGoals = state.awayGoals;
    r.extraTime = state.extraTime;
    r.penalties = state.penalties;
    r.homePenalties = state.homePenalties;
    r.awayPenalties = state.awayPenalties;
    r.finalState = state;
    return r;
}

// ─── TournamentEngine ─────────────────────────────────────────────────────────
TournamentEngine::TournamentEngine() : simulator() {}

void TournamentEngine::initializeGroups(std::vector<Team>& teams) {
    groups.resize(12);
    for (auto& t : teams) {
        int gi = t.group[0] - 'A';
        if (gi >= 0 && gi < 12) groups[gi].push_back(&t);
    }
}

void TournamentEngine::updateGroupStandings(Team& t1, Team& t2, const MatchResult& r) {
    if (r.homeGoals > r.awayGoals) { t1.wins++; t1.points += 3; t2.losses++; }
    else if (r.homeGoals < r.awayGoals) { t2.wins++; t2.points += 3; t1.losses++; }
    else { t1.draws++; t1.points++; t2.draws++; t2.points++; }
    t1.goalsFor += r.homeGoals;  t1.goalsAgainst += r.awayGoals;
    t2.goalsFor += r.awayGoals;  t2.goalsAgainst += r.homeGoals;
}

void TournamentEngine::simulateGroupStage() {
    for (int g = 0; g < 12; g++) {
        auto& grp = groups[g];
        // Round-robin within group of 4
        for (int i = 0; i < (int)grp.size(); i++) {
            for (int j = i+1; j < (int)grp.size(); j++) {
                auto result = simulator.simulate(*grp[i], *grp[j], false);
                updateGroupStandings(*grp[i], *grp[j], result);
                groupResults.push_back(result);
                if (onMatchComplete) onMatchComplete(result, "Group " + std::string(1, 'A'+g));
            }
        }
    }
}

void TournamentEngine::advanceToKnockouts() {
    // Top 2 from each group + 8 best 3rd place teams = 32 teams
    for (int g = 0; g < 12; g++) {
        auto& grp = groups[g];
        std::sort(grp.begin(), grp.end(), [](const Team* a, const Team* b) {
            if (a->points != b->points) return a->points > b->points;
            int gdA = a->goalsFor - a->goalsAgainst;
            int gdB = b->goalsFor - b->goalsAgainst;
            if (gdA != gdB) return gdA > gdB;
            return a->goalsFor > b->goalsFor;
        });
        round32Teams.push_back(grp[0]);
        round32Teams.push_back(grp[1]);
    }
    // Add 8 best 3rd-place teams
    auto best3rd = getBest3rdPlaceTeams(8);
    for (auto* t : best3rd) round32Teams.push_back(t);
}

std::vector<Team*> TournamentEngine::getBest3rdPlaceTeams(int count) {
    std::vector<Team*> third;
    for (int g = 0; g < 12; g++) {
        if (groups[g].size() >= 3) third.push_back(groups[g][2]);
    }
    std::sort(third.begin(), third.end(), [](const Team* a, const Team* b) {
        if (a->points != b->points) return a->points > b->points;
        return (a->goalsFor - a->goalsAgainst) > (b->goalsFor - b->goalsAgainst);
    });
    if ((int)third.size() > count) third.resize(count);
    return third;
}

void TournamentEngine::simulateKnockoutRound(const std::string& roundName) {
    std::vector<Team*>* src;
    std::vector<Team*>* dst;

    if (roundName == "R32") { src = &round32Teams; dst = &round16Teams; }
    else if (roundName == "R16") { src = &round16Teams; dst = &quarterFinalTeams; }
    else if (roundName == "QF") { src = &quarterFinalTeams; dst = &semiFinalTeams; }
    else if (roundName == "SF") { src = &semiFinalTeams; dst = &finalTeams; }
    else return;

    for (int i = 0; i < (int)src->size(); i += 2) {
        if (i+1 >= (int)src->size()) break;
        auto result = simulator.simulate(*(*src)[i], *(*src)[i+1], true);
        knockoutResults.push_back(result);
        if (onMatchComplete) onMatchComplete(result, roundName);
        // Winner advances
        bool homeWins;
        if (result.penalties) homeWins = result.homePenalties > result.awayPenalties;
        else homeWins = result.homeGoals > result.awayGoals;
        dst->push_back(homeWins ? (*src)[i] : (*src)[i+1]);
    }
}

void TournamentEngine::simulateFull() {
    simulateGroupStage();
    advanceToKnockouts();
    simulateKnockoutRound("R32");
    simulateKnockoutRound("R16");
    simulateKnockoutRound("QF");
    simulateKnockoutRound("SF");
    simulateKnockoutRound("Final");  // finalTeams holds 2, simulate for winner
    if (!finalTeams.empty()) winner = finalTeams[0];
}
