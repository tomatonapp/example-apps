/**
 * Guard, Penguin Floe's agent 2, greedy with an evaluation: she weighs the
 * floe a shot leaves, her fish against her rival's, less what of hers a
 * shot could bump away.
 */
import { describe, expect, it } from 'vitest';
import makeAgent from '../schema-src/agents/guard.ts';
import { readAgentOfTomaton } from './sessions.ts';
import { QUESTIONS, floeOf, laneTakenBy } from './agent_strategies.ts';
import { bestLanesOf, guardValuesOf, gulpValuesOf } from './agent_values.ts';

const agent = readAgentOfTomaton(makeAgent());

describe('Guard', () => {
	it('takes, on every question of six sessions, a lane of the highest worth to her', () => {
		for (const state of QUESTIONS) {
			expect(bestLanesOf(guardValuesOf({ floe: floeOf(state), actorIndex: state.actorIndex }))).toContain(laneTakenBy({ agent, state }));
		}
	});

	it('gives up some fish now to keep her penguins safe, now and then', () => {
		const notGreedy = QUESTIONS.filter((state) => !bestLanesOf(gulpValuesOf({ floe: floeOf(state), actorIndex: state.actorIndex })).includes(laneTakenBy({ agent, state })));
		expect(notGreedy.length).toBeGreaterThan(QUESTIONS.length / 10);
	});

	it('enters two states for a question', () => {
		expect(Object.keys(makeAgent().mainFunction.states).sort()).toEqual(['done', 'start']);
	});
});
