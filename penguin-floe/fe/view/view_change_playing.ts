/**
 * Playing the view change a `show` makes the frame play (`ViewChange`,
 * `view_changes.ts`) on the stage, by the frame's own clock
 * (`view_change_clock.ts`), with its cues.
 *
 * - A new `show` ends the view change being played at once: nothing more of it is
 *   drawn, its sounds are cut off, and the new one starts. The site paces
 *   what it sends; the frame keeps no queue. Once a view change has been played to
 *   its end (`isOver`), the frame tells the site its `show` is shown
 *   (`frame.tsx`), and the UX may ask for a height.
 * - It plays at its own pace, at normal speed.
 * - A view drawn at once plays nothing, cuts off every sound, and its view change
 *   is over at once.
 * - A cue is heard only while sound is on, as the latest `show` says, and
 *   only when its start is not long past. Each is told to the page too, as
 *   a `CUE_PLAYED_EVENT`, for checking the timing in a browser.
 * - Someone who asked for less motion is shown a cross-fade only.
 */
import { type RefObject, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SOUND_HITS } from '../asset/sounds/index.ts';
import { type ViewChange, isPlayedViewChange } from './view_changes.ts';
import type { SoundOutput } from './sound_output.ts';
import type { StageHandle } from './stage_canvas.tsx';
import { type Frames, type PlayedCue, type RunningViewChange, startViewChange } from './view_change_clock.ts';
import { EVERY_MOMENT, stageDrawingOfView, type ViewChangeMoments, timelineOf } from './view_change_timeline.ts';

/** The name of the event told to the page each time a cue's start comes; its `detail` is a `HeardCue`. */
export const CUE_PLAYED_EVENT = 'penguin-floe-cue-played';

/** A cue as the page is told of it: the cue played, the number of the `show` whose view change it is of, and whether it was heard: not when sound was off, nor when it came too late. */
export interface HeardCue extends PlayedCue {
	readonly viewChangeNumber: number;
	readonly isHeard: boolean;
}

/** How far the view change of the `show` numbered `shownNumber` has got: whether it has been played to its end, and which of its moments have come. */
export interface ViewChangeProgress {
	readonly shownNumber: number;
	readonly isOver: boolean;
	readonly moments: ViewChangeMoments;
}

/** No moment of a view change has come. */
const NO_MOMENT: ViewChangeMoments = { hasCounts: false, hasResult: false };

/** Where the view change of a `show` starts: not over; a view drawn at once has nothing to wait for. */
export const startOfViewChange = ({ shownNumber, viewChange }: { readonly shownNumber: number; readonly viewChange: ViewChange }): ViewChangeProgress => ({
	shownNumber,
	isOver: false,
	moments: isPlayedViewChange(viewChange) ? NO_MOMENT : EVERY_MOMENT,
});

/** The progress once `change` has happened to the view change of the `show` numbered `shownNumber`; the same when the progress is of another `show`, which a view change that ends late can be. */
export const progressAfter = ({ progress, shownNumber, change }: { readonly progress: ViewChangeProgress; readonly shownNumber: number; readonly change: Partial<Pick<ViewChangeProgress, 'isOver' | 'moments'>> }): ViewChangeProgress =>
	progress.shownNumber === shownNumber ? { ...progress, ...change } : progress;

/** The media query of someone who asked for less motion. */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Has `onChange` called each time the page's wish for less motion changes, until the function it gives is called. */
const subscribeToReducedMotion = (onChange: () => void): (() => void) => {
	const query = window.matchMedia(REDUCED_MOTION_QUERY);
	query.addEventListener('change', onChange);
	return () => query.removeEventListener('change', onChange);
};

/** Whether whoever watches asked for less motion (`prefers-reduced-motion`), as it is now; no while the page is drawn without a browser. */
const usePrefersReducedMotion = (): boolean =>
	useSyncExternalStore(
		subscribeToReducedMotion,
		() => window.matchMedia(REDUCED_MOTION_QUERY).matches,
		() => false,
	);

/** `value` as it is now, in a ref, for an effect that reads it when it runs and does not run again when it changes. */
const useLatest = <Value>(value: Value): RefObject<Value> => {
	const latest = useRef(value);
	latest.current = value;
	return latest;
};

/** The browser's own frames and timers. */
const browserFrames = (): Frames => ({
	now: () => performance.now(),
	requestFrame: (onFrame) => window.requestAnimationFrame(onFrame),
	cancelFrame: (frame) => window.cancelAnimationFrame(frame),
	setTimer: ({ onTimer, milliseconds }) => window.setTimeout(onTimer, milliseconds),
	clearTimer: (timer) => window.clearTimeout(timer),
});

/** What playing a view change is given. */
export interface ViewChangePlaying {
	/** Counts the `show`s the frame was given, so that each is told from the one before, the same view sent again included. */
	readonly shownNumber: number;
	readonly viewChange: ViewChange;
	/** The stage the view change is drawn on. */
	readonly stage: RefObject<StageHandle | null>;
	/** The element the page is told of each cue on. */
	readonly root: RefObject<HTMLElement | null>;
	readonly soundOutput: SoundOutput;
	/** Whether sound is on, as the latest `show` says. */
	readonly isSoundOn: boolean;
}

/** Plays the view change of each `show`, as `playing` says; gives how far it has got. */
export const useViewChangePlaying = (playing: ViewChangePlaying): ViewChangeProgress => {
	const { shownNumber, stage, root } = playing;
	const [progress, setProgress] = useState<ViewChangeProgress>(() => startOfViewChange(playing));
	const running = useRef<RunningViewChange | undefined>(undefined);
	const isReducedMotion = useLatest(usePrefersReducedMotion());
	const latest = useLatest(playing);
	// A new `show` starts its view change, in the same drawing.
	const shownProgress = progress.shownNumber === shownNumber ? progress : startOfViewChange(playing);
	if (shownProgress !== progress) {
		setProgress(shownProgress);
	}
	useLayoutEffect(() => {
		const { viewChange, soundOutput } = latest.current;
		if (!isPlayedViewChange(viewChange)) {
			soundOutput.cutOffAll();
			stage.current?.draw(stageDrawingOfView(viewChange.view));
			setProgress((now) => progressAfter({ progress: now, shownNumber, change: { isOver: true } }));
			return undefined;
		}
		const run = startViewChange({
			timeline: timelineOf({ viewChange, isReducedMotion: isReducedMotion.current, soundHits: SOUND_HITS }),
			soundHits: SOUND_HITS,
			frames: browserFrames(),
			draw: (drawing) => stage.current?.draw(drawing),
			playCue: (playedCue) => {
				const isHeard = playedCue.isInTime && latest.current.isSoundOn;
				if (isHeard) {
					latest.current.soundOutput.play({ sound: playedCue.sound, volume: playedCue.volume });
				}
				const detail: HeardCue = { ...playedCue, viewChangeNumber: shownNumber, isHeard };
				root.current?.dispatchEvent(new CustomEvent(CUE_PLAYED_EVENT, { detail, bubbles: true }));
			},
			onMoments: (moments) => setProgress((now) => progressAfter({ progress: now, shownNumber, change: { moments } })),
			onOver: () => setProgress((now) => progressAfter({ progress: now, shownNumber, change: { isOver: true, moments: EVERY_MOMENT } })),
		});
		running.current = run;
		return () => {
			// A view change the next `show` ends while it plays is cut off; one that was over is left to ring out.
			if (run.skip()) {
				latest.current.soundOutput.cutOffAll();
			}
			if (running.current === run) {
				running.current = undefined;
			}
		};
	}, [shownNumber, stage, root, latest, isReducedMotion]);
	// Nothing plays once the frame is gone.
	useEffect(() => () => void running.current?.skip(), []);
	return shownProgress;
};
