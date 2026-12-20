/** The cues of one view change (`fe/view/cue_track.ts`): each plays once, when its time comes, and one that is too late is told so. */
import { describe, expect, it } from 'vitest';
import { LATEST_CUE_SECONDS, cuesDueOf, isCueTooLate, makeCueTrack, withCuesPassed } from '../fe/view/cue_track.ts';
import type { Cue } from '../fe/view/view_change_timeline.ts';

const CUES: ReadonlyArray<Cue> = [
	{ sound: 'sip', at: 1.2 },
	{ sound: 'buzz', at: 0.05, volume: 0.5 },
	{ sound: 'bloom', at: 1.2 },
];

describe('a cue track', () => {
	it('holds the cues from the earliest', () => {
		expect(makeCueTrack(CUES).cues.map((cue) => cue.sound)).toEqual(['buzz', 'sip', 'bloom']);
	});

	it('gives the cues whose time has come, and none before', () => {
		const track = makeCueTrack(CUES);
		expect(cuesDueOf({ track, time: 0 })).toEqual([]);
		expect(cuesDueOf({ track, time: 0.05 }).map((cue) => cue.sound)).toEqual(['buzz']);
		expect(cuesDueOf({ track, time: 5 }).map((cue) => cue.sound)).toEqual(['buzz', 'sip', 'bloom']);
	});

	it('gives each cue once: not again once it has played, though two have the same time', () => {
		let track = makeCueTrack(CUES);
		const first = cuesDueOf({ track, time: 1.3 });
		track = withCuesPassed({ track, cues: first });
		expect(first).toHaveLength(3);
		expect(cuesDueOf({ track, time: 2 })).toEqual([]);
		const partial = withCuesPassed({ track: makeCueTrack(CUES), cues: [makeCueTrack(CUES).cues[1] as Cue] });
		expect(cuesDueOf({ track: partial, time: 2 }).map((cue) => cue.sound)).toEqual(['buzz', 'bloom']);
	});

	it('leaves the cues it was given as they were', () => {
		const given = [...CUES];
		makeCueTrack(given);
		expect(given).toEqual(CUES);
	});
});

describe('a cue that is late', () => {
	it('is heard within a few frames of its time, and not after', () => {
		const cue: Cue = { sound: 'sip', at: 1 };
		expect(isCueTooLate({ cue, time: 1 })).toBe(false);
		expect(isCueTooLate({ cue, time: 1 + LATEST_CUE_SECONDS })).toBe(false);
		expect(isCueTooLate({ cue, time: 1 + LATEST_CUE_SECONDS + 0.01 })).toBe(true);
	});
});
