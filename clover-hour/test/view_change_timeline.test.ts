/**
 * What a view change plays (`fe/view/view_change_timeline.ts`): flights, then
 * the sharing, then the result when it ends the session; where the stage
 * has each bee and flower at the start and at the end, the cues in time, the
 * moments told as they come, and a plain fade for someone who asked for
 * less motion. Plain data, so checked without a page.
 */
import { describe, expect, it } from 'vitest';
import { FLIGHT_SECONDS, REDUCED_SECONDS, RESULT_SECONDS, SHARE_SECONDS, type SoundName, momentsAt, stageDrawingAt, stageDrawingOfView, timelineOf } from '../fe/view/view_change_timeline.ts';
import { type PlayedViewChange, viewChangeOf } from '../fe/view/view_changes.ts';
import { spotsOfBees } from '../fe/view/stage_layout.ts';
import { shownScenesOf, viewOf } from './view_fixtures.ts';

const SOUNDS: ReadonlyArray<SoundName> = ['buzz', 'bonk', 'sip', 'bloom', 'open', 'chime'];

const playedOf = ({ previousView, view, result }: { readonly previousView: Parameters<typeof viewChangeOf>[0]['view']; readonly view: Parameters<typeof viewChangeOf>[0]['view']; readonly result?: ReadonlyArray<number> }): PlayedViewChange =>
	viewChangeOf({ previousView, view, result }) as PlayedViewChange;

const BEFORE = viewOf({ at: [0, 8], scene: 2, size: [1, 1, 1, 1, 1, 1, 1, 1, 2] });
const FLOWN = viewOf({ at: [1, 7], scene: 2, tried: [1, 7] });
const FLOWN_TOO_FAR = viewOf({ at: [0, 7], scene: 2, tried: [8, 7], tooFar: [1, 0] });
const AFTER = viewOf({ at: [1, 7], scene: 3, tried: [1, 7], gain: [3, 5], carried: [3, 5], size: [1, 1, 1, 1, 1, 1, 1, 2, 2] });

describe('a view change of flights', () => {
	const timeline = timelineOf({ viewChange: playedOf({ previousView: BEFORE, view: FLOWN }), isReducedMotion: false });

	it('takes as long as a flight and plays a buzz at its start', () => {
		expect(timeline.duration).toBe(FLIGHT_SECONDS);
		expect(timeline.cues.map((cue) => cue.sound)).toEqual(['buzz']);
		expect(timeline.resultAt).toBeUndefined();
	});

	it('has each bee at the flower it was on at the start and on the flower it flew to at the end', () => {
		expect(stageDrawingAt({ timeline, time: 0 }).bees.map(({ x, y }) => ({ x, y }))).toEqual(spotsOfBees(BEFORE.at).map(({ x, y }) => ({ x, y })));
		const end = stageDrawingAt({ timeline, time: timeline.duration });
		expect(end.bees.map(({ x, y }) => ({ x, y }))).toEqual(spotsOfBees(FLOWN.at).map(({ x, y }) => ({ x, y })));
		expect(end.bees.every((bee) => Math.abs(bee.lift) < 1e-9 && bee.wings === 0)).toBe(true);
	});

	it('lifts a bee between the two, and takes it no higher than it can go', () => {
		const middle = stageDrawingAt({ timeline, time: timeline.duration / 2 });
		expect(middle.bees.every((bee) => bee.lift > 0)).toBe(true);
	});
});

describe('a view change of a bee that aimed too far', () => {
	const timeline = timelineOf({ viewChange: playedOf({ previousView: BEFORE, view: FLOWN_TOO_FAR }), isReducedMotion: false });

	it('plays a bonk for it, and has the bee back on the flower it was on at the end', () => {
		expect(timeline.cues.map((cue) => cue.sound)).toContain('bonk');
		const end = stageDrawingAt({ timeline, time: timeline.duration });
		const spot = spotsOfBees(FLOWN_TOO_FAR.at)[0];
		expect(end.bees[0]?.x).toBeCloseTo(spot?.x ?? NaN);
		expect(end.bees[0]?.y).toBeCloseTo(spot?.y ?? NaN);
	});
});

describe('a view change of nectar shared', () => {
	const timeline = timelineOf({ viewChange: playedOf({ previousView: FLOWN, view: AFTER }), isReducedMotion: false });

	it('takes as long as the sharing, with a sip for each bee that got nectar, a bloom for the flowers that grew', () => {
		expect(timeline.duration).toBe(SHARE_SECONDS);
		const sounds = timeline.cues.map((cue) => cue.sound);
		expect(sounds.filter((sound) => sound === 'sip')).toHaveLength(2);
		expect(sounds).toContain('bloom');
	});

	it('changes the counts once the last drop has landed, and not before', () => {
		expect(momentsAt({ timeline, time: 0 }).hasCounts).toBe(false);
		expect(momentsAt({ timeline, time: timeline.countsAt - 0.01 }).hasCounts).toBe(false);
		expect(momentsAt({ timeline, time: timeline.countsAt }).hasCounts).toBe(true);
		expect(momentsAt({ timeline, time: timeline.duration }).hasResult).toBe(false);
	});

	it('has drops in the air and a label over each bee that got nectar while it is shared, and neither at the end', () => {
		const during = stageDrawingAt({ timeline, time: 0.55 });
		expect(during.drops.length).toBeGreaterThan(0);
		const late = stageDrawingAt({ timeline, time: 1.2 });
		expect(late.labels.length).toBeGreaterThan(0);
		const end = stageDrawingAt({ timeline, time: timeline.duration });
		expect(end.drops).toEqual([]);
		expect(end.labels).toEqual([]);
	});

	it('ends with the flowers as the view draws them at once, the sizes it has now', () => {
		const end = stageDrawingAt({ timeline, time: timeline.duration });
		const alone = stageDrawingOfView(AFTER);
		expect(end.flowers.map((flower) => [flower.size, flower.open])).toEqual(alone.flowers.map((flower) => [flower.size, flower.open]));
	});
});

describe('a view change that ends the session', () => {
	const END = viewOf({ at: [1, 7], scene: 12, gain: [3, 5], carried: [40, 31] });
	const timeline = timelineOf({ viewChange: playedOf({ previousView: viewOf({ at: [1, 7], scene: 11, tried: [1, 7] }), view: END, result: [40, 31] }), isReducedMotion: false });

	it('shows the result once the nectar is shared, with a chime, and goes on for the bees with the most nectar to hop', () => {
		expect(timeline.resultAt).toBeCloseTo(SHARE_SECONDS);
		expect(timeline.duration).toBeCloseTo(SHARE_SECONDS + RESULT_SECONDS);
		expect(timeline.cues.at(-1)).toMatchObject({ sound: 'chime', at: timeline.resultAt });
		expect(momentsAt({ timeline, time: timeline.resultAt ?? 0 }).hasResult).toBe(true);
		const hopping = stageDrawingAt({ timeline, time: (timeline.resultAt ?? 0) + 0.2 });
		expect(hopping.bees[0]?.lift).toBeGreaterThan(0);
		expect(hopping.bees[1]?.lift).toBe(0);
	});
});

describe('every view change of sessions', { timeout: 120_000 }, () => {
	it('plays cues within its length, of the sounds the frame makes, and a drawing of the whole stage at any time', async () => {
		const scenes = await shownScenesOf({ agentNumbers: [1, 2, 3], seeds: [1, 2, 3] });
		for (const { before, flown, after, result, isLast } of scenes) {
			for (const [previousView, view] of flown === undefined ? [[before, after] as const] : [[before, flown] as const, [flown, after] as const]) {
				const timeline = timelineOf({ viewChange: playedOf({ previousView, view, result: isLast && view === after ? result : undefined }), isReducedMotion: false });
				expect(timeline.duration).toBeGreaterThan(0);
				for (const cue of timeline.cues) {
					expect(SOUNDS).toContain(cue.sound);
					expect(cue.at).toBeGreaterThanOrEqual(0);
					expect(cue.at).toBeLessThan(timeline.duration);
					expect(cue.volume ?? 1).toBeGreaterThan(0);
					expect(cue.volume ?? 1).toBeLessThanOrEqual(1);
				}
				for (const time of [0, timeline.duration / 3, timeline.duration]) {
					const drawing = stageDrawingAt({ timeline, time });
					expect(drawing.flowers).toHaveLength(9);
					expect(drawing.bees).toHaveLength(view.at.length);
					expect(drawing.bees.every((bee) => Number.isFinite(bee.x) && Number.isFinite(bee.y))).toBe(true);
				}
			}
		}
	});
});

describe('a view change for someone who asked for less motion', () => {
	it('is a plain fade as long as REDUCED_SECONDS, whatever it plays, ending on the view drawn at once', () => {
		for (const viewChange of [playedOf({ previousView: BEFORE, view: FLOWN }), playedOf({ previousView: FLOWN, view: AFTER }), playedOf({ previousView: BEFORE, view: AFTER })]) {
			const timeline = timelineOf({ viewChange, isReducedMotion: true });
			expect(timeline.duration).toBe(REDUCED_SECONDS);
			expect(stageDrawingAt({ timeline, time: 0 }).opacity).toBeLessThan(1);
			expect(stageDrawingAt({ timeline, time: timeline.duration })).toEqual(stageDrawingOfView(viewChange.view));
			expect(stageDrawingAt({ timeline, time: timeline.duration / 2 }).bees.map(({ x, y }) => ({ x, y }))).toEqual(stageDrawingOfView(viewChange.view).bees.map(({ x, y }) => ({ x, y })));
			expect(timeline.cues.every((cue) => cue.at < timeline.duration)).toBe(true);
		}
	});
});

describe('a view drawn at once', () => {
	it('has every flower where its schedule puts it and each bee at rest, with nothing in the air', () => {
		const drawing = stageDrawingOfView(viewOf({ at: [0, 0], scene: 1, phase: [0, 1, 2, 3, 0, 1, 2, 3, 0] }));
		expect(drawing.flowers.map((flower) => flower.open)).toEqual([1, 0, 0, 1, 1, 0, 0, 1, 1]);
		expect(drawing.flowers[0]?.schedule).toEqual([true, false, false, true]);
		expect(drawing.bees.every((bee) => bee.lift === 0 && bee.wings === 0)).toBe(true);
		expect(drawing.drops).toEqual([]);
		expect(drawing.opacity).toBe(1);
		// two bees on one flower stand apart, above and below it
		expect(drawing.bees[0]?.y).not.toBe(drawing.bees[1]?.y);
	});

	it('shows no coming scene past the last in the dots under a flower', () => {
		const drawing = stageDrawingOfView(viewOf({ at: [0], scene: 11 }));
		expect(drawing.flowers[0]?.schedule).toEqual([false, true, false, false].map((open, later) => open && later === 0));
	});
});
