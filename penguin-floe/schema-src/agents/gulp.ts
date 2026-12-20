/**
 * Gulp (agent 1), greedy: he takes the shot that raises his fish less his
 * rival's the most, now, whatever the rival does next.
 */
import { ALLOWED_ASSIGN, ALLOWED_FIELD, CHOOSE_ASSIGNS, CHOOSE_FIELDS, gainOf, agentOf } from '../agent.ts';

export default () =>
	agentOf({
		fields: { allowed: ALLOWED_FIELD, ...CHOOSE_FIELDS },
		states: {
			start: {
				type: 'transient',
				assigns: [
					ALLOWED_ASSIGN,
					{ path: 'context.values', value: `context.allowed.map(n, ${gainOf({ board: 'info.board', lane: 'n', shooter: 'actorIndex', actor: 'actorIndex', tag: 'a' })})` },
					...CHOOSE_ASSIGNS,
				],
				next: [{ target: 'done' }],
			},
		},
	});
