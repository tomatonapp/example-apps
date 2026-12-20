/**
 * Where everything stands on the stage, as numbers: the meadow is drawn on
 * a square of `STAGE_SIDE` units, three flowers across and three down, and
 * the bees of a flower stand round it.
 */
import { COLUMNS, columnOf, rowOf } from '../../schema-src/board.ts';

/** The stage's side, in drawing units. */
export const STAGE_SIDE = 360;
/** The space between the centres of two flowers next to each other. */
export const FLOWER_SPACING = 112;
/** The first flower's centre, from the stage's edge. */
const FIRST_CENTRE = (STAGE_SIDE - FLOWER_SPACING * (COLUMNS - 1)) / 2;

export interface Point {
	readonly x: number;
	readonly y: number;
}

/** The centre of flower `flower`. */
export const centreOfFlower = (flower: number): Point => ({ x: FIRST_CENTRE + columnOf(flower) * FLOWER_SPACING, y: FIRST_CENTRE + rowOf(flower) * FLOWER_SPACING });

/** How far from a flower's centre the bees on it stand. */
export const BEE_RING = 30;

/** Where the bee in place `place` of `count` bees on flower `flower` stands: alone, above the flower's centre; several, round it. */
export const spotOfBee = ({ flower, place, count }: { readonly flower: number; readonly place: number; readonly count: number }): Point => {
	const centre = centreOfFlower(flower);
	if (count <= 1) {
		return { x: centre.x, y: centre.y - 4 };
	}
	const angle = -Math.PI / 2 + (2 * Math.PI * place) / count;
	return { x: centre.x + Math.cos(angle) * BEE_RING, y: centre.y + Math.sin(angle) * BEE_RING * 0.8 };
};

/** Where each bee of `at` (a flower for each actor) stands: the bees on one flower in the order of their actors. */
export const spotsOfBees = (at: ReadonlyArray<number>): ReadonlyArray<Point> =>
	at.map((flower, actorIndex) => {
		const sharing = at.flatMap((other, index) => (other === flower ? [index] : []));
		return spotOfBee({ flower, place: sharing.indexOf(actorIndex), count: sharing.length });
	});
