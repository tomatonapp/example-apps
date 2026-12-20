/**
 * What asks the person for a shot, under the stage: a map of the floe, its
 * blocks, fish and penguins, with an arrow on each side of every line,
 * where the lanes the rules allow are lit. The same arrows float on the
 * water on the stage, where pointing at one lights its lane and rings
 * where each penguin would stop, and clicking it takes the shot; a drag
 * only turns the camera. Once a shot is sent, nothing more is offered until
 * it has been applied.
 */
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useMemo, useState } from 'react';
import { BLOCK, CELLS, EDGE, SIDE_COUNT } from '../../schema-src/board.ts';
import type { TomatonAction, Info, ShowMessage } from '../messages.ts';
import type { StageHandle } from '../view/stage_canvas.tsx';
import { filledIn, type Strings } from '../view/words.ts';
import { lanesOfSide, offeredLanesOf, previewOf, shotOfLane } from './offered_actions.ts';

interface AskingChoicesProps {
	readonly show: ShowMessage;
	/** Whether a shot was sent for the view shown, and is being applied. */
	readonly isSending: boolean;
	readonly sendAction: (action: TomatonAction) => void;
	readonly strings: Strings;
	/** The stage, which floats the arrows offered and shows where the shot pointed at would take its penguins. */
	readonly stage: RefObject<StageHandle | null>;
}

/** The arrow of each side, pointing in across the floe. */
const ARROWS = ['↓', '←', '↑', '→'] as const;

/** One arrow of the map. */
const LaneButton = ({
	lane,
	isOffered,
	isPointed,
	isSending,
	strings,
	onPoint,
	onPick,
}: {
	readonly lane: number;
	readonly isOffered: boolean;
	readonly isPointed: boolean;
	readonly isSending: boolean;
	readonly strings: Strings;
	readonly onPoint: (lane: number | undefined) => void;
	readonly onPick: (lane: number) => void;
}): ReactNode => {
	const { side, line } = shotOfLane(lane);
	const values = { side: strings.sides[side] ?? '', line: line + 1 };
	return (
		<button
			type="button"
			className="choice-lane"
			data-lane={lane}
			data-side={side}
			data-pointed={isPointed}
			disabled={!isOffered || isSending}
			aria-label={filledIn({ text: isOffered ? strings.ux.lane : strings.ux.closed, values })}
			onPointerEnter={() => onPoint(isOffered ? lane : undefined)}
			onPointerLeave={() => onPoint(undefined)}
			onFocus={() => onPoint(isOffered ? lane : undefined)}
			onBlur={() => onPoint(undefined)}
			onClick={() => onPick(lane)}
		>
			{ARROWS[side]}
		</button>
	);
};

/** What one cell of the map shows: a block, a penguin in its colony's colour, the fish of its hole, or nothing. */
const MapCell = ({ info, cell }: { readonly info: Info; readonly cell: number }): ReactNode => {
	const holder = info.board[cell] ?? -1;
	const fish = info.fish[cell] ?? 0;
	const kind = holder === BLOCK ? 'block' : holder >= 0 ? 'penguin' : fish > 0 ? 'fish' : 'ice';
	return (
		<span className="map-cell" data-cell={cell} data-kind={kind} data-holder={holder >= 0 && holder !== BLOCK ? holder : undefined}>
			{kind === 'fish' || (kind === 'penguin' && fish > 0) ? fish : ''}
		</span>
	);
};

/** The choices of a shot, on the stage and on the map under it. */
export const AskingChoices = ({ show, isSending, sendAction, strings, stage }: AskingChoicesProps): ReactNode => {
	const [pointed, setPointed] = useState<number | undefined>(undefined);
	const info = show.info;
	const offered = useMemo(() => (info === undefined || isSending ? [] : offeredLanesOf(info)), [info, isSending]);
	const preview = useMemo(() => (info === undefined || pointed === undefined ? undefined : previewOf({ info, actorIndex: show.actorIndex, lane: pointed })), [info, pointed, show.actorIndex]);
	const pick = (lane: number): void => {
		setPointed(undefined);
		sendAction(shotOfLane(lane));
	};
	useEffect(() => {
		stage.current?.choose(offered.length === 0 ? undefined : { allowed: offered, pointed, preview: preview?.stops ?? [], onPoint: setPointed, onPick: (lane) => pick(lane) });
	});
	useEffect(() => () => stage.current?.choose(undefined), [stage]);
	const line = isSending
		? strings.ux.sending
		: preview !== undefined
			? filledIn({ text: strings.ux.preview, values: { row: preview.row, column: preview.column, mine: preview.fish[show.actorIndex] ?? 0, theirs: preview.fish[1 - show.actorIndex] ?? 0 } })
			: strings.ux.ask;
	const button = (lane: number): ReactNode => (
		<LaneButton key={lane} lane={lane} isOffered={offered.includes(lane)} isPointed={pointed === lane} isSending={isSending} strings={strings} onPoint={setPointed} onPick={pick} />
	);
	return (
		<div className="choices" data-choices data-sending={isSending}>
			<p className="choices-ask" aria-live="polite">
				{line}
			</p>
			<div className="choices-map" role="group" aria-label={strings.ux.ask} style={{ '--edge': EDGE } as CSSProperties}>
				{Array.from({ length: SIDE_COUNT }, (_, side) => (
					<div key={side} className="map-side" data-side={side}>
						{lanesOfSide(side).map(button)}
					</div>
				))}
				<div className="map-floe" aria-hidden="true">
					{info === undefined ? null : CELLS.map((cell) => <MapCell key={cell} info={info} cell={cell} />)}
				</div>
			</div>
		</div>
	);
};
