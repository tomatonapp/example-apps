/**
 * The clock a view change is played on (`view_change_clock.ts`), with frames and timers
 * the test moves by hand: what is drawn at each frame, each cue once when
 * its start comes, the moments told as they come, the end told once, a
 * skip that ends it without telling, and a hidden page's view change ended by its
 * timer.
 */
import { describe, expect, it } from 'vitest';
import { type Frames, type PlayedCue, startViewChange } from '../fe/view/view_change_clock.ts';
import { EVERY_MOMENT, type StageDrawing, stageDrawingAt, stageDrawingOfView, type ViewChangeMoments, timelineOf } from '../fe/view/view_change_timeline.ts';
import { startOfCue } from '../fe/view/cue_track.ts';
import { MADE_UP_SOUND_HITS as SOUND_HITS, viewChangeWhere } from './view_fixtures.ts';

/** Frames and timers moved by hand. */
interface HandFrames extends Frames {
	/** Moves the clock on by `milliseconds` and runs the frame asked for, if one is. */
	readonly frameAfter: (milliseconds: number) => void;
	/** Moves the clock on by `milliseconds` with no frame, as a hidden page does, and runs each timer that is due. */
	readonly sleepFor: (milliseconds: number) => void;
	/** How many frames and timers are still asked for. */
	readonly waitingCount: () => number;
}

const makeHandFrames = (): HandFrames => {
	let now = 1000;
	let nextId = 1;
	const frames = new Map<number, () => void>();
	const timers = new Map<number, { readonly at: number; readonly onTimer: () => void }>();
	return {
		now: () => now,
		requestFrame: (onFrame) => {
			frames.set(nextId, onFrame);
			return nextId++;
		},
		cancelFrame: (frame) => void frames.delete(frame),
		setTimer: ({ onTimer, milliseconds }) => {
			timers.set(nextId, { at: now + milliseconds, onTimer });
			return nextId++;
		},
		clearTimer: (timer) => void timers.delete(timer),
		frameAfter: (milliseconds) => {
			now += milliseconds;
			const asked = [...frames.entries()];
			frames.clear();
			for (const [, onFrame] of asked) {
				onFrame();
			}
		},
		sleepFor: (milliseconds) => {
			now += milliseconds;
			for (const [id, timer] of [...timers.entries()]) {
				if (timer.at <= now) {
					timers.delete(id);
					timer.onTimer();
				}
			}
		},
		waitingCount: () => frames.size + timers.size,
	};
};

const viewChange = viewChangeWhere((candidate) => candidate.result === undefined && candidate.seenAction.slides.length > 1 && candidate.seenAction.slides.some((slide) => slide.fish > 0));
const timeline = timelineOf({ viewChange, isReducedMotion: false, soundHits: SOUND_HITS });

/** A view change started on hand-moved frames, with everything it did kept. */
const started = () => {
	const frames = makeHandFrames();
	const drawn: Array<StageDrawing> = [];
	const cues: Array<PlayedCue> = [];
	const moments: Array<ViewChangeMoments> = [];
	let overCount = 0;
	const running = startViewChange({ timeline, soundHits: SOUND_HITS, frames, draw: (drawing) => drawn.push(drawing), playCue: (cue) => cues.push(cue), onMoments: (now) => moments.push(now), onOver: () => (overCount += 1) });
	return { frames, drawn, cues, moments, running, overCount: () => overCount };
};

describe('a view change on the clock', () => {
	it('draws its first frame at once, with no moment come and no sound', () => {
		const { drawn, cues, moments, overCount } = started();
		expect(drawn).toEqual([stageDrawingAt({ timeline, time: 0 })]);
		expect([cues, moments, overCount()]).toEqual([[], [{ hasCounts: false, hasResult: false }], 0]);
	});

	it('draws the stage as the timeline has it at each frame', () => {
		const { frames, drawn } = started();
		frames.frameAfter(100);
		frames.frameAfter(250);
		expect(drawn.slice(1)).toEqual([stageDrawingAt({ timeline, time: 0.1 }), stageDrawingAt({ timeline, time: 0.35 })]);
	});

	it("plays each cue once, at the first frame at or after its sound's start, in time", () => {
		const { frames, cues } = started();
		for (let frame = 0; frame < 200; frame += 1) {
			frames.frameAfter(1000 / 60);
		}
		const byStart = [...timeline.cues].sort((one, other) => startOfCue({ cue: one, soundHits: SOUND_HITS }) - startOfCue({ cue: other, soundHits: SOUND_HITS }));
		expect(cues.map(({ sound }) => sound)).toEqual(byStart.map(({ sound }) => sound));
		for (const [place, played] of cues.entries()) {
			const cue = byStart[place]!;
			expect([played.at, played.startAt, played.volume, played.isInTime]).toEqual([cue.at, startOfCue({ cue, soundHits: SOUND_HITS }), cue.volume ?? 1, true]);
			expect(played.time - played.startAt).toBeGreaterThanOrEqual(0);
			expect(played.time - played.startAt).toBeLessThan(0.017);
		}
	});

	it('tells each moment as it comes, and the end once, with the view drawn last', () => {
		const { frames, drawn, moments, overCount } = started();
		frames.frameAfter(timeline.countsAt * 1000 - 20);
		expect(moments).toHaveLength(1);
		frames.frameAfter(30);
		expect(moments.at(-1)).toEqual({ hasCounts: true, hasResult: false });
		frames.frameAfter(timeline.duration * 1000);
		frames.frameAfter(100);
		expect([moments.at(-1), overCount(), drawn.at(-1), frames.waitingCount()]).toEqual([EVERY_MOMENT, 1, stageDrawingOfView(viewChange.view), 0]);
	});

	it('skipped, draws and plays nothing more, and never tells its end', () => {
		const { frames, drawn, cues, running, overCount } = started();
		frames.frameAfter(100);
		expect(running.skip()).toBe(true);
		frames.frameAfter(2000);
		frames.sleepFor(5000);
		const cuesBeforeSkip = timeline.cues.filter((cue) => startOfCue({ cue, soundHits: SOUND_HITS }) <= 0.1).length;
		expect([drawn.length, cues.length, overCount(), frames.waitingCount(), running.skip()]).toEqual([2, cuesBeforeSkip, 0, 0, false]);
	});

	it('says it was over already when it is skipped after its end', () => {
		const { frames, running } = started();
		frames.frameAfter(timeline.duration * 1000 + 1);
		expect(running.skip()).toBe(false);
	});

	it('is ended by its timer on a page that gets no frames, its cues passed by as too late to be heard', () => {
		const { frames, drawn, cues, overCount } = started();
		frames.sleepFor(timeline.duration * 1000 + 300);
		expect([overCount(), drawn.at(-1), frames.waitingCount()]).toEqual([1, stageDrawingOfView(viewChange.view), 0]);
		expect(cues.map(({ isInTime }) => isInTime)).toEqual(timeline.cues.map(() => false));
	});
});
