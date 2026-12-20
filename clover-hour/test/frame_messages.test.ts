/**
 * The frame's end of the messages (`fe/view/frame_messages.ts`): a `show` as
 * the site sends one while it asks, with the info, is read; one whose view
 * or info is not of Clover Hour is dropped, and so is a message of a type
 * the frame does not know; the frame says `ready` once it listens, and
 * takes a message only from the page that holds it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ShowMessage } from '../fe/messages.ts';
import { MESSAGES_VERSION, READY_MESSAGE, actionMessageOf, listenToSite, readMessageToFrame, shownMessageOf, tellSite } from '../fe/view/frame_messages.ts';
import { ACTORS, STRINGS, startView, viewOf } from './view_fixtures.ts';

/** A `show` as the site sends one while it asks the person for a flight. */
const ASKING_SHOW: ShowMessage = {
	type: 'show',
	showNumber: 1,
	view: startView,
	isSoundOn: false,
	actorIndex: 0,
	isActive: true,
	info: startView,
	awaitedActors: [0, 1],
};

describe('a message to the frame', () => {
	it('is read as a show that asks, with the info', () => {
		expect(readMessageToFrame(ASKING_SHOW)).toEqual(ASKING_SHOW);
	});

	it('is read as a show with the view before it, the flight the person sent and the result of a session that is over', () => {
		const show: ShowMessage = { ...ASKING_SHOW, previousView: startView, info: undefined, isActive: false, submittedAction: { flower: 3 }, result: [40, 31], awaitedActors: [] };
		expect(readMessageToFrame(show)).toEqual(show);
	});

	it('is read as a show for the audience, which has no info', () => {
		const show: ShowMessage = { ...ASKING_SHOW, actorIndex: -1, isActive: false, info: undefined };
		expect(readMessageToFrame(show)).toEqual(show);
	});

	it('is dropped when its view or its info is not of Clover Hour, or its view before is not', () => {
		const { phase: _, ...view } = startView;
		expect(readMessageToFrame({ ...ASKING_SHOW, view })).toBeUndefined();
		expect(readMessageToFrame({ ...ASKING_SHOW, info: { ...startView, at: [0] } })).toBeUndefined();
		expect(readMessageToFrame({ ...ASKING_SHOW, previousView: { scene: 0 } })).toBeUndefined();
	});

	it('is dropped when a field of the show that is not a view is not of its shape', () => {
		expect(readMessageToFrame({ ...ASKING_SHOW, showNumber: 'one' })).toBeUndefined();
		expect(readMessageToFrame({ ...ASKING_SHOW, isSoundOn: 'yes' })).toBeUndefined();
		expect(readMessageToFrame({ ...ASKING_SHOW, awaitedActors: 'all' })).toBeUndefined();
		expect(readMessageToFrame({ ...ASKING_SHOW, submittedAction: { flower: 'north' } })).toBeUndefined();
		expect(readMessageToFrame({ ...ASKING_SHOW, result: [1.5] })).toBeUndefined();
	});

	it('is read as a config with the actors and the strings', () => {
		const config = { type: 'config', actors: ACTORS, strings: STRINGS, locale: 'en-US' };
		expect(readMessageToFrame(config)).toEqual(config);
	});

	it('is dropped as a config whose actors, strings or locale are not of the shape', () => {
		expect(readMessageToFrame({ type: 'config', actors: [{ name: 'Ada' }], strings: STRINGS, locale: 'en-US' })).toBeUndefined();
		expect(readMessageToFrame({ type: 'config', actors: ACTORS, strings: 'words', locale: 'en-US' })).toBeUndefined();
		expect(readMessageToFrame({ type: 'config', actors: ACTORS, strings: STRINGS })).toBeUndefined();
	});

	it('is dropped when it is of a type the frame does not know, or not a message at all', () => {
		expect(readMessageToFrame({ type: 'shown', showNumber: 1 })).toBeUndefined();
		for (const data of [undefined, null, 'show', 3, [ASKING_SHOW]]) {
			expect(readMessageToFrame(data)).toBeUndefined();
		}
	});
});

describe('a message from the frame', () => {
	it('says ready with the version of the messages it speaks, shown with the number of the show, and the action the person chose', () => {
		expect(READY_MESSAGE).toEqual({ type: 'ready', version: MESSAGES_VERSION });
		expect(shownMessageOf(7)).toEqual({ type: 'shown', showNumber: 7 });
		expect(actionMessageOf({ flower: 4 })).toEqual({ type: 'action', action: { flower: 4 } });
	});
});

describe('listening to the site', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	/** A page that holds the frame, as the frame sees it: its window, the parent, and the listeners it was given. */
	const stubWindow = ({ hasParent }: { readonly hasParent: boolean }) => {
		const posted: Array<unknown> = [];
		const parent = { postMessage: (message: unknown, target: string) => posted.push([message, target]) };
		const listeners = new Set<(event: unknown) => void>();
		const fake: Record<string, unknown> = {
			addEventListener: (_: string, listener: (event: unknown) => void) => listeners.add(listener),
			removeEventListener: (_: string, listener: (event: unknown) => void) => listeners.delete(listener),
		};
		fake.parent = hasParent ? parent : fake;
		vi.stubGlobal('window', fake);
		return { posted, parent, listeners, fake };
	};

	it('says ready once it listens, and takes a message only from the page that holds it', () => {
		const { posted, parent, listeners, fake } = stubWindow({ hasParent: true });
		const taken: Array<unknown> = [];
		const stop = listenToSite((message) => taken.push(message));
		expect(posted).toEqual([[READY_MESSAGE, '*']]);
		expect(listeners.size).toBe(1);
		const [listener] = [...listeners];
		listener?.({ source: fake, data: ASKING_SHOW });
		listener?.({ source: { other: true }, data: ASKING_SHOW });
		listener?.({ source: parent, data: { type: 'unknown' } });
		listener?.({ source: parent, data: ASKING_SHOW });
		expect(taken).toEqual([ASKING_SHOW]);
		stop();
		expect(listeners.size).toBe(0);
	});

	it('says nothing when no page holds it', () => {
		const { posted } = stubWindow({ hasParent: false });
		tellSite(shownMessageOf(1));
		expect(posted).toEqual([]);
	});

	it('tells the site by the page that holds it, to any origin as it has none of its own', () => {
		const { posted } = stubWindow({ hasParent: true });
		tellSite(actionMessageOf({ flower: 2 }));
		expect(posted).toEqual([[{ type: 'action', action: { flower: 2 } }, '*']]);
		expect(readMessageToFrame({ ...ASKING_SHOW, view: viewOf({ at: [0, 8] }) })).toBeDefined();
	});
});
