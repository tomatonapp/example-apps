/**
 * Emperor, Penguin Floe's agent 3, a search of every shot and every reply:
 * he takes the shot whose worst reply leaves him best off.
 */
import { describe, expect, it } from 'vitest';
import { laneOf } from '../schema-src/board.ts';
import makeAgent from '../schema-src/agents/emperor.ts';
import { cellsWith, floeWith, readAgentOfTomaton, shotOn } from './sessions.ts';
import { QUESTIONS, floeOf, laneTakenBy } from './agent_strategies.ts';
import { bestLanesOf, emperorValuesOf, gulpValuesOf } from './agent_values.ts';

const agent = readAgentOfTomaton(makeAgent());

describe('Emperor', () => {
	it('takes, on every question of six sessions, a lane whose worst reply leaves him best off', () => {
		for (const state of QUESTIONS) {
			expect(bestLanesOf(emperorValuesOf({ floe: floeOf(state), actorIndex: state.actorIndex }))).toContain(laneTakenBy({ agent, state }));
		}
	});

	it('passes over the shot that gains most now for one a reply spoils less, now and then', () => {
		const notGreedy = QUESTIONS.filter((state) => !bestLanesOf(gulpValuesOf({ floe: floeOf(state), actorIndex: state.actorIndex })).includes(laneTakenBy({ agent, state })));
		expect(notGreedy.length).toBeGreaterThan(QUESTIONS.length / 10);
	});

	it('is greedy on the last shot of the session, which has no reply', () => {
		const floe = floeWith({ shots: 15, turn: 1, fish: cellsWith({ values: { 14: 3 }, otherwise: 0 }), board: cellsWith({ values: { 20: 2 }, otherwise: -1 }) });
		expect(laneOf(shotOn({ agent, floe, actorIndex: 1 }))).toBe(laneOf({ side: 0, line: 2 }));
	});

	it('enters two states for a question', () => {
		expect(Object.keys(makeAgent().mainFunction.states).sort()).toEqual(['done', 'start']);
	});
});
