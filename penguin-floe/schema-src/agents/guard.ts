/**
 * Guard (agent 2), greedy with an evaluation: she takes the shot that leaves
 * her fish less her rival's highest, less the fish of her penguins a shot
 * could bump away, and plus a little for her rival's that could be.
 *
 * A penguin can be bumped away when it is the first thing in a lane whose
 * first cell is empty, and has room to slide on.
 */
import { CELLS, EDGE, LANES, SIDE_COUNT } from '../board.ts';
import { CELL_TYPE, list, whole } from '../helpers.ts';
import { ALLOWED_ASSIGN, ALLOWED_FIELD, CHOOSE_ASSIGNS, CHOOSE_FIELDS, INFO_READING, RIVAL, agentOf } from '../agent.ts';
import { boardAfter, fishOf } from '../rules.ts';

/** What a fish of her own is worth, in tenths, and what she takes off for one that could be bumped away, and adds for one of her rival's. */
export const FISH_WORTH = 10;
export const MINE_AT_RISK = 4;
export const THEIRS_AT_RISK = 2;

/** The lane of each side each cell is in, and how many cells in from the edge it is there. */
const CELL_LANES: ReadonlyArray<ReadonlyArray<number>> = CELLS.map((cell) => LANES.flatMap((cells, lane) => (cells.includes(cell) ? [lane] : [])));
const CELL_STEPS: ReadonlyArray<ReadonlyArray<number>> = CELLS.map((cell, index) => (CELL_LANES[index] ?? []).map((lane) => LANES[lane]?.indexOf(cell) ?? 0));

const SIDES = `[${Array.from({ length: SIDE_COUNT }, (_, side) => side).join(', ')}]`;
const STEPS = `[${Array.from({ length: EDGE }, (_, step) => step).join(', ')}]`;

/** CEL: the fish of `owner`'s penguins on `board` that a shot could bump away. */
const fishAtRisk = ({ board, owner }: { readonly board: string; readonly owner: string }): string =>
	`sum(context.cells.filter(e, ${board}[e] == ${owner} && ${SIDES}.exists(j, cel.bind(L, context.lanes[context.cellLanes[e][j]], cel.bind(k, context.cellSteps[e][j], k > 0 && k < ${EDGE - 1} && ${board}[L[k + 1]] == -1 && ${STEPS}.all(i, i >= k || ${board}[L[i]] == -1))))).map(e, info.fish[e]))`;

/** CEL: what the floe `board` is worth to her. */
const worthOf = (board: string): string =>
	`${FISH_WORTH} * (${fishOf({ reading: INFO_READING, board, actor: 'actorIndex' })} - ${fishOf({ reading: INFO_READING, board, actor: RIVAL })}) - ${MINE_AT_RISK} * ${fishAtRisk({ board, owner: 'actorIndex' })} + ${THEIRS_AT_RISK} * ${fishAtRisk({ board, owner: RIVAL })}`;

export default () =>
	agentOf({
		fields: {
			cellLanes: { schema: list({ of: list({ of: whole({ from: 0, to: LANES.length - 1 }), upTo: SIDE_COUNT }), upTo: CELLS.length }), initial: CELL_LANES },
			cellSteps: { schema: list({ of: list({ of: whole({ from: 0, to: EDGE - 1 }), upTo: SIDE_COUNT }), upTo: CELLS.length }), initial: CELL_STEPS },
			allowed: ALLOWED_FIELD,
			...CHOOSE_FIELDS,
		},
		states: {
			start: {
				type: 'transient',
				assigns: [
					ALLOWED_ASSIGN,
					{ path: 'context.values', value: `context.allowed.map(n, cel.bind(after, ${boardAfter({ reading: INFO_READING, lane: 'n', shooter: 'actorIndex', tag: 'b' })}, ${worthOf('after')}))` },
					...CHOOSE_ASSIGNS,
				],
				next: [{ target: 'done' }],
			},
		},
	});
