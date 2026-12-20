/** What the frame takes for a view of the meadow (`fe/view/meadow_view.ts`): the shape the tomaton's view has, and nothing else. */
import { describe, expect, it } from 'vitest';
import { AUDIENCE, isInfo, isOverIn, toMeadowView } from '../fe/view/meadow_view.ts';
import { startView, viewOf } from './view_fixtures.ts';

describe('a view of the meadow', () => {
	it('is read from the tomaton view of one to five bees', () => {
		for (const bees of [1, 2, 5]) {
			const view = viewOf({ at: Array.from({ length: bees }, (_, bee) => bee) });
			expect(toMeadowView(view)).toEqual(view);
			expect(isInfo(view)).toBe(true);
		}
	});

	it('is not read from something else: no list for a field, a field of the wrong length, a number that is not whole, nothing at all', () => {
		const { phase: _, ...withoutPhase } = startView;
		expect(toMeadowView(withoutPhase)).toBeUndefined();
		expect(toMeadowView({ ...startView, size: [1, 2, 3] })).toBeUndefined();
		expect(toMeadowView({ ...startView, gain: [0] })).toBeUndefined();
		expect(toMeadowView({ ...startView, at: [0.5, 1] })).toBeUndefined();
		expect(toMeadowView({ ...startView, at: [] })).toBeUndefined();
		expect(toMeadowView({ ...startView, at: [0, 1, 2, 3, 4, 5], tried: [0, 1, 2, 3, 4, 5], tooFar: [0, 0, 0, 0, 0, 0], gain: [0, 0, 0, 0, 0, 0], carried: [0, 0, 0, 0, 0, 0] })).toBeUndefined();
		expect(toMeadowView({ ...startView, scene: 'two' })).toBeUndefined();
		for (const value of [undefined, null, 4, 'view', [], [startView]]) {
			expect(toMeadowView(value)).toBeUndefined();
		}
	});

	it('is over once every scene was performed', () => {
		expect(isOverIn(viewOf({ at: [0], scene: 11 }))).toBe(false);
		expect(isOverIn(viewOf({ at: [0], scene: 12 }))).toBe(true);
	});

	it('has the audience as the viewer nobody is', () => {
		expect(AUDIENCE).toBe(-1);
	});
});
