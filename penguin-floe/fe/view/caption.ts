/**
 * The caption of a view change: one sentence of the shot, with what its
 * penguins did under it (penguins bumped on, fish reached), the score, and the
 * result at the end of the session.
 */
import type { SeenShot } from './seen_action.ts';
import { filledIn, nameOf, type Strings } from './words.ts';
import { type FloeView, isOverIn } from './floe_view.ts';

/** What the caption says: a sentence, and a second line under it, which may be empty. */
export interface Caption {
	readonly text: string;
	readonly detail: string;
}

/** The sentence of a session's result: who won and by how much, or a draw. */
export const resultSentenceOf = ({ result, names, strings }: { readonly result: ReadonlyArray<number>; readonly names: ReadonlyArray<string>; readonly strings: Strings }): string => {
	const [first = 0, second = 0] = result;
	if (first === second) {
		return filledIn({ text: strings.caption.draw, values: { score: first } });
	}
	const winner = first > second ? 0 : 1;
	return filledIn({ text: strings.caption.wins, values: { actor: nameOf({ names, actorIndex: winner, strings }), high: Math.max(first, second), low: Math.min(first, second) } });
};

/** The line of the score as it stands. */
const scoreLineOf = ({ view, names, strings }: { readonly view: FloeView; readonly names: ReadonlyArray<string>; readonly strings: Strings }): string =>
	filledIn({
		text: strings.caption.score,
		values: { one: nameOf({ names, actorIndex: 0, strings }), oneScore: view.score[0] ?? 0, other: nameOf({ names, actorIndex: 1, strings }), otherScore: view.score[1] ?? 0 },
	});

/** The sentence of a shot: who slid in, from which side, along which line, or the fault. */
const shotSentenceOf = ({ seenShot, names, strings }: { readonly seenShot: SeenShot; readonly names: ReadonlyArray<string>; readonly strings: Strings }): string => {
	const values = { actor: nameOf({ names, actorIndex: seenShot.actorIndex, strings }), side: strings.sides[seenShot.side] ?? '', line: seenShot.line + 1 };
	return filledIn({ text: seenShot.isFault ? strings.caption.fault : strings.caption.shot, values });
};

/** What the penguins of a shot did: how many were bumped on, and the fish the last of them stopped on. */
const slidesLineOf = ({ seenShot, strings }: { readonly seenShot: SeenShot; readonly strings: Strings }): string => {
	const bumped = seenShot.slides.length - 1;
	const fish = seenShot.slides.reduce((total, slide) => total + slide.fish, 0);
	const parts = [
		bumped === 1 ? strings.caption.bumpedOne : bumped > 1 ? filledIn({ text: strings.caption.bumped, values: { count: bumped } }) : '',
		fish > 0 ? filledIn({ text: strings.caption.fish, values: { fish } }) : '',
	];
	return parts.filter((part) => part !== '').join(' ');
};

/** The caption of a shot: what it was, then what its penguins did and the score, or the result once the session is over. */
export const captionOf = ({
	seenShot,
	view,
	names,
	strings,
	result,
}: {
	readonly seenShot: SeenShot;
	readonly view: FloeView;
	readonly names: ReadonlyArray<string>;
	readonly strings: Strings;
	readonly result: ReadonlyArray<number> | undefined;
}): Caption => {
	const lines = [slidesLineOf({ seenShot, strings }), result !== undefined && isOverIn(view) ? resultSentenceOf({ result, names, strings }) : scoreLineOf({ view, names, strings })];
	return { text: shotSentenceOf({ seenShot, names, strings }), detail: lines.filter((line) => line !== '').join('  ') };
};

/** The caption of a view drawn at once: the start, the result, or the score. */
export const captionOfViewAlone = ({
	view,
	names,
	strings,
	result,
}: { readonly view: FloeView; readonly names: ReadonlyArray<string>; readonly strings: Strings; readonly result: ReadonlyArray<number> | undefined }): Caption => {
	if (result !== undefined) {
		return { text: resultSentenceOf({ result, names, strings }), detail: scoreLineOf({ view, names, strings }) };
	}
	if (view.shots === 0) {
		return { text: strings.caption.start, detail: scoreLineOf({ view, names, strings }) };
	}
	return { text: scoreLineOf({ view, names, strings }), detail: '' };
};
