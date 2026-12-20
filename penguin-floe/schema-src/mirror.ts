/**
 * The rules of Penguin Floe in TypeScript, as `rules.ts` writes them in
 * CEL: which shots an actor's info allows, where each penguin slides on a
 * shot, the floe after it, and the scores. The UX offers shots by it, the
 * frame plays a shot's slides by it, and the tests hold the tomaton and the
 * agents to it.
 */
import { BLOCK, CELLS, EDGE, EMPTY, LANES, LANE_COUNT, LANE_STEPS, ACTOR_COUNT, SECOND_ACTOR_FISH, laneOf } from './board.ts';
import type { ShotAction } from './helpers.ts';

/** The floe as an actor's info holds it, which the view holds too. */
export interface Floe {
	readonly board: ReadonlyArray<number>;
	readonly fish: ReadonlyArray<number>;
	readonly shots: number;
	readonly turn: number;
	readonly left: ReadonlyArray<number>;
	readonly score: ReadonlyArray<number>;
	readonly faults: ReadonlyArray<number>;
	readonly lastSide: number;
	readonly lastLine: number;
	readonly lastActor: number;
	readonly fault: boolean;
}

/** One penguin's slide along a lane: the step it starts from (-1 for the one coming in from the edge) and the step it stops at. */
export interface Slide {
	readonly from: number;
	readonly to: number;
	readonly holder: number;
}

/** The cells of the lane of a shot from `side` along `line`. */
export const laneCellsOf = ({ side, line }: { readonly side: number; readonly line: number }): ReadonlyArray<number> => LANES[laneOf({ side, line })] ?? [];

/** Whether a shot into `lane` is allowed on `board`: its first cell is empty. */
export const isLaneOpenInTs = ({ board, lane }: { readonly board: ReadonlyArray<number>; readonly lane: number }): boolean => board[LANES[lane]?.[0] ?? 0] === EMPTY;

/** The lanes the rules allow on `board`. */
export const openLanesInTs = (board: ReadonlyArray<number>): ReadonlyArray<number> => Array.from({ length: LANE_COUNT }, (_, lane) => lane).filter((lane) => isLaneOpenInTs({ board, lane }));

/** Whether `action` is a shot the rules allow the actor at `actorIndex`, by their info: it is their turn, and the lane's first cell is empty. */
export const isAllowedAction = ({ info, actorIndex, action }: { readonly info: Floe; readonly actorIndex: number; readonly action: ShotAction }): boolean =>
	info.turn === actorIndex && isLaneOpenInTs({ board: info.board, lane: laneOf(action) });

/** The penguins that slide when `shooter`'s penguin comes into a line that holds `line`, from its edge inwards: the one coming in, then each one bumped on. */
export const slidesInTs = ({ line, shooter }: { readonly line: ReadonlyArray<number>; readonly shooter: number }): ReadonlyArray<Slide> => {
	const things = [...LANE_STEPS.filter((step) => line[step] !== EMPTY), EDGE];
	const slides: Array<Slide> = [{ from: -1, to: (things[0] ?? EDGE) - 1, holder: shooter }];
	for (let index = 0; index < things.length - 1; index++) {
		const at = things[index] ?? EDGE;
		const next = things[index + 1] ?? EDGE;
		const holder = line[at] ?? EMPTY;
		if (holder === BLOCK || next <= at + 1) {
			break;
		}
		slides.push({ from: at, to: next - 1, holder });
	}
	return slides;
};

/** What each cell of a line holds after `shooter`'s penguin slides into it. */
export const lineAfterInTs = ({ line, shooter }: { readonly line: ReadonlyArray<number>; readonly shooter: number }): ReadonlyArray<number> => {
	const after = [...line];
	const slides = slidesInTs({ line, shooter });
	for (const { from } of slides) {
		if (from >= 0) {
			after[from] = EMPTY;
		}
	}
	for (const { to, holder } of slides) {
		after[to] = holder;
	}
	return after;
};

/** The floe after `shooter`'s penguin slides into `lane` of `board`. */
export const boardAfterInTs = ({ board, lane, shooter }: { readonly board: ReadonlyArray<number>; readonly lane: number; readonly shooter: number }): ReadonlyArray<number> => {
	const cells = LANES[lane] ?? [];
	const line = lineAfterInTs({ line: cells.map((cell) => board[cell] ?? EMPTY), shooter });
	const after = [...board];
	cells.forEach((cell, step) => {
		after[cell] = line[step] ?? EMPTY;
	});
	return after;
};

/** The fish under each actor's penguins on `board`. */
export const fishUnderInTs = ({ board, fish }: { readonly board: ReadonlyArray<number>; readonly fish: ReadonlyArray<number> }): ReadonlyArray<number> =>
	Array.from({ length: ACTOR_COUNT }, (_, actor) => CELLS.reduce((total, cell) => total + (board[cell] === actor ? (fish[cell] ?? 0) : 0), 0));

/** Each actor's score: the fish under their penguins, the fish actor 1 starts with, less their faults. */
export const scoresInTs = ({ board, fish, faults }: { readonly board: ReadonlyArray<number>; readonly fish: ReadonlyArray<number>; readonly faults: ReadonlyArray<number> }): ReadonlyArray<number> =>
	fishUnderInTs({ board, fish }).map((total, actor) => total + (actor === 1 ? SECOND_ACTOR_FISH : 0) - (faults[actor] ?? 0));
