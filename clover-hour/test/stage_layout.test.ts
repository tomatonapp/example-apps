/** Where everything stands on the stage (`fe/view/stage_layout.ts`), and the colours of the bees (`fe/view/colours.ts`). */
import { describe, expect, it } from 'vitest';
import { FLOWERS } from '../schema-src/board.ts';
import { BEE_COLOURS, PETAL_COLOURS, colourOfBee } from '../fe/view/colours.ts';
import { BEE_RING, FLOWER_SPACING, STAGE_SIDE, centreOfFlower, spotOfBee, spotsOfBees } from '../fe/view/stage_layout.ts';

describe('the stage', () => {
	it('has the nine flowers in three rows of three, spaced evenly, and inside it', () => {
		const centres = FLOWERS.map(centreOfFlower);
		expect(new Set(centres.map(({ x, y }) => `${x},${y}`)).size).toBe(9);
		expect(centres[1]?.x).toBe((centres[0]?.x ?? 0) + FLOWER_SPACING);
		expect(centres[3]?.y).toBe((centres[0]?.y ?? 0) + FLOWER_SPACING);
		for (const { x, y } of centres) {
			expect(x).toBeGreaterThan(0);
			expect(x).toBeLessThan(STAGE_SIDE);
			expect(y).toBeGreaterThan(0);
			expect(y).toBeLessThan(STAGE_SIDE);
		}
		expect(centres[4]).toEqual({ x: STAGE_SIDE / 2, y: STAGE_SIDE / 2 });
	});

	it('puts a bee alone above its flower\u2019s centre, and bees together on a ring round it, each in a place of its own', () => {
		const centre = centreOfFlower(4);
		expect(spotOfBee({ flower: 4, place: 0, count: 1 }).x).toBe(centre.x);
		const spots = [0, 1, 2].map((place) => spotOfBee({ flower: 4, place, count: 3 }));
		expect(new Set(spots.map(({ x, y }) => `${x.toFixed(3)},${y.toFixed(3)}`)).size).toBe(3);
		for (const spot of spots) {
			expect(Math.hypot(spot.x - centre.x, (spot.y - centre.y) / 0.8)).toBeCloseTo(BEE_RING);
		}
	});

	it('puts the bees of one flower in the order of their actors and those of other flowers on their own', () => {
		const spots = spotsOfBees([4, 0, 4, 8, 4]);
		expect(spots).toHaveLength(5);
		expect(spots[0]).toEqual(spotOfBee({ flower: 4, place: 0, count: 3 }));
		expect(spots[2]).toEqual(spotOfBee({ flower: 4, place: 1, count: 3 }));
		expect(spots[4]).toEqual(spotOfBee({ flower: 4, place: 2, count: 3 }));
		expect(spots[1]).toEqual(spotOfBee({ flower: 0, place: 0, count: 1 }));
	});
});

describe('the colours', () => {
	it('give each of five bees its own, and repeat them past that', () => {
		expect(new Set(BEE_COLOURS).size).toBe(5);
		expect(colourOfBee(0)).toBe(BEE_COLOURS[0]);
		expect(colourOfBee(5)).toBe(colourOfBee(0));
	});

	it('give each of nine flowers its own petals', () => {
		expect(new Set(PETAL_COLOURS).size).toBe(9);
	});
});
