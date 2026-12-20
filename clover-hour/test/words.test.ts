/** The frame's words (`fe/view/words.ts`): places for values filled in, the actors' names as shown, a list of names as the locale joins it. */
import { describe, expect, it } from 'vitest';
import { LONGEST_NAME_SHOWN, actorNamesOf, filledIn, joinedNames, nameOf, shortNameOf } from '../fe/view/words.ts';
import { STRINGS } from './view_fixtures.ts';

describe('a text with places for values', () => {
	it('has each place filled with its value, a number included, as often as it comes', () => {
		expect(filledIn({ text: '{actor} gets {gain}. {actor}!', values: { actor: 'Ada', gain: 3 } })).toBe('Ada gets 3. Ada!');
	});

	it('leaves a place it has no value for as it is written', () => {
		expect(filledIn({ text: '{actor} {nobody}', values: { actor: 'Ada' } })).toBe('Ada {nobody}');
	});

	it('does not take a value\u2019s own braces for a place', () => {
		expect(filledIn({ text: '{actor}', values: { actor: '{gain}', gain: 3 } })).toBe('{gain}');
	});
});

describe('the names of the actors', () => {
	it('are the names given, a person with none being "Actor" and their number from 1', () => {
		expect(actorNamesOf({ names: ['Ada', '', '  '], strings: STRINGS })).toEqual(['Ada', 'Actor 2', 'Actor 3']);
	});

	it('are numbered when two actors have the same, so that they can be told apart', () => {
		expect(actorNamesOf({ names: ['Drone', 'Forager', 'Drone'], strings: STRINGS })).toEqual(['Drone (1)', 'Forager', 'Drone (3)']);
	});

	it('say nobody for an actor the session does not have', () => {
		expect(nameOf({ names: ['Ada'], actorIndex: -1, strings: STRINGS })).toBe('nobody');
		expect(nameOf({ names: ['Ada'], actorIndex: 4, strings: STRINGS })).toBe('nobody');
		expect(nameOf({ names: ['Ada'], actorIndex: 0, strings: STRINGS })).toBe('Ada');
	});

	it('are cut with an ellipsis when too long for a line, counting characters and not code units', () => {
		expect(shortNameOf('Ada')).toBe('Ada');
		const long = 'A'.repeat(40);
		expect([...shortNameOf(long)]).toHaveLength(LONGEST_NAME_SHOWN);
		expect(shortNameOf(long).endsWith('\u2026')).toBe(true);
		const emojis = '\u{1F41D}'.repeat(LONGEST_NAME_SHOWN);
		expect(shortNameOf(emojis)).toBe(emojis);
	});
});

describe('a list of names', () => {
	it('is joined as the locale joins one', () => {
		expect(joinedNames({ names: ['Ada', 'Bo', 'Cy'], locale: 'en-US' })).toBe('Ada, Bo, and Cy');
		expect(joinedNames({ names: ['Ada', 'Bo', 'Cy'], locale: 'en-GB' })).toBe('Ada, Bo and Cy');
		expect(joinedNames({ names: ['Ada', 'Bo'], locale: 'de-DE' })).toBe('Ada und Bo');
		expect(joinedNames({ names: ['Ada', 'Bo'], locale: 'fr-FR' })).toBe('Ada et Bo');
		expect(joinedNames({ names: ['Ada', 'Bo'], locale: 'id-ID' })).toBe('Ada dan Bo');
		expect(joinedNames({ names: ['Ada'], locale: 'ja-JP' })).toBe('Ada');
	});

	it('is joined by commas where the locale is not one the browser knows', () => {
		expect(joinedNames({ names: ['Ada', 'Bo'], locale: 'not a locale' })).toBe('Ada, Bo');
	});
});
