/**
 * What a view change between two views shows of a scene, read from the
 * views alone, as the frame is handed nothing else: the flights of the bees
 * (where each was and where it is, and the flower it aimed at), and the
 * sharing of the nectar (what each bee got, which flowers gave it, which
 * were pollinated and which bloomed bigger, which opened and closed).
 *
 * The tomaton shows each scene in two views: the bees' flights (the scene
 * is the same, the bees are elsewhere) and the nectar shared (the scene is
 * one more). A view change between two views further apart shows both.
 */
import { FLOWERS, isOpenInTs } from '../../schema-src/board.ts';
import type { MeadowView } from './meadow_view.ts';

/** One bee's flight in a scene. */
export interface SeenFlight {
	readonly actorIndex: number;
	/** The flower the bee was on, and the flower it is on. */
	readonly from: number;
	readonly to: number;
	/** The flower it aimed at. */
	readonly aimedAt: number;
	/** Whether the flower was too far, so that the bee stayed where it was. */
	readonly isTooFar: boolean;
}

/** The sharing of a scene's nectar. */
export interface SeenShare {
	/** The nectar each actor's bee got. */
	readonly gains: ReadonlyArray<number>;
	/** The nectar each flower gave, from what the bees on it got. */
	readonly gaveNectar: ReadonlyArray<number>;
	/** The flowers a bee visited, in flower order. */
	readonly visited: ReadonlyArray<number>;
	/** The flowers that bloomed one size bigger. */
	readonly grown: ReadonlyArray<number>;
	/** The flowers that were closed and are open, and that were open and are closed, in the scene after. */
	readonly opened: ReadonlyArray<number>;
	readonly closed: ReadonlyArray<number>;
}

/** What a view change between two views shows. */
export interface SeenScene {
	/** The flights, when the view change shows them; undefined when the bees only share nectar. */
	readonly flights: ReadonlyArray<SeenFlight> | undefined;
	/** The sharing, when the scene moves on; undefined when the bees only fly. */
	readonly share: SeenShare | undefined;
}

const sameList = ({ one, other }: { readonly one: ReadonlyArray<number>; readonly other: ReadonlyArray<number> }): boolean => one.length === other.length && one.every((item, index) => item === other[index]);

/** The flights of the view change from `previousView` to `view`, one for each bee. */
const flightsOf = ({ previousView, view }: { readonly previousView: MeadowView; readonly view: MeadowView }): ReadonlyArray<SeenFlight> =>
	view.at.map((to, actorIndex) => ({ actorIndex, from: previousView.at[actorIndex] ?? to, to, aimedAt: view.tried[actorIndex] ?? to, isTooFar: view.tooFar[actorIndex] === 1 }));

/** The sharing of the view change from `previousView` to `view`. */
const shareOf = ({ previousView, view }: { readonly previousView: MeadowView; readonly view: MeadowView }): SeenShare => ({
	gains: view.gain,
	gaveNectar: FLOWERS.map((flower) => view.at.reduce((total, at, actorIndex) => total + (at === flower ? (view.gain[actorIndex] ?? 0) : 0), 0)),
	visited: FLOWERS.filter((flower) => view.at.includes(flower)),
	grown: FLOWERS.filter((flower) => (view.size[flower] ?? 0) > (previousView.size[flower] ?? 0)),
	opened: FLOWERS.filter((flower) => !isOpenInTs({ phase: view.phase[flower] ?? 0, scene: previousView.scene }) && isOpenInTs({ phase: view.phase[flower] ?? 0, scene: view.scene })),
	closed: FLOWERS.filter((flower) => isOpenInTs({ phase: view.phase[flower] ?? 0, scene: previousView.scene }) && !isOpenInTs({ phase: view.phase[flower] ?? 0, scene: view.scene })),
});

/** What the view change from `previousView` to `view` shows of a scene. */
export const seenSceneOf = ({ previousView, view }: { readonly previousView: MeadowView; readonly view: MeadowView }): SeenScene => {
	const isShare = view.scene > previousView.scene;
	const isFlight = !isShare || !sameList({ one: view.at, other: previousView.at }) || !sameList({ one: view.tried, other: previousView.tried });
	return { flights: isFlight ? flightsOf({ previousView, view }) : undefined, share: isShare ? shareOf({ previousView, view }) : undefined };
};
