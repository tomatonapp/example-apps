/** The builders of the types the tomaton and its agents declare (`schema-src/helpers.ts`), and the one action of Clover Hour. */
import { describe, expect, it } from 'vitest';
import { FLOWER_COUNT } from '../schema-src/board.ts';
import { ACTION_TYPE, ACTION_TYPE_NAME, ACTION_TYPE_REF, FLOWER_TYPE, INITIAL_ACTION, list, struct, whole } from '../schema-src/helpers.ts';
import { tomatonInput } from './sessions.ts';

describe('the builders of types', () => {
	it('make a struct with every property required and no other allowed, as the format wants', () => {
		expect(struct({ a: whole({ from: 0, to: 1 }), b: whole({ from: 0, to: 2 }) })).toEqual({
			type: 'object',
			additionalProperties: false,
			required: ['a', 'b'],
			properties: { a: { type: 'integer', minimum: 0, maximum: 1 }, b: { type: 'integer', minimum: 0, maximum: 2 } },
		});
	});

	it('make a list of at most so many, and a whole number between two', () => {
		expect(list({ of: whole({ from: 1, to: 3 }), upTo: 9 })).toEqual({ type: 'array', maxItems: 9, items: { type: 'integer', minimum: 1, maximum: 3 } });
	});
});

describe('the action', () => {
	it('is a flight to one of the nine flowers, declared in the tomaton under its name and referred to by it', () => {
		expect(ACTION_TYPE).toEqual(struct({ flower: FLOWER_TYPE }));
		expect(FLOWER_TYPE).toEqual(whole({ from: 0, to: FLOWER_COUNT - 1 }));
		const tomaton = tomatonInput as { $defs: Record<string, unknown>; actionSchema: unknown; initialAction: unknown };
		expect(tomaton.$defs[ACTION_TYPE_NAME]).toEqual(ACTION_TYPE);
		expect(tomaton.actionSchema).toEqual(ACTION_TYPE_REF);
		expect(tomaton.initialAction).toEqual(INITIAL_ACTION);
	});

	it('starts from a flight that is an action of its type', () => {
		expect(INITIAL_ACTION.flower).toBeGreaterThanOrEqual(0);
		expect(INITIAL_ACTION.flower).toBeLessThan(FLOWER_COUNT);
	});
});
