import {BIRTHDAY_LYRICS} from './birthday-lyrics.js';
import {JOY_LYRICS} from './joy-lyrics.js';
import {YELLOW_LYRICS} from './yellow-lyrics.js';
import {EVERYDAY_LYRICS} from '../puzzles/everyday-lyrics.js';
// Every cue is in its actual shipped media file's clock, not the album clock.
export const LYRIC_CUES={everyday:EVERYDAY_LYRICS,joy:JOY_LYRICS,birthday:BIRTHDAY_LYRICS,yellow:YELLOW_LYRICS};
export function cueAt(id,time){return LYRIC_CUES[id]?.find(c=>time>=c.start&&time<c.end)||null;}
export const LYRIC_META={
 joy:{file:'music/audio/joy-short-intro.m4a',duration:237.958,trimmedStart:20.13,review:'editorial-draft',instrumental:[[72,89.72],[158.86,168],[210.48,237.958]]},
 birthday:{file:'music/audio/birthday-original.m4a',duration:220.52,review:'editorial-draft',instrumental:[[0,13.92],[190.5,213.86],[217.96,220.52]]},
 everyday:{file:'music/audio/everyday-short-intro.m4a',review:'existing-local-transcript'},
 yellow:{file:'music/audio/yellow-close-to-you-live2024.mp3',duration:242.987,review:'editorial-draft',unconfirmed:[[79.1,83],[214,218]],instrumental:[[228.28,242.987]]}
};
