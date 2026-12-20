/**
 * What a `show` makes the frame draw and play, worked out here without a
 * page. A view that comes alone (a session's first view, a jump, going back
 * a view, a page just opened) is drawn at once; a view that comes with the
 * view before it is the view change between the two: the bees' flights, the
 * nectar shared, or both.
 */
import type { ShowMessage } from '../messages.ts';
import { type Caption, captionOf, captionOfViewAlone } from './caption.ts';
import { type MeadowView, AUDIENCE } from './meadow_view.ts';
import { type SeenScene, seenSceneOf } from './seen_scene.ts';
import type { Strings } from './words.ts';

/** The view change a `show` makes the frame play: from the view before to its view, or its view drawn at once. */
export interface ViewChange {
	/** The view before, or undefined for a view drawn at once, with no animation and no sound. */
	readonly previousView: MeadowView | undefined;
	/** The view it arrives at, which the frame draws. */
	readonly view: MeadowView;
	/** What the two views show of a scene; undefined for a view drawn at once. */
	readonly seenScene: SeenScene | undefined;
	/** How the session ended, when the view change arrives at the last view of a session proceeded to its end. */
	readonly result: ReadonlyArray<number> | undefined;
}

/** A view change that is played, from the view before. */
export type PlayedViewChange = ViewChange & { readonly previousView: MeadowView; readonly seenScene: SeenScene };

/** What of a `show` its view change is worked out from, which decides what the frame draws and plays: the view, the view before it, and the result once the session is over. */
export type ShowOfViewChange = Pick<ShowMessage, 'view' | 'previousView' | 'result'>;

/** The view change `show` makes the frame play: its view drawn at once when it comes alone, else played from the view before. */
export const viewChangeOf = (show: ShowOfViewChange): ViewChange => {
	const { previousView, view, result } = show;
	return { previousView, view, seenScene: previousView === undefined ? undefined : seenSceneOf({ previousView, view }), result };
};

/** Whether a view change is played, from the view before, or its view is drawn at once. */
export const isPlayedViewChange = (viewChange: ViewChange): viewChange is PlayedViewChange => viewChange.previousView !== undefined && viewChange.seenScene !== undefined;

/** The caption of a view change: its scene's, or, for a view drawn at once, the start's, the standing's or the result's; `names` are the actors' names. */
export const captionOfViewChange = ({ viewChange, names, strings, locale }: { readonly viewChange: ViewChange; readonly names: ReadonlyArray<string>; readonly strings: Strings; readonly locale: string }): Caption =>
	isPlayedViewChange(viewChange)
		? captionOf({ seenScene: viewChange.seenScene, view: viewChange.view, names, strings, locale, result: viewChange.result })
		: captionOfViewAlone({ view: viewChange.view, names, strings, locale, result: viewChange.result });

/** Whether the UX asks the person for a flight: the site says they are active for the view shown (`isActive`, true only with the latest view of a session that waits for them), they are an actor, and the view change to the view has been played. */
export const isAskingFor = ({ show, isViewChangeOver }: { readonly show: Pick<ShowMessage, 'actorIndex' | 'isActive'>; readonly isViewChangeOver: boolean }): boolean =>
	isViewChangeOver && show.actorIndex !== AUDIENCE && show.isActive;
