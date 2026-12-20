/**
 * What the tests of the agents that follow a strategy share: the questions
 * of sessions the baseline proceeded against itself, and the lanes an agent
 * takes on them.
 */
import type { ActorState, ValidAgent } from '@tomatonapp/tomaton';
import { laneOf } from '../schema-src/board.ts';
import type { Floe } from '../schema-src/mirror.ts';
import defaultAgent from '../schema-src/agents/default.ts';
import { proceededAmongAgents, questionsOf, shotOn } from './sessions.ts';

/** Every question of six sessions of the baseline against itself, both actors', from the first shot to the last. */
export const QUESTIONS: ReadonlyArray<ActorState> = (await Promise.all([1, 2, 3, 4, 5, 6].map((seed) => proceededAmongAgents({ agentInputs: [defaultAgent(), defaultAgent()], seed })))).flatMap(questionsOf);

/** The floe a question was asked on. */
export const floeOf = (state: ActorState): Floe => state.info as Floe;

/** The lane `agent` shoots into for `state`, asked with its initial context. */
export const laneTakenBy = ({ agent, state }: { readonly agent: ValidAgent; readonly state: ActorState }): number =>
	laneOf(shotOn({ agent, floe: floeOf(state), actorIndex: state.actorIndex }));
