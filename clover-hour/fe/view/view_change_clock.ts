/**
 * The clock a view change is played on: one loop over the page's frames that,
 * at each, draws the stage as the view change's timeline has it at that time,
 * plays the cues whose time has come, and says which moments of the view
 * change have come, until the view change is over. Its frames and timers are
 * handed to it, so it is checked without a page.
 *
 * A page that is hidden gets no frames, so a timer ends the view change all
 * the same once it has lasted its length; the cues it passed by then are too
 * late to be heard.
 */
import { cuesDueOf, isCueTooLate, makeCueTrack, withCuesPassed } from './cue_track.ts';
import { type Cue, momentsAt, type StageDrawing, stageDrawingAt, type ViewChangeMoments, type ViewChangeTimeline } from './view_change_timeline.ts';

/** The page's frames and timers, as a browser has them. */
export interface Frames {
	/** The time now, in milliseconds. */
	readonly now: () => number;
	readonly requestFrame: (onFrame: () => void) => number;
	readonly cancelFrame: (frame: number) => void;
	readonly setTimer: (options: { readonly onTimer: () => void; readonly milliseconds: number }) => number;
	readonly clearTimer: (timer: number) => void;
}

/** A cue whose time came: its sound, the view change's time when it did, and whether that was in time to be heard. */
export interface PlayedCue {
	readonly sound: Cue['sound'];
	readonly volume: number;
	readonly at: number;
	readonly time: number;
	readonly isInTime: boolean;
}

/** What playing a view change is given. */
export interface ViewChangeRun {
	readonly timeline: ViewChangeTimeline;
	readonly frames: Frames;
	readonly draw: (drawing: StageDrawing) => void;
	readonly playCue: (playedCue: PlayedCue) => void;
	/** Called at the view change's start and each time another of its moments has come. */
	readonly onMoments: (moments: ViewChangeMoments) => void;
	/** Called once, when the view change has been played to its end; never for one that was skipped. */
	readonly onOver: () => void;
}

/** A view change being played. */
export interface RunningViewChange {
	/** Ends the view change at once, where it is: nothing more is drawn or played; gives whether it was still being played. */
	readonly skip: () => boolean;
}

/** How long after a view change's length the timer ends it, when no frame has, in seconds. */
const TIMER_MARGIN_SECONDS = 0.25;

/** Starts playing the view change of `run`, from its first frame, drawn at once. */
export const startViewChange = (run: ViewChangeRun): RunningViewChange => {
	const { timeline, frames } = run;
	const startedAt = frames.now();
	let track = makeCueTrack(timeline.cues);
	let moments: ViewChangeMoments | undefined;
	let frame: number | undefined;
	let isPlaying = true;
	const playCuesDueAt = (time: number): void => {
		const due = cuesDueOf({ track, time });
		for (const cue of due) {
			run.playCue({ sound: cue.sound, volume: cue.volume ?? 1, at: cue.at, time, isInTime: !isCueTooLate({ cue, time }) });
		}
		track = withCuesPassed({ track, cues: due });
	};
	const tellMomentsAt = (time: number): void => {
		const now = momentsAt({ timeline, time });
		if (moments === undefined || now.hasCounts !== moments.hasCounts || now.hasResult !== moments.hasResult) {
			moments = now;
			run.onMoments(now);
		}
	};
	const stop = (): void => {
		isPlaying = false;
		if (frame !== undefined) {
			frames.cancelFrame(frame);
		}
		frames.clearTimer(timer);
	};
	const advance = (): void => {
		if (!isPlaying) {
			return;
		}
		const time = (frames.now() - startedAt) / 1000;
		playCuesDueAt(time);
		tellMomentsAt(time);
		run.draw(stageDrawingAt({ timeline, time }));
		if (time >= timeline.duration) {
			stop();
			run.onOver();
			return;
		}
		if (frame !== undefined) {
			frames.cancelFrame(frame);
		}
		frame = frames.requestFrame(advance);
	};
	const timer = frames.setTimer({ onTimer: advance, milliseconds: (timeline.duration + TIMER_MARGIN_SECONDS) * 1000 });
	advance();
	return {
		skip: () => {
			const wasPlaying = isPlaying;
			stop();
			return wasPlaying;
		},
	};
};
