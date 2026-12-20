/**
 * The rules of Clover Hour in TypeScript, as `tomaton.ts` writes them in CEL:
 * which flowers an actor's info lets its bee reach, what a scene's actions do
 * to the meadow, and the nectar each flower gives. The UX offers flowers by
 * it, the frame plays a scene's flights and nectar by it, and the tests hold
 * the tomaton and the agents to it.
 */
import { FLOWERS, LARGEST_SIZE, NEAR, isOpenInTs, nectarOfSizeInTs } from './board.ts';
import type { FlightAction } from './helpers.ts';

/** The meadow as an actor's info holds it, which the view holds too. */
export interface Meadow {
	readonly scene: number;
	readonly phase: ReadonlyArray<number>;
	readonly size: ReadonlyArray<number>;
	readonly ripening: ReadonlyArray<number>;
	readonly at: ReadonlyArray<number>;
	readonly tried: ReadonlyArray<number>;
	readonly tooFar: ReadonlyArray<number>;
	readonly gain: ReadonlyArray<number>;
	readonly carried: ReadonlyArray<number>;
}

/** The flowers the bee of actor `actorIndex` may fly to on `info`: those within reach of where it is, its own flower included. */
export const reachableFlowersOf = ({ info, actorIndex }: { readonly info: Meadow; readonly actorIndex: number }): ReadonlyArray<number> => {
	const row = NEAR[info.at[actorIndex] ?? 0] ?? [];
	return FLOWERS.filter((flower) => row[flower] === 1);
};

/** Whether `action` is a flight the rules allow the actor at `actorIndex`, by their info: the flower is within reach of where their bee is. A flight too far is taken all the same, and the bee stays where it is. */
export const isAllowedAction = ({ info, actorIndex, action }: { readonly info: Meadow; readonly actorIndex: number; readonly action: FlightAction }): boolean =>
	reachableFlowersOf({ info, actorIndex }).includes(action.flower);

/** Whether flower `flower` is open in the scene `info` waits for. */
export const isFlowerOpenIn = ({ info, flower }: { readonly info: Meadow; readonly flower: number }): boolean => isOpenInTs({ phase: info.phase[flower] ?? 0, scene: info.scene });

/** The nectar flower `flower` gives in the scene `info` waits for: nothing while it is closed. */
export const nectarOfFlowerIn = ({ info, flower }: { readonly info: Meadow; readonly flower: number }): number => (isFlowerOpenIn({ info, flower }) ? nectarOfSizeInTs(info.size[flower] ?? 1) : 0);

/** What a scene did, from the meadow before it and what each actor sent. */
export interface SceneOutcome {
	/** Where each bee is after its flight: where it was, when its flight was too far. */
	readonly at: ReadonlyArray<number>;
	/** 1 for each bee whose flight was too far. */
	readonly tooFar: ReadonlyArray<number>;
	/** The bees on each flower after the flights. */
	readonly visitors: ReadonlyArray<number>;
	/** The nectar each flower gave, whole, to be split among its visitors. */
	readonly nectar: ReadonlyArray<number>;
	/** The sizes the flowers are after the scene: a flower pollinated the scene before grew. */
	readonly size: ReadonlyArray<number>;
	/** 1 for each flower pollinated in the scene, which grows once the next is over. */
	readonly ripening: ReadonlyArray<number>;
}

/** What a scene does to the meadow `before`, the flowers `sent` in actor order, except who gets each drop of a nectar that does not split evenly, which is drawn. */
export const sceneOutcomeOf = ({ before, sent }: { readonly before: Meadow; readonly sent: ReadonlyArray<number> }): SceneOutcome => {
	const tooFar = sent.map((flower, actorIndex) => (NEAR[before.at[actorIndex] ?? 0]?.[flower] === 1 ? 0 : 1));
	const at = sent.map((flower, actorIndex) => (tooFar[actorIndex] === 0 ? flower : (before.at[actorIndex] ?? 0)));
	const visitors = FLOWERS.map((flower) => at.filter((where) => where === flower).length);
	const nectar = FLOWERS.map((flower) => (visitors[flower] === 0 ? 0 : nectarOfFlowerIn({ info: before, flower })));
	const size = FLOWERS.map((flower) => (before.size[flower] ?? 1) + (before.ripening[flower] === 1 && (before.size[flower] ?? 1) < LARGEST_SIZE ? 1 : 0));
	const ripening = FLOWERS.map((flower) => ((size[flower] ?? 1) < LARGEST_SIZE && (visitors[flower] ?? 0) > 0 ? 1 : 0));
	return { at, tooFar, visitors, nectar, size, ripening };
};

/** The nectar one bee gets from a flower that gave `nectar` to `visitors` bees: its even share, and one drop more when it is among those the drops left over go to. */
export const evenShareOf = ({ nectar, visitors }: { readonly nectar: number; readonly visitors: number }): { readonly least: number; readonly most: number } => ({
	least: Math.floor(nectar / visitors),
	most: Math.floor(nectar / visitors) + (nectar % visitors === 0 ? 0 : 1),
});

/** The scores a session ends with: the nectar each bee carried home. */
export const scoresInTs = (info: Meadow): ReadonlyArray<number> => info.carried;
