/**
 * The tomaton of Clover Hour, run: its JSON files are what the sources write;
 * every session proceeded from seeds ends after the twelve scenes with a
 * result for each actor; and what each scene did to the meadow is what the
 * TypeScript rules (`schema-src/mirror.ts`) say it does, for agents and for
 * people sending any flower, one too far included. Nothing an actor sent for
 * the scene is in a view or an info before the bees fly.
 */
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AGENTS } from '../schema-src/agents/index.ts';
import { FLOWERS, FLOWER_COUNT, MOST_ACTORS, MOST_CARRIED, MOST_GAIN, PHASES, SCENE_COUNT, SIZES } from '../schema-src/board.ts';
import { evenShareOf, isAllowedAction, nectarOfFlowerIn, sceneOutcomeOf } from '../schema-src/mirror.ts';
import { schemaFiles } from '../schema-src/write.ts';
import { type ProceededSession, flightsTooFarOf, proceededAmongAgents, proceededWithFlights, schemaOnDisk, tomaton } from './sessions.ts';

/** The JSON of each agent by its number, as its file holds it. */
const agentInputs = AGENTS.map((_, number) => JSON.parse(schemaOnDisk(`agents/${number}.json`)) as unknown);

/** A small deterministic generator of whole numbers from 0 to below `bound`, for the flights of people in a test. */
const generatorOf = (seed: number) => {
	let state = seed >>> 0;
	return (bound: number): number => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * bound);
	};
};

/** What holds of every scene of every session, however its actors were chosen: the scene is what the mirror says, the nectar is shared as the rules say, and the totals add up. */
const expectEveryScene = (session: ProceededSession): void => {
	const label = `seed ${session.seed}, ${session.actorCount} actors`;
	expect(session.isOver, label).toBe(true);
	expect(session.scenes, label).toHaveLength(SCENE_COUNT);
	let carried = session.start.carried;
	for (const [number, { before, sent, flown, after }] of session.scenes.entries()) {
		const at = `${label}, scene ${number}`;
		const outcome = sceneOutcomeOf({ before, sent });
		expect(before.scene, at).toBe(number);
		expect(after.scene, at).toBe(number + 1);
		// The view of the flights is not recorded when it is the one before: a bee that stays, with nothing else changed.
		const flightsView = { ...before, at: outcome.at, tooFar: outcome.tooFar, tried: sent, gain: before.gain.map(() => 0) };
		expect(flown ?? before, at).toEqual(flightsView);
		expect(after.at, at).toEqual(outcome.at);
		expect(after.tooFar, at).toEqual(outcome.tooFar);
		expect(after.tried, at).toEqual(sent);
		expect(after.size, at).toEqual(outcome.size);
		expect(after.ripening, at).toEqual(outcome.ripening);
		expect(after.phase, at).toEqual(before.phase);
		for (const flower of FLOWERS) {
			const there = after.at.flatMap((where, actorIndex) => (where === flower ? [actorIndex] : []));
			const gains = there.map((actorIndex) => after.gain[actorIndex] ?? 0);
			const nectar = outcome.nectar[flower] ?? 0;
			expect(nectar, `${at}, flower ${flower}`).toBe(nectarOfFlowerIn({ info: before, flower }) * (there.length > 0 ? 1 : 0));
			expect(
				gains.reduce((total, gain) => total + gain, 0),
				`${at}, flower ${flower}: the nectar is given out whole`,
			).toBe(nectar);
			if (there.length > 0) {
				const { least, most } = evenShareOf({ nectar, visitors: there.length });
				for (const gain of gains) {
					expect(gain, `${at}, flower ${flower}`).toBeGreaterThanOrEqual(least);
					expect(gain, `${at}, flower ${flower}`).toBeLessThanOrEqual(most);
					expect(gain, at).toBeLessThanOrEqual(MOST_GAIN);
				}
			}
		}
		carried = carried.map((nectar, actorIndex) => nectar + (after.gain[actorIndex] ?? 0));
		expect(after.carried, at).toEqual(carried);
	}
	expect(session.result, label).toEqual(carried);
	expect(session.result, label).toHaveLength(session.actorCount);
	for (const nectar of session.result) {
		expect(Number.isInteger(nectar), label).toBe(true);
		expect(nectar, label).toBeGreaterThanOrEqual(0);
		expect(nectar, label).toBeLessThanOrEqual(MOST_CARRIED);
	}
};

describe("the tomaton's files", () => {
	it('are what the sources write: run node example-apps/clover-hour/schema-src/write.ts when this fails', () => {
		const files = schemaFiles();
		expect(Object.keys(files).sort()).toEqual(['agents/0.json', 'agents/1.json', 'agents/2.json', 'agents/3.json', 'tomaton.json']);
		for (const [name, text] of Object.entries(files)) {
			expect(schemaOnDisk(name), name).toBe(text);
		}
		expect(readdirSync(new URL('../schema/agents/', import.meta.url)).sort()).toEqual(['0.json', '1.json', '2.json', '3.json']);
	});

	it('is for one to five actors', () => {
		expect(tomaton.definition.actors).toEqual({ min: 1, max: MOST_ACTORS });
	});
});

describe('a session among agents', { timeout: 120_000 }, () => {
	it.each([1, 2, 3, 4, 5])('of %i actors ends after the scenes with a result for each, and every scene is what the rules say', async (actorCount) => {
		for (const seed of [11, 12, 13, 14]) {
			const roster = Array.from({ length: actorCount }, (_, actorIndex) => agentInputs[(seed + actorIndex) % (AGENTS.length - 1)]);
			expectEveryScene(await proceededAmongAgents({ agentInputs: roster, seed }));
		}
	});

	it('is the same session when proceeded again from the same seed, and another from another seed', async () => {
		const roster = [agentInputs[0], agentInputs[1], agentInputs[2]];
		const first = await proceededAmongAgents({ agentInputs: roster, seed: 5 });
		const again = await proceededAmongAgents({ agentInputs: roster, seed: 5 });
		const other = await proceededAmongAgents({ agentInputs: roster, seed: 6 });
		expect(again.record).toEqual(first.record);
		expect(other.record).not.toEqual(first.record);
	});

	it('deals each flower a phase and a size of its own, the phases and the sizes of the rules, and each bee a flower of its own', async () => {
		for (const seed of [1, 2, 3, 4, 5, 6]) {
			const { start } = await proceededAmongAgents({ agentInputs: [agentInputs[0], agentInputs[0], agentInputs[0], agentInputs[0], agentInputs[0]], seed });
			expect([...start.phase].sort()).toEqual([...PHASES].sort());
			expect([...start.size].sort()).toEqual([...SIZES].sort());
			expect(new Set(start.at).size).toBe(5);
			expect(start.scene).toBe(0);
			expect(start.carried).toEqual([0, 0, 0, 0, 0]);
			expect(start.at.every((flower) => flower >= 0 && flower < FLOWER_COUNT)).toBe(true);
		}
	});

	it('sends no flight the rules do not allow, whichever agent flies', async () => {
		for (const actorCount of [2, 5]) {
			const roster = Array.from({ length: actorCount }, (_, actorIndex) => agentInputs[actorIndex % AGENTS.length]);
			const session = await proceededAmongAgents({ agentInputs: roster, seed: 21 });
			expect(flightsTooFarOf(session)).toBe(0);
			for (const { before, sent } of session.scenes) {
				for (const [actorIndex, flower] of sent.entries()) {
					expect(isAllowedAction({ info: before, actorIndex, action: { flower } })).toBe(true);
				}
			}
		}
	});
});

describe('a session among people', { timeout: 120_000 }, () => {
	it.each([1, 2, 3, 4, 5])('of %i actors sending any flower, one too far included, ends after the scenes, and every scene is what the rules say', async (actorCount) => {
		const next = generatorOf(actorCount * 101);
		for (const seed of [31, 32, 33]) {
			const flights = Array.from({ length: SCENE_COUNT }, () => Array.from({ length: actorCount }, () => next(FLOWER_COUNT)));
			const session = await proceededWithFlights({ actorCount, seed, flights });
			expectEveryScene(session);
		}
	});

	it('leaves a bee that was sent too far where it is, flags it, and still shares the nectar of where it is', async () => {
		// Two opposite corners are four steps apart: a bee sent to one and then to the other is too far in one of its first two scenes at least.
		const session = await proceededWithFlights({ actorCount: 2, seed: 7, flights: Array.from({ length: SCENE_COUNT }, (_, scene) => (scene % 2 === 0 ? [8, 0] : [0, 8])) });
		expectEveryScene(session);
		expect(flightsTooFarOf(session)).toBeGreaterThan(0);
		for (const { before, after } of session.scenes) {
			for (const [actorIndex, far] of after.tooFar.entries()) {
				if (far === 1) {
					expect(after.at[actorIndex]).toBe(before.at[actorIndex]);
				}
			}
		}
	});

	it('takes a session of one actor alone to its end', async () => {
		const session = await proceededWithFlights({ actorCount: 1, seed: 3, flights: Array.from({ length: SCENE_COUNT }, () => [4]) });
		expectEveryScene(session);
		expect(session.result).toHaveLength(1);
	});

	it('does not go on after its end: more flights than scenes change nothing', async () => {
		const exact = await proceededWithFlights({ actorCount: 2, seed: 9, flights: Array.from({ length: SCENE_COUNT }, () => [4, 4]) });
		const more = await proceededWithFlights({ actorCount: 2, seed: 9, flights: Array.from({ length: SCENE_COUNT + 3 }, () => [4, 4]) });
		expect(more.record).toEqual(exact.record);
	});
});

describe('what a view and an info hold', { timeout: 120_000 }, () => {
	const MEADOW_KEYS = ['at', 'carried', 'gain', 'phase', 'ripening', 'scene', 'size', 'tooFar', 'tried'];

	it('is the meadow and what the bees did: nothing of what an actor has sent for the scene that is not yet flown', async () => {
		const session = await proceededAmongAgents({ agentInputs: [agentInputs[1], agentInputs[2], agentInputs[0]], seed: 41 });
		const views = session.record.flatMap((line) => {
			if (line.type === 'start') {
				return [...line.views.flat(), ...line.audienceViews];
			}
			return line.type === 'scene' ? line.actions.flatMap((applied) => [...applied.views.flat(), ...applied.audienceViews]) : [];
		});
		expect(views.length).toBeGreaterThan(SCENE_COUNT);
		for (const view of views) {
			expect(Object.keys(view as object).sort()).toEqual(MEADOW_KEYS);
		}
	});

	it('is the same to the audience as to an actor: no one has anything that is secret', async () => {
		const session = await proceededAmongAgents({ agentInputs: [agentInputs[1], agentInputs[2]], seed: 42 });
		for (const line of session.record) {
			if (line.type === 'scene') {
				for (const applied of line.actions) {
					for (const viewsOfActor of applied.views) {
						expect(viewsOfActor.at(-1)).toEqual(applied.audienceViews.at(-1));
					}
				}
			}
		}
	});
});
