/**
 * What the frontend's tests share: the app strings, the actors as
 * `config` gives them, sessions proceeded from seeds and shown as the site
 * sends them, view after view, and view changes found among them.
 */
import { readFileSync } from 'node:fs';
import { Effect } from 'effect';
import { type ShownSession, shownSessionOf } from '@tomatonapp/tomaton';
import type { Actor, Strings } from '../fe/messages.ts';
import { type FloeView, toFloeView, AUDIENCE } from '../fe/view/floe_view.ts';
import { type ViewChange, viewChangeOf, isPlayedViewChange, type PlayedViewChange } from '../fe/view/view_changes.ts';
import type { SoundHits } from '../fe/view/view_change_timeline.ts';
import { actorNamesOf } from '../fe/view/words.ts';
import emperor from '../schema-src/agents/emperor.ts';
import guard from '../schema-src/agents/guard.ts';
import gulp from '../schema-src/agents/gulp.ts';
import defaultAgent from '../schema-src/agents/default.ts';
import { proceededAmongAgents, proceededWithShots, type ProceededSession } from './sessions.ts';

/** The app strings of a locale directory. */
export const stringsOf = (directory: string): Strings => JSON.parse(readFileSync(new URL(`../metadata/${directory}/app-strings.json`, import.meta.url), 'utf8'));
/** The app strings of the default locale directory. */
export const STRINGS: Strings = stringsOf('en');

/** A picture as `config` gives one: a PNG as a data: URL, made up. */
export const ICON = 'data:image/png;base64,iVBORw0KGgo=';
/** The actors as `config` gives them: a person and an agent. */
export const ACTORS: ReadonlyArray<Actor> = [
	{ name: 'Ann', icon: ICON, isAgent: false },
	{ name: 'Gulp', icon: ICON, isAgent: true },
];
export const NAMES: ReadonlyArray<string> = actorNamesOf({ names: ACTORS.map(({ name }) => name), strings: STRINGS });

/** How far into each sound its hit is, made up, so that the tests hold whatever the real sounds' hits are. */
export const MADE_UP_SOUND_HITS: SoundHits = { slide: 0.03, bump: 0.004, fish: 0.1, splash: 0.02, result: 0.4 };

/** A session of two people who slide down the west column from the north again and again, so that it fills and the next is a fault, then slide in where they may. */
export const FAULTY_SESSION: ProceededSession = await proceededWithShots({
	seed: 11,
	shots: [...Array.from({ length: 8 }, () => ({ side: 0, line: 0 })), ...Array.from({ length: 8 }, (_, line) => ({ side: 2, line: 1 + (line % 5) }))],
});

/** The sessions the frontend's tests watch: the default agent's, the strategy agents' against one another, and two people's with faults. */
export const SESSIONS: ReadonlyArray<ProceededSession> = [
	...(await Promise.all([
		proceededAmongAgents({ agentInputs: [defaultAgent(), defaultAgent()], seed: 3 }),
		proceededAmongAgents({ agentInputs: [gulp(), guard()], seed: 5 }),
		proceededAmongAgents({ agentInputs: [emperor(), gulp()], seed: 7 }),
		proceededAmongAgents({ agentInputs: [guard(), emperor()], seed: 8 }),
	])),
	FAULTY_SESSION,
];

/** A session as the actor at `actorIndex`, or the audience (-1), is shown it. */
export const shownSessionAs = ({ session, actorIndex }: { readonly session: ProceededSession; readonly actorIndex: number }): ShownSession => Effect.runSync(shownSessionOf({ record: session.record, actorIndex }));

/** `view` read as a view of Penguin Floe; throws for one that is not. */
const requireFloeView = (view: unknown): FloeView => {
	const read = toFloeView(view);
	if (read === undefined) {
		throw new Error(`not a view of Penguin Floe: ${JSON.stringify(view)}`);
	}
	return read;
};

/** The views of a shown session, laid out one by one, as the site counts them. */
export const viewsOfSession = (shownSession: ShownSession): ReadonlyArray<FloeView> => shownSession.views.flatMap(({ views }) => views.map(requireFloeView));

/** What the frame draws of a whole session, as the site sends it view after view, each with the one before, from its first, which comes alone, to its last, which comes with the result. */
export const viewChangesOf = (shownSession: ShownSession): ReadonlyArray<ViewChange> => {
	const views = viewsOfSession(shownSession);
	return views.map((view, index) => viewChangeOf({ view, previousView: views[index - 1], result: index === views.length - 1 ? shownSession.result : undefined }));
};

/** The view changes of a shown session that are played: every one but its first view. */
export const playedViewChangesOf = (shownSession: ShownSession): ReadonlyArray<PlayedViewChange> => viewChangesOf(shownSession).filter(isPlayedViewChange);

/** Every played view change of every session the tests watch, as the audience is shown them. */
export const EVERY_PLAYED_VIEW_CHANGE: ReadonlyArray<PlayedViewChange> = SESSIONS.flatMap((session) => playedViewChangesOf(shownSessionAs({ session, actorIndex: AUDIENCE })));

/** The view a session starts with, of the first session the tests watch. */
export const startView: FloeView = viewsOfSession(shownSessionAs({ session: SESSIONS[0] as ProceededSession, actorIndex: AUDIENCE }))[0] as FloeView;

/** The first played view change among `EVERY_PLAYED_VIEW_CHANGE` that `isWanted` takes; throws when the sessions hold none. */
export const viewChangeWhere = (isWanted: (viewChange: PlayedViewChange) => boolean): PlayedViewChange => {
	const viewChange = EVERY_PLAYED_VIEW_CHANGE.find(isWanted);
	if (viewChange === undefined) {
		throw new Error('the sessions the tests watch hold no such view change');
	}
	return viewChange;
};
