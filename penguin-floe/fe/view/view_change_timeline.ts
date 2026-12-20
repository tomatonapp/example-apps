/**
 * A view change as the stage plays it: what the stage draws at each moment of it
 * (`stageDrawingAt`), when its sounds land (`cues`), and when the counts in
 * the panel and the result change (`momentsAt`). All of it is worked out
 * from the two views, so a view change is checked without a page.
 *
 * A shot: the penguin comes in over the water at the edge of its lane,
 * flops onto its belly and slides in (`slide`); where it bumps a penguin it
 * stops dead and the one it bumped slides on (`bump`), and so on down the
 * chain; the last slides to a halt. Each penguin that stops on fish gets
 * "+n" over it in its colony's colour (`fish`), and each gets up and turns
 * to face whoever watches. A fault: the penguin slides up to the floe's edge,
 * bonks into what holds the first cell (`bump`), and topples back into the
 * sea (`splash`), with "−1" over the place. At the last view of a finished
 * session the winner's penguins hop as the result is heard, every penguin in
 * a draw. Someone who asked for less motion is shown each view change as a cut,
 * with its sounds.
 *
 * The drawing at a view change's end is the drawing of its view, to the number.
 */
import { BLOCK, CELLS, LANES } from '../../schema-src/board.ts';
import type { SoundName } from '../asset/sounds/index.ts';
import { COLONY_COLOURS, COLOURS } from './colours.ts';
import { type FloeView, isOverIn } from './floe_view.ts';
import type { PlayedViewChange } from './view_changes.ts';
import type { SeenShot, SeenSlide } from './seen_action.ts';
import { BLOCKED_STEP, ENTRY_STEP, type Vec3, cellPointOf, headingOfLane, lanePointOf } from './stage_layout.ts';

/** A sound of a view change: `at` is the moment its hit lands, in seconds from the view change's start. */
export interface Cue {
	readonly at: number;
	readonly sound: SoundName;
	readonly volume?: number;
}

/** How far into each sound its hit is, in seconds: `SOUND_HITS`. */
export type SoundHits = Readonly<Record<string, number>>;

/** A penguin as it is drawn: whose, where, which way it faces, how far it is down on its belly, how high it hops, and how far it has sunk into the sea. */
export interface PenguinDrawing {
	readonly holder: number;
	readonly position: Vec3;
	readonly heading: number;
	readonly belly: number;
	readonly hop: number;
	readonly sink: number;
}

/** Words rising over the floe. */
export interface LabelDrawing {
	readonly text: string;
	readonly colour: string;
	readonly position: Vec3;
	readonly opacity: number;
}

/** The splash where a penguin fell in: where, and how far through its burst, from 0 to 1. */
export interface SplashDrawing {
	readonly position: Vec3;
	readonly burst: number;
}

/** Everything the stage draws at one moment. */
export interface StageDrawing {
	/** The cells of the ice blocks. */
	readonly blocks: ReadonlyArray<number>;
	/** The fish of each cell's fishing hole, 0 for none. */
	readonly fish: ReadonlyArray<number>;
	readonly penguins: ReadonlyArray<PenguinDrawing>;
	readonly labels: ReadonlyArray<LabelDrawing>;
	readonly splash: SplashDrawing | undefined;
}

/** Which moments of a view change have come: the counts change once the last penguin stops, and the result is shown once it is heard. */
export interface ViewChangeMoments {
	readonly hasCounts: boolean;
	readonly hasResult: boolean;
}

/** Every moment of a view change has come: a view drawn at once, or a view change played to its end. */
export const EVERY_MOMENT: ViewChangeMoments = { hasCounts: true, hasResult: true };

/** A view change as the stage plays it. */
export interface ViewChangeTimeline {
	readonly duration: number;
	readonly cues: ReadonlyArray<Cue>;
	/** When the counts change. */
	readonly countsAt: number;
	/** When the result is heard, for a view change that ends a session. */
	readonly resultAt: number | undefined;
	/** What the stage draws at `time`, from 0 to `duration`. */
	readonly drawingAt: (time: number) => StageDrawing;
}

/** The way a penguin faces at rest: towards whoever watches, to the south. */
export const REST_HEADING = Math.PI;

/** When each part of a shot is played, in seconds. */
export const SHOT_TIMES = {
	/** The penguin comes in over the water by then. */
	appear: 0.12,
	/** It is on its belly and starts to slide then. */
	slideFrom: 0.28,
	/** How long a slide takes for each cell it goes, and at least. */
	perCell: 0.13,
	shortest: 0.16,
	/** The last penguin of a chain slides this much longer, slowing to a halt. */
	lastSlower: 1.35,
	/** How long a penguin takes to get up, and then to turn to whoever watches. */
	getUp: 0.28,
	turn: 0.3,
} as const;
/** When each part of a fault is played. */
export const FAULT_TIMES = { bonk: 0.42, topple: { from: 0.5, to: 0.95 }, splash: 0.72, end: 1.35 } as const;
/** How long after a view change's end the result is heard, and how long the winners hop for it. */
const RESULT_DELAY_SECONDS = 0.2;
const RESULT_SECONDS = 1.4;
/** How long a cut lasts for someone who asked for less motion. */
const CUT_SECONDS = 0.4;
/** How high a label starts over the ice, and how far it rises. */
const LABEL_LIFT = 1.2;
const LABEL_RISE = 0.8;
const LABEL_SECONDS = 0.85;

/** `value` held between 0 and 1. */
const clamped = (value: number): number => Math.min(1, Math.max(0, value));
/** How far `time` is through the span from `from` to `to`, from 0 to 1. */
const progressIn = ({ time, span }: { readonly time: number; readonly span: { readonly from: number; readonly to: number } }): number => clamped((time - span.from) / (span.to - span.from));
/** A start and a stop that are soft: progress `t` eased in and out. */
const eased = (t: number): number => t * t * (3 - 2 * t);
/** A slide that slows to a halt: fast at first, still at the end. */
const slowing = (t: number): number => 1 - (1 - t) * (1 - t);
/** A rise and fall over progress `t`: 0 at its ends, 1 in its middle. */
const pulse = (t: number): number => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));
/** The angle a fraction `t` of the way from `from` to `to`, turning the shorter way round. */
const turnedAngleOf = ({ from, to, t }: { readonly from: number; readonly to: number; readonly t: number }): number => {
	let change = to - from;
	while (change > Math.PI) {
		change -= 2 * Math.PI;
	}
	while (change < -Math.PI) {
		change += 2 * Math.PI;
	}
	return from + change * t;
};

/** A penguin of `holder` at rest on `cell`, facing whoever watches. */
const restingPenguinOf = ({ holder, cell }: { readonly holder: number; readonly cell: number }): PenguinDrawing => ({
	holder,
	position: cellPointOf(cell),
	heading: REST_HEADING,
	belly: 0,
	hop: 0,
	sink: 0,
});

/** The penguins of a view at rest, cell by cell. */
const restingPenguinsOf = (view: FloeView): ReadonlyArray<PenguinDrawing> =>
	CELLS.flatMap((cell) => {
		const holder = view.board[cell] ?? -1;
		return holder === 0 || holder === 1 ? [restingPenguinOf({ holder, cell })] : [];
	});

/** What the stage draws for a view at rest. */
export const stageDrawingOfView = (view: FloeView): StageDrawing => ({
	blocks: CELLS.filter((cell) => view.board[cell] === BLOCK),
	fish: view.fish,
	penguins: restingPenguinsOf(view),
	labels: [],
	splash: undefined,
});

/** One slide of a shot on the clock: the slide, and when it starts and stops. */
interface TimedSlide {
	readonly slide: SeenSlide;
	readonly start: number;
	readonly stop: number;
	readonly isLast: boolean;
}

/** The slides of a shot on the clock: the first from the water once the penguin is on its belly, each after at the moment the one before bumps it. */
const timedSlidesOf = (shot: SeenShot): ReadonlyArray<TimedSlide> => {
	const timed: Array<TimedSlide> = [];
	let start: number = SHOT_TIMES.slideFrom;
	shot.slides.forEach((slide, index) => {
		const isLast = index === shot.slides.length - 1;
		const from = slide.from < 0 ? ENTRY_STEP : slide.from;
		const length = Math.max(SHOT_TIMES.shortest, (slide.to - from) * SHOT_TIMES.perCell) * (isLast ? SHOT_TIMES.lastSlower : 1);
		timed.push({ slide, start, stop: start + length, isLast });
		start += length;
	});
	return timed;
};

/** When the last penguin of a shot stops, and when the shot ends, once every penguin is up and facing whoever watches. */
const shotEndsOf = (timed: ReadonlyArray<TimedSlide>): { readonly lastStop: number; readonly end: number } => {
	const lastStop = timed.at(-1)?.stop ?? SHOT_TIMES.slideFrom;
	return { lastStop, end: lastStop + SHOT_TIMES.getUp + SHOT_TIMES.turn };
};

/** The penguin of one slide at `time`: waiting at its cell, sliding on its belly along the lane, then getting up and turning to whoever watches. */
const slidingPenguinAt = ({ shot, timed, time }: { readonly shot: SeenShot; readonly timed: TimedSlide; readonly time: number }): PenguinDrawing => {
	const { slide, start, stop, isLast } = timed;
	const from = slide.from < 0 ? ENTRY_STEP : slide.from;
	const travel = progressIn({ time, span: { from: start, to: stop } });
	const step = from + (slide.to - from) * (isLast ? slowing(travel) : travel);
	const laneHeading = headingOfLane(shot.lane);
	const isIncoming = slide.from < 0;
	const flop = isIncoming ? progressIn({ time, span: { from: SHOT_TIMES.appear, to: SHOT_TIMES.slideFrom } }) : progressIn({ time, span: { from: start, to: start + 0.07 } });
	const getUp = progressIn({ time, span: { from: stop, to: stop + SHOT_TIMES.getUp } });
	const turn = progressIn({ time, span: { from: stop + SHOT_TIMES.getUp, to: stop + SHOT_TIMES.getUp + SHOT_TIMES.turn } });
	const turnIn = isIncoming ? 1 : eased(progressIn({ time, span: { from: start - 0.02, to: start + 0.05 } }));
	return {
		holder: slide.holder,
		position: lanePointOf({ lane: shot.lane, step }),
		heading: turnedAngleOf({ from: turnedAngleOf({ from: REST_HEADING, to: laneHeading, t: turnIn }), to: REST_HEADING, t: eased(turn) }),
		belly: eased(flop) * (1 - eased(getUp)),
		hop: 0,
		sink: isIncoming ? 1 - eased(progressIn({ time, span: { from: 0, to: SHOT_TIMES.appear } })) : 0,
	};
};

/** The penguins of a shot at `time`: those that slide where their slides have them, the rest at rest where the view before had them. */
const shotPenguinsAt = ({ viewChange, timed, time }: { readonly viewChange: PlayedViewChange; readonly timed: ReadonlyArray<TimedSlide>; readonly time: number }): ReadonlyArray<PenguinDrawing> => {
	const shot = viewChange.seenAction;
	const cells = LANES[shot.lane] ?? [];
	const moving = timed.flatMap(({ slide }) => (slide.from < 0 ? [] : [cells[slide.from] ?? -1]));
	const still = CELLS.flatMap((cell) => {
		const holder = viewChange.previousView.board[cell] ?? -1;
		return (holder === 0 || holder === 1) && !moving.includes(cell) ? [restingPenguinOf({ holder, cell })] : [];
	});
	const sliding = timed.map((each) => slidingPenguinAt({ shot, timed: each, time }));
	return [...still, ...sliding];
};

/** "+n" rising over each penguin that stops on fish, in its colony's colour. */
const fishLabelsAt = ({ shot, timed, time }: { readonly shot: SeenShot; readonly timed: ReadonlyArray<TimedSlide>; readonly time: number }): ReadonlyArray<LabelDrawing> =>
	timed.flatMap(({ slide, stop }) => {
		const rise = progressIn({ time, span: { from: stop, to: stop + LABEL_SECONDS } });
		if (slide.fish <= 0 || rise <= 0 || rise >= 1) {
			return [];
		}
		const point = lanePointOf({ lane: shot.lane, step: slide.to });
		return [{ text: `+${slide.fish}`, colour: COLONY_COLOURS[slide.holder]?.label ?? COLOURS.labelText, position: { ...point, y: point.y + LABEL_LIFT + rise * LABEL_RISE }, opacity: Math.min(1, pulse(rise) * 1.6) }];
	});

/** The sounds of a shot: the slide, a bump where each penguin is bumped on, and a chirp where each stops on fish. */
const shotCuesOf = (timed: ReadonlyArray<TimedSlide>): ReadonlyArray<Cue> => [
	{ at: SHOT_TIMES.slideFrom, sound: 'slide' },
	...timed.slice(1).map(({ start }) => ({ at: start, sound: 'bump' as const })),
	...timed.flatMap(({ slide, stop }) => (slide.fish > 0 ? [{ at: stop, sound: 'fish' as const, volume: 0.8 }] : [])),
];

/** When the result is heard, for a view change that ends a session: a little after its own part. */
const resultTimeOf = ({ viewChange, end }: { readonly viewChange: PlayedViewChange; readonly end: number }): number | undefined =>
	viewChange.result === undefined || !isOverIn(viewChange.view) ? undefined : end + RESULT_DELAY_SECONDS;

/** The actors who won a session: the one with the higher result, or both in a draw. */
const winnersOf = (result: ReadonlyArray<number>): ReadonlyArray<number> => {
	const highest = Math.max(...result);
	return result.flatMap((score, actor) => (score === highest ? [actor] : []));
};

/** `drawing` with the winners' penguins hopping for the result, from `from`. */
const cheeringAt = ({ drawing, result, time, from }: { readonly drawing: StageDrawing; readonly result: ReadonlyArray<number>; readonly time: number; readonly from: number }): StageDrawing => {
	const cheer = progressIn({ time, span: { from, to: from + RESULT_SECONDS * 0.85 } });
	const winners = winnersOf(result);
	return {
		...drawing,
		penguins: drawing.penguins.map((penguin, index) =>
			winners.includes(penguin.holder) && cheer > 0 && cheer < 1 ? { ...penguin, hop: 0.32 * Math.abs(Math.sin(cheer * Math.PI * 4 + index * 0.35)) * pulse(cheer) } : penguin,
		),
	};
};

/** The drawing at a view change's `time` once its own part is over: the view at rest, and the winners cheering once the result is heard. */
const afterEndAt = ({ viewChange, time, resultAt }: { readonly viewChange: PlayedViewChange; readonly time: number; readonly resultAt: number | undefined }): StageDrawing => {
	const resting = stageDrawingOfView(viewChange.view);
	return resultAt === undefined || viewChange.result === undefined ? resting : cheeringAt({ drawing: resting, result: viewChange.result, time, from: resultAt });
};

/** The timeline of a shot played in full. */
const shotTimelineOf = (viewChange: PlayedViewChange): ViewChangeTimeline => {
	const timed = timedSlidesOf(viewChange.seenAction);
	const { lastStop, end } = shotEndsOf(timed);
	const resultAt = resultTimeOf({ viewChange, end });
	const before = stageDrawingOfView(viewChange.previousView);
	return {
		duration: resultAt === undefined ? end : resultAt + RESULT_SECONDS,
		cues: [...shotCuesOf(timed), ...(resultAt === undefined ? [] : [{ at: resultAt, sound: 'result' as const }])].sort((one, other) => one.at - other.at),
		countsAt: lastStop,
		resultAt,
		drawingAt: (time) => {
			if (time >= end) {
				return afterEndAt({ viewChange, time, resultAt });
			}
			return { ...before, penguins: shotPenguinsAt({ viewChange, timed, time }), labels: fishLabelsAt({ shot: viewChange.seenAction, timed, time }) };
		},
	};
};

/** The penguin of a fault at `time`: in over the water, onto its belly, up to the edge, then toppling back into the sea. */
const toppledPenguinAt = ({ shot, time }: { readonly shot: SeenShot; readonly time: number }): PenguinDrawing => {
	const slide = progressIn({ time, span: { from: SHOT_TIMES.slideFrom, to: FAULT_TIMES.bonk } });
	const topple = progressIn({ time, span: FAULT_TIMES.topple });
	const step = ENTRY_STEP + (BLOCKED_STEP - ENTRY_STEP) * slide - 0.5 * eased(topple);
	const point = lanePointOf({ lane: shot.lane, step });
	return {
		holder: shot.actorIndex,
		position: { ...point, y: point.y + 0.35 * pulse(topple * 0.7) - 0.9 * eased(topple) },
		heading: headingOfLane(shot.lane),
		belly: eased(progressIn({ time, span: { from: SHOT_TIMES.appear, to: SHOT_TIMES.slideFrom } })) * (1 - eased(topple)) + eased(topple) * 0.6,
		hop: 0,
		sink: Math.max(eased(topple), 1 - eased(progressIn({ time, span: { from: 0, to: SHOT_TIMES.appear } }))),
	};
};

/** The labels of a fault at `time`: "−1" rising over the edge where the penguin fell in. */
const faultLabelsAt = ({ shot, time }: { readonly shot: SeenShot; readonly time: number }): ReadonlyArray<LabelDrawing> => {
	const rise = progressIn({ time, span: { from: FAULT_TIMES.splash, to: FAULT_TIMES.end } });
	if (rise <= 0 || rise >= 1) {
		return [];
	}
	const point = lanePointOf({ lane: shot.lane, step: BLOCKED_STEP });
	return [{ text: '−1', colour: COLOURS.fault, position: { ...point, y: point.y + LABEL_LIFT * 0.6 + rise * LABEL_RISE }, opacity: Math.min(1, pulse(rise) * 1.8) }];
};

/** The splash of a fault at `time`. */
const faultSplashAt = ({ shot, time }: { readonly shot: SeenShot; readonly time: number }): SplashDrawing | undefined => {
	const burst = progressIn({ time, span: { from: FAULT_TIMES.splash - 0.05, to: FAULT_TIMES.end - 0.1 } });
	return burst <= 0 || burst >= 1 ? undefined : { position: lanePointOf({ lane: shot.lane, step: BLOCKED_STEP - 0.5 }), burst };
};

/** The timeline of a fault played in full. */
const faultTimelineOf = (viewChange: PlayedViewChange): ViewChangeTimeline => {
	const resultAt = resultTimeOf({ viewChange, end: FAULT_TIMES.end });
	const before = stageDrawingOfView(viewChange.previousView);
	const shot = viewChange.seenAction;
	return {
		duration: resultAt === undefined ? FAULT_TIMES.end : resultAt + RESULT_SECONDS,
		cues: [
			{ at: SHOT_TIMES.slideFrom, sound: 'slide' as const },
			{ at: FAULT_TIMES.bonk, sound: 'bump' as const },
			{ at: FAULT_TIMES.splash, sound: 'splash' as const },
			...(resultAt === undefined ? [] : [{ at: resultAt, sound: 'result' as const }]),
		],
		countsAt: FAULT_TIMES.splash,
		resultAt,
		drawingAt: (time) => {
			if (time >= FAULT_TIMES.end) {
				return afterEndAt({ viewChange, time, resultAt });
			}
			const penguin = time >= FAULT_TIMES.splash + 0.2 ? [] : [toppledPenguinAt({ shot, time })];
			return { ...before, penguins: [...before.penguins, ...penguin], labels: faultLabelsAt({ shot, time }), splash: faultSplashAt({ shot, time }) };
		},
	};
};

/** The timeline of a view change played in full. */
const fullTimelineOf = (viewChange: PlayedViewChange): ViewChangeTimeline => (viewChange.seenAction.isFault ? faultTimelineOf(viewChange) : shotTimelineOf(viewChange));

/** The timeline of a view change cut for someone who asked for less motion: the view before, then the view, with the view change's sounds where it cuts. */
const cutTimelineOf = (viewChange: PlayedViewChange): ViewChangeTimeline => {
	const before = stageDrawingOfView(viewChange.previousView);
	const after = stageDrawingOfView(viewChange.view);
	const sounds = fullTimelineOf(viewChange).cues.map((cue) => cue.sound);
	return {
		duration: CUT_SECONDS,
		cues: [...new Set(sounds)].map((sound) => ({ at: CUT_SECONDS / 2, sound })),
		countsAt: CUT_SECONDS / 2,
		resultAt: viewChange.result === undefined ? undefined : CUT_SECONDS / 2,
		drawingAt: (time) => (time < CUT_SECONDS / 2 ? before : after),
	};
};

/** The timeline of a view change that is played, in full or, for someone who asked for less motion, as a cut. */
export const timelineOf = ({ viewChange, isReducedMotion }: { readonly viewChange: PlayedViewChange; readonly isReducedMotion: boolean; readonly soundHits?: SoundHits }): ViewChangeTimeline =>
	isReducedMotion ? cutTimelineOf(viewChange) : fullTimelineOf(viewChange);

/** What the stage draws at `time` of a view change, held at its end after it. */
export const stageDrawingAt = ({ timeline, time }: { readonly timeline: ViewChangeTimeline; readonly time: number }): StageDrawing => timeline.drawingAt(Math.min(Math.max(time, 0), timeline.duration));

/** Which moments of a view change have come by `time`: the result's comes at the view change's end when it shows none. */
export const momentsAt = ({ timeline, time }: { readonly timeline: ViewChangeTimeline; readonly time: number }): ViewChangeMoments => ({
	hasCounts: time >= timeline.countsAt,
	hasResult: time >= (timeline.resultAt ?? timeline.duration),
});
