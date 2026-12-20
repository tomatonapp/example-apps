/**
 * Writes the app's icon, `metadata/app-icon.png`, the icon of each agent,
 * `metadata/agent-icons/<n>.png`, and the pictures the description shows,
 * `metadata/images/<name>.png`, from their drawings in this folder
 * (`app-icon.svg`, `agent-icons/<n>.svg`, `images/<name>.svg`): Chrome, with
 * no window, takes a picture of each on a clear background. An app takes
 * PNGs and not SVG, so the drawing stays here and the picture of it goes
 * into the app.
 *
 *   node example-apps/penguin-floe/metadata-src/write.ts
 *
 * Chrome is `google-chrome` unless `CHROME` names another. Run it after
 * changing a drawing, and commit what it changed. No test compares the
 * pictures with their drawings, since a picture Chrome takes is not the
 * same byte for byte from one version of it to the next;
 * `test/app.test.ts` checks what is written.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AGENTS } from '../schema-src/agents/index.ts';

/** The side of the app's icon, in pixels: the most it may have. */
const APP_ICON_SIDE = 256;

/** The side of an agent's icon, in pixels: the most it may have. */
const AGENT_ICON_SIDE = 128;

/** How many pixels of a description's picture one unit of its drawing takes, so that it stays sharp shown large. */
const PICTURE_SCALE = 2;

const chrome = process.env.CHROME ?? 'google-chrome';

/** One picture to write: its drawing, where the picture goes, by its path in the app, the drawing's width and height, and the pixels each unit of it takes. */
interface PictureToWrite {
	readonly drawing: URL;
	readonly picture: string;
	readonly width: number;
	readonly height: number;
	readonly scale: number;
}

/** Every icon of the app: its own, and one for each agent. */
const iconsToWrite = (): ReadonlyArray<PictureToWrite> => [
	{ drawing: new URL('app-icon.svg', import.meta.url), picture: 'metadata/app-icon.png', width: APP_ICON_SIDE, height: APP_ICON_SIDE, scale: 1 },
	...[...AGENTS.keys()].map((number) => ({ drawing: new URL(`agent-icons/${number}.svg`, import.meta.url), picture: `metadata/agent-icons/${number}.png`, width: AGENT_ICON_SIDE, height: AGENT_ICON_SIDE, scale: 1 })),
];

/** The width or the height a drawing says it has, in its `<svg>` element. Ends the program when it says none. */
const sizeOfDrawing = ({ drawing, side }: { readonly drawing: URL; readonly side: 'width' | 'height' }): number => {
	const written = new RegExp(`<svg[^>]* ${side}="(\\d+)"`, 'u').exec(readFileSync(drawing, 'utf8'));
	if (written === null) {
		console.error(`${fileURLToPath(drawing)} says no ${side} in whole pixels in its <svg> element`);
		process.exit(1);
	}
	return Number(written[1]);
};

/** Every picture of the description: one for each drawing in `images/`, at the size the drawing says. */
const descriptionPicturesToWrite = (): ReadonlyArray<PictureToWrite> =>
	readdirSync(new URL('images/', import.meta.url))
		.filter((file) => file.endsWith('.svg'))
		.sort()
		.map((file) => {
			const drawing = new URL(`images/${file}`, import.meta.url);
			return { drawing, picture: `metadata/images/${file.replace(/\.svg$/u, '.png')}`, width: sizeOfDrawing({ drawing, side: 'width' }), height: sizeOfDrawing({ drawing, side: 'height' }), scale: PICTURE_SCALE };
		});

/** Has Chrome take a picture of a drawing. Ends the program when there is no drawing or Chrome fails. */
const writePicture = ({ drawing, picture, width, height, scale }: PictureToWrite): void => {
	if (!existsSync(drawing)) {
		console.error(`${fileURLToPath(drawing)} is missing: the app and every agent have an icon, drawn here`);
		process.exit(1);
	}
	const file = fileURLToPath(new URL(`../${picture}`, import.meta.url));
	const taken = spawnSync(
		chrome,
		['--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000', `--force-device-scale-factor=${scale}`, `--window-size=${width},${height}`, `--screenshot=${file}`, drawing.href],
		{ encoding: 'utf8' },
	);
	if (taken.status !== 0 || !existsSync(file)) {
		console.error(`${chrome} could not take a picture of ${fileURLToPath(drawing)}: ${taken.error?.message ?? taken.stderr}`);
		process.exit(1);
	}
	console.log(`wrote ${picture} (${statSync(file).size} bytes)`);
};

mkdirSync(new URL('../metadata/agent-icons/', import.meta.url), { recursive: true });
mkdirSync(new URL('../metadata/images/', import.meta.url), { recursive: true });
for (const picture of [...iconsToWrite(), ...descriptionPicturesToWrite()]) {
	writePicture(picture);
}
