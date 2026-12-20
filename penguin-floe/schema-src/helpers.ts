/**
 * Small builders for the types the tomaton and its agents declare, and the action
 * of Penguin Floe.
 *
 * The one action is `{ side, line }`: the side of the floe the penguin
 * slides in from, and the column or row it slides along. Every agent works
 * out its lane in `context.code` and writes it into the action it keeps
 * (`agent.ts`).
 */
import { CELL_COUNT, EDGE, SIDE_COUNT } from './board.ts';

/** A struct type: every property is required, as the format wants. */
export const struct = (properties: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
/** A list type of at most `upTo` items. */
export const list = ({ of, upTo }: { readonly of: unknown; readonly upTo: number }) => ({ type: 'array', maxItems: upTo, items: of });
/** A whole number type from `from` to `to`. */
export const whole = ({ from, to }: { readonly from: number; readonly to: number }) => ({ type: 'integer', minimum: from, maximum: to });
export const BOOLEAN = { type: 'boolean' };

/** The name the tomaton's `$defs` give the type of its action, which an agent's context names too. */
export const ACTION_TYPE_NAME = 'ShotAction';
/** A reference to the type of the action, as the tomaton's `actionSchema` and an agent's context write it. */
export const ACTION_TYPE_REF = { $ref: `#/$defs/${ACTION_TYPE_NAME}` };
export const CELL_TYPE = whole({ from: 0, to: CELL_COUNT - 1 });
export const SIDE_TYPE = whole({ from: 0, to: SIDE_COUNT - 1 });
export const LINE_TYPE = whole({ from: 0, to: EDGE - 1 });
/** The type of the action: the side the penguin enters from, and its line. */
export const ACTION_TYPE = struct({ side: SIDE_TYPE, line: LINE_TYPE });
/** The tomaton's `initialAction`: an action of its type, which an agent starts the action it keeps from. */
export const INITIAL_ACTION = { side: 0, line: 0 };

/** An action of Penguin Floe, as it is sent. A type and not an interface, so that it is an action as the format types one. */
export type ShotAction = {
	readonly side: number;
	readonly line: number;
};
