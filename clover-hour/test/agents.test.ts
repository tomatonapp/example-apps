/**
 * The agents of Clover Hour together: the default agent at 0 and three that
 * follow a strategy after it; each takes its sessions to the end with no
 * fault and no flight the rules do not allow, in any place, against every
 * other agent; none chooses as the default agent does, and no two of them
 * choose alike; each sends the same flight whatever its last question left
 * in the context it keeps; each answers in a few milliseconds; and each of
 * the three scores clearly higher than the default agent over a series of
 * sessions (`series.ts` runs a longer one, whose numbers the README holds).
 */
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { type ActorState, type ValidAgent, chooseAgentAction } from '@tomatonapp/tomaton';
import { AGENTS, type AgentSourceName, agentNumberOf } from '../schema-src/agents/index.ts';
import { FLOWER_COUNT, MOST_ACTORS, SCENE_COUNT } from '../schema-src/board.ts';
import type { FlightAction } from '../schema-src/helpers.ts';
import { type Meadow, isAllowedAction } from '../schema-src/mirror.ts';
import { RANDOM_STATE, flightsTooFarOf, meanOf, proceededAmongAgents, questionsOf, readAgentOfTomaton, schemaOnDisk } from './sessions.ts';

const NAMES = AGENTS.map((agent) => agent.sourceName);
/** The agents that follow a strategy, in the order of their numbers. */
const STRATEGY_NAMES = NAMES.filter((name) => name !== 'default');

/** The JSON of each agent, by its name, as its file holds it. */
const agentInputs = Object.fromEntries(AGENTS.map(({ sourceName }) => [sourceName, JSON.parse(schemaOnDisk(`agents/${agentNumberOf(sourceName)}.json`))])) as Readonly<Record<AgentSourceName, unknown>>;
const agents = Object.fromEntries(AGENTS.map(({ sourceName }) => [sourceName, readAgentOfTomaton(agentInputs[sourceName])])) as Readonly<Record<AgentSourceName, ValidAgent>>;

/** The flight `agent` sends for `state`, asked with `context` and `random`, and the context it leaves. */
const madeOf = ({ agent, state, context, random = RANDOM_STATE }: { readonly agent: ValidAgent; readonly state: ActorState; readonly context: unknown; readonly random?: readonly [number, number, number, number] }) => {
	const made = Effect.runSync(chooseAgentAction({ agent, state, context, random }));
	return { flower: (made.action as FlightAction).flower, context: made.context };
};

/** Questions as they come in sessions: the states before each scene of sessions of two to five actors, asked of an actor each. */
const questionsPromise = (async (): Promise<ReadonlyArray<ActorState>> => {
	const asked: Array<ActorState> = [];
	for (const [seed, actorCount] of [[1, 5], [2, 3], [3, 2], [4, 4], [5, 1]] as const) {
		const session = await proceededAmongAgents({ agentInputs: Array.from({ length: actorCount }, () => agentInputs.default), seed });
		asked.push(...questionsOf(session));
	}
	return asked;
})();

/** The share of `questions` two agents answer with another flower, each asked with its initial context and the same random state. */
const differingShareOf = ({ questions, one, other }: { readonly questions: ReadonlyArray<ActorState>; readonly one: AgentSourceName; readonly other: AgentSourceName }): number => {
	const answerOf = (name: AgentSourceName, state: ActorState): number => madeOf({ agent: agents[name], state, context: agents[name].definition.mainFunction.initialContext }).flower;
	return questions.filter((state) => answerOf(one, state) !== answerOf(other, state)).length / questions.length;
};

describe("the agents' files", () => {
	it('are the default agent at 0 and three that follow a strategy after it, as the manifest counts them', () => {
		expect(NAMES).toEqual(['default', 'forager', 'planner', 'oracle']);
		expect(AGENTS).toHaveLength(1 + 3);
	});
});

describe.each(NAMES)('%s', { timeout: 120_000 }, (name) => {
	it('answers every question with a flower the rules allow', async () => {
		const questions = await questionsPromise;
		for (const state of questions) {
			const { flower } = madeOf({ agent: agents[name], state, context: agents[name].definition.mainFunction.initialContext });
			expect(Number.isInteger(flower) && flower >= 0 && flower < FLOWER_COUNT).toBe(true);
			expect(isAllowedAction({ info: state.info as Meadow, actorIndex: state.actorIndex, action: { flower } })).toBe(true);
		}
	});

	it('sends the same flight whatever its last question left in the context it keeps', async () => {
		const questions = await questionsPromise;
		for (const state of questions.slice(0, 60)) {
			const first = madeOf({ agent: agents[name], state, context: agents[name].definition.mainFunction.initialContext });
			const again = madeOf({ agent: agents[name], state, context: first.context });
			expect(again.flower).toBe(first.flower);
		}
	});

	it('answers in a few milliseconds, as many times as a session asks', async () => {
		const questions = await questionsPromise;
		const started = performance.now();
		for (const state of questions) {
			madeOf({ agent: agents[name], state, context: agents[name].definition.mainFunction.initialContext });
		}
		expect((performance.now() - started) / questions.length).toBeLessThan(50);
	});

	it.each([1, 2, 5])('takes part in a session of %i actors to the end, in each place, with no fault and no flight too far', async (actorCount) => {
		for (let place = 0; place < actorCount; place++) {
			const roster = Array.from({ length: actorCount }, (_, actorIndex) => (actorIndex === place ? agentInputs[name] : agentInputs[NAMES[(actorIndex + 1) % NAMES.length] as AgentSourceName]));
			const session = await proceededAmongAgents({ agentInputs: roster, seed: 70 + place });
			expect(session.isOver).toBe(true);
			expect(session.scenes).toHaveLength(SCENE_COUNT);
			expect(session.result).toHaveLength(actorCount);
			expect(flightsTooFarOf(session)).toBe(0);
		}
	});
});

describe.each(STRATEGY_NAMES)('%s, which follows a strategy', { timeout: 120_000 }, (name) => {
	it('does not choose as the default agent does', async () => {
		expect(differingShareOf({ questions: await questionsPromise, one: name, other: 'default' })).toBeGreaterThan(0.5);
	});

	it.each(STRATEGY_NAMES.filter((other) => other !== name))('does not choose as %s does', async (other) => {
		expect(differingShareOf({ questions: await questionsPromise, one: name, other })).toBeGreaterThan(0.05);
	});

	it.each([2, 4])('scores clearly higher than the default agent in a session of %i actors, in each place, over a series', async (actorCount) => {
		const SESSIONS = 20;
		const margins: Array<number> = [];
		let sessionsAhead = 0;
		for (let session = 0; session < SESSIONS; session++) {
			const seed = 1001 + session;
			const place = seed % actorCount;
			const roster = Array.from({ length: actorCount }, (_, actorIndex) => (actorIndex === place ? agentInputs[name] : agentInputs.default));
			const proceeded = await proceededAmongAgents({ agentInputs: roster, seed });
			const mine = proceeded.result[place] ?? 0;
			const rivals = proceeded.result.filter((_, index) => index !== place);
			margins.push(mine - meanOf(rivals));
			if (mine > Math.max(...rivals)) {
				sessionsAhead++;
			}
		}
		expect(meanOf(margins)).toBeGreaterThan(15);
		expect(sessionsAhead / SESSIONS).toBeGreaterThanOrEqual(0.9);
	});
});

describe('a session of the most actors the tomaton takes', { timeout: 120_000 }, () => {
	it('is taken to the end by the three agents that follow a strategy and the default agent, whatever the order', async () => {
		expect(MOST_ACTORS).toBe(5);
		const roster = [agentInputs.oracle, agentInputs.default, agentInputs.planner, agentInputs.forager, agentInputs.oracle];
		const session = await proceededAmongAgents({ agentInputs: roster, seed: 99 });
		expect(session.isOver).toBe(true);
		expect(session.result).toHaveLength(5);
	});
});
