/**
 * The default agent (agent 0), Waddle: she slides a penguin into any lane the
 * rules allow, each equally likely, so she sends an allowed shot whenever
 * she is asked and never fails. She is also the random actor the other
 * agents are measured against.
 */
import { ALLOWED_ASSIGN, ALLOWED_FIELD, agentOf } from '../agent.ts';

export default () =>
	agentOf({
		fields: { allowed: ALLOWED_FIELD },
		states: {
			start: {
				type: 'transient',
				assigns: [ALLOWED_ASSIGN, { path: 'context.code', value: 'context.allowed[random(0, size(context.allowed) - 1)]' }],
				next: [{ target: 'done' }],
			},
		},
	});
