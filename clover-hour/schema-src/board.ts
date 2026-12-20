/**
 * The meadow of Clover Hour as numbers: nine flowers in three rows of three,
 * which flowers a bee can reach from where it is, when a flower is open and
 * how much nectar it gives.
 *
 * A flower is `row * 3 + column`, the north row first and the west column
 * first. A bee may fly to any flower at most `REACH` steps away, counted along
 * the rows and the columns, and may stay where it is.
 */

export const COLUMNS = 3;
export const ROWS = 3;
export const FLOWER_COUNT = COLUMNS * ROWS;
export const FLOWERS: ReadonlyArray<number> = Array.from({ length: FLOWER_COUNT }, (_, flower) => flower);
export const rowOf = (flower: number): number => Math.floor(flower / COLUMNS);
export const columnOf = (flower: number): number => flower % COLUMNS;

/** The fewest and the most bees (actors) a session takes. */
export const FEWEST_ACTORS = 1;
export const MOST_ACTORS = 5;

/** A session lasts this many scenes. */
export const SCENE_COUNT = 12;

/** How many steps along the rows and the columns a bee flies in one scene, at most. */
export const REACH = 2;

/** The steps between two flowers, along the rows and the columns. */
export const stepsBetween = ({ from, to }: { readonly from: number; readonly to: number }): number => Math.abs(rowOf(from) - rowOf(to)) + Math.abs(columnOf(from) - columnOf(to));

/** `NEAR[from][to]` is 1 when a bee on `from` may fly to `to`, and 0 when it is too far. */
export const NEAR: ReadonlyArray<ReadonlyArray<number>> = FLOWERS.map((from) => FLOWERS.map((to) => (stepsBetween({ from, to }) <= REACH ? 1 : 0)));

/** A flower is open for `OPEN_SCENES` scenes out of every `PERIOD`, from the scene `(scene + phase) % PERIOD < OPEN_SCENES`. */
export const PERIOD = 4;
export const OPEN_SCENES = 2;

/** Whether a flower of `phase` is open in scene `scene`, counted from 0. */
export const isOpenInTs = ({ phase, scene }: { readonly phase: number; readonly scene: number }): boolean => (scene + phase) % PERIOD < OPEN_SCENES;

/** The phases dealt to the flowers, one each, shuffled: every phase is on two flowers or three. */
export const PHASES: ReadonlyArray<number> = [0, 1, 2, 3, 0, 1, 2, 3, 0];

/** A flower is of size 1, 2 or 3; a pollinated flower grows one size, to 3 at most. */
export const SMALLEST_SIZE = 1;
export const LARGEST_SIZE = 3;
/** The sizes dealt to the flowers, one each, shuffled. */
export const SIZES: ReadonlyArray<number> = [1, 1, 1, 1, 1, 1, 2, 2, 2];

/** The nectar an open flower of size 1, 2 or 3 gives in a scene, to be split among the bees there. */
export const NECTAR_OF_SIZE: ReadonlyArray<number> = [3, 5, 7];
export const nectarOfSizeInTs = (size: number): number => NECTAR_OF_SIZE[size - SMALLEST_SIZE] ?? 0;

/** The most nectar one bee may carry home: every scene, a flower of the largest size to itself. */
export const MOST_CARRIED = SCENE_COUNT * 7;
/** The most one bee gets in one scene. */
export const MOST_GAIN = 7;
