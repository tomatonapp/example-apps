/**
 * The cues of a view change (`cue_track.ts`): when each plays, where its sound
 * starts so that its hit lands on its moment, and when it is too late to be
 * heard. The hits are made up (`MADE_UP_SOUND_HITS`), so that this holds
 * whatever the sounds'.
 */
import { describe, expect, it } from 'vitest';
import { type CueTrack, cuesDueOf, isCueTooLate, isTrackOver, LATEST_CUE_SECONDS, makeCueTrack, startOfCue, withCuesPassed } from '../fe/view/cue_track.ts';
import type { Cue } from '../fe/view/view_change_timeline.ts';
import { MADE_UP_SOUND_HITS as SOUND_HITS } from './view_fixtures.ts';

/** Cues of sounds whose hits fall near their starts, out of order. */
const knocks: ReadonlyArray<Cue> = [
	{ at: 0.9, sound: 'fish' },
	{ at: 0.1, sound: 'slide' },
	{ at: 0.5, sound: 'fish' },
	{ at: 0.503, sound: 'bump' },
];

const trackOf = (cues: ReadonlyArray<Cue>): CueTrack => makeCueTrack({ cues, soundHits: SOUND_HITS });

/** The sounds played when the view change's time is read at each of `times`, in turn. */
const soundsPlayedAt = ({ track, times }: { readonly track: CueTrack; readonly times: ReadonlyArray<number> }): ReadonlyArray<ReadonlyArray<string>> => {
	let current = track;
	return times.map((time) => {
		const due = cuesDueOf({ track: current, time });
		current = withCuesPassed({ track: current, cues: due });
		return due.map((cue) => cue.sound);
	});
};

describe('a cue track', () => {
	it("plays each cue once, when the time passes its sound's start, the earliest first", () => {
		expect(soundsPlayedAt({ track: trackOf(knocks), times: [0, 0.1, 0.3, 0.5, 0.6, 1, 1.2] })).toEqual([[], ['slide'], [], ['fish', 'bump'], [], ['fish'], []]);
	});

	it('plays every cue a long frame passed', () => {
		expect(soundsPlayedAt({ track: trackOf(knocks), times: [0.05, 0.05, 0.95] })).toEqual([[], [], ['slide', 'fish', 'bump', 'fish']]);
	});

	it('is over once every cue has played or been passed by', () => {
		const track = trackOf(knocks);
		expect([isTrackOver(track), isTrackOver(withCuesPassed({ track, cues: track.cues }))]).toEqual([false, true]);
	});
});

describe("a cue's start", () => {
	it('is as long before its moment as its hit is into its sound', () => {
		expect(startOfCue({ cue: { at: 1.7, sound: 'result' }, soundHits: SOUND_HITS })).toBeCloseTo(1.7 - (SOUND_HITS.result ?? 0), 10);
	});

	it('is its moment for a sound whose hit is not known', () => {
		expect(startOfCue({ cue: { at: 0.5, sound: 'fish' }, soundHits: {} })).toBe(0.5);
	});
});

describe('a cue reached late', () => {
	const land: Cue = { at: 0.45, sound: 'fish' };
	const start = startOfCue({ cue: land, soundHits: SOUND_HITS });

	it('is heard when it is reached within a few frames of its start', () => {
		expect([isCueTooLate({ cue: land, time: start, soundHits: SOUND_HITS }), isCueTooLate({ cue: land, time: start + LATEST_CUE_SECONDS - 0.01, soundHits: SOUND_HITS })]).toEqual([false, false]);
	});

	it('is too late to be heard when its start was passed long ago, as when the frame was hidden', () => {
		expect(isCueTooLate({ cue: land, time: start + 2, soundHits: SOUND_HITS })).toBe(true);
	});

	it("is measured from the view change's start for a sound that would have started before it, so the sound of a view change begins with it", () => {
		const early: Cue = { at: 0.1, sound: 'result' };
		expect([startOfCue({ cue: early, soundHits: SOUND_HITS }) < 0, isCueTooLate({ cue: early, time: 0.1, soundHits: SOUND_HITS })]).toEqual([true, false]);
	});
});
