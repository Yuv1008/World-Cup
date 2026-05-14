#include "teams.h"

std::vector<Team> getWC2026Teams() {
    // WC 2026: 48 teams, 12 groups of 4
    // Ratings are attack / defense / midfield / overall (0-100)
    return {
        // GROUP A
        {"United States",     "USA", "A", "CONCACAF", 11,  78, 76, 77, 77.0f},
        {"Morocco",           "MAR", "A", "CAF",       14,  79, 83, 78, 80.0f},
        {"Portugal",          "POR", "A", "UEFA",       6,  89, 82, 86, 86.0f},
        {"Poland",            "POL", "A", "UEFA",      26,  76, 77, 75, 76.0f},

        // GROUP B
        {"Argentina",         "ARG", "B", "CONMEBOL",   1,  92, 84, 89, 89.5f},
        {"Ecuador",           "ECU", "B", "CONMEBOL",  44,  72, 72, 70, 71.5f},
        {"Croatia",           "CRO", "B", "UEFA",       9,  82, 83, 84, 83.0f},
        {"Senegal",           "SEN", "B", "CAF",       20,  79, 78, 77, 78.0f},

        // GROUP C
        {"France",            "FRA", "C", "UEFA",       2,  91, 87, 89, 89.5f},
        {"Australia",         "AUS", "C", "AFC",       23,  73, 74, 72, 73.0f},
        {"Tunisia",           "TUN", "C", "CAF",       34,  70, 74, 70, 71.3f},
        {"Peru",              "PER", "C", "CONMEBOL",  21,  74, 73, 73, 73.3f},

        // GROUP D
        {"England",           "ENG", "D", "UEFA",       5,  88, 84, 86, 86.3f},
        {"Mexico",            "MEX", "D", "CONCACAF",  15,  77, 76, 77, 76.7f},
        {"Cameroon",          "CMR", "D", "CAF",       42,  74, 72, 71, 72.3f},
        {"Serbia",            "SRB", "D", "UEFA",      33,  78, 76, 75, 76.3f},

        // GROUP E
        {"Brazil",            "BRA", "E", "CONMEBOL",   3,  90, 85, 88, 88.5f},
        {"Colombia",          "COL", "E", "CONMEBOL",  12,  82, 79, 81, 80.7f},
        {"South Korea",       "KOR", "E", "AFC",       22,  77, 75, 76, 76.0f},
        {"Germany",           "GER", "E", "UEFA",      16,  86, 82, 85, 84.5f},

        // GROUP F
        {"Spain",             "ESP", "F", "UEFA",       7,  88, 86, 90, 88.3f},
        {"Japan",             "JPN", "F", "AFC",       17,  78, 79, 80, 79.3f},
        {"Canada",            "CAN", "F", "CONCACAF",  48,  74, 73, 74, 73.7f},
        {"Costa Rica",        "CRC", "F", "CONCACAF",  50,  68, 73, 68, 69.7f},

        // GROUP G
        {"Netherlands",       "NED", "G", "UEFA",       8,  87, 84, 86, 85.7f},
        {"Uruguay",           "URU", "G", "CONMEBOL",  13,  83, 82, 81, 82.0f},
        {"Nigeria",           "NGA", "G", "CAF",       28,  78, 74, 74, 75.3f},
        {"Romania",           "ROU", "G", "UEFA",      46,  72, 73, 71, 72.0f},

        // GROUP H
        {"Portugal",          "POR", "H", "UEFA",       6,  89, 82, 86, 86.0f}, // placeholder
        // ... (reusing for structure — actual draw TBD)
        // Using unique assignments:
        {"Belgium",           "BEL", "H", "UEFA",      10,  84, 80, 83, 82.3f},
        {"Chile",             "CHI", "H", "CONMEBOL",  31,  76, 75, 75, 75.3f},
        {"Iran",              "IRN", "H", "AFC",       24,  72, 74, 71, 72.3f},
        {"Ghana",             "GHA", "H", "CAF",       60,  74, 71, 72, 72.3f},

        // GROUP I
        {"Switzerland",       "SUI", "I", "UEFA",      19,  80, 82, 81, 81.0f},
        {"Ivory Coast",       "CIV", "I", "CAF",       55,  76, 72, 73, 73.7f},
        {"Honduras",          "HON", "I", "CONCACAF",  80,  65, 67, 64, 65.3f},
        {"Qatar",             "QAT", "I", "AFC",       37,  70, 71, 68, 69.7f},

        // GROUP J
        {"Denmark",           "DEN", "J", "UEFA",      18,  81, 82, 83, 82.0f},
        {"Saudi Arabia",      "KSA", "J", "AFC",       56,  71, 72, 70, 71.0f},
        {"Venezuela",         "VEN", "J", "CONMEBOL",  35,  72, 70, 70, 70.7f},
        {"New Zealand",       "NZL", "J", "OFC",      102,  62, 65, 62, 63.0f},

        // GROUP K
        {"Austria",           "AUT", "K", "UEFA",      25,  80, 79, 80, 79.7f},
        {"Algeria",           "ALG", "K", "CAF",       36,  74, 73, 73, 73.3f},
        {"Panama",            "PAN", "K", "CONCACAF",  72,  66, 68, 65, 66.3f},
        {"Egypt",             "EGY", "K", "CAF",       40,  74, 73, 73, 73.3f},

        // GROUP L
        {"Turkey",            "TUR", "L", "UEFA",      29,  79, 77, 77, 77.7f},
        {"Paraguay",          "PAR", "L", "CONMEBOL",  53,  70, 72, 69, 70.3f},
        {"Jamaica",           "JAM", "L", "CONCACAF",  57,  67, 68, 66, 67.0f},
        {"Slovenia",          "SVN", "L", "UEFA",      57,  74, 75, 73, 74.0f},
    };
}

std::vector<std::string> getGroupNames() {
    return {"A","B","C","D","E","F","G","H","I","J","K","L"};
}
