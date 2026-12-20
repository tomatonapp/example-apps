/**
 * The rules of Penguin Floe as CEL, written once with the place they read
 * left open (a `Reading`), so that the tomaton reads them from its context and
 * an agent from its info and its own tables.
 *
 * A shot into a lane is allowed when the lane's first cell is empty. The
 * penguin slides in until it bumps something, and stops before it. A
 * penguin it bumps slides on the same way until it bumps something, and so
 * on; one right against what is ahead of it cannot slide, and the bumping
 * ends there, as it does at an ice block. The floe's rim stops a penguin at
 * the last cell.
 */
import { BLOCK, EDGE, EMPTY, LANE_STEPS, SECOND_ACTOR_FISH } from './board.ts';

/** Where the rules read the floe: what each cell holds, the fish of each cell, the cells of each lane, and every cell. */
export interface Reading {
	readonly board: string;
	readonly fish: string;
	readonly lanes: string;
	readonly cells: string;
}

const STEPS = `[${LANE_STEPS.join(', ')}]`;

/** CEL: the lane of a shot from `side` along `line`. */
export const laneOfShot = ({ side, line }: { readonly side: string; readonly line: string }): string => `(${side}) * ${EDGE} + (${line})`;

/** CEL: whether a shot into `lane` is allowed: its first cell is empty. */
export const isAllowedLane = ({ reading, lane }: { readonly reading: Reading; readonly lane: string }): string => `${reading.board}[${reading.lanes}[${lane}][0]] == ${EMPTY}`;

/** CEL: what each cell of `lane` holds, from its edge inwards. */
export const lineOf = ({ reading, lane }: { readonly reading: Reading; readonly lane: string }): string => `${reading.lanes}[${lane}].map(c, ${reading.board}[c])`;

/**
 * CEL: what each cell of a line holds after `shooter`'s penguin slides into
 * it, `line` being what each held before. `tag` keeps the names it binds
 * apart from those of an expression around it.
 *
 * `o` are the steps of what is in the line, with the rim after them; `m` is
 * how many penguins are bumped on, the leading ones of `o` that each have
 * room to slide. The penguin coming in stops before the first thing, and
 * the k-th bumped one before the thing after it.
 */
export const lineAfter = ({ line, shooter, tag }: { readonly line: string; readonly shooter: string; readonly tag: string }): string => {
	const [l, o, m, f, i, k] = ['l', 'o', 'm', 'f', 'i', 'k'].map((name) => `${name}_${tag}`);
	const bumpedCount = `size(${STEPS}.filter(${k}, ${k} < size(${o}) - 1 && ${STEPS}.all(${i}, ${i} > ${k} || (${l}[${o}[${i}]] != ${BLOCK} && ${o}[${i} + 1] > ${o}[${i}] + 1))))`;
	const after = `${STEPS}.map(${i}, ${i} == ${o}[0] - 1 ? ${shooter} : cel.bind(${f}, ${STEPS}.filter(${k}, ${k} < ${m} && ${o}[${k} + 1] - 1 == ${i}), size(${f}) > 0 ? ${l}[${o}[${f}[0]]] : (${STEPS}.exists(${k}, ${k} < ${m} && ${o}[${k}] == ${i}) ? ${EMPTY} : ${l}[${i}])))`;
	return `cel.bind(${l}, ${line}, cel.bind(${o}, ${STEPS}.filter(${i}, ${l}[${i}] != ${EMPTY}) + [${EDGE}], cel.bind(${m}, ${bumpedCount}, ${after})))`;
};

/** CEL: what each cell of the floe holds after `shooter`'s penguin slides into `lane`. */
export const boardAfter = ({ reading, lane, shooter, tag }: { readonly reading: Reading; readonly lane: string; readonly shooter: string; readonly tag: string }): string => {
	const [n = '', a = '', q = '', i = ''] = ['n', 'a', 'q', 'j'].map((name) => `${name}_${tag}`);
	return `cel.bind(${n}, ${lane}, cel.bind(${a}, ${lineAfter({ line: lineOf({ reading, lane: n }), shooter, tag })}, ${reading.cells}.map(c, cel.bind(${q}, ${STEPS}.filter(${i}, ${reading.lanes}[${n}][${i}] == c), size(${q}) > 0 ? ${a}[${q}[0]] : ${reading.board}[c]))))`;
};

/** CEL: the fish under `actor`'s penguins on `board`. */
export const fishOf = ({ reading, board, actor }: { readonly reading: Reading; readonly board: string; readonly actor: string }): string =>
	`sum(${reading.cells}.filter(c, ${board}[c] == ${actor}).map(c, ${reading.fish}[c]))`;

/** CEL: the score of `actor`: the fish under their penguins, the fish actor 1 starts with, less their faults. */
export const scoreOf = ({ reading, actor, faults }: { readonly reading: Reading; readonly actor: string; readonly faults: string }): string =>
	`${fishOf({ reading, board: reading.board, actor })} + (${actor} == 1 ? ${SECOND_ACTOR_FISH} : 0) - ${faults}[${actor}]`;
