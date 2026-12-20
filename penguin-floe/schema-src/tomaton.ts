/**
 * Penguin Floe: two colonies of penguins slide onto an ice floe after fish,
 * written in the tomaton format.
 *
 * The floe is 6 × 6 cells. Four ice blocks stand on four of its 16 inner
 * cells, and the other 12 inner cells have fishing holes with 1, 2 or 3
 * fish, all dealt at random. The actors take turns, actor 0 first, each
 * sliding one penguin in from any side along any line whose first cell is
 * empty; it slides until it bumps something, and a penguin it bumps slides
 * on (`rules.ts`). A shot into a line whose first cell is taken is a fault:
 * the penguin is lost, and it costs a point. After 16 shots, eight each,
 * each actor scores the fish under their penguins; actor 1 starts with a
 * fish, since actor 0 shoots first.
 *
 * The init function deals the blocks and the fish. The main function waits
 * in `start` for the actor whose turn it is, and judges the shot there.
 */
import { BLOCK, BLOCK_COUNT, CELLS, CELL_COUNT, EDGE, EMPTY, FISH_VALUES, HIGHEST_SCORE, INNER_CELLS, LANES, LOWEST_SCORE, MOST_FISH, PENGUINS_EACH, ACTOR_COUNT, SHOT_COUNT } from './board.ts';
import { BOOLEAN, CELL_TYPE, ACTION_TYPE, ACTION_TYPE_NAME, ACTION_TYPE_REF, INITIAL_ACTION, list, struct, whole } from './helpers.ts';
import { type Reading, boardAfter, isAllowedLane, laneOfShot, scoreOf } from './rules.ts';

/** One write of an action or a transient state: a place in the context, and the CEL that gives what goes there. */
interface Write {
	readonly path: string;
	readonly value: string;
}

/** Where the tomaton reads the floe: its own context. */
const CONTEXT_READING: Reading = { board: 'context.board', fish: 'context.fish', lanes: 'context.lanes', cells: 'context.cells' };

const ACTORS = `[${Array.from({ length: ACTOR_COUNT }, (_, actor) => actor).join(', ')}]`;
const BLOCK_INDICES = `[${Array.from({ length: BLOCK_COUNT }, (_, index) => index).join(', ')}]`;
const FISH_INDICES = `[${FISH_VALUES.map((_, index) => BLOCK_COUNT + index).join(', ')}]`;

const SHOTS_TYPE = whole({ from: 0, to: SHOT_COUNT });
const PER_ACTOR_SHOTS = list({ of: whole({ from: 0, to: PENGUINS_EACH }), upTo: ACTOR_COUNT });
const BOARD_TYPE = list({ of: whole({ from: EMPTY, to: BLOCK }), upTo: CELL_COUNT });
const FISH_TYPE = list({ of: whole({ from: 0, to: MOST_FISH }), upTo: CELL_COUNT });

/** CEL: the lane of the shot sent. */
const SHOT_LANE = laneOfShot({ side: 'action.side', line: 'action.line' });

/**
 * What a shot writes, in order: whether the rules allow it, the floe after
 * the penguin slid in when they do, the sender's faults when they do not,
 * the shots taken, and the shot, which the view shows.
 */
const SHOT_WRITES: ReadonlyArray<Write> = [
	{ path: 'context.allowed', value: isAllowedLane({ reading: CONTEXT_READING, lane: SHOT_LANE }) },
	{ path: 'context.board', value: `context.allowed ? ${boardAfter({ reading: CONTEXT_READING, lane: SHOT_LANE, shooter: 'actorIndex', tag: 's' })} : context.board` },
	{ path: 'context.faults[actorIndex]', value: 'context.faults[actorIndex] + (context.allowed ? 0 : 1)' },
	{ path: 'context.shots', value: 'context.shots + 1' },
	{ path: 'context.lastSide', value: 'action.side' },
	{ path: 'context.lastLine', value: 'action.line' },
	{ path: 'context.lastActor', value: 'actorIndex' },
];

/** CEL: each actor's score. */
const SCORES = `${ACTORS}.map(p, ${scoreOf({ reading: CONTEXT_READING, actor: 'p', faults: 'context.faults' })})`;

/** What the info holds: the floe, the fish, the shots, whose turn it is, the penguins left, the scores and faults, and the last shot. */
const FLOE_TYPES = {
	board: BOARD_TYPE,
	fish: FISH_TYPE,
	shots: SHOTS_TYPE,
	turn: whole({ from: -1, to: ACTOR_COUNT - 1 }),
	left: PER_ACTOR_SHOTS,
	score: list({ of: whole({ from: LOWEST_SCORE, to: HIGHEST_SCORE }), upTo: ACTOR_COUNT }),
	faults: PER_ACTOR_SHOTS,
	lastSide: whole({ from: -1, to: 3 }),
	lastLine: whole({ from: -1, to: EDGE - 1 }),
	lastActor: whole({ from: -1, to: ACTOR_COUNT - 1 }),
	fault: BOOLEAN,
};

/** The info an actor picks its shot from, which is the view too: nothing is hidden. */
const FLOE = {
	board: 'context.board',
	fish: 'context.fish',
	shots: 'context.shots',
	turn: `context.shots >= ${SHOT_COUNT} ? -1 : context.shots % ${ACTOR_COUNT}`,
	left: `${ACTORS}.map(p, ${PENGUINS_EACH} - (context.shots + 1 - p) / ${ACTOR_COUNT})`,
	score: SCORES,
	faults: 'context.faults',
	lastSide: 'context.lastSide',
	lastLine: 'context.lastLine',
	lastActor: 'context.lastActor',
	fault: '!context.allowed',
};

/** The tomaton, as the JSON of the format. */
export const penguinFloeTomaton = () => ({
	schemaVersion: 1,
	actors: { min: ACTOR_COUNT, max: ACTOR_COUNT },
	$defs: { [ACTION_TYPE_NAME]: ACTION_TYPE },
	actionSchema: ACTION_TYPE_REF,
	initialAction: INITIAL_ACTION,
	initFunction: {
		states: {
			start: {
				type: 'transient',
				assigns: [
					{ path: 'context.order', value: `shuffle(context.inner)` },
					{ path: 'context.values', value: 'shuffle(context.values)' },
					{ path: 'context.board', value: `context.cells.map(c, ${BLOCK_INDICES}.exists(i, context.order[i] == c) ? ${BLOCK} : ${EMPTY})` },
					{ path: 'context.fish', value: `context.cells.map(c, cel.bind(k, ${FISH_INDICES}.filter(i, context.order[i] == c), size(k) > 0 ? context.values[k[0] - ${BLOCK_COUNT}] : 0))` },
				],
				next: [{ target: 'dealt' }],
			},
			dealt: { type: 'final' },
		},
	},
	mainFunction: {
		contextSchema: struct({
			board: BOARD_TYPE,
			fish: FISH_TYPE,
			shots: SHOTS_TYPE,
			faults: PER_ACTOR_SHOTS,
			allowed: BOOLEAN,
			lastSide: whole({ from: -1, to: 3 }),
			lastLine: whole({ from: -1, to: EDGE - 1 }),
			lastActor: whole({ from: -1, to: ACTOR_COUNT - 1 }),
			order: list({ of: CELL_TYPE, upTo: INNER_CELLS.length }),
			values: list({ of: whole({ from: 1, to: MOST_FISH }), upTo: FISH_VALUES.length }),
			inner: list({ of: CELL_TYPE, upTo: INNER_CELLS.length }),
			cells: list({ of: CELL_TYPE, upTo: CELL_COUNT }),
			lanes: list({ of: list({ of: CELL_TYPE, upTo: EDGE }), upTo: LANES.length }),
		}),
		initialContext: {
			board: CELLS.map(() => EMPTY),
			fish: CELLS.map(() => 0),
			shots: 0,
			faults: [0, 0],
			allowed: true,
			lastSide: -1,
			lastLine: -1,
			lastActor: -1,
			order: INNER_CELLS,
			values: FISH_VALUES,
			inner: INNER_CELLS,
			cells: CELLS,
			lanes: LANES,
		},
		states: {
			start: {
				type: 'wait',
				activeActors: `[context.shots % ${ACTOR_COUNT}]`,
				assigns: SHOT_WRITES,
				next: [{ guard: `context.shots >= ${SHOT_COUNT}`, target: 'over' }, { target: 'start' }],
			},
			over: { type: 'final' },
		},
		viewSchema: struct(FLOE_TYPES),
		view: FLOE,
		infoSchema: struct(FLOE_TYPES),
		info: FLOE,
		result: `actors.map(p, ${scoreOf({ reading: CONTEXT_READING, actor: 'p', faults: 'context.faults' })})`,
	},
});
