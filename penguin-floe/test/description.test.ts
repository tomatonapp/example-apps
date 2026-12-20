/**
 * The rules for the audience or an actor, `metadata/<locale
 * directory>/description.md`, in each locale directory, read into the tree
 * react-markdown draws the devkit's room page and the site's app page from
 * (`descriptionTreeOf` of `@tomatonapp/devkit/description`): they say the tomaton's
 * own numbers, explain the rules and nothing else, and show the same
 * pictures in the same order, each a picture the app has of its drawing
 * in `metadata-src/images/`, with no words in it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { descriptionTreeOf } from '@tomatonapp/devkit/description';
import { describe, expect, it } from 'vitest';
import { BLOCK_COUNT, EDGE, MOST_FISH, PENGUINS_EACH, SECOND_ACTOR_FISH, SHOT_COUNT } from '../schema-src/board.ts';

const fileOf = (path: string): URL => new URL(`../${path}`, import.meta.url);
const descriptionOf = (directory: string): string => readFileSync(fileOf(`metadata/${directory}/description.md`), 'utf8');

/** Every locale directory the manifest names, each once, the default first. */
const LOCALE_DIRECTORIES: ReadonlyArray<string> = [...new Set(Object.values<string>(JSON.parse(readFileSync(fileOf('manifest.json'), 'utf8')).localeDirectories))];

/**
 * The words that would speak of the agents, the frontend or its sounds, in
 * each locale directory's language: a word of one language is found inside
 * the words of another ("UX" ends "deux"), so a Latin-letter word is matched
 * whole, between two characters that are not letters.
 */
const WORDS_NOT_OF_THE_RULES: Readonly<Record<string, RegExp>> = {
	en: /(?<!\p{L})(?:agents?|frontend|sounds?|ux)(?!\p{L})/iu,
	ja: /エージェント|フロントエンド|効果音|サウンド|UX/iu,
	fr: /(?<!\p{L})(?:agents?|interface|sons|sonores?|ux)(?!\p{L})/iu,
	de: /(?<!\p{L})(?:agent(?:en)?|oberfläche|kl[aä]nge?|geräusche?|ux)(?!\p{L})/iu,
	id: /(?<!\p{L})(?:agen|antarmuka|suara|bunyi|ux)(?!\p{L})/iu,
};

/** A line that shows a picture, as an app's checks read one: what it shows in words, and the picture's name. */
const PICTURE_LINE = /^!\[([^\]]+)\]\(images\/([a-z0-9-]+)\.png\)$/u;
/** The pictures a description shows, in order, by name. */
const picturesOf = (description: string): ReadonlyArray<string> =>
	description
		.split('\n')
		.filter((line) => line.includes('!['))
		.map((line) => PICTURE_LINE.exec(line)?.[2] ?? `not a picture line: ${line}`);

/** The width and the height a PNG says it has, in its header. */
const pngSizeOf = (path: string): { readonly width: number; readonly height: number } => {
	const bytes = readFileSync(fileOf(path));
	return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};

const drawingOf = (name: string): string => readFileSync(fileOf(`metadata-src/images/${name}.svg`), 'utf8');

/** The width and the height a drawing says it has, in its `<svg>` element. */
const drawingSizeOf = (name: string): { readonly width: number; readonly height: number } => {
	const [, width, height] = /<svg[^>]* width="(\d+)" height="(\d+)"/u.exec(drawingOf(name)) ?? [];
	return { width: Number(width), height: Number(height) };
};

const DRAWINGS = readdirSync(fileOf('metadata-src/images/'))
	.filter((file) => file.endsWith('.svg'))
	.map((file) => file.replace('.svg', ''))
	.sort();

describe.each(LOCALE_DIRECTORIES)('the description of %s', (directory) => {
	const description = descriptionOf(directory);

	it('reads as Markdown: headings, paragraphs and lists, with a picture on a line of its own', () => {
		const blocks = descriptionTreeOf(
			description
				.split('\n')
				.filter((line) => !line.includes('!['))
				.join('\n'),
		).children;
		expect(blocks.length).toBeGreaterThan(8);
		expect(new Set(blocks.map((block) => block.type))).toEqual(new Set(['heading', 'paragraph', 'list']));
	});

	it("says the tomaton's own numbers", () => {
		for (const number of [EDGE, BLOCK_COUNT, MOST_FISH, PENGUINS_EACH, SECOND_ACTOR_FISH, SHOT_COUNT]) {
			expect(description, String(number)).toContain(String(number));
		}
	});

	it('explains the rules and nothing else: no word of the agents, the frame or its sounds', () => {
		expect(WORDS_NOT_OF_THE_RULES[directory]).toBeDefined();
		expect(description).not.toMatch(WORDS_NOT_OF_THE_RULES[directory] ?? /$^/u);
	});

	it('shows every drawing of metadata-src/images once, in the same order as the English', () => {
		expect(picturesOf(description)).toEqual(picturesOf(descriptionOf('en')));
		expect([...picturesOf(description)].sort()).toEqual(DRAWINGS);
	});
});

describe.each(DRAWINGS)('the picture %s', (name) => {
	it('is in the app, a picture of its drawing at twice its size', () => {
		const drawing = drawingSizeOf(name);
		expect(pngSizeOf(`metadata/images/${name}.png`)).toEqual({ width: drawing.width * 2, height: drawing.height * 2 });
	});

	it('has no words in it: what it writes is numbers and signs', () => {
		const written = [...drawingOf(name).matchAll(/<text[^>]*>([^<]*)<\/text>/gu)].map((found) => found[1] ?? '');
		for (const text of written) {
			expect(text).toMatch(/^[0-9+\-−×]+$/u);
		}
	});
});
