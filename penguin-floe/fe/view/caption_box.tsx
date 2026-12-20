/**
 * The caption over the stage: the sentence of the view change, and under it
 * what its penguins did, the score and the result. The words under it are there
 * from the view change's start, for whoever reads the page aloud, and are seen
 * once the last penguin has stopped.
 */
import type { ReactNode } from 'react';
import type { Caption } from './caption.ts';
import type { ViewChangeMoments } from './view_change_timeline.ts';

interface CaptionBoxProps {
	readonly caption: Caption | undefined;
	/** Which moments of the view change have come: the line under the sentence is seen with the counts. */
	readonly moments: ViewChangeMoments;
}

/** The caption's box, as tall with no caption as with one, so that the stage does not move. */
export const CaptionBox = ({ caption, moments }: CaptionBoxProps): ReactNode => (
	<div className="caption" data-caption aria-live="polite">
		<p className="caption-text" data-caption-text>
			{caption?.text ?? ''}
		</p>
		<p className="caption-detail" data-caption-detail data-seen={moments.hasCounts}>
			{caption?.detail ?? ''}
		</p>
	</div>
);
