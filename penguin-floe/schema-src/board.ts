/**
 * The floe of Penguin Floe as numbers: its cells, the inner cells where the
 * ice blocks and the fish holes are dealt, and the lanes a penguin slides
 * in along, each from the edge it enters at.
 *
 * A cell is `row * 6 + column`, the north row first and the west column
 * first. A lane is `side * 6 + line`: the side of the floe it enters from
 * (north, east, south, west) and the column or row it slides along,
 * counted from the west or the north.
 */

export const ACTOR_COUNT = 2;
/** The floe is 6 cells a side. */
export const EDGE = 6;
export const CELL_COUNT = EDGE * EDGE;
export const CELLS: ReadonlyArray<number> = Array.from({ length: CELL_COUNT }, (_, cell) => cell);
export const rowOf = (cell: number): number => Math.floor(cell / EDGE);
export const columnOf = (cell: number): number => cell % EDGE;
export const cellAt = ({ row, column }: { readonly row: number; readonly column: number }): number => row * EDGE + column;

/** What a cell holds: nothing, a penguin of actor 0 or 1, or an ice block. */
export const EMPTY = -1;
export const BLOCK = 2;

/** The 16 cells away from the floe's edge, where the blocks and the fish are dealt. */
export const INNER_CELLS: ReadonlyArray<number> = CELLS.filter((cell) => rowOf(cell) > 0 && rowOf(cell) < EDGE - 1 && columnOf(cell) > 0 && columnOf(cell) < EDGE - 1);
export const BLOCK_COUNT = 4;
/** The fish of the 12 inner cells without a block, dealt at random. */
export const FISH_VALUES: ReadonlyArray<number> = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3];
export const MOST_FISH = 3;

/** The sides a penguin enters from, by number. */
export const NORTH = 0;
export const EAST = 1;
export const SOUTH = 2;
export const WEST = 3;
export const SIDE_COUNT = 4;
export const LANE_COUNT = SIDE_COUNT * EDGE;
export const laneOf = ({ side, line }: { readonly side: number; readonly line: number }): number => side * EDGE + line;

/** The cell `step` cells in from the edge of `side`, along `line`. */
const cellInLane = ({ side, line, step }: { readonly side: number; readonly line: number; readonly step: number }): number => {
	if (side === NORTH) {
		return cellAt({ row: step, column: line });
	}
	if (side === EAST) {
		return cellAt({ row: line, column: EDGE - 1 - step });
	}
	if (side === SOUTH) {
		return cellAt({ row: EDGE - 1 - step, column: line });
	}
	return cellAt({ row: line, column: step });
};

/** The cells of each lane, from the edge it enters at, inwards. */
export const LANES: ReadonlyArray<ReadonlyArray<number>> = Array.from({ length: LANE_COUNT }, (_, lane) =>
	Array.from({ length: EDGE }, (_, step) => cellInLane({ side: Math.floor(lane / EDGE), line: lane % EDGE, step })),
);
export const LANE_STEPS: ReadonlyArray<number> = Array.from({ length: EDGE }, (_, step) => step);

/** Each actor's penguins, and the shots of a session, taken in turn, actor 0 first. */
export const PENGUINS_EACH = 8;
export const SHOT_COUNT = PENGUINS_EACH * ACTOR_COUNT;
/** The fish actor 1 starts with, since actor 0 shoots first. */
export const SECOND_ACTOR_FISH = 1;
/** The highest and lowest a score can be: the eight best fish and the fish to start, or every shot a fault. */
export const HIGHEST_SCORE = 4 * MOST_FISH + 4 * (MOST_FISH - 1) + SECOND_ACTOR_FISH;
export const LOWEST_SCORE = -PENGUINS_EACH;
