/**
 * The view of Clover Hour as the frame reads it: the tomaton's view, which
 * the site sends as JSON, checked for the shape the frame draws, and what it
 * says of the session.
 */
import { FLOWER_COUNT, MOST_ACTORS, SCENE_COUNT } from '../../schema-src/board.ts';
import type { Info, View } from '../messages.ts';

export type MeadowView = View;

/** Whose views are shown when no actor's are: the audience's. */
export const AUDIENCE = -1;

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether `value` is a list of whole numbers whose length `isLengthRight` accepts. */
const isListOfWholeNumbers = ({ value, isLengthRight }: { readonly value: unknown; readonly isLengthRight: (length: number) => boolean }): boolean =>
	Array.isArray(value) && value.every((item) => Number.isInteger(item)) && isLengthRight(value.length);

/** The fields of a view that hold a whole number for each actor. */
const ACTOR_FIELDS = ['at', 'tried', 'tooFar', 'gain', 'carried'] as const;
/** The fields of a view that hold a whole number for each flower. */
const FLOWER_FIELDS = ['phase', 'size', 'ripening'] as const;

/** Whether `value` is the info of an actor, which is the view too: the meadow, where each bee is and what it carries. */
export const isInfo = (value: unknown): value is Info => {
	if (!isObject(value) || !Number.isInteger(value.scene)) {
		return false;
	}
	const actorCount = Array.isArray(value.at) ? value.at.length : 0;
	return (
		actorCount >= 1 &&
		actorCount <= MOST_ACTORS &&
		FLOWER_FIELDS.every((field) => isListOfWholeNumbers({ value: value[field], isLengthRight: (length) => length === FLOWER_COUNT })) &&
		ACTOR_FIELDS.every((field) => isListOfWholeNumbers({ value: value[field], isLengthRight: (length) => length === actorCount }))
	);
};

/** `value` as a view of Clover Hour, or undefined when it is not of the shape the frame draws. */
export const toMeadowView = (value: unknown): MeadowView | undefined => (isInfo(value) ? (value as MeadowView) : undefined);

/** Whether the session a view shows is over: every scene has been performed. */
export const isOverIn = (view: MeadowView): boolean => view.scene >= SCENE_COUNT;
