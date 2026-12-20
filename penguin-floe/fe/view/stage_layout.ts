/**
 * Where everything stands on the stage, as numbers: the floe's 6 × 6 cells
 * on the sea, north to the far side, and the way along each lane, from out
 * on the water where a penguin comes in to the cells it slides over. The
 * stage's units are about a cell's width.
 */
import { EDGE, LANES, columnOf, rowOf } from '../../schema-src/board.ts';

/** A point on the stage: x to the east, y up, z to the south. */
export interface Vec3 {
	readonly x: number;
	readonly y: number;
	readonly z: number;
}

/** How far apart the middles of two cells side by side are. */
export const CELL_SPACING = 1.3;
/** How high the top of the ice is over the sea. */
export const ICE_TOP = 0.3;
/** How far out of the floe, in cells, a penguin starts its slide in. */
export const ENTRY_STEP = -1.6;
/** How far out of the floe, in cells, a penguin stops when the way in is blocked. */
export const BLOCKED_STEP = -0.62;

/** The middle of a cell on the ice, as numbers that need not be whole. */
export const icePointOf = ({ row, column }: { readonly row: number; readonly column: number }): Vec3 => ({
	x: (column - (EDGE - 1) / 2) * CELL_SPACING,
	y: ICE_TOP,
	z: (row - (EDGE - 1) / 2) * CELL_SPACING,
});

/** The middle of `cell` on the ice. */
export const cellPointOf = (cell: number): Vec3 => icePointOf({ row: rowOf(cell), column: columnOf(cell) });

/** The point `step` cells along `lane` from its edge: 0 its first cell, a step below 0 out on the water. */
export const lanePointOf = ({ lane, step }: { readonly lane: number; readonly step: number }): Vec3 => {
	const cells = LANES[lane] ?? [];
	const first = cellPointOf(cells[0] ?? 0);
	const second = cellPointOf(cells[1] ?? 0);
	return { x: first.x + (second.x - first.x) * step, y: ICE_TOP, z: first.z + (second.z - first.z) * step };
};

/** The angle a penguin faces when it slides along `lane`, about the up axis: its beak points to -z at 0. */
export const headingOfLane = (lane: number): number => {
	const from = lanePointOf({ lane, step: 0 });
	const to = lanePointOf({ lane, step: 1 });
	return Math.atan2(-(to.x - from.x), -(to.z - from.z));
};
