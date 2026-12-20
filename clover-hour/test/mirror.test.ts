/**
 * The rules of Clover Hour in TypeScript (`schema-src/board.ts` and
 * `schema-src/mirror.ts`), which the UX offers flowers by, the frame plays
 * a scene by, and the other tests hold the tomaton and the agents to.
 */
import { describe, expect, it } from 'vitest';
import { FLOWERS, FLOWER_COUNT, MOST_CARRIED, MOST_GAIN, NECTAR_OF_SIZE, NEAR, OPEN_SCENES, PERIOD, SCENE_COUNT, columnOf, isOpenInTs, nectarOfSizeInTs, rowOf, stepsBetween } from '../schema-src/board.ts';
import { type Meadow, evenShareOf, isAllowedAction, isFlowerOpenIn, nectarOfFlowerIn, reachableFlowersOf, sceneOutcomeOf, scoresInTs } from '../schema-src/mirror.ts';

/** A meadow made for a test: every flower of size 1 and of phase 0, the bees on flowers `at`, and nothing yet gained. */
const meadowOf = ({ at, scene = 0, phase, size, ripening }: { readonly at: ReadonlyArray<number>; readonly scene?: number; readonly phase?: ReadonlyArray<number>; readonly size?: ReadonlyArray<number>; readonly ripening?: ReadonlyArray<number> }): Meadow => ({
	scene,
	phase: phase ?? FLOWERS.map(() => 0),
	size: size ?? FLOWERS.map(() => 1),
	ripening: ripening ?? FLOWERS.map(() => 0),
	at,
	tried: at,
	tooFar: at.map(() => 0),
	gain: at.map(() => 0),
	carried: at.map(() => 0),
});

describe('the meadow', () => {
	it('is nine flowers, numbered by row from the north and by column from the west', () => {
		expect(FLOWER_COUNT).toBe(9);
		expect(FLOWERS.map((flower) => [rowOf(flower), columnOf(flower)])).toEqual([
			[0, 0], [0, 1], [0, 2],
			[1, 0], [1, 1], [1, 2],
			[2, 0], [2, 1], [2, 2],
		]);
	});

	it('lets a bee reach the flowers at most two steps away, its own among them, in both directions', () => {
		for (const from of FLOWERS) {
			expect(NEAR[from]?.[from]).toBe(1);
			for (const to of FLOWERS) {
				expect(NEAR[from]?.[to], `${from} to ${to}`).toBe(NEAR[to]?.[from]);
				expect(NEAR[from]?.[to], `${from} to ${to}`).toBe(stepsBetween({ from, to }) <= 2 ? 1 : 0);
			}
		}
	});

	it('puts every flower in reach of the middle one, and the opposite corner out of reach of a corner', () => {
		expect(reachableFlowersOf({ info: meadowOf({ at: [4] }), actorIndex: 0 })).toEqual(FLOWERS);
		expect(reachableFlowersOf({ info: meadowOf({ at: [0] }), actorIndex: 0 })).toEqual([0, 1, 2, 3, 4, 6]);
		expect(reachableFlowersOf({ info: meadowOf({ at: [8] }), actorIndex: 0 })).toEqual([2, 4, 5, 6, 7, 8]);
	});

	it('allows exactly the flights to a flower in reach', () => {
		const info = meadowOf({ at: [0, 8] });
		expect(isAllowedAction({ info, actorIndex: 0, action: { flower: 4 } })).toBe(true);
		expect(isAllowedAction({ info, actorIndex: 0, action: { flower: 8 } })).toBe(false);
		expect(isAllowedAction({ info, actorIndex: 1, action: { flower: 8 } })).toBe(true);
		expect(isAllowedAction({ info, actorIndex: 1, action: { flower: 0 } })).toBe(false);
	});
});

describe('the schedule', () => {
	it('opens a flower for two scenes of every four, from the scene its phase puts it at', () => {
		expect(PERIOD).toBe(4);
		expect(OPEN_SCENES).toBe(2);
		expect([0, 1, 2, 3, 4, 5, 6, 7].map((scene) => isOpenInTs({ phase: 0, scene }))).toEqual([true, true, false, false, true, true, false, false]);
		expect([0, 1, 2, 3, 4, 5].map((scene) => isOpenInTs({ phase: 1, scene }))).toEqual([true, false, false, true, true, false]);
		expect([0, 1, 2, 3, 4, 5].map((scene) => isOpenInTs({ phase: 3, scene }))).toEqual([false, true, true, false, false, true]);
	});

	it('opens every flower in half of the scenes, whatever its phase', () => {
		for (let phase = 0; phase < PERIOD; phase++) {
			expect(Array.from({ length: SCENE_COUNT }, (_, scene) => isOpenInTs({ phase, scene })).filter(Boolean)).toHaveLength(SCENE_COUNT / 2);
		}
	});

	it('is the info alone that says whether a flower is open, and what it would give', () => {
		const info = meadowOf({ at: [0], scene: 2, phase: [0, 1, 2, 3, 0, 1, 2, 3, 0], size: [1, 2, 3, 1, 2, 3, 1, 2, 3] });
		expect(FLOWERS.map((flower) => isFlowerOpenIn({ info, flower }))).toEqual([false, false, true, true, false, false, true, true, false]);
		expect(FLOWERS.map((flower) => nectarOfFlowerIn({ info, flower }))).toEqual([0, 0, 7, 3, 0, 0, 3, 5, 0]);
	});
});

describe('the nectar', () => {
	it('is 3, 5 or 7 for a flower of size 1, 2 or 3', () => {
		expect(NECTAR_OF_SIZE).toEqual([3, 5, 7]);
		expect([1, 2, 3].map(nectarOfSizeInTs)).toEqual([3, 5, 7]);
		expect(MOST_GAIN).toBe(7);
		expect(MOST_CARRIED).toBe(SCENE_COUNT * 7);
	});

	it('splits evenly among the bees on a flower, and leaves the drops over for drawing', () => {
		expect(evenShareOf({ nectar: 7, visitors: 1 })).toEqual({ least: 7, most: 7 });
		expect(evenShareOf({ nectar: 6, visitors: 3 })).toEqual({ least: 2, most: 2 });
		expect(evenShareOf({ nectar: 7, visitors: 2 })).toEqual({ least: 3, most: 4 });
		expect(evenShareOf({ nectar: 3, visitors: 5 })).toEqual({ least: 0, most: 1 });
	});
});

describe('a scene', () => {
	it('moves each bee to the flower it was sent to, and counts the bees on each flower', () => {
		const outcome = sceneOutcomeOf({ before: meadowOf({ at: [0, 8, 4] }), sent: [1, 7, 7] });
		expect(outcome.at).toEqual([1, 7, 7]);
		expect(outcome.tooFar).toEqual([0, 0, 0]);
		expect(outcome.visitors).toEqual([0, 1, 0, 0, 0, 0, 0, 2, 0]);
	});

	it('leaves a bee where it is when its flight is too far, and says so', () => {
		const outcome = sceneOutcomeOf({ before: meadowOf({ at: [0, 8] }), sent: [8, 8] });
		expect(outcome.at).toEqual([0, 8]);
		expect(outcome.tooFar).toEqual([1, 0]);
		expect(outcome.visitors[0]).toBe(1);
		expect(outcome.visitors[8]).toBe(1);
	});

	it('gives nectar only for an open flower with a bee on it', () => {
		const phase = [0, 0, 2, 0, 0, 0, 0, 0, 0];
		const outcome = sceneOutcomeOf({ before: meadowOf({ at: [0, 2, 6], scene: 0, phase }), sent: [1, 2, 7] });
		expect(outcome.nectar).toEqual([0, 3, 0, 0, 0, 0, 0, 3, 0]);
	});

	it('pollinates the flowers a bee came to, open or closed, and grows the ones pollinated the scene before, to size 3 at most', () => {
		const before = meadowOf({ at: [0, 8], size: [1, 1, 3, 1, 1, 1, 1, 2, 3], ripening: [0, 0, 1, 0, 0, 0, 0, 1, 0] });
		const outcome = sceneOutcomeOf({ before, sent: [1, 7] });
		expect(outcome.size).toEqual([1, 1, 3, 1, 1, 1, 1, 3, 3]);
		expect(outcome.ripening).toEqual([0, 1, 0, 0, 0, 0, 0, 0, 0]);
	});

	it('is the nectar carried that the result counts', () => {
		expect(scoresInTs({ ...meadowOf({ at: [0, 1, 2] }), carried: [12, 40, 0] })).toEqual([12, 40, 0]);
	});
});
