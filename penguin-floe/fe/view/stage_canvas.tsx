/**
 * The stage on the page: a canvas that fills its box, the three.js stage
 * made on it and kept at the box's size, and what is drawn on it from
 * outside: each moment of a view change, and the cells the UX offers while it
 * asks. A page that cannot draw with WebGL has
 * an empty box, and the UX's bar under it all the same.
 */
import { type ReactNode, type Ref, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { makeStage, type Stage, type StageChoosing, type StageSize } from './stage.ts';
import type { StageDrawing } from './view_change_timeline.ts';

/** What draws on the stage from outside it. */
export interface StageHandle {
	readonly draw: (drawing: StageDrawing) => void;
	readonly choose: (choosing: StageChoosing | undefined) => void;
}

/** The most device pixels to a pixel the stage is drawn at: more costs frames and shows nothing. */
const MOST_PIXEL_RATIO = 2;

/** The stage made on `canvas`, or undefined, with the reason reported, on a page that cannot draw with WebGL. */
const makeStageIfPossible = (canvas: HTMLCanvasElement): Stage | undefined => {
	try {
		return makeStage(canvas);
	} catch (error) {
		console.error('the stage cannot be drawn with WebGL', error);
		return undefined;
	}
};

/** The size of `box` on the page. */
const sizeOf = (box: HTMLElement): StageSize => ({ width: box.clientWidth, height: box.clientHeight });

interface StageCanvasProps {
	readonly ref: Ref<StageHandle>;
	/** What the stage shows, in words, for someone who cannot see it. */
	readonly label: string;
}

/** The stage in its box. */
export const StageCanvas = ({ ref, label }: StageCanvasProps): ReactNode => {
	const box = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const stage = useRef<Stage | undefined>(undefined);
	const drawn = useRef<StageDrawing | undefined>(undefined);
	const chosen = useRef<StageChoosing | undefined>(undefined);
	useImperativeHandle(
		ref,
		() => ({
			draw: (drawing) => {
				drawn.current = drawing;
				stage.current?.draw(drawing);
			},
			choose: (choosing) => {
				chosen.current = choosing;
				stage.current?.choose(choosing);
			},
		}),
		[],
	);
	useLayoutEffect(() => {
		if (box.current === null || canvas.current === null) {
			return undefined;
		}
		const made = makeStageIfPossible(canvas.current);
		stage.current = made;
		const fit = (size: StageSize): void => made?.resize({ size, pixelRatio: Math.min(MOST_PIXEL_RATIO, window.devicePixelRatio) });
		fit(sizeOf(box.current));
		if (drawn.current !== undefined) {
			made?.draw(drawn.current);
		}
		made?.choose(chosen.current);
		const observer = new ResizeObserver(([entry]) => {
			if (entry !== undefined) {
				fit({ width: entry.contentRect.width, height: entry.contentRect.height });
			}
		});
		observer.observe(box.current);
		return () => {
			observer.disconnect();
			made?.dispose();
			stage.current = undefined;
		};
	}, []);
	return (
		<div ref={box} className="stage-box" data-stage>
			<canvas ref={canvas} className="stage-canvas" role="img" aria-label={label} />
		</div>
	);
};
