/**
 * Emperor (agent 3), a search of every shot and every reply: for each shot
 * the rules allow him, he finds his rival's best reply on the floe it
 * leaves, and takes the shot whose worst outcome is best for him. His last
 * shot of the session has no reply, and is greedy.
 *
 * Only the lane of a reply changes, so a reply is weighed by its gain
 * (`gainOf`) over its six cells, on the floe his shot leaves.
 */
import { CELL_COUNT, LANE_COUNT, SHOT_COUNT } from '../board.ts';
import { list } from '../helpers.ts';
import { ALLOWED_ASSIGN, ALLOWED_FIELD, CHOOSE_ASSIGNS, CHOOSE_FIELDS, EVERY_LANE, INFO_READING, RIVAL, emptyNumbers, gainOf, agentOf, numbers } from '../agent.ts';
import { boardAfter } from '../rules.ts';

/** CEL: the worst a reply on `board` does to him, as a gain of his (0 or less); 0 when there is none. */
const worstReplyOn = (board: string): string =>
	`cel.bind(ds, ${EVERY_LANE}.filter(r, ${board}[context.lanes[r][0]] == -1).map(r, ${gainOf({ board, lane: 'r', shooter: RIVAL, actor: 'actorIndex', tag: 'r' })}), size(ds) == 0 ? 0 : ds.filter(x, ds.all(y, x <= y))[0])`;

/** CEL: the index of each lane the rules allow him, in `context.allowed`. */
const ALLOWED_INDICES = `${EVERY_LANE}.filter(i, i < size(context.allowed))`;

export default () =>
	agentOf({
		fields: {
			allowed: ALLOWED_FIELD,
			gains: emptyNumbers(LANE_COUNT),
			boards: { schema: list({ of: numbers(CELL_COUNT), upTo: LANE_COUNT }), initial: [] },
			...CHOOSE_FIELDS,
		},
		states: {
			start: {
				type: 'transient',
				assigns: [
					ALLOWED_ASSIGN,
					{ path: 'context.gains', value: `context.allowed.map(n, ${gainOf({ board: 'info.board', lane: 'n', shooter: 'actorIndex', actor: 'actorIndex', tag: 'a' })})` },
					{ path: 'context.boards', value: `context.allowed.map(n, ${boardAfter({ reading: INFO_READING, lane: 'n', shooter: 'actorIndex', tag: 'b' })})` },
					{ path: 'context.values', value: `${ALLOWED_INDICES}.map(i, context.gains[i] + (info.shots >= ${SHOT_COUNT - 1} ? 0 : ${worstReplyOn('context.boards[i]')}))` },
					...CHOOSE_ASSIGNS,
				],
				next: [{ target: 'done' }],
			},
		},
	});
