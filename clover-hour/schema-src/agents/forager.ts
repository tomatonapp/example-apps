/**
 * Forager (agent 1), greedy: it flies to the flower within reach that gives
 * the most nectar this scene, as if it had the flower to itself. A flower
 * that is closed gives nothing. Flowers that tie are drawn from.
 */
import { CHOOSE_ASSIGNS, CHOOSE_FIELDS, OPTIONS_ASSIGN, OPTIONS_FIELD, agentOf, nectarLater } from '../agent.ts';

export default () =>
	agentOf({
		fields: { options: OPTIONS_FIELD, ...CHOOSE_FIELDS },
		states: {
			start: {
				type: 'transient',
				assigns: [OPTIONS_ASSIGN, { path: 'context.values', value: `context.options.map(f, ${nectarLater({ flower: 'f', later: 0 })})` }, ...CHOOSE_ASSIGNS],
				next: [{ target: 'done' }],
			},
		},
	});
