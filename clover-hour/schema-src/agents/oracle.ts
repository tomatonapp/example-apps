/**
 * Oracle (agent 3), a search of the three scenes ahead: for each flower
 * within reach it looks at every flight it could make after it, and every
 * flight after that, and takes the flower whose best three scenes are worth
 * the most. It reckons the other bees as bees that fly to the flower that
 * gives the most nectar within their reach (as the greedy agent does),
 * where it expects them in each scene, and so how many bees it shares each
 * flower with, which it divides the nectar by. It counts what going to a
 * flower takes from the bees expected there, since a bee is ahead by
 * what it gets and what others do not, and the growth of a flower it
 * pollinates itself and of one the info says is on its way.
 *
 * Values are in thousandths of a nectar, whole numbers. `after1`, `after2`
 * and `after3` hold, for each actor, the thousandths of a chance that its
 * bee is on each flower after this scene, the next and the one after;
 * `flights0`, `flights1` and `flights2` the thousandths of a chance a bee
 * on each flower flies to each in this scene, the next and the one after.
 */
import { FLOWER_COUNT, LARGEST_SIZE } from '../board.ts';
import { list } from '../helpers.ts';
import { EVERY_FLOWER, nectarOf } from '../tomaton.ts';
import { CHOOSE_ASSIGNS, CHOOSE_FIELDS, NUMBER_PER_FLOWER, OPTIONS_ASSIGN, OPTIONS_FIELD, agentOf, highestOf, isOpenLater, nectarLater, numbers, sizeLater } from '../agent.ts';

/**
 * CEL: for a bee on each flower, the thousandths of a chance it flies to each
 * flower, if it takes the most nectar `nectar` (a list with a number for each
 * flower) gives within its reach, any of those that tie equally likely.
 */
const greedyFlightsOn = (nectar: string): string => {
	const reach = (from: string) => `${EVERY_FLOWER}.filter(h, context.near[${from}][h] == 1)`;
	return `${EVERY_FLOWER}.map(f, cel.bind(best, ${highestOf(`${reach('f')}.map(h, ${nectar}[h])`)}, cel.bind(ties, size(${reach('f')}.filter(h, ${nectar}[h] == best)), cel.bind(spread, size(${reach('f')}), ${EVERY_FLOWER}.map(g, context.near[f][g] == 1 ? (${nectar}[g] == best ? 750 / ties : 0) + 250 / spread : 0)))))`;
};

/** CEL: where each actor's bee may be after one more scene, from where it may be (`before`, thousandths for each actor and flower), by flying as `flights` say (thousandths, from each flower to each). */
const flightOf = ({ before, flights }: { readonly before: string; readonly flights: string }): string =>
	`${before}.map(row, ${EVERY_FLOWER}.map(g, sum(${EVERY_FLOWER}.map(f, row[f] * ${flights}[f][g] / 1000))))`;

/** CEL: the thousandths of a bee expected on each flower, from where each bee may be (`after`). */
const crowdOf = (after: string): string => `${EVERY_FLOWER}.map(g, sum(${after}.map(row, row[g])))`;

/** CEL: the thousandths of nectar flower `g` gives me, `later` scenes on, when `crowd` bees are expected there besides me. */
const shareLater = ({ later, crowd }: { readonly later: number; readonly crowd: string }): string =>
	`${EVERY_FLOWER}.map(g, ${nectarLater({ flower: 'g', later })} * 1000000 / (1000 + ${crowd}[g]))`;

/** CEL: the thousandths of nectar flower `g` gives me two scenes on, had I pollinated it this scene: it is one size bigger. */
const sharePollinated = (): string => {
	const grown = `(${sizeLater({ flower: 'g', later: 2 })} < ${LARGEST_SIZE} ? ${sizeLater({ flower: 'g', later: 2 })} + 1 : ${LARGEST_SIZE})`;
	return `${EVERY_FLOWER}.map(g, (${isOpenLater({ flower: 'g', later: 2 })} ? ${nectarOf(grown)} : 0) * 1000000 / (1000 + context.crowd3[g]))`;
};

/**
 * CEL: the thousandths of nectar the other bees are expected to lose, taken
 * together, if I fly to flower `c` this scene: each bee `r` that may be
 * there would share with one bee more. The mean of them, since I am ahead
 * by what I get less what the others get.
 */
const denialAt = (c: string): string => {
	const lost = `cel.bind(a, context.after1[r][${c}], a * (context.nectar0[${c}] * 1000000 / (1000 + context.crowd1[${c}] - a) - context.nectar0[${c}] * 1000000 / (2000 + context.crowd1[${c}] - a)) / 1000)`;
	return `(size(actors) > 1 ? sum(actors.map(r, r == actorIndex ? 0 : ${lost})) / (size(actors) - 1) : 0)`;
};

/** The field of a list of lists of numbers: one list for each actor, of a number for each flower. */
const PER_ACTOR_AND_FLOWER = { schema: list({ of: numbers(FLOWER_COUNT), upTo: 5 }), initial: [] };
/** The field of a list of lists of numbers: one list for each flower, of a number for each flower. */
const PER_FLOWER_AND_FLOWER = { schema: list({ of: numbers(FLOWER_COUNT), upTo: FLOWER_COUNT }), initial: [] };

export default () =>
	agentOf({
		fields: {
			options: OPTIONS_FIELD,
			nectar0: NUMBER_PER_FLOWER,
			nectar1: NUMBER_PER_FLOWER,
			nectar2: NUMBER_PER_FLOWER,
			flights0: PER_FLOWER_AND_FLOWER,
			flights1: PER_FLOWER_AND_FLOWER,
			flights2: PER_FLOWER_AND_FLOWER,
			after1: PER_ACTOR_AND_FLOWER,
			after2: PER_ACTOR_AND_FLOWER,
			after3: PER_ACTOR_AND_FLOWER,
			crowd1: NUMBER_PER_FLOWER,
			crowd2: NUMBER_PER_FLOWER,
			crowd3: NUMBER_PER_FLOWER,
			share0: NUMBER_PER_FLOWER,
			share1: NUMBER_PER_FLOWER,
			share2: NUMBER_PER_FLOWER,
			share2Pollinated: NUMBER_PER_FLOWER,
			bestShare2: NUMBER_PER_FLOWER,
			...CHOOSE_FIELDS,
		},
		states: {
			start: {
				type: 'transient',
				assigns: [
					OPTIONS_ASSIGN,
					{ path: 'context.nectar0', value: `${EVERY_FLOWER}.map(g, ${nectarLater({ flower: 'g', later: 0 })})` },
					{ path: 'context.nectar1', value: `${EVERY_FLOWER}.map(g, ${nectarLater({ flower: 'g', later: 1 })})` },
					{ path: 'context.nectar2', value: `${EVERY_FLOWER}.map(g, ${nectarLater({ flower: 'g', later: 2 })})` },
					{ path: 'context.flights0', value: greedyFlightsOn('context.nectar0') },
					{ path: 'context.flights1', value: greedyFlightsOn('context.nectar1') },
					{ path: 'context.flights2', value: greedyFlightsOn('context.nectar2') },
					{ path: 'context.after1', value: `actors.map(r, r == actorIndex ? ${EVERY_FLOWER}.map(g, 0) : context.flights0[info.at[r]])` },
					{ path: 'context.after2', value: flightOf({ before: 'context.after1', flights: 'context.flights1' }) },
					{ path: 'context.after3', value: flightOf({ before: 'context.after2', flights: 'context.flights2' }) },
					{ path: 'context.crowd1', value: crowdOf('context.after1') },
					{ path: 'context.crowd2', value: crowdOf('context.after2') },
					{ path: 'context.crowd3', value: crowdOf('context.after3') },
					{ path: 'context.share0', value: shareLater({ later: 0, crowd: 'context.crowd1' }) },
					{ path: 'context.share1', value: shareLater({ later: 1, crowd: 'context.crowd2' }) },
					{ path: 'context.share2', value: shareLater({ later: 2, crowd: 'context.crowd3' }) },
					{ path: 'context.share2Pollinated', value: sharePollinated() },
					{ path: 'context.bestShare2', value: `${EVERY_FLOWER}.map(d, ${highestOf(`${EVERY_FLOWER}.filter(e, context.near[d][e] == 1).map(e, context.share2[e])`)})` },
					{
						path: 'context.values',
						value: `context.options.map(c, context.share0[c] + ${denialAt('c')} + ${highestOf(
							`${EVERY_FLOWER}.filter(d, context.near[c][d] == 1).map(d, context.share1[d] + (context.near[d][c] == 1 && context.share2Pollinated[c] > context.bestShare2[d] ? context.share2Pollinated[c] : context.bestShare2[d]))`,
						)})`,
					},
					...CHOOSE_ASSIGNS,
				],
				next: [{ target: 'done' }],
			},
		},
	});
