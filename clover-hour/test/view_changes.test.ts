/**
 * What a `show` makes the frame draw and play (`fe/view/view_changes.ts`): a
 * view alone is drawn at once, a view with the view before it is played; and
 * when the UX asks the person for a flight.
 */
import { describe, expect, it } from 'vitest';
import { captionOfViewChange, isAskingFor, isPlayedViewChange, viewChangeOf } from '../fe/view/view_changes.ts';
import { STRINGS, viewOf } from './view_fixtures.ts';

const NAMES = ['Ada', 'Drone'];
const BEFORE = viewOf({ at: [0, 8] });
const FLOWN = viewOf({ at: [1, 7], tried: [1, 7] });
const AFTER = viewOf({ at: [1, 7], scene: 1, tried: [1, 7], gain: [3, 5], carried: [3, 5] });

describe('the view change of a show', () => {
	it('is the view drawn at once when it comes alone, with no scene seen', () => {
		const viewChange = viewChangeOf({ view: BEFORE, previousView: undefined, result: undefined });
		expect(isPlayedViewChange(viewChange)).toBe(false);
		expect(viewChange.seenScene).toBeUndefined();
		expect(captionOfViewChange({ viewChange, names: NAMES, strings: STRINGS, locale: 'en-US' }).text).toBe(STRINGS.caption.start);
	});

	it('is played from the view before when it comes with one, and says what the bees did', () => {
		const viewChange = viewChangeOf({ view: FLOWN, previousView: BEFORE, result: undefined });
		expect(isPlayedViewChange(viewChange)).toBe(true);
		const caption = captionOfViewChange({ viewChange, names: NAMES, strings: STRINGS, locale: 'en-US' });
		expect(caption.text).toBe(STRINGS.caption.flight);
		expect(caption.detail).toBe('Ada flies to the north flower. Drone flies to the south flower.');
	});

	it('says the nectar shared, who got what, from the flights to the scene after', () => {
		const caption = captionOfViewChange({ viewChange: viewChangeOf({ view: AFTER, previousView: FLOWN, result: undefined }), names: NAMES, strings: STRINGS, locale: 'en-US' });
		expect(caption.text).toBe(STRINGS.caption.share);
		expect(caption.detail).toBe('Ada gets 3. Drone gets 5.');
	});

	it('is the standing, not the start, for a view alone after some scenes', () => {
		const caption = captionOfViewChange({ viewChange: viewChangeOf({ view: AFTER, previousView: undefined, result: undefined }), names: NAMES, strings: STRINGS, locale: 'en-US' });
		expect(caption).toEqual({ text: 'After 1 of 12 scenes.', detail: 'Ada: 3 · Drone: 5' });
	});
});

describe('when the UX asks', () => {
	const ACTIVE = { actorIndex: 0, isActive: true };

	it('asks an active actor once the view change to the view is over', () => {
		expect(isAskingFor({ show: ACTIVE, isViewChangeOver: true })).toBe(true);
	});

	it('asks nobody while the view change is still played', () => {
		expect(isAskingFor({ show: ACTIVE, isViewChangeOver: false })).toBe(false);
	});

	it('asks an actor who is not active (a view that is not the latest, a session that is over) nothing', () => {
		expect(isAskingFor({ show: { actorIndex: 0, isActive: false }, isViewChangeOver: true })).toBe(false);
	});

	it('asks the audience nothing', () => {
		expect(isAskingFor({ show: { actorIndex: -1, isActive: true }, isViewChangeOver: true })).toBe(false);
	});
});
