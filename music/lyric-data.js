import {BIRTHDAY_LYRICS} from './birthday-lyrics.js';
// Each track uses its own source media clock. Birthday is the V13 partial local transcription.
import {EVERYDAY_LYRICS} from '../puzzles/everyday-lyrics.js';
export const LYRIC_CUES={everyday:EVERYDAY_LYRICS,joy:[],birthday:BIRTHDAY_LYRICS,yellow:[]};
export function cueAt(id,time){return LYRIC_CUES[id]?.find(c=>time>=c.start&&time<c.end)||null;}
