/**
 * The frame's end of the five messages between it and the site (`ready`,
 * `config`, `show`, `shown`, `action`), written with the browser's own
 * `addEventListener('message', ...)` and `window.parent.postMessage`,
 * against the types generated for Clover Hour (`../messages.ts`).
 *
 * A message is read by its `type`, and one of a type the frame does not
 * know, or not of the shape it reads, is dropped. The site is the trusted
 * side, but a page of its may be older or newer than the app, so nothing
 * is taken on faith that would break the frame.
 */
import type { Actor, ActionMessage, ConfigMessage, MessageToSite, ShowMessage, TomatonAction } from '../messages.ts';
import { isInfo, toMeadowView } from './meadow_view.ts';

/** The version of the messages the frame speaks, which it says in `ready`. */
export const MESSAGES_VERSION = 1;

/** What the frame says once it can take messages. */
export const READY_MESSAGE: MessageToSite = { type: 'ready', version: MESSAGES_VERSION };

/** What tells the site the `show` numbered `showNumber` is shown: its view change has been played to its end, or its view, sent alone, has been drawn. */
export const shownMessageOf = (showNumber: number): MessageToSite => ({ type: 'shown', showNumber });

/** What tells the site the person chose `action`. */
export const actionMessageOf = (action: TomatonAction): ActionMessage => ({ type: 'action', action });

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether `value` is a list of whole numbers. */
const isListOfWholeNumbers = (value: unknown): value is ReadonlyArray<number> => Array.isArray(value) && value.every((item) => Number.isInteger(item));

/** Whether `value` is one actor as the site tells the frame of one. */
const isActor = (value: unknown): value is Actor => isObject(value) && typeof value.name === 'string' && typeof value.icon === 'string' && typeof value.isAgent === 'boolean';

/** Whether `value` is an action of Clover Hour: the flower the bee flies to. */
const isTomatonAction = (value: unknown): value is TomatonAction => isObject(value) && Number.isInteger(value.flower);

/** `config` as it was posted, read; undefined when it is not of the shape the frame reads. */
const readConfig = (data: Readonly<Record<string, unknown>>): ConfigMessage | undefined =>
	Array.isArray(data.actors) && data.actors.every(isActor) && isObject(data.strings) && typeof data.locale === 'string' ? (data as ConfigMessage) : undefined;

/** Whether the fields of a `show` that are not views are of the shape the frame reads. */
const hasShowFields = (data: Readonly<Record<string, unknown>>): boolean =>
	Number.isInteger(data.showNumber) &&
	typeof data.isSoundOn === 'boolean' &&
	Number.isInteger(data.actorIndex) &&
	typeof data.isActive === 'boolean' &&
	(data.info === undefined || isInfo(data.info)) &&
	(data.submittedAction === undefined || isTomatonAction(data.submittedAction)) &&
	isListOfWholeNumbers(data.awaitedActors) &&
	(data.result === undefined || isListOfWholeNumbers(data.result));

/** `show` as it was posted, read; undefined when it is not of the shape the frame reads, a view that is not one of Clover Hour's included. */
const readShow = (data: Readonly<Record<string, unknown>>): ShowMessage | undefined => {
	const isViewRead = toMeadowView(data.view) !== undefined && (data.previousView === undefined || toMeadowView(data.previousView) !== undefined);
	return isViewRead && hasShowFields(data) ? (data as ShowMessage) : undefined;
};

/** A message posted to the frame, read by its `type`: a `config`, a `show`, or undefined for anything else. */
export const readMessageToFrame = (data: unknown): ConfigMessage | ShowMessage | undefined => {
	if (!isObject(data)) {
		return undefined;
	}
	if (data.type === 'config') {
		return readConfig(data);
	}
	return data.type === 'show' ? readShow(data) : undefined;
};

/** Tells the site `message`, through the page that holds the frame; nothing when no page does. The frame has no origin, and cannot know the page's, so it posts to `'*'`: it says nothing the page did not show it. */
export const tellSite = (message: MessageToSite): void => {
	if (window.parent !== window) {
		window.parent.postMessage(message, '*');
	}
};

/**
 * Listens for what the site tells the frame, taking a message only from the
 * page that holds it, and says `ready` only once it listens, so that what
 * the site answers with is not missed; gives what stops listening.
 * `onMessage` is given each message read.
 */
export const listenToSite = (onMessage: (message: ConfigMessage | ShowMessage) => void): (() => void) => {
	const onPosted = (posted: MessageEvent): void => {
		const message = posted.source === window.parent ? readMessageToFrame(posted.data) : undefined;
		if (message !== undefined) {
			onMessage(message);
		}
	};
	window.addEventListener('message', onPosted);
	tellSite(READY_MESSAGE);
	return () => window.removeEventListener('message', onPosted);
};
