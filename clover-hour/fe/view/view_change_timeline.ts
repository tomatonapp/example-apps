/**
 * A view change as the stage plays it, worked out as plain data with no
 * page: what is drawn at each moment (`StageDrawing`), the sounds to play
 * and when (`Cue`s), and the moments at which the panel's counts and the
 * result show. `timelineOf` makes one from the view change a `show` makes;
 * a view that comes alone is drawn at once (`stageDrawingOfView`).
 *
 * A flight takes `FLIGHT_SECONDS`: each bee rises, crosses to its flower
 * and lands; a bee whose flower was too far flies part of the way, bumps
 * into the air and comes back. Sharing takes `SHARE_SECONDS`: the flowers
 * that gave nectar glow, drops of nectar go to the bees and the panel's
 * counts change, the flowers visited puff pollen, the flowers pollinated
 * before bloom bigger, and the flowers open and close for the next scene.
 */
import { FLOWERS, isOpenInTs, PERIOD, SCENE_COUNT } from '../../schema-src/board.ts';
import { centreOfFlower, spotsOfBees, type Point } from './stage_layout.ts';
import type { PlayedViewChange } from './view_changes.ts';
import type { MeadowView } from './meadow_view.ts';
import { type SeenFlight, type SeenShare } from './seen_scene.ts';

/** The names of the sounds the frame makes, which `sound_output.ts` synthesizes. */
export type SoundName = 'buzz' | 'bonk' | 'sip' | 'bloom' | 'open' | 'chime';

/** A sound to play at a time of the view change, as loud as `volume` (1 when not given). */
export interface Cue {
	readonly sound: SoundName;
	readonly at: number;
	readonly volume?: number;
}

/** The seconds a flight takes, and the sharing of the nectar. */
export const FLIGHT_SECONDS = 1.25;
export const SHARE_SECONDS = 2.3;
/** The seconds the hop of the bees with the most nectar takes at the session's end, and the pause between a flight and the sharing. */
export const RESULT_SECONDS = 1.4;
const PAUSE_SECONDS = 0.15;
/** The seconds a view change takes for someone who asked for less motion: a plain fade. */
export const REDUCED_SECONDS = 0.35;

/** One flower as the stage draws it. */
export interface FlowerDrawing {
	/** From 0 (a bud) to 1 (open). */
	readonly open: number;
	/** From 1 to 3, between two sizes while it blooms bigger. */
	readonly size: number;
	/** From 0 to 1: how bright it glows with the nectar it is giving. */
	readonly glow: number;
	/** From 0 to 1: how far its pollen has puffed out; 0 when there is none. */
	readonly pollen: number;
	/** Whether the flower is open in each of the four scenes from the one the stage shows, the current first. */
	readonly schedule: ReadonlyArray<boolean>;
	/** Whether a visit has pollinated it, so that it blooms bigger after the next scene. */
	readonly isRipening: boolean;
}

/** One bee as the stage draws it. */
export interface BeeDrawing {
	readonly actorIndex: number;
	readonly x: number;
	readonly y: number;
	/** How high it is lifted, in drawing units. */
	readonly lift: number;
	/** The phase of its wings, in radians; they are still when it is not flying. */
	readonly wings: number;
	/** The side it leans to, in radians. */
	readonly lean: number;
}

/** A drop of nectar on its way to a bee. */
export interface DropDrawing {
	readonly x: number;
	readonly y: number;
}

/** What a bee got, floating above it: `+3`. */
export interface LabelDrawing {
	readonly actorIndex: number;
	readonly x: number;
	readonly y: number;
	readonly gain: number;
	readonly opacity: number;
}

/** What the stage draws at one moment. */
export interface StageDrawing {
	readonly flowers: ReadonlyArray<FlowerDrawing>;
	readonly bees: ReadonlyArray<BeeDrawing>;
	readonly drops: ReadonlyArray<DropDrawing>;
	readonly labels: ReadonlyArray<LabelDrawing>;
	/** The opacity of everything: 1, but for the fade of someone who asked for less motion. */
	readonly opacity: number;
}

/** Which of a view change's moments have come: the panel's counts take the new view's, and the result is shown. */
export interface ViewChangeMoments {
	readonly hasCounts: boolean;
	readonly hasResult: boolean;
}

/** Every moment has come: a view drawn at once, or a view change played to its end. */
export const EVERY_MOMENT: ViewChangeMoments = { hasCounts: true, hasResult: true };

/** A view change as the stage plays it. */
export interface ViewChangeTimeline {
	/** How long it takes, in seconds. */
	readonly duration: number;
	readonly cues: ReadonlyArray<Cue>;
	/** When the counts change, and when the result shows; undefined for a view change that ends no session. */
	readonly countsAt: number;
	readonly resultAt: number | undefined;
	/** What the stage draws `time` seconds in. */
	readonly drawingAt: (time: number) => StageDrawing;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
/** How far along a thing that starts at `from` and takes `length` seconds is at `time`, from 0 to 1, eased. */
const progressOf = ({ time, from, length }: { readonly time: number; readonly from: number; readonly length: number }): number => {
	const linear = clamp01((time - from) / length);
	return linear * linear * (3 - 2 * linear);
};
const lerp = ({ from, to, by }: { readonly from: number; readonly to: number; readonly by: number }): number => from + (to - from) * by;
const lerpPoint = ({ from, to, by }: { readonly from: Point; readonly to: Point; readonly by: number }): Point => ({ x: lerp({ from: from.x, to: to.x, by }), y: lerp({ from: from.y, to: to.y, by }) });

/** Whether flower `flower` is open in scene `scene` of `view`'s meadow. */
const isOpenAt = ({ view, flower, scene }: { readonly view: MeadowView; readonly flower: number; readonly scene: number }): boolean => isOpenInTs({ phase: view.phase[flower] ?? 0, scene });

/** The flowers as the stage draws them when nothing moves, in the scene `scene` with the sizes of `sizes`. */
const stillFlowers = ({ view, scene, sizes }: { readonly view: MeadowView; readonly scene: number; readonly sizes: ReadonlyArray<number> }): ReadonlyArray<FlowerDrawing> =>
	FLOWERS.map((flower) => ({
		open: isOpenAt({ view, flower, scene }) ? 1 : 0,
		size: sizes[flower] ?? 1,
		glow: 0,
		pollen: 0,
		schedule: Array.from({ length: PERIOD }, (_, later) => isOpenAt({ view, flower, scene: scene + later }) && scene + later < SCENE_COUNT),
		isRipening: view.ripening[flower] === 1,
	}));

/** The bees standing still at `at`. */
const stillBees = (at: ReadonlyArray<number>): ReadonlyArray<BeeDrawing> => spotsOfBees(at).map((spot, actorIndex) => ({ actorIndex, x: spot.x, y: spot.y, lift: 0, wings: 0, lean: 0 }));

/** What the stage draws of `view` when it comes alone: the meadow as it is, bees at rest, no nectar in the air. */
export const stageDrawingOfView = (view: MeadowView): StageDrawing => ({
	flowers: stillFlowers({ view, scene: view.scene, sizes: view.size }),
	bees: stillBees(view.at),
	drops: [],
	labels: [],
	opacity: 1,
});

/** The flight of one bee at `progress` (0 to 1) of its crossing: where it is, how high, which way it leans, and its wings' phase. */
const beeInFlight = ({ flight, from, to, aim, progress, time }: { readonly flight: SeenFlight; readonly from: Point; readonly to: Point; readonly aim: Point; readonly progress: number; readonly time: number }): BeeDrawing => {
	const ends = flight.isTooFar ? lerpPoint({ from, to: aim, by: 0.55 * Math.sin(Math.PI * progress) }) : lerpPoint({ from, to, by: progress });
	const isMoving = progress > 0 && progress < 1;
	return {
		actorIndex: flight.actorIndex,
		x: ends.x,
		y: ends.y,
		lift: Math.sin(Math.PI * progress) * 26,
		wings: isMoving ? time * 70 + flight.actorIndex : 0,
		lean: isMoving ? Math.sign(to.x - from.x) * 0.25 * Math.sin(Math.PI * progress) : 0,
	};
};

/** The seconds after a flight's start when its bee turns back from a flower too far. */
const TURN_FRACTION = 0.5;

/** A view change that is played, as its timeline: flights, then sharing, then the result when it ends the session. */
export const timelineOf = ({ viewChange, isReducedMotion }: { readonly viewChange: PlayedViewChange; readonly isReducedMotion: boolean }): ViewChangeTimeline => {
	const { previousView, view, seenScene, result } = viewChange;
	const { flights, share } = seenScene;
	const flightLength = flights === undefined ? 0 : FLIGHT_SECONDS;
	const shareFrom = flights === undefined ? 0 : flightLength + (share === undefined ? 0 : PAUSE_SECONDS);
	const shareLength = share === undefined ? 0 : SHARE_SECONDS;
	const isEnd = share !== undefined && result !== undefined;
	const resultAt = isEnd ? shareFrom + shareLength : undefined;
	const duration = reducedOr({ isReducedMotion, normal: shareFrom + shareLength + (isEnd ? RESULT_SECONDS : 0) });
	const cues = cuesOf({ flights, share, flightLength, shareFrom, resultAt });
	const countsAt = share === undefined ? 0 : shareFrom + countsOffsetOf(share);
	if (isReducedMotion) {
		const fade = (time: number): StageDrawing => ({ ...stageDrawingOfView(view), opacity: 0.55 + 0.45 * clamp01(time / REDUCED_SECONDS) });
		return { duration, cues: cues.map((cue) => ({ ...cue, at: Math.min(cue.at, REDUCED_SECONDS * 0.5) })), countsAt: 0, resultAt: resultAt === undefined ? undefined : 0, drawingAt: fade };
	}
	const fromSpots = spotsOfBees(previousView.at);
	const toSpots = spotsOfBees(view.at);
	const drawingAt = (time: number): StageDrawing => {
		const flightProgress = flights === undefined ? 1 : progressOf({ time, from: 0, length: flightLength });
		const bees = view.at.map((_, actorIndex) => {
			const flight = flights?.find((one) => one.actorIndex === actorIndex);
			const from = fromSpots[actorIndex] ?? toSpots[actorIndex] ?? { x: 0, y: 0 };
			const to = toSpots[actorIndex] ?? from;
			if (flight === undefined) {
				return { actorIndex, x: to.x, y: to.y, lift: 0, wings: 0, lean: 0 };
			}
			return beeInFlight({ flight, from, to, aim: centreOfFlower(flight.aimedAt), progress: flightProgress, time });
		});
		const shareTime = time - shareFrom;
		return {
			flowers: share === undefined ? stillFlowers({ view, scene: view.scene, sizes: view.size }) : flowersSharing({ previousView, view, share, shareTime }),
			bees: share === undefined ? bees : withResultHop({ bees, view, result, time: time - (resultAt ?? Infinity) }),
			drops: share === undefined ? [] : dropsOf({ view, share, shareTime }),
			labels: share === undefined ? [] : labelsOf({ view, share, shareTime, bees }),
			opacity: 1,
		};
	};
	return { duration, cues, countsAt, resultAt, drawingAt };
};

/** The seconds a view change takes, which a plain fade shortens. */
const reducedOr = ({ isReducedMotion, normal }: { readonly isReducedMotion: boolean; readonly normal: number }): number => (isReducedMotion ? REDUCED_SECONDS : normal);

/** When, `shareTime` seconds into the sharing, the drops of nectar each start and take, and how many a bee's gain makes. */
const DROP_START = 0.3;
const DROP_GAP = 0.08;
const DROP_SECONDS = 0.5;
const GROW_FROM = 1.35;
const GROW_SECONDS = 0.6;

/** The seconds into the sharing when the last drop lands, which is when the counts change. */
const countsOffsetOf = (share: SeenShare): number => DROP_START + DROP_GAP * Math.max(0, Math.max(...share.gains) - 1) + DROP_SECONDS;

/** The flowers while the nectar is shared, `shareTime` seconds in: glowing as they give, puffing pollen, blooming bigger, opening and closing for the next scene. */
const flowersSharing = ({ previousView, view, share, shareTime }: { readonly previousView: MeadowView; readonly view: MeadowView; readonly share: SeenShare; readonly shareTime: number }): ReadonlyArray<FlowerDrawing> => {
	const grow = progressOf({ time: shareTime, from: GROW_FROM, length: GROW_SECONDS });
	const sceneShown = shareTime < GROW_FROM ? previousView.scene : view.scene;
	const before = stillFlowers({ view, scene: previousView.scene, sizes: previousView.size });
	const after = stillFlowers({ view, scene: view.scene, sizes: view.size });
	return FLOWERS.map((flower) => {
		const was = before[flower] as FlowerDrawing;
		const now = after[flower] as FlowerDrawing;
		const pulse = share.gaveNectar[flower] ? Math.sin(Math.PI * clamp01(shareTime / 0.9)) : 0;
		const puff = share.visited.includes(flower) ? progressOf({ time: shareTime, from: 0.8, length: 0.8 }) : 0;
		return {
			open: lerp({ from: was.open, to: now.open, by: grow }),
			size: lerp({ from: was.size, to: now.size, by: grow }),
			glow: pulse,
			pollen: puff > 0 && puff < 1 ? puff : 0,
			schedule: sceneShown === view.scene ? now.schedule : was.schedule,
			isRipening: shareTime < GROW_FROM ? was.isRipening : now.isRipening,
		};
	});
};

/** The drops of nectar in the air `shareTime` seconds into the sharing: for each bee, as many as it got, one after another from its flower to it. */
const dropsOf = ({ view, share, shareTime }: { readonly view: MeadowView; readonly share: SeenShare; readonly shareTime: number }): ReadonlyArray<DropDrawing> => {
	const spots = spotsOfBees(view.at);
	return view.at.flatMap((flower, actorIndex) =>
		Array.from({ length: share.gains[actorIndex] ?? 0 }, (_, drop) => {
			const along = (shareTime - DROP_START - DROP_GAP * drop) / DROP_SECONDS;
			if (along <= 0 || along >= 1) {
				return [];
			}
			const from = centreOfFlower(flower);
			const point = lerpPoint({ from, to: spots[actorIndex] ?? from, by: along * along * (3 - 2 * along) });
			return [{ x: point.x, y: point.y - Math.sin(Math.PI * along) * 22 }];
		}).flat(),
	);
};

/** The `+3` above each bee that got nectar, rising and fading once its last drop has landed. */
const labelsOf = ({ view, share, shareTime, bees }: { readonly view: MeadowView; readonly share: SeenShare; readonly shareTime: number; readonly bees: ReadonlyArray<BeeDrawing> }): ReadonlyArray<LabelDrawing> =>
	view.at.flatMap((_, actorIndex) => {
		const gain = share.gains[actorIndex] ?? 0;
		const landed = DROP_START + DROP_GAP * (gain - 1) + DROP_SECONDS;
		const along = (shareTime - landed) / 0.9;
		const bee = bees[actorIndex];
		if (gain <= 0 || along <= 0 || along >= 1 || bee === undefined) {
			return [];
		}
		return [{ actorIndex, x: bee.x, y: bee.y - 18 - along * 22, gain, opacity: 1 - along * along }];
	});

/** The bees of the actors with the most nectar hopping, `time` seconds after the result shows. */
const withResultHop = ({ bees, view, result, time }: { readonly bees: ReadonlyArray<BeeDrawing>; readonly view: MeadowView; readonly result: ReadonlyArray<number> | undefined; readonly time: number }): ReadonlyArray<BeeDrawing> => {
	if (result === undefined || time <= 0) {
		return bees;
	}
	const best = Math.max(...result);
	const along = clamp01(time / RESULT_SECONDS);
	return bees.map((bee) => (result[bee.actorIndex] === best ? { ...bee, lift: Math.abs(Math.sin(along * Math.PI * 3)) * 18 * (1 - along), wings: time * 70 } : bee));
};

/** The cues of a view change: the buzz of the flights, a bump for each bee too far, a sip for each bee that got nectar, a bloom, an opening, and the chime of the result. */
const cuesOf = ({ flights, share, flightLength, shareFrom, resultAt }: { readonly flights: ReadonlyArray<SeenFlight> | undefined; readonly share: SeenShare | undefined; readonly flightLength: number; readonly shareFrom: number; readonly resultAt: number | undefined }): ReadonlyArray<Cue> => {
	const cues: Array<Cue> = [];
	if (flights !== undefined && flights.some((flight) => flight.from !== flight.to || flight.isTooFar)) {
		cues.push({ sound: 'buzz', at: 0.05, volume: 0.5 });
	}
	for (const flight of flights ?? []) {
		if (flight.isTooFar) {
			cues.push({ sound: 'bonk', at: flightLength * 0.5, volume: 0.8 });
		}
	}
	if (share !== undefined) {
		share.gains.forEach((gain, actorIndex) => {
			if (gain > 0) {
				cues.push({ sound: 'sip', at: shareFrom + DROP_START + DROP_SECONDS + actorIndex * 0.04, volume: Math.min(1, 0.4 + gain * 0.12) });
			}
		});
		if (share.grown.length > 0) {
			cues.push({ sound: 'bloom', at: shareFrom + GROW_FROM, volume: 0.9 });
		}
		if (share.opened.length > 0 || share.closed.length > 0) {
			cues.push({ sound: 'open', at: shareFrom + GROW_FROM + 0.1, volume: 0.6 });
		}
	}
	if (resultAt !== undefined) {
		cues.push({ sound: 'chime', at: resultAt });
	}
	return cues;
};

/** The moments of the view change that have come `time` seconds in. */
export const momentsAt = ({ timeline, time }: { readonly timeline: ViewChangeTimeline; readonly time: number }): ViewChangeMoments => ({
	hasCounts: time >= timeline.countsAt,
	hasResult: timeline.resultAt !== undefined && time >= timeline.resultAt,
});

/** What the stage draws `time` seconds into a view change. */
export const stageDrawingAt = ({ timeline, time }: { readonly timeline: ViewChangeTimeline; readonly time: number }): StageDrawing => timeline.drawingAt(Math.min(Math.max(0, time), timeline.duration));
