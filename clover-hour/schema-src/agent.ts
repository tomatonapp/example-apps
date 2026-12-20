/**
 * What every agent of Clover Hour shares: how its context is declared, field
 * by field, the state it ends in, which sends the action, its table of what a
 * bee may reach, the flowers its bee may fly to, and how it chooses among
 * them by a value for each.
 *
 * An expression cannot build a struct, so an agent keeps an action in its
 * context, `context.action`. Each agent works out the flower it flies to in
 * `context.code` and goes to `done`, which writes the action from it and
 * sends it. An agent's context is kept from one question to the next, so
 * every field it works with is written before it is read.
 */
import { FLOWERS, FLOWER_COUNT, NEAR, SCENE_COUNT } from './board.ts';
import { ACTION_TYPE_REF, FLOWER_TYPE, INITIAL_ACTION, list, whole } from './helpers.ts';
import { EVERY_FLOWER, nectarOf, openIn } from './tomaton.ts';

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

/** The fields `DONE_STATE` reads and writes: the flower an agent chooses, and the action it keeps, which it sends. */
export const DONE_FIELDS: Readonly<Record<string, ContextField>> = {
	code: { schema: FLOWER_TYPE, initial: 0 },
	action: { schema: ACTION_TYPE_REF, initial: INITIAL_ACTION },
};

/** The state every agent ends in: the flower of `context.code` written into the action it keeps, which it sends. */
export const DONE_STATE = {
	type: 'final',
	assigns: [{ path: 'context.action.flower', value: 'context.code' }],
	action: 'context.action',
};

/** Whole numbers of any size an agent works with, such as a value in thousandths of a nectar. */
export const NUMBER = whole({ from: -100000000, to: 100000000 });
/** A list of at most `upTo` such numbers. */
export const numbers = (upTo: number) => list({ of: NUMBER, upTo });
/** A field of numbers that starts empty. */
export const emptyNumbers = (upTo: number): ContextField => ({ schema: numbers(upTo), initial: [] });
/** A field with one number for each flower, which starts as zeros. */
export const NUMBER_PER_FLOWER: ContextField = { schema: numbers(FLOWER_COUNT), initial: FLOWERS.map(() => 0) };

/** The table every agent keeps: `near[from][to]` is 1 when a bee on `from` may fly to `to`. */
export const TABLE_FIELDS: Readonly<Record<string, ContextField>> = {
	near: { schema: list({ of: list({ of: whole({ from: 0, to: 1 }), upTo: FLOWER_COUNT }), upTo: FLOWER_COUNT }), initial: NEAR },
};

/** An agent as the JSON of the format, from its context's fields and its states, which lead to `done` with the flower of its flight in `context.code`. */
export const agentOf = <States extends Readonly<Record<string, unknown>>>({ fields, states }: { readonly fields: Readonly<Record<string, ContextField>>; readonly states: States }) => ({
	schemaVersion: 1,
	mainFunction: { ...contextOfFields({ ...TABLE_FIELDS, ...fields, ...DONE_FIELDS }), states: { ...states, done: DONE_STATE } },
});

/** CEL: the flower where the bee of the actor asked is. */
export const WHERE_I_AM = 'info.at[actorIndex]';

/** CEL: whether flower `flower` is open `later` scenes after the scene asked about (0 for this one); never in a scene the session does not have. */
export const isOpenLater = ({ flower, later }: { readonly flower: string; readonly later: number }): string =>
	`(info.scene + ${later} < ${SCENE_COUNT} && ${openIn({ phase: `info.phase[${flower}]`, scene: `(info.scene + ${later})` })})`;

/** CEL: the size flower `flower` has `later` scenes after the scene asked about, by what the info says of its pollination: it grows once if it was pollinated the scene before. */
export const sizeLater = ({ flower, later }: { readonly flower: string; readonly later: number }): string =>
	later === 0 ? `info.size[${flower}]` : `(info.size[${flower}] + (info.ripening[${flower}] == 1 && info.size[${flower}] < 3 ? 1 : 0))`;

/** CEL: the nectar flower `flower` gives `later` scenes after the scene asked about, when nobody shares it. */
export const nectarLater = ({ flower, later }: { readonly flower: string; readonly later: number }): string =>
	`(${isOpenLater({ flower, later })} ? ${nectarOf(sizeLater({ flower, later }))} : 0)`;

/** CEL: the highest of `values`, a list that is not empty. */
export const highestOf = (values: string): string => `cel.bind(vs, ${values}, vs.filter(v, vs.all(w, v >= w))[0])`;

/** The assign that writes the flowers the bee may fly to: those within reach of where it is. */
export const OPTIONS_ASSIGN = { path: 'context.options', value: `${EVERY_FLOWER}.filter(f, context.near[${WHERE_I_AM}][f] == 1)` };
/** The field it writes. */
export const OPTIONS_FIELD: ContextField = emptyNumbers(FLOWER_COUNT);

/** The assigns that choose among `context.options` by `context.values`, one value for each: the best of them, any one at random. */
export const CHOOSE_ASSIGNS = [
	{ path: 'context.picks', value: `cel.bind(top, ${highestOf('context.values')}, ${EVERY_FLOWER}.filter(i, i < size(context.options) && context.values[i] == top).map(i, context.options[i]))` },
	{ path: 'context.code', value: 'context.picks[random(0, size(context.picks) - 1)]' },
];
/** The fields `CHOOSE_ASSIGNS` writes, and the values it reads. */
export const CHOOSE_FIELDS: Readonly<Record<string, ContextField>> = {
	values: emptyNumbers(FLOWER_COUNT),
	picks: emptyNumbers(FLOWER_COUNT),
};
