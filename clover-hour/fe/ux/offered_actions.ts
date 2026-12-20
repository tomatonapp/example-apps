/**
 * The flights the UX offers: each flower within reach of the bee, by the
 * actor's info (`schema-src/mirror.ts`), and what each flower is like now:
 * open or closed, and its size.
 */
import { FLOWERS } from '../../schema-src/board.ts';
import { isFlowerOpenIn, reachableFlowersOf } from '../../schema-src/mirror.ts';
import type { Info, TomatonAction } from '../messages.ts';

/** The flowers the rules allow the bee of actor `actorIndex`, by `info`. */
export const offeredFlowersOf = ({ info, actorIndex }: { readonly info: Info; readonly actorIndex: number }): ReadonlyArray<number> => reachableFlowersOf({ info, actorIndex });

/** The flight to flower `flower`. */
export const flightToFlower = (flower: number): TomatonAction => ({ flower });

/** What one flower is like in the scene `info` waits for. */
export interface FlowerChoice {
	readonly flower: number;
	readonly isOffered: boolean;
	readonly isOpen: boolean;
	readonly size: number;
	/** Whether the bee is on it now. */
	readonly isHere: boolean;
}

/** Every flower as a choice for the bee of actor `actorIndex`, in flower order. */
export const choicesOf = ({ info, actorIndex }: { readonly info: Info; readonly actorIndex: number }): ReadonlyArray<FlowerChoice> => {
	const offered = offeredFlowersOf({ info, actorIndex });
	return FLOWERS.map((flower) => ({ flower, isOffered: offered.includes(flower), isOpen: isFlowerOpenIn({ info, flower }), size: info.size[flower] ?? 1, isHere: info.at[actorIndex] === flower }));
};
