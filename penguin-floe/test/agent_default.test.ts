/**
 * The default agent, Penguin Floe's agent 0, Waddle: whenever he is asked he
 * takes a shot the rules allow, chosen at random, and he never fails.
 */
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { type ActorState, chooseAgentAction } from '@tomatonapp/tomaton';
import { laneOf } from '../schema-src/board.ts';
import type { ShotAction } from '../schema-src/helpers.ts';
import { isAllowedAction, openLanesInTs } from '../schema-src/mirror.ts';
import { DONE_STATE } from '../schema-src/agent.ts';
import makeAgent from '../schema-src/agents/default.ts';
import { agentNumberOf } from '../schema-src/agents/index.ts';
import { RANDOM_STATE, baseline, cellsWith, floeWith } from './sessions.ts';
import { QUESTIONS } from './agent_strategies.ts';

/** How many times one question is asked to count the shots drawn. */
const DRAWS = 3_000;
/** How far the count of one lane may be from an equal share of the draws, as a part of that share. */
const MOST_DEVIATION = 0.25;
/** How long the draws may take, in milliseconds: they are slow when every app's tests run at once. */
const DRAWS_TIMEOUT = 30_000;

/** The shots the default agent sends for `questions`, asked one after another, each with the context and the random state the one before left. */
const shotsSentFor = (questions: ReadonlyArray<ActorState>): ReadonlyArray<ShotAction> => {
	let context: unknown = baseline.definition.mainFunction.initialContext;
	let random: readonly [number, number, number, number] = RANDOM_STATE;
	return questions.map((state) => {
		const made = Effect.runSync(chooseAgentAction({ agent: baseline, state, context, random }));
		context = made.context;
		random = made.random;
		return made.action as ShotAction;
	});
};

/** A floe with a few penguins and blocks on it, where some lanes are closed. */
const CROWDED = floeWith({ board: cellsWith({ values: { 0: 0, 3: 1, 17: 0, 14: 2, 33: 1 }, otherwise: -1 }), shots: 3, turn: 1 });

describe('the default agent', () => {
	it('is agent 0, valid for the tomaton, and sends its shot from the state every agent of the session ends in', () => {
		expect(agentNumberOf('default')).toBe(0);
		expect(baseline.definition.mainFunction.states.done).toEqual(DONE_STATE);
	});

	it('sends only shots the rules allow, on every question of six sessions, and never fails', () => {
		const shots = shotsSentFor(QUESTIONS);
		expect(QUESTIONS.length).toBe(6 * 16);
		expect(QUESTIONS.filter((state, index) => !isAllowedAction({ info: state.info as never, actorIndex: state.actorIndex, action: shots[index] as ShotAction }))).toEqual([]);
	});

	it('draws each open lane about equally often', () => {
		const question: ActorState = { actorIndex: 1, actorCount: 2, info: CROWDED, isActive: true };
		const counts = new Map<number, number>();
		for (const shot of shotsSentFor(Array.from({ length: DRAWS }, () => question))) {
			counts.set(laneOf(shot), (counts.get(laneOf(shot)) ?? 0) + 1);
		}
		const open = openLanesInTs(CROWDED.board);
		expect(open.length).toBeLessThan(24);
		expect([...counts.keys()].sort((one, other) => one - other)).toEqual([...open]);
		for (const lane of open) {
			expect(Math.abs((counts.get(lane) ?? 0) - DRAWS / open.length), `lane ${lane}`).toBeLessThanOrEqual((DRAWS / open.length) * MOST_DEVIATION);
		}
	}, DRAWS_TIMEOUT);

	it('enters two states for a question, start and the state it sends from', () => {
		const { states } = makeAgent().mainFunction;
		expect(Object.keys(states).sort()).toEqual(['done', 'start']);
		expect(states.start.next).toEqual([{ target: 'done' }]);
	});
});
