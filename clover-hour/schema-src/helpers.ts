/**
 * Small builders for the types the tomaton and its agents declare, and the
 * one action of Clover Hour: `{ flower }`, the flower the bee flies to.
 */
import { FLOWER_COUNT } from './board.ts';

/** A struct type: every property is required, as the format wants. */
export const struct = (properties: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
/** A list type of at most `upTo` items. */
export const list = ({ of, upTo }: { readonly of: unknown; readonly upTo: number }) => ({ type: 'array', maxItems: upTo, items: of });
/** A whole number type from `from` to `to`. */
export const whole = ({ from, to }: { readonly from: number; readonly to: number }) => ({ type: 'integer', minimum: from, maximum: to });

/** The name the tomaton's `$defs` give the type of its action, which an agent's context names too. */
export const ACTION_TYPE_NAME = 'FlightAction';
/** A reference to the type of the action, as the tomaton's `actionSchema` and an agent's context write it. */
export const ACTION_TYPE_REF = { $ref: `#/$defs/${ACTION_TYPE_NAME}` };
/** A flower, by its number. */
export const FLOWER_TYPE = whole({ from: 0, to: FLOWER_COUNT - 1 });
/** The type of the action: the flower the bee flies to. */
export const ACTION_TYPE = struct({ flower: FLOWER_TYPE });
/** The tomaton's `initialAction`: an action of its type, which an agent starts the action it keeps from. */
export const INITIAL_ACTION = { flower: 0 };

/** An action of Clover Hour, as it is sent. A type and not an interface, so that it is an action as the format types one. */
export type FlightAction = {
	readonly flower: number;
};
