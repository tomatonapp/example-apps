/**
 * The sentence of a view change, and a line under it, put together from the
 * app strings and the actors' names: the bees' flights, the nectar shared,
 * the standing of a view that comes alone, and the result. Plain data.
 */
import { SCENE_COUNT } from '../../schema-src/board.ts';
import { type MeadowView, isOverIn } from './meadow_view.ts';
import type { SeenFlight, SeenScene, SeenShare } from './seen_scene.ts';
import { filledIn, joinedNames, nameOf, type Strings } from './words.ts';

/** What a caption says: a sentence, and a line of what each bee did. */
export interface Caption {
	readonly text: string;
	readonly detail: string;
}

interface Words {
	readonly names: ReadonlyArray<string>;
	readonly strings: Strings;
	readonly locale: string;
}

/** The name of flower `flower` in the app's words. */
const flowerNameOf = ({ flower, strings }: { readonly flower: number; readonly strings: Strings }): string => strings.flowers[flower] ?? '';

/** What one bee did in its flight, as a sentence. */
const flightLineOf = ({ flight, words }: { readonly flight: SeenFlight; readonly words: Words }): string => {
	const actor = nameOf({ names: words.names, actorIndex: flight.actorIndex, strings: words.strings });
	if (flight.isTooFar) {
		return filledIn({ text: words.strings.caption.flightTooFar, values: { actor, flower: flowerNameOf({ flower: flight.aimedAt, strings: words.strings }) } });
	}
	const key = flight.from === flight.to ? 'flightStays' : 'flightTo';
	return filledIn({ text: words.strings.caption[key], values: { actor, flower: flowerNameOf({ flower: flight.to, strings: words.strings }) } });
};

/** What each bee got, and what bloomed bigger, as sentences. */
const shareLineOf = ({ share, words }: { readonly share: SeenShare; readonly words: Words }): string => {
	const { strings, names } = words;
	const gotten = share.gains.flatMap((gain, actorIndex) => (gain > 0 ? [filledIn({ text: strings.caption.gained, values: { actor: nameOf({ names, actorIndex, strings }), gain } })] : []));
	const grew = share.grown.length === 0 ? [] : [share.grown.length === 1 ? strings.caption.growOne : filledIn({ text: strings.caption.grew, values: { count: share.grown.length } })];
	return [...(gotten.length === 0 ? [strings.caption.gainedNothing] : gotten), ...grew].join(' ');
};

/** The nectar each actor carries, as a line: `Ada 12 · Bo 9`. */
const standingLineOf = ({ carried, words }: { readonly carried: ReadonlyArray<number>; readonly words: Words }): string =>
	carried.map((nectar, actorIndex) => filledIn({ text: words.strings.caption.standing, values: { actor: nameOf({ names: words.names, actorIndex, strings: words.strings }), nectar } })).join(' · ');

/** The sentence of a session's end, from the result: the one who carried home the most, or a draw. */
const resultTextOf = ({ result, words }: { readonly result: ReadonlyArray<number>; readonly words: Words }): string => {
	const { names, strings, locale } = words;
	const high = Math.max(...result);
	const actorsWithTheMost = result.flatMap((nectar, actorIndex) => (nectar === high ? [actorIndex] : []));
	const others = result.filter((nectar) => nectar !== high);
	if (result.length === 1) {
		return filledIn({ text: strings.caption.solo, values: { actor: nameOf({ names, actorIndex: 0, strings }), high } });
	}
	if (actorsWithTheMost.length === 1) {
		return filledIn({ text: strings.caption.most, values: { actor: nameOf({ names, actorIndex: actorsWithTheMost[0] ?? 0, strings }), high, low: Math.max(...others) } });
	}
	return filledIn({ text: strings.caption.draw, values: { actors: joinedNames({ names: actorsWithTheMost.map((actorIndex) => nameOf({ names, actorIndex, strings })), locale }), high } });
};

/** The caption of a view change from the view before to `view`, played. At a session's end it is the result's. */
export const captionOf = ({ seenScene, view, names, strings, locale, result }: { readonly seenScene: SeenScene; readonly view: MeadowView; readonly names: ReadonlyArray<string>; readonly strings: Strings; readonly locale: string; readonly result: ReadonlyArray<number> | undefined }): Caption => {
	const words: Words = { names, strings, locale };
	const { flights, share } = seenScene;
	if (share !== undefined && result !== undefined) {
		return { text: resultTextOf({ result, words }), detail: `${shareLineOf({ share, words })}` };
	}
	if (flights !== undefined && share === undefined) {
		return { text: strings.caption.flight, detail: flights.map((flight) => flightLineOf({ flight, words })).join(' ') };
	}
	if (share !== undefined) {
		return { text: flights === undefined ? strings.caption.share : strings.caption.flight, detail: shareLineOf({ share, words }) };
	}
	return captionOfViewAlone({ view, names, strings, locale, result });
};

/** The caption of a view drawn at once: the start's before any scene, the result's when the session is over, else how many scenes are done and what each bee carries. */
export const captionOfViewAlone = ({ view, names, strings, locale, result }: { readonly view: MeadowView; readonly names: ReadonlyArray<string>; readonly strings: Strings; readonly locale: string; readonly result: ReadonlyArray<number> | undefined }): Caption => {
	const words: Words = { names, strings, locale };
	if (isOverIn(view)) {
		return { text: resultTextOf({ result: result ?? view.carried, words }), detail: standingLineOf({ carried: view.carried, words }) };
	}
	if (view.scene === 0) {
		return { text: strings.caption.start, detail: '' };
	}
	return { text: filledIn({ text: strings.caption.afterScenes, values: { scene: view.scene, count: SCENE_COUNT } }), detail: standingLineOf({ carried: view.carried, words }) };
};
