/**
 * The cues of one view change, played in time with it: each plays once, when
 * its sound's start comes, however late a frame of the page is. Plain data:
 * every change gives a new track.
 */
import type { Cue, SoundHits } from './view_change_timeline.ts';

export interface CueTrack {
	/** The cues, from the one whose hit lands earliest. */
	readonly cues: ReadonlyArray<Cue>;
	/** How far into each sound its hit is: `SOUND_HITS`. */
	readonly soundHits: SoundHits;
	/** Which of them, by their place in `cues`, have played or been passed by. */
	readonly passed: ReadonlySet<number>;
}

/** A track of `cues`, none played yet, whose sounds' hits are `soundHits`. */
export const makeCueTrack = ({ cues, soundHits }: { readonly cues: ReadonlyArray<Cue>; readonly soundHits: SoundHits }): CueTrack => ({
	cues: [...cues].sort((left, right) => left.at - right.at),
	soundHits,
	passed: new Set(),
});

/** When in the view change the sound of `cue` starts: as long before its moment as its hit is into it, so that the hit lands on the moment. */
export const startOfCue = ({ cue, soundHits }: { readonly cue: Cue; readonly soundHits: SoundHits }): number => cue.at - (soundHits[cue.sound] ?? 0);

/** The cues whose start the view change's `time` has reached and that have not played yet, from the earliest. */
export const cuesDueOf = ({ track, time }: { readonly track: CueTrack; readonly time: number }): ReadonlyArray<Cue> =>
	track.cues.filter((cue, place) => !track.passed.has(place) && startOfCue({ cue, soundHits: track.soundHits }) <= time);

/** How long after its start a cue may still be heard, in seconds: a few frames more than a slow frame of the page. */
export const LATEST_CUE_SECONDS = 0.2;

/** Whether `cue`, due at `time`, is too late to be heard: its start, or the view change's own when it starts before, is more than `LATEST_CUE_SECONDS` ago, as when the page was hidden and its frames stopped. */
export const isCueTooLate = ({ cue, time, soundHits }: { readonly cue: Cue; readonly time: number; readonly soundHits: SoundHits }): boolean =>
	time - Math.max(0, startOfCue({ cue, soundHits })) > LATEST_CUE_SECONDS;

/** The track once `cues` of it have played or been passed by. */
export const withCuesPassed = ({ track, cues }: { readonly track: CueTrack; readonly cues: ReadonlyArray<Cue> }): CueTrack => ({
	...track,
	passed: new Set([...track.passed, ...cues.map((cue) => track.cues.indexOf(cue))]),
});

/** Whether every cue of the track has played or been passed by. */
export const isTrackOver = (track: CueTrack): boolean => track.passed.size >= track.cues.length;
