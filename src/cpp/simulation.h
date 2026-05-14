#pragma once
#include <string>
#include <vector>
#include <random>
#include <functional>

struct Player {
    std::string name;
    int overall;
    int pace, shooting, passing, dribbling, defending, physical;
    std::string position; // GK, DEF, MID, FWD
    bool isYellowCarded = false;
    bool isRedCarded = false;
    float fatigue = 1.0f; // 1.0 = fresh, 0.0 = exhausted
};

struct Team {
    std::string name;
    std::string code;       // 3-letter code
    std::string group;
    std::string confederation;
    int fifaRanking;
    float attackRating;
    float defenseRating;
    float midfieldRating;
    float overallRating;
    std::vector<Player> squad;
    // Tournament stats
    int wins = 0, draws = 0, losses = 0;
    int goalsFor = 0, goalsAgainst = 0;
    int points = 0;
    bool eliminated = false;
};

struct MatchEvent {
    int minute;
    std::string type;   // "GOAL", "YELLOW", "RED", "SAVE", "MISS", "CORNER", "FOUL", "SUBSTITUTION"
    std::string team;
    std::string playerName;
    std::string description;
    float xG = 0.0f;    // expected goals value for shots
    // 2D pitch coordinates
    float x = 0.0f;     // -52.5 to 52.5 (pitch length)
    float y = 0.0f;     // -34.0 to 34.0 (pitch width)
};

struct MatchState {
    int minute = 0;
    int homeGoals = 0;
    int awayGoals = 0;
    int homePossession = 50;
    int awayPossession = 50;
    int homeShots = 0;
    int awayShots = 0;
    int homeShotsOnTarget = 0;
    int awayShotsOnTarget = 0;
    int homeYellows = 0;
    int awayYellows = 0;
    int homeReds = 0;
    int awayReds = 0;
    float homeXG = 0.0f;
    float awayXG = 0.0f;
    bool isFinished = false;
    bool extraTime = false;
    bool penalties = false;
    int homePenalties = 0;
    int awayPenalties = 0;
    std::vector<MatchEvent> events;
};

struct MatchResult {
    std::string homeTeam;
    std::string awayTeam;
    int homeGoals;
    int awayGoals;
    bool extraTime;
    bool penalties;
    int homePenalties;
    int awayPenalties;
    MatchState finalState;
};

struct GroupStanding {
    std::string teamName;
    std::string teamCode;
    int played, wins, draws, losses;
    int goalsFor, goalsAgainst, goalDiff, points;
};

class MatchSimulator {
public:
    MatchSimulator();
    MatchResult simulate(const Team& home, const Team& away, bool knockout = false);
    MatchState simulateMinute(const Team& home, const Team& away, MatchState& state);
    std::vector<MatchEvent> generateMinuteEvents(const Team& home, const Team& away,
                                                  const MatchState& state, int minute);
private:
    std::mt19937 rng;
    float calcAttackStrength(const Team& t, const MatchState& s, bool isHome);
    float calcDefenseStrength(const Team& t, const MatchState& s);
    float calcShotXG(float attackStr, float defStr, float distance, float angle);
    MatchEvent createGoalEvent(const Team& scorer, int minute, float x, float y);
    MatchEvent createShotEvent(const Team& shooter, const Team& keeper,
                                int minute, float x, float y, float xG);
    bool simulatePenaltyShootout(const Team& home, const Team& away,
                                  MatchState& state);
};

class TournamentEngine {
public:
    TournamentEngine();
    void initializeGroups(std::vector<Team>& teams);
    void simulateGroupStage();
    void advanceToKnockouts();
    void simulateKnockoutRound(const std::string& roundName);
    void simulateFull();

    std::vector<std::vector<Team*>> groups;
    std::vector<MatchResult> groupResults;
    std::vector<MatchResult> knockoutResults;
    std::vector<Team*> round32Teams;
    std::vector<Team*> round16Teams;
    std::vector<Team*> quarterFinalTeams;
    std::vector<Team*> semiFinalTeams;
    std::vector<Team*> finalTeams;
    Team* winner = nullptr;

    std::function<void(const MatchResult&, const std::string&)> onMatchComplete;

private:
    MatchSimulator simulator;
    std::vector<Team*> getBest3rdPlaceTeams(int count);
    void updateGroupStandings(Team& t1, Team& t2, const MatchResult& result);
    std::vector<GroupStanding> getGroupStandings(int groupIdx);
};
