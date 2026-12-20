/**
 * What the frontend's tests share: views of the meadow made by hand, the app
 * strings of each locale as the site hands them to the frame, and the views of
 * sessions proceeded from seeds, each scene as the frame is shown it.
 */
import { readFileSync } from 'node:fs';
import { FLOWERS } from '../schema-src/board.ts';
import type { Actor, Strings } from '../fe/messages.ts';
import type { MeadowView } from '../fe/view/meadow_view.ts';
import { proceededAmongAgents, schemaOnDisk } from './sessions.ts';

/** The app strings of a locale directory, as the site hands them to the frame. */
export const stringsOf = (directory: string): Strings => JSON.parse(readFileSync(new URL(`../metadata/${directory}/app-strings.json`, import.meta.url), 'utf8')) as Strings;
export const STRINGS = stringsOf('en');
export const DIRECTORIES = ['de', 'en', 'fr', 'id', 'ja'];

/** The actors of a room of two, as the site tells the frame of them. */
export const ACTORS: ReadonlyArray<Actor> = [
	{ name: 'Ada', icon: '', isAgent: false },
	{ name: 'Drone', icon: '', isAgent: true },
];

/** A view made by hand: all flowers of size 1, phase 0, the bees where `at` puts them, and nothing changed from `tried` and `gain` but what is given. */
export const viewOf = ({ at, scene = 0, phase, size, ripening, tried, tooFar, gain, carried }: { readonly at: ReadonlyArray<number>; readonly scene?: number; readonly phase?: ReadonlyArray<number>; readonly size?: ReadonlyArray<number>; readonly ripening?: ReadonlyArray<number>; readonly tried?: ReadonlyArray<number>; readonly tooFar?: ReadonlyArray<number>; readonly gain?: ReadonlyArray<number>; readonly carried?: ReadonlyArray<number> }): MeadowView => ({
	scene,
	phase: phase ?? FLOWERS.map(() => 0),
	size: size ?? FLOWERS.map(() => 1),
	ripening: ripening ?? FLOWERS.map(() => 0),
	at,
	tried: tried ?? at,
	tooFar: tooFar ?? at.map(() => 0),
	gain: gain ?? at.map(() => 0),
	carried: carried ?? at.map(() => 0),
});

/** The first view of a room of two. */
export const startView: MeadowView = viewOf({ at: [0, 8] });

/** One scene as a viewer is shown it: the view before, the view of the flights (when it was recorded), and the view of the nectar shared. */
export interface ShownScene {
	readonly before: MeadowView;
	readonly flown: MeadowView | undefined;
	readonly after: MeadowView;
	readonly sent: ReadonlyArray<number>;
	readonly isLast: boolean;
}

/** The scenes of sessions among the agents numbered in `agentNumbers`, from the seeds `seeds`, with the audience's views. */
export const shownScenesOf = async ({ agentNumbers, seeds }: { readonly agentNumbers: ReadonlyArray<number>; readonly seeds: ReadonlyArray<number> }): Promise<ReadonlyArray<ShownScene & { readonly result: ReadonlyArray<number> }>> => {
	const inputs = agentNumbers.map((number) => JSON.parse(schemaOnDisk(`agents/${number}.json`)) as unknown);
	const scenes: Array<ShownScene & { readonly result: ReadonlyArray<number> }> = [];
	for (const seed of seeds) {
		const session = await proceededAmongAgents({ agentInputs: inputs, seed });
		for (const [number, scene] of session.scenes.entries()) {
			scenes.push({ ...scene, flown: scene.flown, isLast: number === session.scenes.length - 1, result: session.result });
		}
	}
	return scenes;
};
