/**
 * The shots the UX offers: each lane the rules allow by the actor's info
 * (`schema-src/mirror.ts`), where each penguin of a shot would stop, and
 * the fish each colony would have after it.
 */
import { EDGE, LANES, columnOf, laneOf, rowOf } from '../../schema-src/board.ts';
import { boardAfterInTs, fishUnderInTs, openLanesInTs, slidesInTs } from '../../schema-src/mirror.ts';
import type { TomatonAction, Info } from '../messages.ts';
import type { PreviewStop } from '../view/stage.ts';

/** The lanes the rules allow, by `info`. */
export const offeredLanesOf = (info: Info): ReadonlyArray<number> => openLanesInTs(info.board);

/** The shot into `lane`. */
export const shotOfLane = (lane: number): TomatonAction => ({ side: Math.floor(lane / EDGE), line: lane % EDGE });

/** What a shot into `lane` would do: where each of its penguins would stop, the cell the one that comes in stops on, and the fish each colony would have after it. */
export interface ShotPreview {
	readonly stops: ReadonlyArray<PreviewStop>;
	readonly row: number;
	readonly column: number;
	readonly fish: ReadonlyArray<number>;
}

/** What `actorIndex`'s shot into `lane` would do on `info`'s floe. */
export const previewOf = ({ info, actorIndex, lane }: { readonly info: Info; readonly actorIndex: number; readonly lane: number }): ShotPreview => {
	const cells = LANES[lane] ?? [];
	const slides = slidesInTs({ line: cells.map((cell) => info.board[cell] ?? -1), shooter: actorIndex });
	const stop = cells[slides[0]?.to ?? 0] ?? 0;
	const board = boardAfterInTs({ board: info.board, lane, shooter: actorIndex });
	return { stops: slides.map(({ to, holder }) => ({ step: to, holder })), row: rowOf(stop) + 1, column: columnOf(stop) + 1, fish: fishUnderInTs({ board, fish: info.fish }) };
};

/** The lane of each arrow round the map, by side: along the north edge, the east, the south and the west, each in the order of its lines. */
export const lanesOfSide = (side: number): ReadonlyArray<number> => Array.from({ length: EDGE }, (_, line) => laneOf({ side, line }));
