/**
 * What the frame tells of a view change from the two views on either side of
 * it. The tomaton shows a view after every shot, so a view change is one shot: who
 * slid a penguin in, from which side along which line, whether it was a fault,
 * and how each penguin slid, the one that came in and each one it bumped
 * on, worked out by the rules in TypeScript (`schema-src/mirror.ts`).
 */
import { EMPTY, LANES, laneOf } from '../../schema-src/board.ts';
import { type Slide, slidesInTs } from '../../schema-src/mirror.ts';
import type { FloeView } from './floe_view.ts';

/** One slide of a shot, with the fish it stops on. */
export interface SeenSlide extends Slide {
	readonly fish: number;
}

/** One shot, as the two views show it. */
export interface SeenShot {
	readonly actorIndex: number;
	readonly side: number;
	readonly line: number;
	readonly lane: number;
	readonly isFault: boolean;
	/** The slides, the one that came in first, then each one bumped on; none for a fault. */
	readonly slides: ReadonlyArray<SeenSlide>;
}

/** The shot between `previousView` and `view`. */
export const seenShotOf = ({ previousView, view }: { readonly previousView: FloeView; readonly view: FloeView }): SeenShot => {
	const lane = laneOf({ side: view.lastSide, line: view.lastLine });
	const cells = LANES[lane] ?? [];
	const line = cells.map((cell) => previousView.board[cell] ?? EMPTY);
	return {
		actorIndex: view.lastActor,
		side: view.lastSide,
		line: view.lastLine,
		lane,
		isFault: view.fault,
		slides: view.fault ? [] : slidesInTs({ line, shooter: view.lastActor }).map((slide) => ({ ...slide, fish: view.fish[cells[slide.to] ?? 0] ?? 0 })),
	};
};
