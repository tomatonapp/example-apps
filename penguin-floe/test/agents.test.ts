/**
 * The agents of Penguin Floe together: their files are what `write.ts`
 * writes, named by the agent's number; each of the three that follow a
 * strategy takes its sessions to the end with no fault, in either place,
 * against every other agent; none chooses as the default agent does or as
 * another of them does; and each sends the same shot whatever its last
 * question left in the context it keeps.
 */
import { readdirSync } from 'node:fs';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { type ActorState, type ValidAgent, chooseAgentAction } from '@tomatonapp/tomaton';
import { laneOf } from '../schema-src/board.ts';
import type { ShotAction } from '../schema-src/helpers.ts';
import { AGENTS, type AgentSourceName, agentNumberOf } from '../schema-src/agents/index.ts';
import { schemaFiles } from '../schema-src/write.ts';
import { RANDOM_STATE, mirrorViolationsOf, proceededAmongAgents, questionsOf, readAgentOfTomaton, schemaOnDisk } from './sessions.ts';
import { QUESTIONS } from './agent_strategies.ts';

/** The JSON of each agent, by its name, as its file holds it. */
const agentInputs = Object.fromEntries(AGENTS.map(({ sourceName }) => [sourceName, JSON.parse(schemaOnDisk(`agents/${agentNumberOf(sourceName)}.json`))])) as Readonly<Record<AgentSourceName, unknown>>;
const agents = Object.fromEntries(AGENTS.map(({ sourceName }) => [sourceName, readAgentOfTomaton(agentInputs[sourceName])])) as Readonly<Record<AgentSourceName, ValidAgent>>;
const NAMES = AGENTS.map((agent) => agent.sourceName);

/** The agents that follow a strategy, in the order of their numbers. */
const STRATEGY_NAMES = NAMES.filter((name) => name !== 'default');

/** The lane `agent` shoots into for `state`, asked with `context` and a fixed random state, `random` unless another is given. */
const laneMadeOf = ({ agent, state, context, random = RANDOM_STATE }: { readonly agent: ValidAgent; readonly state: ActorState; readonly context: unknown; readonly random?: readonly [number, number, number, number] }) => {
	const made = Effect.runSync(chooseAgentAction({ agent, state, context, random }));
	return { lane: laneOf(made.action as ShotAction), context: made.context };
};

/** A random state of `name`'s own, whose first draws are spread over their range. */
const randomStateOf = (name: AgentSourceName): readonly [number, number, number, number] => [0x9e3779b9, (0x85ebca6b + agentNumberOf(name) * 0x3c6ef372) >>> 0, 0xc2b2ae35, 0x27d4eb2f];

/** The lane each question of `QUESTIONS` gets from `name`, asked with its initial context and a random state of its own. */
const answersOf = (name: AgentSourceName): ReadonlyArray<number> =>
	QUESTIONS.map((state) => laneMadeOf({ agent: agents[name], state, context: agents[name].definition.mainFunction.initialContext, random: randomStateOf(name) }).lane);
const ANSWERS = Object.fromEntries(NAMES.map((name) => [name, answersOf(name)])) as Readonly<Record<AgentSourceName, ReadonlyArray<number>>>;

/** The share of the questions two agents answer differently. */
const differingShareOf = ({ one, other }: { readonly one: AgentSourceName; readonly other: AgentSourceName }): number =>
	ANSWERS[one].filter((lane, index) => lane !== ANSWERS[other][index]).length / QUESTIONS.length;

describe("the agents' files", () => {
	it('are the default agent at 0 and three that follow a strategy after it, and nothing else', () => {
		expect(NAMES).toEqual(['default', 'gulp', 'guard', 'emperor']);
		expect(readdirSync(new URL('../schema/agents/', import.meta.url)).sort()).toEqual(['0.json', '1.json', '2.json', '3.json']);
		expect(Object.keys(schemaFiles()).sort()).toEqual(['agents/0.json', 'agents/1.json', 'agents/2.json', 'agents/3.json', 'tomaton.json']);
	});
});

describe.each(STRATEGY_NAMES)('%s in a session', { timeout: 120_000 }, (name) => {
	it.each(NAMES)('takes part against %s to the end, in either place, with no fault and no mirror violation', async (other) => {
		for (const inputsOfSession of [
			[agentInputs[name], agentInputs[other]],
			[agentInputs[other], agentInputs[name]],
		] as const) {
			for (const seed of [1, 2]) {
				const session = await proceededAmongAgents({ agentInputs: inputsOfSession, seed });
				expect(session.isOver).toBe(true);
				expect(mirrorViolationsOf(session)).toBe(0);
				expect(session.shots.at(-1)?.after.faults).toEqual([0, 0]);
			}
		}
	});

	it('does not choose as the default agent does: asked the same questions, it shoots elsewhere in more than half of them', () => {
		expect(differingShareOf({ one: name, other: 'default' })).toBeGreaterThan(0.5);
	});
});

describe('the agents that follow a strategy', () => {
	it('do not choose alike: asked the same questions, any two of them shoot elsewhere in more than a tenth of them', () => {
		const pairs = STRATEGY_NAMES.flatMap((one, index) => STRATEGY_NAMES.slice(index + 1).map((other) => ({ one, other })));
		expect(pairs).toHaveLength(3);
		for (const pair of pairs) {
			expect(differingShareOf(pair), `${pair.one} and ${pair.other}`).toBeGreaterThan(1 / 10);
		}
	});
});

describe.each(NAMES)('%s keeps its context soundly', { timeout: 60_000 }, (name) => {
	it('sends, for every question of a session asked one after another with the context the one before left, what it sends when asked with its initial context', async () => {
		const agent = agents[name];
		let context: unknown = agent.definition.mainFunction.initialContext;
		for (const state of questionsOf(await proceededAmongAgents({ agentInputs: [agentInputs.gulp, agentInputs.emperor], seed: 4 }))) {
			const kept = laneMadeOf({ agent, state, context });
			expect(kept.lane).toBe(laneMadeOf({ agent, state, context: agent.definition.mainFunction.initialContext }).lane);
			context = kept.context;
		}
	});
});
