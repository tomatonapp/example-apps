/**
 * Beside the stage: each colony, with its actor's name and icon, its
 * colour, its score, the penguins it has left to slide in, as pips, and its
 * faults; which of them slides next; and the result.
 */
import type { CSSProperties, ReactNode } from 'react';
import { PENGUINS_EACH, ACTOR_COUNT, SECOND_ACTOR_FISH } from '../../schema-src/board.ts';
import { COLONY_COLOURS } from './colours.ts';
import { type FloeView, AUDIENCE } from './floe_view.ts';
import { filledIn, shortNameOf, type Strings } from './words.ts';

interface PanelProps {
	readonly view: FloeView;
	readonly names: ReadonlyArray<string>;
	readonly icons: ReadonlyArray<string>;
	/** Whose views are shown: the actor's index, or -1 for the audience's. */
	readonly shownAs: number;
	readonly result: ReadonlyArray<number> | undefined;
	readonly strings: Strings;
}

/** One colony's card. */
const Colony = ({ actorIndex, view, name, icon, shownAs, strings }: { readonly actorIndex: number; readonly view: FloeView; readonly name: string; readonly icon: string | undefined; readonly shownAs: number; readonly strings: Strings }): ReactNode => {
	const left = view.left[actorIndex] ?? 0;
	const isNext = view.turn === actorIndex;
	return (
		<section className="colony" data-actor={actorIndex} data-next={isNext} style={{ '--colony': COLONY_COLOURS[actorIndex]?.css } as CSSProperties}>
			<div className="actor">
				{icon === undefined ? null : <img className="actor-icon" src={icon} alt="" width={40} height={40} />}
				<p className="actor-name" title={name}>
					<span className="actor-name-text">{shortNameOf(name)}</span>
					{shownAs === actorIndex ? <span className="actor-you">{strings.panel.you}</span> : null}
				</p>
				<p className="actor-score">
					<span className="actor-score-label">{strings.panel.score}</span>
					<strong data-score={actorIndex}>{view.score[actorIndex] ?? 0}</strong>
				</p>
			</div>
			<p className="tally-label">
				<span>{strings.panel.penguins}</span>
				<span className="tally-words">{filledIn({ text: strings.panel.penguinsOf, values: { left, count: PENGUINS_EACH } })}</span>
			</p>
			<ol className="pips" aria-hidden="true">
				{Array.from({ length: PENGUINS_EACH }, (_, index) => (
					<li key={index} className="pip" data-filled={index < left} />
				))}
			</ol>
			<p className="count" data-count="faults" data-value={view.faults[actorIndex] ?? 0}>
				<span>{strings.panel.faults}</span>
				<strong>{view.faults[actorIndex] ?? 0}</strong>
			</p>
			{actorIndex === 1 ? <p className="note">{filledIn({ text: strings.panel.headStart, values: { fish: SECOND_ACTOR_FISH } })}</p> : null}
			{isNext ? <p className="next">{strings.panel.next}</p> : null}
		</section>
	);
};

/** The panel. */
export const Panel = ({ view, names, icons, shownAs, result, strings }: PanelProps): ReactNode => (
	<aside className="panel" aria-label={shownAs === AUDIENCE ? strings.panel.inTheAudience : strings.panel.score}>
		{Array.from({ length: ACTOR_COUNT }, (_, actorIndex) => (
			<Colony key={actorIndex} actorIndex={actorIndex} view={view} name={names[actorIndex] ?? ''} icon={icons[actorIndex]} shownAs={shownAs} strings={strings} />
		))}
		{result === undefined ? null : (
			<p className="result" data-result={result.join(',')}>
				<span>{strings.panel.result}</span>
				<strong>{result.join(' – ')}</strong>
			</p>
		)}
		{shownAs === AUDIENCE ? <p className="in-the-audience">{strings.panel.inTheAudience}</p> : null}
	</aside>
);
