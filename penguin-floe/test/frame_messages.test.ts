/**
 * The frame's end of the messages (`frame_messages.ts`): a `show` as the
 * site sends one while it asks, with the info, is read; one whose view or
 * info is not of Penguin Floe is dropped, and so is a message of a type the
 * frame does not know.
 */
import { describe, expect, it } from 'vitest';
import type { ShowMessage } from '../fe/messages.ts';
import { readMessageToFrame } from '../fe/view/frame_messages.ts';
import { ACTORS, STRINGS, startView } from './view_fixtures.ts';

/** A `show` as the site sends one while it asks the person for a shot. */
const ASKING_SHOW: ShowMessage = {
	type: 'show',
	showNumber: 1,
	view: startView,
	isSoundOn: false,
	actorIndex: 0,
	isActive: true,
	info: startView,
	awaitedActors: [0],
};

describe('a message to the frame', () => {
	it('is read as a show that asks, with the info', () => {
		expect(readMessageToFrame(ASKING_SHOW)).toEqual(ASKING_SHOW);
	});

	it('is read as a show with the view before it', () => {
		const show = { ...ASKING_SHOW, previousView: startView, info: undefined, isActive: false };
		expect(readMessageToFrame(show)).toEqual(show);
	});

	it('is dropped when its view has no floe, or its info no fish', () => {
		const { board: _, ...view } = startView;
		expect(readMessageToFrame({ ...ASKING_SHOW, view })).toBeUndefined();
		const { fish: __, ...info } = startView;
		expect(readMessageToFrame({ ...ASKING_SHOW, info })).toBeUndefined();
	});

	it('is read as a config with the actors and the strings', () => {
		const config = { type: 'config', actors: ACTORS, strings: STRINGS, locale: 'en-US' };
		expect(readMessageToFrame(config)).toEqual(config);
	});

	it('is dropped when it is of a type the frame does not know', () => {
		expect(readMessageToFrame({ type: 'shown', showNumber: 1 })).toBeUndefined();
	});
});
