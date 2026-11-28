import {mountTranslationMachine} from './translation-machine.js';

/** Third stop: two printed examples lead to the official English song title. */
export function mountWishPuzzle(container,options={}){
  return mountTranslationMachine(container,options);
}

export {prepareTranslationPaper} from './translation-machine.js';
