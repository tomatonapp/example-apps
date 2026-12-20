/**
 * The flights the UX offers (`fe/ux/offered_actions.ts`): exactly those the
 * TypeScript rules allow by the actor's info, in every question of
 * sessions proceeded from seeds, with what each flower is like.
 */
import { describe, expect, it } from 'vitest';
import { FLOWERS } from '../schema-src/board.ts';
import { type Meadow, isAllowedAction, isFlowerOpenIn } from '../schema-src/mirror.ts';
import { choicesOf, flightToFlower, offeredFlowersOf } from '../fe/ux/offered_actions.ts';
import { proceededAmongAgents, questionsOf, schemaOnDisk } from './sessions.ts';
import { viewOf } from './view_fixtures.ts';

describe('the flights offered', { timeout: 120_000 }, () => {
	it('are exactly those the rules allow, for every actor in every question of sessions of one to five actors', async () => {
		const input = JSON.parse(schemaOnDisk('agents/0.json')) as unknown;
		for (const [seed, actorCount] of [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5]] as const) {
			const session = await proceededAmongAgents({ agentInputs: Array.from({ length: actorCount }, () => input), seed });
			const questions = questionsOf(session);
			expect(questions.length).toBe(12 * actorCount);
			for (const { info, actorIndex } of questions) {
				const offered = offeredFlowersOf({ info: info as Meadow, actorIndex });
				for (const flower of FLOWERS) {
					expect(offered.includes(flower), `flower ${flower}`).toBe(isAllowedAction({ info: info as Meadow, actorIndex, action: { flower } }));
				}
				expect(offered).toContain((info as Meadow).at[actorIndex]);
			}
		}
	});

	it('are the action the tomaton takes: a flight to one flower', () => {
		expect(flightToFlower(4)).toEqual({ flower: 4 });
	});
});

describe('the choices', () => {
	const info = viewOf({ at: [0, 8], scene: 2, phase: [0, 1, 2, 3, 0, 1, 2, 3, 0], size: [1, 2, 3, 1, 2, 3, 1, 2, 3] });

	it('has one for every flower, in order, with whether it is offered, open now, its size, and whether the bee is on it', () => {
		const choices = choicesOf({ info, actorIndex: 0 });
		expect(choices.map((choice) => choice.flower)).toEqual(FLOWERS);
		expect(choices.filter((choice) => choice.isOffered).map((choice) => choice.flower)).toEqual([0, 1, 2, 3, 4, 6]);
		expect(choices.map((choice) => choice.isOpen)).toEqual(FLOWERS.map((flower) => isFlowerOpenIn({ info, flower })));
		expect(choices.map((choice) => choice.size)).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3]);
		expect(choices.filter((choice) => choice.isHere).map((choice) => choice.flower)).toEqual([0]);
	});

	it('are the other bee\u2019s own when asked for it: what is offered follows the actor', () => {
		expect(choicesOf({ info, actorIndex: 1 }).filter((choice) => choice.isOffered).map((choice) => choice.flower)).toEqual([2, 4, 5, 6, 7, 8]);
	});
});
