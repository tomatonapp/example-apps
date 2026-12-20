/**
 * The default agent (agent 0), Drone: it flies to any flower within reach,
 * each equally likely, so it sends a flight the rules allow whenever it is
 * asked and never fails. It is also the random actor the others are
 * measured against.
 */
import { OPTIONS_ASSIGN, OPTIONS_FIELD, agentOf } from '../agent.ts';

export default () =>
	agentOf({
		fields: { options: OPTIONS_FIELD },
		states: {
			start: {
				type: 'transient',
				assigns: [OPTIONS_ASSIGN, { path: 'context.code', value: 'context.options[random(0, size(context.options) - 1)]' }],
				next: [{ target: 'done' }],
			},
		},
	});
