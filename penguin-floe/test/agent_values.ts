/**
 * What each agent that follows a strategy makes of a lane, written again in
 * TypeScript, so its tests can say which lanes it should take on any floe.
 */
import { CELLS, EDGE, EMPTY, LANES, SHOT_COUNT } from '../schema-src/board.ts';
import { type Floe, boardAfterInTs, fishUnderInTs, lineAfterInTs, openLanesInTs } from '../schema-src/mirror.ts';
import { FISH_WORTH, MINE_AT_RISK, THEIRS_AT_RISK } from '../schema-src/agents/guard.ts';

/** What a cell holding `holder` is worth to `actor`: 1 for their own penguin, -1 for their rival's, 0 otherwise. */
const worthToActor = ({ holder, actor }: { readonly holder: number; readonly actor: number }): number => {
	if (holder === actor) {
		return 1;
	}
	return holder === EMPTY || holder > 1 ? 0 : -1;
};

/** How much `shooter`'s shot into `lane` of `board` raises `actor`'s fish less their rival's, over the lane's cells. */
export const gainInTs = ({ floe, board, lane, shooter, actor }: { readonly floe: Floe; readonly board: ReadonlyArray<number>; readonly lane: number; readonly shooter: number; readonly actor: number }): number => {
	const cells = LANES[lane] ?? [];
	const before = cells.map((cell) => board[cell] ?? EMPTY);
	const after = lineAfterInTs({ line: before, shooter });
	return cells.reduce((total, cell, step) => total + (floe.fish[cell] ?? 0) * (worthToActor({ holder: after[step] ?? EMPTY, actor }) - worthToActor({ holder: before[step] ?? EMPTY, actor })), 0);
};

/** Whether the penguin on `cell` of `board` could be bumped away: in some lane it is the first thing, not on the edge, with room to slide on. */
const isAtRisk = ({ board, cell }: { readonly board: ReadonlyArray<number>; readonly cell: number }): boolean =>
	LANES.filter((lane) => lane.includes(cell)).some((lane) => {
		const step = lane.indexOf(cell);
		return step > 0 && step < EDGE - 1 && board[lane[step + 1] ?? 0] === EMPTY && lane.slice(0, step).every((before) => board[before] === EMPTY);
	});

/** The fish of `owner`'s penguins on `board` that a shot could bump away. */
const fishAtRiskInTs = ({ floe, board, owner }: { readonly floe: Floe; readonly board: ReadonlyArray<number>; readonly owner: number }): number =>
	CELLS.filter((cell) => board[cell] === owner && isAtRisk({ board, cell })).reduce((total, cell) => total + (floe.fish[cell] ?? 0), 0);

/** Gulp's value of each lane the rules allow: its gain now. */
export const gulpValuesOf = ({ floe, actorIndex }: { readonly floe: Floe; readonly actorIndex: number }): ReadonlyMap<number, number> =>
	new Map(openLanesInTs(floe.board).map((lane) => [lane, gainInTs({ floe, board: floe.board, lane, shooter: actorIndex, actor: actorIndex })]));

/** Guard's value of each lane the rules allow: what the floe after it is worth to her. */
export const guardValuesOf = ({ floe, actorIndex }: { readonly floe: Floe; readonly actorIndex: number }): ReadonlyMap<number, number> => {
	const rival = 1 - actorIndex;
	return new Map(
		openLanesInTs(floe.board).map((lane) => {
			const board = boardAfterInTs({ board: floe.board, lane, shooter: actorIndex });
			const fish = fishUnderInTs({ board, fish: floe.fish });
			const worth =
				FISH_WORTH * ((fish[actorIndex] ?? 0) - (fish[rival] ?? 0)) -
				MINE_AT_RISK * fishAtRiskInTs({ floe, board, owner: actorIndex }) +
				THEIRS_AT_RISK * fishAtRiskInTs({ floe, board, owner: rival });
			return [lane, worth];
		}),
	);
};

/** Emperor's value of each lane the rules allow: its gain now, and then the worst his rival's reply does to him, unless it is the last shot. */
export const emperorValuesOf = ({ floe, actorIndex }: { readonly floe: Floe; readonly actorIndex: number }): ReadonlyMap<number, number> =>
	new Map(
		openLanesInTs(floe.board).map((lane) => {
			const gain = gainInTs({ floe, board: floe.board, lane, shooter: actorIndex, actor: actorIndex });
			if (floe.shots >= SHOT_COUNT - 1) {
				return [lane, gain];
			}
			const board = boardAfterInTs({ board: floe.board, lane, shooter: actorIndex });
			const replies = openLanesInTs(board).map((reply) => gainInTs({ floe, board, lane: reply, shooter: 1 - actorIndex, actor: actorIndex }));
			return [lane, gain + (replies.length === 0 ? 0 : Math.min(...replies))];
		}),
	);

/** The lanes of `values` with the highest value. */
export const bestLanesOf = (values: ReadonlyMap<number, number>): ReadonlyArray<number> => {
	const highest = Math.max(...values.values());
	return [...values].filter(([, value]) => value === highest).map(([lane]) => lane);
};
