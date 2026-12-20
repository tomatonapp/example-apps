/**
 * The sentences of a view change (`fe/view/caption.ts`), put together from the
 * app strings of each locale and the actors' names: the flights, the nectar
 * shared, the standing of a view alone and the result of a session, with no
 * place for a value left unfilled in any locale.
 */
import { describe, expect, it } from 'vitest';
import { captionOf, captionOfViewAlone } from '../fe/view/caption.ts';
import { seenSceneOf } from '../fe/view/seen_scene.ts';
import { DIRECTORIES, STRINGS, stringsOf, viewOf } from './view_fixtures.ts';

const NAMES = ['Ada', 'Drone', 'Bo'];
const BEFORE = viewOf({ at: [0, 8, 4], scene: 2 });
const FLOWN = viewOf({ at: [0, 7, 4], scene: 2, tried: [8, 7, 4], tooFar: [1, 0, 0] });
const AFTER = viewOf({ at: [0, 7, 4], scene: 3, tried: [8, 7, 4], tooFar: [1, 0, 0], gain: [0, 5, 7], carried: [0, 5, 7], size: [1, 1, 1, 1, 2, 1, 1, 2, 1] });

const captionIn = (strings = STRINGS, locale = 'en-US') => ({
	flights: captionOf({ seenScene: seenSceneOf({ previousView: BEFORE, view: FLOWN }), view: FLOWN, names: NAMES, strings, locale, result: undefined }),
	share: captionOf({ seenScene: seenSceneOf({ previousView: FLOWN, view: AFTER }), view: AFTER, names: NAMES, strings, locale, result: undefined }),
});

describe('the caption of a scene', () => {
	it('tells each flight: where a bee flew, that it stayed, and that it aimed too far', () => {
		expect(captionIn().flights).toEqual({
			text: 'The bees take off.',
			detail: 'Ada aims at the south-east flower, but it is too far, and stays put. Drone flies to the south flower. Bo stays on the middle flower.',
		});
	});

	it('tells who got what, and how many flowers bloomed bigger', () => {
		expect(captionIn().share).toEqual({ text: 'The nectar is shared.', detail: 'Drone gets 5. Bo gets 7. 2 flowers bloom bigger.' });
	});

	it('says no bee found nectar when none did, and one flower when only one grew', () => {
		const view = viewOf({ at: [0, 8], scene: 3, size: [1, 1, 1, 1, 1, 1, 1, 1, 2] });
		const seenScene = seenSceneOf({ previousView: viewOf({ at: [0, 8], scene: 2 }), view });
		expect(captionOf({ seenScene, view, names: ['A', 'B'], strings: STRINGS, locale: 'en-US', result: undefined }).detail).toBe('No bee finds nectar. One flower blooms bigger.');
	});
});

describe('the caption of the end', () => {
	const END = viewOf({ at: [0, 7, 4], scene: 12, gain: [1, 1, 1], carried: [40, 31, 40] });
	const seenScene = seenSceneOf({ previousView: viewOf({ at: [0, 7, 4], scene: 11 }), view: END });

	it('names the actor who carried home the most nectar, and the most the next had', () => {
		expect(captionOf({ seenScene, view: END, names: NAMES, strings: STRINGS, locale: 'en-US', result: [31, 40, 12] }).text).toBe('Drone carried home the most nectar, 40 to 31!');
	});

	it('says a draw between those who carried the same, as the locale lists them', () => {
		expect(captionOf({ seenScene, view: END, names: NAMES, strings: STRINGS, locale: 'en-US', result: [40, 31, 40] }).text).toBe('A draw between Ada and Bo, 40 nectar each.');
		expect(captionOf({ seenScene, view: END, names: NAMES, strings: stringsOf('de'), locale: 'de-DE', result: [40, 31, 40] }).text).toBe('Gleichstand zwischen Ada und Bo: je 40 Nektar.');
	});

	it('says what one bee alone carried home', () => {
		const view = viewOf({ at: [4], scene: 12, carried: [33] });
		expect(captionOfViewAlone({ view, names: ['Ada'], strings: STRINGS, locale: 'en-US', result: [33] }).text).toBe('Ada carries home 33 nectar.');
	});
});

describe('the caption of a view alone', () => {
	it('is the start before any scene, the standing after some, and the result once all are over', () => {
		expect(captionOfViewAlone({ view: viewOf({ at: [0, 8] }), names: NAMES, strings: STRINGS, locale: 'en-US', result: undefined })).toEqual({ text: STRINGS.caption.start, detail: '' });
		expect(captionOfViewAlone({ view: viewOf({ at: [0, 8], scene: 5, carried: [12, 20] }), names: NAMES, strings: STRINGS, locale: 'en-US', result: undefined })).toEqual({ text: 'After 5 of 12 scenes.', detail: 'Ada: 12 · Drone: 20' });
		expect(captionOfViewAlone({ view: viewOf({ at: [0, 8], scene: 12, carried: [12, 20] }), names: NAMES, strings: STRINGS, locale: 'en-US', result: [12, 20] }).text).toBe('Drone carried home the most nectar, 20 to 12!');
	});
});

describe.each(DIRECTORIES)('every caption in %s', (directory) => {
	const strings = stringsOf(directory);

	it('is filled in: no place for a value is left, and no sentence is empty', () => {
		const end = viewOf({ at: [0, 7, 4], scene: 12, gain: [1, 1, 1], carried: [40, 31, 40] });
		const captions = [
			captionIn(strings).flights,
			captionIn(strings).share,
			captionOfViewAlone({ view: viewOf({ at: [0, 8] }), names: NAMES, strings, locale: 'en-US', result: undefined }),
			captionOfViewAlone({ view: viewOf({ at: [0, 8], scene: 5, carried: [12, 20] }), names: NAMES, strings, locale: 'en-US', result: undefined }),
			captionOf({ seenScene: seenSceneOf({ previousView: viewOf({ at: [0, 7, 4], scene: 11 }), view: end }), view: end, names: NAMES, strings, locale: 'en-US', result: [31, 40, 12] }),
			captionOf({ seenScene: seenSceneOf({ previousView: viewOf({ at: [0, 7, 4], scene: 11 }), view: end }), view: end, names: NAMES, strings, locale: 'en-US', result: [40, 31, 40] }),
			captionOfViewAlone({ view: viewOf({ at: [4], scene: 12, carried: [33] }), names: ['Ada'], strings, locale: 'en-US', result: [33] }),
		];
		for (const caption of captions) {
			expect(caption.text.length).toBeGreaterThan(0);
			expect(`${caption.text} ${caption.detail}`).not.toMatch(/\{[A-Za-z0-9]+\}/u);
		}
	});
});
