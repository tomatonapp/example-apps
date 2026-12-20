/**
 * The view of Penguin Floe as the frame reads it: the tomaton's view, which the
 * site sends as JSON, checked for the shape the frame draws, and what it
 * says of the session.
 */
import { CELL_COUNT, ACTOR_COUNT, SHOT_COUNT } from '../../schema-src/board.ts';
import type { Info, View } from '../messages.ts';

export type FloeView = View;

/** Whose views are shown when no actor's are: the audience's. */
export const AUDIENCE = -1;

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether `value` is a list of whole numbers, of `length`. */
const isListOfWholeNumbers = ({ value, length }: { readonly value: unknown; readonly length: number }): boolean =>
	Array.isArray(value) && value.every((item) => Number.isInteger(item)) && value.length === length;

/** The fields of a view that hold a whole number. */
const NUMBER_FIELDS = ['shots', 'turn', 'lastSide', 'lastLine', 'lastActor'] as const;
/** The fields of a view that hold a whole number for each actor. */
const ACTOR_FIELDS = ['left', 'score', 'faults'] as const;

/** Whether `value` is the info of an actor, which is the view too: the floe, the fish, the counts and the last shot. */
export const isInfo = (value: unknown): value is Info =>
	isObject(value) &&
	isListOfWholeNumbers({ value: value.board, length: CELL_COUNT }) &&
	isListOfWholeNumbers({ value: value.fish, length: CELL_COUNT }) &&
	typeof value.fault === 'boolean' &&
	NUMBER_FIELDS.every((field) => Number.isInteger(value[field])) &&
	ACTOR_FIELDS.every((field) => isListOfWholeNumbers({ value: value[field], length: ACTOR_COUNT }));

/** `value` as a view of Penguin Floe, or undefined when it is not of the shape the frame draws. */
export const toFloeView = (value: unknown): FloeView | undefined => (isInfo(value) ? (value as FloeView) : undefined);

/** Whether the session a view shows is over: every penguin has been slid in. */
export const isOverIn = (view: FloeView): boolean => view.shots >= SHOT_COUNT;
