/**
 * Planner (agent 2), which weighs what a flight leaves behind: the nectar
 * of the flower this scene counts three times, the best nectar a flower
 * within reach of it gives the next scene counts three times too, and a
 * flower that is not yet full grown and not yet pollinated is worth two
 * more, since a visit lets it grow. It takes no account of other bees.
 */
import { EVERY_FLOWER } from '../tomaton.ts';
import { CHOOSE_ASSIGNS, CHOOSE_FIELDS, NUMBER_PER_FLOWER, OPTIONS_ASSIGN, OPTIONS_FIELD, agentOf, highestOf, nectarLater } from '../agent.ts';

/** CEL: how much a flight to flower `flower` is worth, from the nectar it gives now, the best next scene's nectar within reach of it, and the pollination. */
const worthOf = (flower: string): string => {
	const bestNext = highestOf(`${EVERY_FLOWER}.filter(g, context.near[${flower}][g] == 1).map(g, context.next[g])`);
	const pollination = `(info.size[${flower}] < 3 && info.ripening[${flower}] == 0 ? 1 : 0)`;
	return `3 * ${nectarLater({ flower, later: 0 })} + 3 * ${bestNext} + 2 * ${pollination}`;
};

export default () =>
	agentOf({
		fields: { options: OPTIONS_FIELD, next: NUMBER_PER_FLOWER, ...CHOOSE_FIELDS },
		states: {
			start: {
				type: 'transient',
				assigns: [
					OPTIONS_ASSIGN,
					{ path: 'context.next', value: `${EVERY_FLOWER}.map(g, ${nectarLater({ flower: 'g', later: 1 })})` },
					{ path: 'context.values', value: `context.options.map(c, ${worthOf('c')})` },
					...CHOOSE_ASSIGNS,
				],
				next: [{ target: 'done' }],
			},
		},
	});
