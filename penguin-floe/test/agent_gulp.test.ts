/**
 * Gulp, Penguin Floe's agent 1, greedy: he takes the shot that raises his
 * fish less his rival's the most, now.
 */
import { describe, expect, it } from 'vitest';
import { laneOf } from '../schema-src/board.ts';
import makeAgent from '../schema-src/agents/gulp.ts';
import { cellsWith, floeWith, readAgentOfTomaton, shotOn } from './sessions.ts';
import { QUESTIONS, floeOf, laneTakenBy } from './agent_strategies.ts';
import { bestLanesOf, gulpValuesOf } from './agent_values.ts';

const agent = readAgentOfTomaton(makeAgent());

describe('Gulp', () => {
	it('slides a penguin onto the most fish a shot can reach', () => {
		const floe = floeWith({ fish: cellsWith({ values: { 14: 3, 21: 1 }, otherwise: 0 }), board: cellsWith({ values: { 20: 2 }, otherwise: -1 }) });
		expect(shotOn({ agent, floe, actorIndex: 0 })).toEqual({ side: 0, line: 2 });
		expect(laneOf(shotOn({ agent, floe, actorIndex: 1 }))).toBe(laneOf({ side: 0, line: 2 }));
	});

	it('takes, on every question of six sessions, a lane of the highest gain now', () => {
		for (const state of QUESTIONS) {
			expect(bestLanesOf(gulpValuesOf({ floe: floeOf(state), actorIndex: state.actorIndex }))).toContain(laneTakenBy({ agent, state }));
		}
	});

	it('enters two states for a question', () => {
		expect(Object.keys(makeAgent().mainFunction.states).sort()).toEqual(['done', 'start']);
	});
});
