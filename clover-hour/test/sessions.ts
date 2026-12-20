/**
 * What the tests share: the tomaton as it is on disk, sessions proceeded from
 * seeds by agents or by people, opened and proceeded as a room on this
 * computer is, in a database in memory, by the devkit, and each scene the
 * tomaton performed with the meadow before and after it.
 */
import { readFileSync } from 'node:fs';
import { Effect } from 'effect';
import { type ActorState, type SessionRecord, type ValidAgent, chooseAgentAction, readAgent, readTomaton, seedsOf } from '@tomatonapp/tomaton';
import { type SessionInDatabase, openSessionInDatabase, proceedSession } from '@tomatonapp/devkit/session-in-database';
import { inTransaction } from '@tomatonapp/session-service';
import { IN_MEMORY, openSessionDatabase } from '@tomatonapp/session-service/node';
import type { FlightAction } from '../schema-src/helpers.ts';
import type { Meadow } from '../schema-src/mirror.ts';
import defaultAgent from '../schema-src/agents/default.ts';

/** One scene the tomaton performed: the meadow before it, what each actor sent (by actor index), the meadow once the bees had flown, and the meadow the scene ended in. */
export interface PerformedScene {
	readonly before: Meadow;
	readonly sent: ReadonlyArray<number>;
	readonly flown: Meadow | undefined;
	readonly after: Meadow;
}

/** A session proceeded to wherever its actors took it. */
export interface ProceededSession {
	readonly seed: number;
	readonly actorCount: number;
	readonly isOver: boolean;
	readonly record: SessionRecord;
	readonly start: Meadow;
	readonly scenes: ReadonlyArray<PerformedScene>;
	readonly result: ReadonlyArray<number>;
}

export const schemaOnDisk = (name: string): string => readFileSync(new URL(`../schema/${name}`, import.meta.url), 'utf8');
export const tomatonInput: unknown = JSON.parse(schemaOnDisk('tomaton.json'));
export const tomaton = Effect.runSync(readTomaton(tomatonInput));
export const readAgentOfTomaton = (input: unknown): ValidAgent => Effect.runSync(readAgent({ tomaton, input }));
/** The default agent, the random actor the others are measured against. */
export const baseline = readAgentOfTomaton(defaultAgent());

/** The meadow a record starts with, and every scene of it, from the audience's views. */
export const scenesOf = (record: SessionRecord): { readonly start: Meadow; readonly scenes: ReadonlyArray<PerformedScene> } => {
	let start: Meadow | undefined;
	let before: Meadow | undefined;
	const scenes: Array<PerformedScene> = [];
	for (const line of record) {
		if (line.type === 'start') {
			start = line.audienceViews.at(-1) as Meadow;
			before = start;
		} else if (line.type === 'scene' && before !== undefined) {
			const views = line.actions.flatMap((applied) => applied.audienceViews) as ReadonlyArray<Meadow>;
			const sent: Array<number> = [];
			for (const { actorIndex, action } of line.actions) {
				sent[actorIndex] = (action as FlightAction).flower;
			}
			const after = views.at(-1) ?? before;
			scenes.push({ before, sent, flown: views.length > 1 ? views[0] : undefined, after });
			before = after;
		}
	}
	if (start === undefined) {
		throw new Error('a record without its start');
	}
	return { start, scenes };
};

/** A session opened from the seeds `seed` makes in a database in memory, with `agentInputs`, the JSON of each actor's agent in actor order, none for a person; no agent has chosen an action. */
const openedSessionOf = async ({ agentInputs, seed }: { readonly agentInputs: ReadonlyArray<unknown>; readonly seed: number }): Promise<SessionInDatabase & { readonly seeds: ReturnType<typeof seedsOf> }> => {
	const database = await Effect.runPromise(openSessionDatabase(IN_MEMORY));
	const seeds = seedsOf({ seed, actorCount: agentInputs.length });
	const { session } = Effect.runSync(openSessionInDatabase({ database, tomatonInput, agentInputs: [...agentInputs], seeds }));
	return { ...session, seeds };
};

/** The session kept in `session` as far as it was proceeded. */
const proceededSessionOf = ({ seed, actorCount, session }: { readonly seed: number; readonly actorCount: number; readonly session: SessionInDatabase }): ProceededSession => {
	const record = Effect.runSync(session.service.readRecord());
	const { start, scenes } = scenesOf(record);
	const end = record.find((line) => line.type === 'end');
	return { seed, actorCount, isOver: Effect.runSync(session.service.isOver()), record, start, scenes, result: end?.type === 'end' ? end.result : [] };
};

/** A session proceeded from `seed` by `agentInputs`, the JSON of the agent of each actor in actor order, to its end. */
export const proceededAmongAgents = async ({ agentInputs, seed }: { readonly agentInputs: ReadonlyArray<unknown>; readonly seed: number }): Promise<ProceededSession> => {
	const session = await openedSessionOf({ agentInputs, seed });
	Effect.runSync(proceedSession(session));
	return proceededSessionOf({ seed, actorCount: agentInputs.length, session });
};

/** A session proceeded from `seed` by people, each sending the flower the next of `flights` names for it (`flights[scene][actorIndex]`), in the order of the actors; the session goes on to the end of `flights`. */
export const proceededWithFlights = async ({ actorCount, seed, flights }: { readonly actorCount: number; readonly seed: number; readonly flights: ReadonlyArray<ReadonlyArray<number>> }): Promise<ProceededSession> => {
	const session = await openedSessionOf({ agentInputs: Array.from({ length: actorCount }, () => undefined), seed });
	for (const sent of flights) {
		if (Effect.runSync(session.service.isOver())) {
			break;
		}
		const { scene } = Effect.runSync(session.service.readSceneStanding());
		for (const [actorIndex, flower] of sent.entries()) {
			const submitted = inTransaction({ database: session.database, effect: session.service.submit({ actorIndex, scene, action: { flower } }) });
			Effect.runSync(submitted);
		}
		Effect.runSync(proceedSession(session));
	}
	return proceededSessionOf({ seed, actorCount, session });
};

/** How many flights of a session the mirror says were too far, each judged on the meadow before its scene. */
export const flightsTooFarOf = (session: ProceededSession): number => session.scenes.reduce((total, { after }) => total + after.tooFar.filter((far) => far === 1).length, 0);

/** How the session stood before each scene: the question an agent in each actor's place is asked. */
export const questionsOf = (session: ProceededSession): ReadonlyArray<ActorState> =>
	session.scenes.flatMap(({ before }) => Array.from({ length: session.actorCount }, (_, actorIndex) => ({ actorIndex, actorCount: session.actorCount, info: before, isActive: true })));

/** A random state for an agent asked once in a test. */
export const RANDOM_STATE = [0x9e3779b9, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f] as const;

/** The flight `agent` sends on `meadow` as `actorIndex`, asked with its initial context. */
export const flightOn = ({ agent, meadow, actorIndex, actorCount }: { readonly agent: ValidAgent; readonly meadow: Meadow; readonly actorIndex: number; readonly actorCount: number }): FlightAction => {
	const state: ActorState = { actorIndex, actorCount, info: meadow, isActive: true };
	return Effect.runSync(chooseAgentAction({ agent, state, context: agent.definition.mainFunction.initialContext, random: RANDOM_STATE })).action as FlightAction;
};

/** The mean of some numbers. */
export const meanOf = (values: ReadonlyArray<number>): number => values.reduce((total, value) => total + value, 0) / values.length;
