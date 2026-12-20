/**
 * Beside the stage: the scene of the session, each actor with their icon,
 * bee's colour and the nectar their bee carries, what the flowers show,
 * and the result once the session ends.
 */
import type { ReactNode } from 'react';
import { SCENE_COUNT } from '../../schema-src/board.ts';
import { colourOfBee } from './colours.ts';
import { AUDIENCE, type MeadowView } from './meadow_view.ts';
import { filledIn, shortNameOf, type Strings } from './words.ts';

interface PanelProps {
	/** The view whose counts it shows. */
	readonly view: MeadowView;
	readonly names: ReadonlyArray<string>;
	readonly icons: ReadonlyArray<string>;
	/** Whose view it is: an actor's index, or -1 for the audience. */
	readonly shownAs: number;
	/** The result, once it shows; undefined before. */
	readonly result: ReadonlyArray<number> | undefined;
	readonly strings: Strings;
}

/** The panel. */
export const Panel = ({ view, names, icons, shownAs, result, strings }: PanelProps): ReactNode => {
	const best = result === undefined ? undefined : Math.max(...result);
	return (
		<aside className="panel" data-panel aria-label={strings.panel.nectar}>
			<p className="panel-scene" data-scene>
				{filledIn({ text: strings.panel.scene, values: { scene: Math.min(view.scene + 1, SCENE_COUNT), count: SCENE_COUNT } })}
			</p>
			<h2 className="panel-title">{strings.panel.nectar}</h2>
			<ul className="cards">
				{names.map((name, actorIndex) => (
					<li key={actorIndex} className="card" data-actor={actorIndex} data-best={result !== undefined && result[actorIndex] === best} style={{ borderColor: colourOfBee(actorIndex) }}>
						{icons[actorIndex] ? <img className="card-icon" src={icons[actorIndex]} alt="" width={32} height={32} /> : <span className="card-icon" />}
						<span className="card-name" title={name}>
							{shortNameOf(name)}
							{actorIndex === shownAs ? <em className="card-you">{strings.panel.you}</em> : null}
						</span>
						<span className="card-nectar" data-nectar>
							{view.carried[actorIndex] ?? 0}
						</span>
					</li>
				))}
			</ul>
			{shownAs === AUDIENCE ? <p className="panel-audience">{strings.panel.inTheAudience}</p> : null}
			{result !== undefined ? (
				<p className="panel-result" data-result>
					<strong>{strings.panel.result}</strong>
					{` ${result.join(' – ')}`}
				</p>
			) : null}
			<p className="panel-legend">{strings.panel.legend}</p>
		</aside>
	);
};
