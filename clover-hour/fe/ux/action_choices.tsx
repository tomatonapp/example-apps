/**
 * What asks the person for a flight, under the stage: nine buttons laid out
 * as the meadow is, each naming its flower, whether it is open now and its
 * size; the flowers within reach of the bee are offered, and the rest are
 * greyed. The same flowers are ringed on the stage, where pointing at one
 * rings it more and clicking it sends the flight. A flight sent can be
 * changed by picking another until the scene is performed; once one is sent,
 * nothing more is sent until the site has answered.
 */
import { type ReactNode, type RefObject, useEffect, useMemo, useState } from 'react';
import type { Info, ShowMessage, TomatonAction } from '../messages.ts';
import { joinedNames, filledIn, type Strings } from '../view/words.ts';
import type { StageHandle } from '../view/stage.tsx';
import { choicesOf, flightToFlower, offeredFlowersOf } from './offered_actions.ts';

interface AskingChoicesProps {
	readonly show: ShowMessage;
	/** Whether a flight was sent for the view shown, and the site has not answered yet. */
	readonly isSending: boolean;
	readonly sendAction: (action: TomatonAction) => void;
	readonly strings: Strings;
	readonly names: ReadonlyArray<string>;
	readonly locale: string;
	/** The stage, which rings the flowers offered. */
	readonly stage: RefObject<StageHandle | null>;
}

/** The label of a flower's button: where it is, and what it is like now. */
const labelOf = ({ choice, strings }: { readonly choice: ReturnType<typeof choicesOf>[number]; readonly strings: Strings }): string => {
	const flower = strings.flowers[choice.flower] ?? '';
	if (!choice.isOffered) {
		return filledIn({ text: strings.ux.tooFar, values: { flower } });
	}
	const state = choice.isOpen ? strings.panel.open : strings.panel.closed;
	const size = filledIn({ text: strings.panel.size, values: { size: choice.size } });
	return filledIn({ text: choice.isHere ? strings.ux.stay : strings.ux.flower, values: { flower, state, size } });
};

/** The choices of a flight, on the stage and as buttons under it. */
export const AskingChoices = ({ show, isSending, sendAction, strings, names, locale, stage }: AskingChoicesProps): ReactNode => {
	const [pointed, setPointed] = useState<number | undefined>(undefined);
	const info: Info | undefined = show.info;
	const chosen = show.submittedAction?.flower;
	const offered = useMemo(() => (info === undefined || isSending ? [] : offeredFlowersOf({ info, actorIndex: show.actorIndex })), [info, isSending, show.actorIndex]);
	const choices = useMemo(() => (info === undefined ? [] : choicesOf({ info, actorIndex: show.actorIndex })), [info, show.actorIndex]);
	const pick = (flower: number): void => {
		setPointed(undefined);
		sendAction(flightToFlower(flower));
	};
	useEffect(() => {
		stage.current?.choose(offered.length === 0 ? undefined : { offered, pointed, chosen, onPoint: setPointed, onPick: pick });
	});
	useEffect(() => () => stage.current?.choose(undefined), [stage]);
	const awaited = show.awaitedActors.filter((actorIndex) => actorIndex !== show.actorIndex).map((actorIndex) => names[actorIndex] ?? strings.actors.nobody);
	const waiting = awaited.length === 0 ? '' : filledIn({ text: strings.ux.waiting, values: { actors: joinedNames({ names: awaited, locale }) } });
	const line = isSending
		? strings.ux.sending
		: chosen !== undefined
			? `${filledIn({ text: strings.ux.chosen, values: { flower: strings.flowers[chosen] ?? '' } })} ${waiting}`.trim()
			: strings.ux.ask;
	return (
		<div className="choices" data-choices data-sending={isSending}>
			<p className="choices-ask" aria-live="polite">
				{line}
			</p>
			<div className="choices-grid" role="group" aria-label={strings.ux.ask}>
				{choices.map((choice) => (
					<button
						key={choice.flower}
						type="button"
						className="choice-flower"
						data-flower={choice.flower}
						data-open={choice.isOpen}
						data-offered={choice.isOffered}
						data-here={choice.isHere}
						data-chosen={chosen === choice.flower}
						data-pointed={pointed === choice.flower}
						disabled={!choice.isOffered || isSending}
						aria-label={labelOf({ choice, strings })}
						onPointerEnter={() => setPointed(choice.isOffered ? choice.flower : undefined)}
						onPointerLeave={() => setPointed(undefined)}
						onFocus={() => setPointed(choice.isOffered ? choice.flower : undefined)}
						onBlur={() => setPointed(undefined)}
						onClick={() => pick(choice.flower)}
					>
						<span className="choice-name">{strings.flowers[choice.flower]}</span>
						<span className="choice-state">{`${choice.isOpen ? strings.panel.open : strings.panel.closed} · ${filledIn({ text: strings.panel.size, values: { size: choice.size } })}`}</span>
					</button>
				))}
			</div>
		</div>
	);
};
