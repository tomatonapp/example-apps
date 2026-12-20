/**
 * The clock a view change is played on (`fe/view/view_change_clock.ts`), with
 * frames and timers the test moves by hand: what is drawn at each frame,
 * each cue once when its time comes, the moments told as they come, the end
 * told once, a skip that ends it without telling, and a hidden page's view
 * change ended by its timer.
 */
import { describe, expect, it } from 'vitest';
import { type Frames, type PlayedCue, startViewChange } from '../fe/view/view_change_clock.ts';
import { type StageDrawing, type ViewChangeMoments, timelineOf } from '../fe/view/view_change_timeline.ts';
import { type PlayedViewChange, viewChangeOf } from '../fe/view/view_changes.ts';
import { viewOf } from './view_fixtures.ts';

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
			const due = [...timers.entries()].filter(([, timer]) => timer.at <= now);
			for (const [id, timer] of due) {
				timers.delete(id);
				timer.onTimer();
			}
		},
		waitingCount: () => frames.size + timers.size,
	};
};

/** A view change of the nectar being shared, with a sip for each of two bees, a bloom and an opening. */
const SHARING: PlayedViewChange = viewChangeOf({
	previousView: viewOf({ at: [1, 7], scene: 2, tried: [1, 7] }),
	view: viewOf({ at: [1, 7], scene: 3, tried: [1, 7], gain: [3, 5], carried: [3, 5], size: [1, 2, 1, 1, 1, 1, 1, 2, 1], phase: [0, 1, 2, 3, 0, 1, 2, 3, 0] }),
	result: undefined,
}) as PlayedViewChange;

/** What a run of the clock handed out. */
const runOf = (frames: Frames) => {
	const drawn: Array<StageDrawing> = [];
	const cues: Array<PlayedCue> = [];
	const moments: Array<ViewChangeMoments> = [];
	let overCount = 0;
	const timeline = timelineOf({ viewChange: SHARING, isReducedMotion: false });
	const running = startViewChange({ timeline, frames, draw: (drawing) => drawn.push(drawing), playCue: (cue) => cues.push(cue), onMoments: (now) => moments.push(now), onOver: () => overCount++ });
	return { drawn, cues, moments, overCount: () => overCount, running, timeline };
};

describe('a view change on the clock', () => {
	it('draws its first frame at once, tells its first moments, and asks for the next frame', () => {
		const frames = makeHandFrames();
		const { drawn, moments, overCount } = runOf(frames);
		expect(drawn).toHaveLength(1);
		expect(moments).toEqual([{ hasCounts: false, hasResult: false }]);
		expect(overCount()).toBe(0);
		expect(frames.waitingCount()).toBe(2);
	});

	it('plays each cue once when its time comes, and tells the moments as they come', () => {
		const frames = makeHandFrames();
		const { cues, moments, timeline } = runOf(frames);
		for (let elapsed = 0; elapsed < timeline.duration * 1000 + 200; elapsed += 50) {
			frames.frameAfter(50);
		}
		expect(cues.map((cue) => cue.sound).sort()).toEqual(timeline.cues.map((cue) => cue.sound).sort());
		expect(cues.every((cue) => cue.isInTime)).toBe(true);
		expect(moments.at(-1)).toEqual({ hasCounts: true, hasResult: false });
		expect(moments).toHaveLength(2);
	});

	it('tells its end once, with nothing asked for after it', () => {
		const frames = makeHandFrames();
		const { overCount, timeline } = runOf(frames);
		frames.frameAfter(timeline.duration * 1000 + 10);
		expect(overCount()).toBe(1);
		frames.frameAfter(100);
		frames.sleepFor(5000);
		expect(overCount()).toBe(1);
		expect(frames.waitingCount()).toBe(0);
	});

	it('draws the view change at its end on its last frame', () => {
		const frames = makeHandFrames();
		const { drawn, timeline } = runOf(frames);
		frames.frameAfter(timeline.duration * 1000 + 10);
		expect(drawn.at(-1)).toEqual(timeline.drawingAt(timeline.duration));
	});

	it('stops at a skip, where it is, drawing, playing and telling nothing more, and not telling its end', () => {
		const frames = makeHandFrames();
		const { drawn, cues, overCount, running } = runOf(frames);
		frames.frameAfter(100);
		const drawnBefore = drawn.length;
		const cuesBefore = cues.length;
		expect(running.skip()).toBe(true);
		frames.frameAfter(5000);
		frames.sleepFor(5000);
		expect(drawn).toHaveLength(drawnBefore);
		expect(cues).toHaveLength(cuesBefore);
		expect(overCount()).toBe(0);
		expect(running.skip()).toBe(false);
		expect(frames.waitingCount()).toBe(0);
	});

	it('is ended by its timer when the page is hidden and gets no frames, the cues it passed too late to be heard', () => {
		const frames = makeHandFrames();
		const { cues, overCount, timeline } = runOf(frames);
		frames.sleepFor(timeline.duration * 1000 + 1000);
		expect(overCount()).toBe(1);
		const late = cues.filter((cue) => !cue.isInTime);
		expect(late.length).toBeGreaterThan(0);
		expect(frames.waitingCount()).toBe(0);
	});
});
