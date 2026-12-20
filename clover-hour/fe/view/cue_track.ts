/**
 * The cues of one view change, played in time with it: each plays once, when
 * its time comes, however late a frame of the page is. Plain data: every
 * change gives a new track.
 */
import type { Cue } from './view_change_timeline.ts';

export interface CueTrack {
	/** The cues, from the earliest. */
	readonly cues: ReadonlyArray<Cue>;
	/** Which of them, by their place in `cues`, have played or been passed by. */
	readonly passed: ReadonlySet<number>;
}

/** A track of `cues`, none played yet. */
export const makeCueTrack = (cues: ReadonlyArray<Cue>): CueTrack => ({ cues: [...cues].sort((left, right) => left.at - right.at), passed: new Set() });

/** The cues whose time the view change's `time` has reached and that have not played yet, from the earliest. */
export const cuesDueOf = ({ track, time }: { readonly track: CueTrack; readonly time: number }): ReadonlyArray<Cue> => track.cues.filter((cue, place) => !track.passed.has(place) && cue.at <= time);

/** How long after its time a cue may still be heard, in seconds: a few frames more than a slow frame of the page. */
export const LATEST_CUE_SECONDS = 0.2;

/** Whether `cue`, due at `time`, is too late to be heard, as when the page was hidden and its frames stopped. */
export const isCueTooLate = ({ cue, time }: { readonly cue: Cue; readonly time: number }): boolean => time - cue.at > LATEST_CUE_SECONDS;

/** The track once `cues` of it have played or been passed by. */
export const withCuesPassed = ({ track, cues }: { readonly track: CueTrack; readonly cues: ReadonlyArray<Cue> }): CueTrack => ({
	...track,
	passed: new Set([...track.passed, ...cues.map((cue) => track.cues.indexOf(cue))]),
});
