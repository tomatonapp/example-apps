/**
 * What every agent of Penguin Floe shares: how its context is declared, field
 * by field, the state it ends in, which sends the action, its tables of the
 * floe, the lanes the rules allow it, and what a shot gains it.
 *
 * An expression cannot build a struct, so an agent keeps an action in its
 * context, `context.action`. Each agent works out the lane of its shot in
 * `context.code` and goes to `done`, which writes the action from it and
 * sends it. An agent's context is kept from one question to the next, so
 * every field it works with is written before it is read.
 *
 * A shot's gain is how much it raises the agent's fish less its rival's: only
 * the cells of the lane change, so it is worked out over those six cells.
 */
import { CELLS, CELL_COUNT, EDGE, EMPTY, LANES, LANE_COUNT, LANE_STEPS, ACTOR_COUNT } from './board.ts';
import { CELL_TYPE, ACTION_TYPE_REF, INITIAL_ACTION, list, whole } from './helpers.ts';
import { type Reading, isAllowedLane, lineAfter } from './rules.ts';

/** A field of an agent's context: its type, and what it holds when the session is opened. */
export interface ContextField {
	readonly schema: unknown;
	readonly initial: unknown;
}

/** The context schema and the initial context of an agent, from its fields. */
export const contextOfFields = (fields: Readonly<Record<string, ContextField>>) => ({
	contextSchema: { type: 'object', additionalProperties: false, required: Object.keys(fields), properties: Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.schema])) },
	initialContext: Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.initial])),
});

const LANE_TYPE = whole({ from: 0, to: LANE_COUNT - 1 });

/** The fields `DONE_STATE` reads and writes: the lane of the shot an agent chooses, and the action it keeps, which it sends. */
export const DONE_FIELDS: Readonly<Record<string, ContextField>> = {
	code: { schema: LANE_TYPE, initial: 0 },
	action: { schema: ACTION_TYPE_REF, initial: INITIAL_ACTION },
};

/** The state every agent ends in: the lane of `context.code` written into the action it keeps, as its side and line, which it sends. */
export const DONE_STATE = {
	type: 'final',
	assigns: [
		{ path: 'context.action.side', value: `context.code / ${EDGE}` },
		{ path: 'context.action.line', value: `context.code % ${EDGE}` },
	],
	action: 'context.action',
};

/** The tables every agent keeps: every cell, and the cells of each lane. */
export const TABLE_FIELDS: Readonly<Record<string, ContextField>> = {
	cells: { schema: list({ of: CELL_TYPE, upTo: CELL_COUNT }), initial: CELLS },
	lanes: { schema: list({ of: list({ of: CELL_TYPE, upTo: EDGE }), upTo: LANE_COUNT }), initial: LANES },
};

/** An agent as the JSON of the format, from its context's fields and its states, which lead to `done` with the lane of its shot in `context.code`. */
export const agentOf = <States extends Readonly<Record<string, unknown>>>({ fields, states }: { readonly fields: Readonly<Record<string, ContextField>>; readonly states: States }) => ({
	schemaVersion: 1,
	mainFunction: { ...contextOfFields({ ...TABLE_FIELDS, ...fields, ...DONE_FIELDS }), states: { ...states, done: DONE_STATE } },
});

/** Whole numbers of any size an agent works with. */
export const NUMBER = whole({ from: -100000000, to: 100000000 });
/** A list of at most `upTo` such numbers. */
export const numbers = (upTo: number) => list({ of: NUMBER, upTo });
/** A field of numbers that starts empty. */
export const emptyNumbers = (upTo: number): ContextField => ({ schema: numbers(upTo), initial: [] });
/** A field of the lanes an agent may shoot into, which starts empty. */
export const ALLOWED_FIELD: ContextField = emptyNumbers(LANE_COUNT);

/** Where an agent reads the floe: its info, and its own tables. */
export const INFO_READING: Reading = { board: 'info.board', fish: 'info.fish', lanes: 'context.lanes', cells: 'context.cells' };

/** CEL: every lane. */
export const EVERY_LANE = `[${Array.from({ length: LANE_COUNT }, (_, lane) => lane).join(', ')}]`;
const STEPS = `[${LANE_STEPS.join(', ')}]`;

/** CEL: the rival of the actor asked. */
export const RIVAL = `(${ACTOR_COUNT - 1} - actorIndex)`;

/** The assign that writes the lanes the rules allow: those whose first cell is empty. */
export const ALLOWED_ASSIGN = { path: 'context.allowed', value: `${EVERY_LANE}.filter(n, ${isAllowedLane({ reading: INFO_READING, lane: 'n' })})` };

/**
 * CEL: how much `shooter`'s penguin sliding into `lane` of `board` raises
 * `actor`'s fish less the rival's. `tag` keeps the names it binds apart
 * from those of an expression around it.
 */
export const gainOf = ({ board, lane, shooter, actor, tag }: { readonly board: string; readonly lane: string; readonly shooter: string; readonly actor: string; readonly tag: string }): string => {
	const [cellsOfLane = '', before = '', after = '', i = ''] = ['L', 'B', 'A', 'g'].map((name) => `${name}_${tag}`);
	const worth = (holder: string) => `(${holder} == ${actor} ? 1 : (${holder} == ${EMPTY} || ${holder} > 1 ? 0 : -1))`;
	return `cel.bind(${cellsOfLane}, context.lanes[${lane}], cel.bind(${before}, ${cellsOfLane}.map(x_${tag}, ${board}[x_${tag}]), cel.bind(${after}, ${lineAfter({ line: before, shooter, tag })}, sum(${STEPS}.map(${i}, info.fish[${cellsOfLane}[${i}]] * (${worth(`${after}[${i}]`)} - ${worth(`${before}[${i}]`)}))))))`;
};

/** CEL: the highest of `values`, a list that is not empty. */
export const highestOf = (values: string): string => `${values}.filter(v, ${values}.all(w, v >= w))[0]`;

/** The assigns that choose among the allowed lanes by `context.values`, one value for each: the best of them, any one at random. */
export const CHOOSE_ASSIGNS = [
	{ path: 'context.picks', value: `cel.bind(top, ${highestOf('context.values')}, ${EVERY_LANE}.filter(i, i < size(context.allowed) && context.values[i] == top).map(i, context.allowed[i]))` },
	{ path: 'context.code', value: 'context.picks[random(0, size(context.picks) - 1)]' },
];
/** The fields `CHOOSE_ASSIGNS` writes, and the values it reads. */
export const CHOOSE_FIELDS: Readonly<Record<string, ContextField>> = {
	values: emptyNumbers(LANE_COUNT),
	picks: emptyNumbers(LANE_COUNT),
};
