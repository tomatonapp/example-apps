/**
 * Penguin Floe, run through the engine: the files in schema/ are the
 * generated ones, and the floe as a session starts, where a shot's penguins
 * slide, what a fault does, the turns and the end are what the rules and
 * the mirror say.
 */
import { describe, expect, it } from 'vitest';
import { BLOCK, BLOCK_COUNT, CELLS, EMPTY, FISH_VALUES, INNER_CELLS, LANES, LANE_COUNT, PENGUINS_EACH, SECOND_ACTOR_FISH, SHOT_COUNT, laneOf } from '../schema-src/board.ts';
import { penguinFloeTomaton } from '../schema-src/tomaton.ts';
import { boardAfterInTs, isLaneOpenInTs, lineAfterInTs, openLanesInTs, scoresInTs, slidesInTs } from '../schema-src/mirror.ts';
import { schemaFiles } from '../schema-src/write.ts';
import defaultAgent from '../schema-src/agents/default.ts';
import { type ProceededSession, tomaton, mirrorViolationsOf, proceededAmongAgents, proceededWithShots, resultOf, schemaOnDisk } from './sessions.ts';

const X = EMPTY;

/** 40 sessions of the baseline against itself, proceeded once for all the tests below. */
const RANDOM_SESSIONS: ReadonlyArray<ProceededSession> = await Promise.all(Array.from({ length: 40 }, (_, index) => proceededAmongAgents({ agentInputs: [defaultAgent(), defaultAgent()], seed: index + 1 })));

describe('the files in schema/', () => {
	it.each(Object.entries(schemaFiles()))('%s is what `node example-apps/penguin-floe/schema-src/write.ts` writes', (name, text) => {
		expect(schemaOnDisk(name)).toBe(text);
	});

	it('is the tomaton as the code builds it, for exactly two actors', () => {
		expect(tomaton.definition).toEqual(penguinFloeTomaton());
		expect(tomaton.definition.actors).toEqual({ min: 2, max: 2 });
	});
});

describe('the lanes', () => {
	it('run from the edge a penguin enters at, inwards, along a column from the north and the south and along a row from the east and the west', () => {
		expect(LANES).toHaveLength(LANE_COUNT);
		expect(LANES[laneOf({ side: 0, line: 2 })]).toEqual([2, 8, 14, 20, 26, 32]);
		expect(LANES[laneOf({ side: 1, line: 0 })]).toEqual([5, 4, 3, 2, 1, 0]);
		expect(LANES[laneOf({ side: 2, line: 5 })]).toEqual([35, 29, 23, 17, 11, 5]);
		expect(LANES[laneOf({ side: 3, line: 4 })]).toEqual([24, 25, 26, 27, 28, 29]);
	});

	it('cross every cell four times: once from each side', () => {
		for (const cell of CELLS) {
			expect(LANES.filter((lane) => lane.includes(cell)), `cell ${cell}`).toHaveLength(4);
		}
	});
});

describe('a slide', () => {
	it('takes a penguin across an empty line to the far edge', () => {
		expect(slidesInTs({ line: [X, X, X, X, X, X], shooter: 0 })).toEqual([{ from: -1, to: 5, holder: 0 }]);
		expect(lineAfterInTs({ line: [X, X, X, X, X, X], shooter: 0 })).toEqual([X, X, X, X, X, 0]);
	});

	it('stops a penguin on the cell before a block, and the block never moves', () => {
		expect(lineAfterInTs({ line: [X, X, X, BLOCK, X, X], shooter: 1 })).toEqual([X, X, 1, BLOCK, X, X]);
	});

	it('bumps a penguin on, which slides until it bumps something in turn, and the one that came in stops where it bumped', () => {
		expect(slidesInTs({ line: [X, 1, X, X, X, X], shooter: 0 })).toEqual([
			{ from: -1, to: 0, holder: 0 },
			{ from: 1, to: 5, holder: 1 },
		]);
		expect(lineAfterInTs({ line: [X, X, 1, X, 0, X], shooter: 0 })).toEqual([X, 0, X, 1, X, 0]);
	});

	it('ends the chain at a penguin right against the next thing', () => {
		expect(lineAfterInTs({ line: [X, X, 1, 0, X, X], shooter: 0 })).toEqual([X, 0, 1, 0, X, X]);
		expect(lineAfterInTs({ line: [X, X, 1, BLOCK, X, X], shooter: 0 })).toEqual([X, 0, 1, BLOCK, X, X]);
		expect(lineAfterInTs({ line: [X, X, X, X, 1, 0], shooter: 0 })).toEqual([X, X, X, 0, 1, 0]);
	});

	it('is allowed only into a line whose first cell is empty', () => {
		const board = CELLS.map((cell) => (cell === 0 ? 1 : X));
		expect(isLaneOpenInTs({ board, lane: laneOf({ side: 0, line: 0 }) })).toBe(false);
		expect(isLaneOpenInTs({ board, lane: laneOf({ side: 3, line: 0 }) })).toBe(false);
		expect(isLaneOpenInTs({ board, lane: laneOf({ side: 1, line: 0 }) })).toBe(true);
		expect(openLanesInTs(board)).toHaveLength(LANE_COUNT - 2);
	});
});

describe('the floe as a session starts', () => {
	it('has four blocks on inner cells and the fish dealt on the other twelve, and nothing anywhere else', () => {
		for (const { start } of RANDOM_SESSIONS) {
			const blocks = CELLS.filter((cell) => start.board[cell] === BLOCK);
			expect(blocks).toHaveLength(BLOCK_COUNT);
			expect(blocks.every((cell) => INNER_CELLS.includes(cell))).toBe(true);
			expect(CELLS.filter((cell) => start.board[cell] !== BLOCK).every((cell) => start.board[cell] === EMPTY)).toBe(true);
			const fishCells = INNER_CELLS.filter((cell) => !blocks.includes(cell));
			expect(fishCells.map((cell) => start.fish[cell]).sort()).toEqual([...FISH_VALUES].sort());
			expect(CELLS.filter((cell) => !fishCells.includes(cell)).every((cell) => start.fish[cell] === 0)).toBe(true);
		}
	});

	it('is dealt differently from seed to seed', () => {
		expect(new Set(RANDOM_SESSIONS.map(({ start }) => JSON.stringify([start.board, start.fish]))).size).toBe(RANDOM_SESSIONS.length);
	});

	it('is actor 0 to shoot, with eight penguins each, and actor 1 a fish ahead', () => {
		const { start } = RANDOM_SESSIONS[0] as ProceededSession;
		expect(start.turn).toBe(0);
		expect(start.left).toEqual([PENGUINS_EACH, PENGUINS_EACH]);
		expect(start.score).toEqual([0, SECOND_ACTOR_FISH]);
		expect(start.lastActor).toBe(-1);
	});
});

describe('the baseline against itself', () => {
	it('takes every session to its end in sixteen shots, taking turns, with nothing the mirror refuses', () => {
		for (const session of RANDOM_SESSIONS) {
			expect(session.isOver).toBe(true);
			expect(session.shots).toHaveLength(SHOT_COUNT);
			expect(session.shots.map(({ actorIndex }) => actorIndex)).toEqual(Array.from({ length: SHOT_COUNT }, (_, shot) => shot % 2));
			expect(mirrorViolationsOf(session)).toBe(0);
		}
	});

	it('changes the floe on each shot as the mirror slides it, and says the shot', () => {
		for (const { shots } of RANDOM_SESSIONS) {
			for (const { before, actorIndex, action, after } of shots) {
				expect(after.board).toEqual(boardAfterInTs({ board: before.board, lane: laneOf(action), shooter: actorIndex }));
				expect([after.lastSide, after.lastLine, after.lastActor, after.fault]).toEqual([action.side, action.line, actorIndex, false]);
				expect(after.shots).toBe(before.shots + 1);
				expect(after.fish).toEqual(before.fish);
			}
		}
	});

	it('counts the penguins left and the scores as they stand after each shot', () => {
		for (const { shots } of RANDOM_SESSIONS) {
			for (const { actorIndex, after } of shots) {
				expect(after.left).toEqual([0, 1].map((actor) => PENGUINS_EACH - Math.floor((after.shots + 1 - actor) / 2)));
				expect(after.score).toEqual(scoresInTs(after));
				expect(after.left[actorIndex]).toBeLessThan(PENGUINS_EACH);
			}
		}
	});

	it('ends with nobody to shoot and the result the scores of the last floe', () => {
		for (const session of RANDOM_SESSIONS) {
			const last = session.shots.at(-1)?.after;
			expect(last?.turn).toBe(-1);
			expect(last?.left).toEqual([0, 0]);
			expect(resultOf(session)).toEqual(last?.score);
		}
	});

	it('gives each actor the win now and then', () => {
		const wins = [0, 1].map((actor) => RANDOM_SESSIONS.filter((session) => (resultOf(session)[actor] ?? 0) > (resultOf(session)[1 - actor] ?? 0)).length);
		expect(Math.min(...wins)).toBeGreaterThan(5);
	});
});

/** A shot down the west column from the north, then the same shot again, whose first cell actor 0's penguin now holds only if it slid that far. */
const FIRST = { side: 0, line: 0 };
/** A session of two people who send `FIRST` again and again, so that one of their shots is a fault. */
const FAULT_SESSION = await proceededWithShots({ seed: 3, shots: [FIRST, { side: 3, line: 5 }, FIRST, FIRST, FIRST, FIRST, FIRST, FIRST] });

describe('a fault', () => {
	const session = FAULT_SESSION;

	it('is a shot into a line whose first cell is taken: the penguin is lost, the floe stays, and it costs its sender a point', () => {
		const faulty = session.shots.find(({ before, action }) => !isLaneOpenInTs({ board: before.board, lane: laneOf(action) }));
		expect(faulty).toBeDefined();
		if (faulty === undefined) {
			return;
		}
		const { before, actorIndex, after } = faulty;
		expect(after.board).toEqual(before.board);
		expect(after.fault).toBe(true);
		expect(after.faults[actorIndex]).toBe((before.faults[actorIndex] ?? 0) + 1);
		expect(after.score[actorIndex]).toBe((before.score[actorIndex] ?? 0) - 1);
		expect(after.left[actorIndex]).toBe((before.left[actorIndex] ?? 0) - 1);
		expect(after.turn).toBe(1 - actorIndex);
	});
});
