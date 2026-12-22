// Default scorer used by the rooms. To use a database later, build your own scorer:
//   createScorer({config: loadedConfig, ratingProvider: (player, cfg) => ({rating, basis})})
import {createScorer} from "./engine.js";
export {createScorer,validateConfig,CATEGORIES} from "./engine.js";
export {DEFAULT_CONFIG} from "./config.js";
export {defaultRatingProvider,statsRating} from "./ratings.js";
const scorer=createScorer();
export const computeResults=input=>scorer.compute(input);
