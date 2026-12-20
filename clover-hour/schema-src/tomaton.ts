/**
 * Clover Hour: a meadow of nine flowers and one bee for each actor, written
 * in the tomaton format.
 *
 * In each of 12 scenes every actor sends one action at once: the flower
 * their bee flies to, at most two steps from where it is (a flight too far
 * leaves the bee where it is). Every flower opens and closes on a schedule
 * all can see: it is open in two scenes of every four. An open flower gives
 * nectar by its size (3, 5 or 7), split among the bees that arrived there;
 * what does not split evenly goes one drop each to bees drawn at random. A
 * flower a bee visited, open or not, is pollinated, and blooms one size
 * bigger (to 3 at most) once the next scene is over. After 12 scenes each
 * actor's result is the nectar their bee carried home.
 *
 * The init function deals the flowers' phases and sizes and the bees'
 * flowers. The main function waits in `start` for the actors who have not
 * sent yet, keeps what each sent apart from the others, and once all have
 * sent it flies the bees (`fly`, a view of its own) and shares the nectar
 * (`share`).
 */
import { FLOWERS, FLOWER_COUNT, LARGEST_SIZE, MOST_ACTORS, FEWEST_ACTORS, MOST_CARRIED, MOST_GAIN, NECTAR_OF_SIZE, NEAR, OPEN_SCENES, PERIOD, PHASES, SCENE_COUNT, SIZES } from './board.ts';
import { ACTION_TYPE, ACTION_TYPE_NAME, ACTION_TYPE_REF, FLOWER_TYPE, INITIAL_ACTION, list, struct, whole } from './helpers.ts';

/** CEL: every flower, by its number. */
export const EVERY_FLOWER = `[${FLOWERS.join(', ')}]`;

/** CEL: whether a flower with `phase` is open in scene `scene`. */
export const openIn = ({ phase, scene }: { readonly phase: string; readonly scene: string }): string => `((${scene} + ${phase}) % ${PERIOD} < ${OPEN_SCENES})`;

/** CEL: the nectar an open flower of size `size` gives. */
export const nectarOf = (size: string): string => `[${NECTAR_OF_SIZE.join(', ')}][${size} - 1]`;

/** One write of an action or a transient state: a place in the context, and the CEL that gives what goes there. */
interface Write {
	readonly path: string;
	readonly value: string;
}

const PER_ACTOR = (type: unknown) => list({ of: type, upTo: MOST_ACTORS });
const PER_FLOWER = (type: unknown) => list({ of: type, upTo: FLOWER_COUNT });

const SCENES_TYPE = whole({ from: 0, to: SCENE_COUNT });
const PHASE_TYPE = whole({ from: 0, to: PERIOD - 1 });
const SIZE_TYPE = whole({ from: 1, to: LARGEST_SIZE });
const FLAG_TYPE = whole({ from: 0, to: 1 });

/**
 * CEL: the nectar bee `bee` gets this scene, once the bees have flown: its
 * flower's nectar, if the flower is open, split evenly among the bees
 * there; the drops left over go one each to the bees with the lowest `rank`
 * of those there, the ranks being drawn afresh each scene.
 */
export const gainOfBee = (bee: string): string => {
	const nectar = `(${openIn({ phase: 'context.phase[context.at[' + bee + ']]', scene: 'context.scene' })} ? ${nectarOf('context.size[context.at[' + bee + ']]')} : 0)`;
	const visitors = `size(actors.filter(q, context.at[q] == context.at[${bee}]))`;
	const luckier = `size(actors.filter(q, context.at[q] == context.at[${bee}] && context.rank[q] < context.rank[${bee}]))`;
	return `cel.bind(nectar, ${nectar}, cel.bind(visitors, ${visitors}, nectar / visitors + (${luckier} < nectar % visitors ? 1 : 0)))`;
};

/** What the init function writes: the schedule and the sizes dealt to the flowers, and where each bee starts, on a flower of its own. */
const DEALING: ReadonlyArray<Write> = [
	{ path: 'context.phase', value: `shuffle([${PHASES.join(', ')}])` },
	{ path: 'context.size', value: `shuffle([${SIZES.join(', ')}])` },
	{ path: 'context.order', value: `shuffle(${EVERY_FLOWER})` },
	{ path: 'context.at', value: 'actors.map(p, context.order[p])' },
	{ path: 'context.tried', value: 'context.at' },
	{ path: 'context.chosen', value: 'actors.map(p, -1)' },
	{ path: 'context.tooFar', value: 'actors.map(p, 0)' },
	{ path: 'context.gain', value: 'actors.map(p, 0)' },
	{ path: 'context.carried', value: 'actors.map(p, 0)' },
	{ path: 'context.rank', value: 'actors' },
];

/** What an action writes: where the sender's bee is headed, kept to itself until every actor has sent. */
const SEND_WRITES: ReadonlyArray<Write> = [{ path: 'context.chosen[actorIndex]', value: 'action.flower' }];

/** What `fly` writes, in order: the flights, judged by the reach table, then where each bee is; the nectar of the last scene is cleared, and what was sent forgotten. */
const FLY_WRITES: ReadonlyArray<Write> = [
	{ path: 'context.tried', value: 'context.chosen' },
	{ path: 'context.tooFar', value: 'actors.map(p, context.near[context.at[p]][context.chosen[p]] == 1 ? 0 : 1)' },
	{ path: 'context.at', value: 'actors.map(p, context.tooFar[p] == 0 ? context.chosen[p] : context.at[p])' },
	{ path: 'context.gain', value: 'actors.map(p, 0)' },
	{ path: 'context.chosen', value: 'actors.map(p, -1)' },
];

/** What `share` writes, in order: the ranks that settle the drops left over, the nectar each bee gets, the nectar they carry, the flowers pollinated a scene ago growing one size, the flowers just visited being pollinated, and the scene counted. */
const SHARE_WRITES: ReadonlyArray<Write> = [
	{ path: 'context.rank', value: 'shuffle(actors)' },
	{ path: 'context.gain', value: `actors.map(p, ${gainOfBee('p')})` },
	{ path: 'context.carried', value: 'actors.map(p, context.carried[p] + context.gain[p])' },
	{ path: 'context.size', value: `${EVERY_FLOWER}.map(f, context.size[f] + (context.ripening[f] == 1 && context.size[f] < ${LARGEST_SIZE} ? 1 : 0))` },
	{ path: 'context.ripening', value: `${EVERY_FLOWER}.map(f, context.size[f] < ${LARGEST_SIZE} && actors.exists(p, context.at[p] == f) ? 1 : 0)` },
	{ path: 'context.scene', value: 'context.scene + 1' },
];

/** What the info holds, and the view too: the meadow, where each bee is and what it carries. Nothing of what an actor sent for the scene is in either, until the flights are made. */
const MEADOW_TYPES = {
	scene: SCENES_TYPE,
	phase: PER_FLOWER(PHASE_TYPE),
	size: PER_FLOWER(SIZE_TYPE),
	ripening: PER_FLOWER(FLAG_TYPE),
	at: PER_ACTOR(FLOWER_TYPE),
	tried: PER_ACTOR(FLOWER_TYPE),
	tooFar: PER_ACTOR(FLAG_TYPE),
	gain: PER_ACTOR(whole({ from: 0, to: MOST_GAIN })),
	carried: PER_ACTOR(whole({ from: 0, to: MOST_CARRIED })),
};

const MEADOW = {
	scene: 'context.scene',
	phase: 'context.phase',
	size: 'context.size',
	ripening: 'context.ripening',
	at: 'context.at',
	tried: 'context.tried',
	tooFar: 'context.tooFar',
	gain: 'context.gain',
	carried: 'context.carried',
};

/** The tomaton, as the JSON of the format. */
export const cloverHourTomaton = () => ({
	schemaVersion: 1,
	actors: { min: FEWEST_ACTORS, max: MOST_ACTORS },
	$defs: { [ACTION_TYPE_NAME]: ACTION_TYPE },
	actionSchema: ACTION_TYPE_REF,
	initialAction: INITIAL_ACTION,
	initFunction: {
		states: {
			start: { type: 'transient', assigns: DEALING, next: [{ target: 'dealt' }] },
			dealt: { type: 'final' },
		},
	},
	mainFunction: {
		contextSchema: struct({
			...MEADOW_TYPES,
			chosen: PER_ACTOR(whole({ from: -1, to: FLOWER_COUNT - 1 })),
			rank: PER_ACTOR(whole({ from: 0, to: MOST_ACTORS - 1 })),
			order: PER_FLOWER(FLOWER_TYPE),
			near: list({ of: list({ of: FLAG_TYPE, upTo: FLOWER_COUNT }), upTo: FLOWER_COUNT }),
		}),
		initialContext: {
			scene: 0,
			phase: PHASES,
			size: SIZES,
			ripening: FLOWERS.map(() => 0),
			at: [0],
			tried: [0],
			tooFar: [0],
			gain: [0],
			carried: [0],
			chosen: [-1],
			rank: [0],
			order: FLOWERS,
			near: NEAR,
		},
		states: {
			start: {
				type: 'wait',
				activeActors: 'actors.filter(p, context.chosen[p] < 0)',
				assigns: SEND_WRITES,
				next: [{ guard: 'context.chosen.all(c, c >= 0)', target: 'fly' }, { target: 'start' }],
			},
			fly: { type: 'transient', assigns: FLY_WRITES, next: [{ target: 'share' }], showView: 'true' },
			share: {
				type: 'transient',
				assigns: SHARE_WRITES,
				next: [{ guard: `context.scene >= ${SCENE_COUNT}`, target: 'over' }, { target: 'start' }],
			},
			over: { type: 'final' },
		},
		viewSchema: struct(MEADOW_TYPES),
		view: MEADOW,
		infoSchema: struct(MEADOW_TYPES),
		info: MEADOW,
		result: 'context.carried',
	},
});
