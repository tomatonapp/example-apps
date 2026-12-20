/**
 * The agents of Clover Hour, in the order of their numbers: an agent's number
 * is its index here, and the name of the file it is written to in
 * `schema/agents/`. Agent 0 is the default agent, Drone. Their names, which
 * people read, are in the display strings, in the same order.
 */
import makeDefaultAgent from './default.ts';
import makeForager from './forager.ts';
import makeOracle from './oracle.ts';
import makePlanner from './planner.ts';

/** Each agent with its `sourceName`, the name of the file in this folder that writes it, which the tests know it by. */
export const AGENTS = [
	{ sourceName: 'default', makeAgent: makeDefaultAgent },
	{ sourceName: 'forager', makeAgent: makeForager },
	{ sourceName: 'planner', makeAgent: makePlanner },
	{ sourceName: 'oracle', makeAgent: makeOracle },
] as const;

export type AgentSourceName = (typeof AGENTS)[number]['sourceName'];

/** The number of the agent that `sourceName` writes: its index in `AGENTS`, and the name of its file in `schema/agents/`. */
export const agentNumberOf = (sourceName: AgentSourceName): number => AGENTS.findIndex((agent) => agent.sourceName === sourceName);
