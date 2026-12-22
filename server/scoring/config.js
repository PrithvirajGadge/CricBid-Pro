// Scoring configuration. Change values here (or pass your own config to createScorer) without touching the engine.
export const DEFAULT_CONFIG={
  // Category weights. They must add up to 100.
  weights:{batting:30,bowling:25,allRounder:15,balance:15,quality:10,efficiency:5},
  // Used only when a player has no verified statistics. These are curator tiers (src/data/roster.js), NOT real statistics.
  tierRating:{3:90,2:75,1:60},
  // How much of a player's rating counts towards batting or bowling strength, by role.
  battingFactor:{Batter:1,Wicketkeeper:0.95,"All-rounder":0.75,Bowler:0},
  bowlingFactor:{Bowler:1,"All-rounder":0.75,Batter:0,Wicketkeeper:0},
  // Expected squad size scales with the auction size: lots / franchises * factor, kept between min and max.
  squadTarget:{perFranchiseFactor:1.5,min:3,max:15},
  // Share of the target squad expected in each role.
  roleShare:{batting:0.4,bowling:0.35,allRounder:0.2,pureBatters:0.3},
  // Auction efficiency: fair price = base price x multiplier for the player's tier. Paying the fair price scores 80/100.
  fairValueMultiplier:{3:5.5,2:3,1:1.7},
  efficiencyCap:1.25,
  // Used only for players that have verified statistics.
  experienceMatchesCap:150,
  statsRating:{averageCap:50,strikeRateCap:180,wicketsPerMatchCap:1.5,economyBest:6,economyWorst:11},
  // Applied in order when total scores are equal. If every value is equal, the franchises share the rank (joint winners).
  tieBreakers:["batting","bowling","allRounder","balance","quality","efficiency"],
  decimals:2
};
