/**
 * Clover Hour's words: its app strings, which the site hands the frame in
 * the person's locale (`config`, `../messages.ts`), from the app's
 * `metadata/<locale directory>/app-strings.json`. A text there may hold
 * places for values, written `{name}`, which are filled here; what the
 * frame says is put together from those texts and the actors' names, and
 * from nothing written in the code. A list of names is joined by the
 * browser's own list format for the locale.
 */
import type { Strings } from '../messages.ts';

export type { Strings };

/** A place for a value in a text: `{name}`. */
const PLACE = /\{([A-Za-z0-9]+)\}/gu;

/** `text` with each place for a value filled with its value in `values`; a place `values` has nothing for is left as it is written. */
export const filledIn = ({ text, values }: { readonly text: string; readonly values: Readonly<Record<string, string | number>> }): string =>
	text.replace(PLACE, (place, key: string) => (Object.hasOwn(values, key) ? String(values[key]) : place));

/**
 * The name each actor is shown under, in actor order, from the names the
 * site gave: an empty one as "Actor 1" (for actor 0), and one given to
 * several actors with each one's number, counted from 1, so that they can
 * be told apart: "Drone (1)", "Drone (2)".
 */
export const actorNamesOf = ({ names, strings }: { readonly names: ReadonlyArray<string>; readonly strings: Strings }): ReadonlyArray<string> =>
	names.map((name, actorIndex) => {
		const number = actorIndex + 1;
		if (name.trim() === '') {
			return filledIn({ text: strings.actors.unnamed, values: { number } });
		}
		return names.filter((other) => other === name).length > 1 ? filledIn({ text: strings.actors.numbered, values: { name, number } }) : name;
	});

/** The name of actor `actorIndex`, or "nobody" for -1 and an actor the session does not have. */
export const nameOf = ({ names, actorIndex, strings }: { readonly names: ReadonlyArray<string>; readonly actorIndex: number; readonly strings: Strings }): string =>
	names[actorIndex] ?? strings.actors.nobody;

/** The most characters of a name the frame shows in a line: a person's name may be 40 long. */
export const LONGEST_NAME_SHOWN = 16;

/** `name` as a line shows it: cut, with an ellipsis, when it is longer than the line has room for. */
export const shortNameOf = (name: string): string => {
	const characters = [...name];
	return characters.length <= LONGEST_NAME_SHOWN ? name : `${characters.slice(0, LONGEST_NAME_SHOWN - 1).join('')}…`;
};

/** `names` joined as the locale joins a list ("a, b and c"), by the browser's list format; the names one after another where it has none. */
export const joinedNames = ({ names, locale }: { readonly names: ReadonlyArray<string>; readonly locale: string }): string => {
	try {
		return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names);
	} catch {
		return names.join(', ');
	}
};
