/**
 * What the tests share: the tomaton as it is on disk, sessions proceeded from
 * seeds by two agents or by people, opened and proceeded as a room on this
 * computer is, in a database in memory, by the devkit, and each shot the tomaton applied
 * with the floe before and after it.
 */
import { readFileSync } from 'node:fs';
import { Effect } from 'effect';
import { type SessionRecord, type SessionState, type ActorState, actorActionsOf, type Seeds, type ValidAgent, type ViewRecorder, chooseAgentAction, readTomaton, readAgent, seedsOf, sendAction, startSession } from '@tomatonapp/tomaton';
import { type SessionInDatabase, openSessionInDatabase, proceedSession } from '@tomatonapp/devkit/session-in-database';
import { inTransaction } from '@tomatonapp/session-service';
import { IN_MEMORY, openSessionDatabase } from '@tomatonapp/session-service/node';
import { CELLS, EMPTY, ACTOR_COUNT } from '../schema-src/board.ts';
import type { ShotAction } from '../schema-src/helpers.ts';
import { type Floe, isAllowedAction } from '../schema-src/mirror.ts';
import defaultAgent from '../schema-src/agents/default.ts';

/** One shot the tomaton applied: the floe before it, who shot, the shot, and the floe it showed. */
export interface AppliedShot {
	readonly before: Floe;
	readonly actorIndex: number;
	readonly action: ShotAction;
	readonly after: Floe;
}

/** A session proceeded to wherever its actors took it. */
export interface ProceededSession {
	readonly seed: number;
	readonly sessionState: SessionState;
	readonly isOver: boolean;
	readonly record: SessionRecord;
	readonly start: Floe;
	readonly shots: ReadonlyArray<AppliedShot>;
}

export const schemaOnDisk = (name: string): string => readFileSync(new URL(`../schema/${name}`, import.meta.url), 'utf8');
const tomatonInput: unknown = JSON.parse(schemaOnDisk('tomaton.json'));
export const tomaton = Effect.runSync(readTomaton(tomatonInput));
export const readAgentOfTomaton = (input: unknown): ValidAgent => Effect.runSync(readAgent({ tomaton, input }));
/** The default agent, the random actor the others are measured against. */
export const baseline = readAgentOfTomaton(defaultAgent());

/** The floe a record starts with, and every shot of it, from the audience's views. */
export const shotsOf = (record: SessionRecord): { readonly start: Floe; readonly shots: ReadonlyArray<AppliedShot> } => {
	let start: Floe | undefined;
	let before: Floe | undefined;
	const shots: Array<AppliedShot> = [];
	for (const line of record) {
		if (line.type === 'start') {
			start = line.audienceViews.at(-1) as Floe;
			before = start;
		} else if (line.type === 'scene' && before !== undefined) {
			for (const { action, actorIndex, audienceViews } of line.actions) {
				const after = (audienceViews.at(-1) ?? before) as Floe;
				shots.push({ before, actorIndex, action: action as ShotAction, after });
				before = after;
			}
		}
	}
	if (start === undefined) {
		throw new Error('a record without its start');
	}
	return { start, shots };
};

/** A recorder that keeps nothing, for a session's actions applied again only to see how it stands. */
const IGNORING_RECORDER: ViewRecorder = { recordViews: () => undefined };

/** How the session of `record`, opened with `seeds`, stands as a whole: the actions the record says the tomaton applied, applied again through the engine from the session's seed. */
const sessionStateOf = ({ record, seeds }: { readonly record: SessionRecord; readonly seeds: Seeds }): SessionState =>
	Effect.runSync(
		Effect.gen(function* () {
			let { sessionState } = yield* startSession({ tomaton, actorCount: ACTOR_COUNT, seed: seeds.sessionSeed, recorder: IGNORING_RECORDER });
			for (const { actorIndex, action } of actorActionsOf(record)) {
				({ sessionState } = yield* sendAction({ tomaton, sessionState, actorIndex, action, recorder: IGNORING_RECORDER }));
			}
			return sessionState;
		}),
	);

/** A session opened from the seeds `seed` makes in a database in memory, with `agentInputs`, the JSON of each actor's agent in actor order, none for a person; no agent has chosen an action. */
const openedSessionOf = async ({ agentInputs, seed }: { readonly agentInputs: readonly [unknown, unknown]; readonly seed: number }): Promise<SessionInDatabase & { readonly seeds: Seeds }> => {
	const database = await Effect.runPromise(openSessionDatabase(IN_MEMORY));
	const seeds = seedsOf({ seed, actorCount: ACTOR_COUNT });
	const { session } = Effect.runSync(openSessionInDatabase({ database, tomatonInput, agentInputs, seeds }));
	return { ...session, seeds };
};

/** The session kept in `session` as far as it was proceeded. */
const proceededSessionOf = ({ seed, session }: { readonly seed: number; readonly session: SessionInDatabase & { readonly seeds: Seeds } }): ProceededSession => {
	const record = Effect.runSync(session.service.readRecord());
	return { seed, sessionState: sessionStateOf({ record, seeds: session.seeds }), isOver: Effect.runSync(session.service.isOver()), record, ...shotsOf(record) };
};

/** A session proceeded from `seed` by `agentInputs`, the JSON of the agent of each actor in actor order, to its end. */
export const proceededAmongAgents = async ({ agentInputs, seed }: { readonly agentInputs: readonly [unknown, unknown]; readonly seed: number }): Promise<ProceededSession> => {
	const session = await openedSessionOf({ agentInputs, seed });
	Effect.runSync(proceedSession(session));
	return proceededSessionOf({ seed, session });
};

/** A session proceeded from `seed` by two people, who take turns sending `shots`, one after another, allowed or not, until it is over; a shot from an actor who is not active is dropped. */
export const proceededWithShots = async ({ seed, shots }: { readonly seed: number; readonly shots: ReadonlyArray<ShotAction> }): Promise<ProceededSession> => {
	const session = await openedSessionOf({ agentInputs: [undefined, undefined], seed });
	for (const [index, action] of shots.entries()) {
		if (Effect.runSync(session.service.isOver())) {
			break;
		}
		const { scene } = Effect.runSync(session.service.readSceneStanding());
		const submitted = inTransaction({ database: session.database, effect: session.service.submit({ actorIndex: index % ACTOR_COUNT, scene, action }) });
		Effect.runSync(submitted.pipe(Effect.catchTag('ActionRefused', (refused) => (refused.reason === 'not_active' ? Effect.void : Effect.fail(refused)))));
		Effect.runSync(proceedSession(session));
	}
	return proceededSessionOf({ seed, session });
};

/** The result of a session that is over: each actor's score. */
export const resultOf = (session: ProceededSession): ReadonlyArray<number> => session.sessionState.result ?? [];

/** How many shots of a session the mirror says were not allowed, each judged on the floe before it, which the info held. */
export const mirrorViolationsOf = (session: ProceededSession): number =>
	session.shots.filter(({ before, actorIndex, action }) => !isAllowedAction({ info: before, actorIndex, action })).length;

/** How the session stood before each shot: the question an agent in the shooter's place is asked. */
export const questionsOf = (session: ProceededSession): ReadonlyArray<ActorState> =>
	session.shots.map(({ before, actorIndex }) => ({ actorIndex, actorCount: ACTOR_COUNT, info: before, isActive: true }));

/** A random state for an agent asked once in a test. */
export const RANDOM_STATE = [0x9e3779b9, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f] as const;

/** A floe made up for a test: nothing on it, no fish, actor 0 to shoot first, and then what `changes` says. */
export const floeWith = (changes: Partial<Floe> = {}): Floe => ({
	board: CELLS.map(() => EMPTY),
	fish: CELLS.map(() => 0),
	shots: 0,
	turn: 0,
	left: [8, 8],
	score: [0, 1],
	faults: [0, 0],
	lastSide: -1,
	lastLine: -1,
	lastActor: -1,
	fault: false,
	...changes,
});

/** A list of the cells with `values` at the cells they name, and `otherwise` everywhere else. */
export const cellsWith = ({ values, otherwise }: { readonly values: Readonly<Record<number, number>>; readonly otherwise: number }): ReadonlyArray<number> =>
	CELLS.map((cell) => values[cell] ?? otherwise);

/** The shot `agent` sends on `floe` as `actorIndex`, asked with its initial context. */
export const shotOn = ({ agent, floe, actorIndex }: { readonly agent: ValidAgent; readonly floe: Floe; readonly actorIndex: number }): ShotAction => {
	const state: ActorState = { actorIndex, actorCount: ACTOR_COUNT, info: floe, isActive: true };
	return Effect.runSync(chooseAgentAction({ agent, state, context: agent.definition.mainFunction.initialContext, random: RANDOM_STATE })).action as ShotAction;
};

/** The mean of some numbers. */
export const meanOf = (values: ReadonlyArray<number>): number => values.reduce((total, value) => total + value, 0) / values.length;
