/**
 * Clover Hour as a tomaton app: its `manifest.json`, its display strings and
 * its app strings in every locale directory agree with the tomaton and its
 * agents, its icons and pictures are within the limits, and the build
 * `npm run tomaton-apps:build` runs (`buildApp`) writes from its folder an
 * app that `@tomatonapp/tomaton-app` reads as valid, as the site would.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readApp } from '@tomatonapp/tomaton-app';
import { buildApp, builtAppInWords, messageOfBuildFailure } from '@tomatonapp/tomaton-app/build';
import { readAppDirectory } from '@tomatonapp/tomaton-app/directory';
import { Effect } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AGENTS } from '../schema-src/agents/index.ts';
import { FLOWER_COUNT, MOST_ACTORS } from '../schema-src/board.ts';

const appFolder = fileURLToPath(new URL('..', import.meta.url));
/** Building the frontend takes a few seconds. */
const BUILD_TIMEOUT_MS = 60_000;

/** The locales the app has words in, each with the locale directory its words are in. */
const LOCALES = { 'en-US': 'en', 'en-GB': 'en', 'ja-JP': 'ja', 'fr-FR': 'fr', 'de-DE': 'de', 'id-ID': 'id' };
const DIRECTORIES = ['de', 'en', 'fr', 'id', 'ja'];

/** The text of `path`, from the app's folder. */
const onDisk = (path: string): string => readFileSync(join(appFolder, path), 'utf8');
const jsonOnDisk = (path: string): any => JSON.parse(onDisk(path));

/** Every file under `folder`, as its path from it, in order. */
const filesUnder = (folder: string): ReadonlyArray<string> =>
	readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(folder, join(entry.parentPath, entry.name)))
		.sort();

/** The width and the height a PNG says it has, in its header. */
const pngSizeOf = (path: string): { readonly width: number; readonly height: number } => {
	const bytes = readFileSync(join(appFolder, path));
	return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};
const bytesOf = (path: string): number => readFileSync(join(appFolder, path)).length;

const manifest = jsonOnDisk('manifest.json');

describe('the manifest', () => {
	it('is the first version of an app, with the six locales of the site over five locale directories, English the default', () => {
		expect(manifest).toEqual({ schemaVersion: 1, agentCount: 4, localeDirectories: LOCALES, defaultLocaleDirectory: 'en' });
		expect([...new Set(Object.values(manifest.localeDirectories))].sort()).toEqual(DIRECTORIES);
	});

	it('counts the agents there are: the default agent, and three that follow a strategy', () => {
		expect(manifest.agentCount).toBe(AGENTS.length);
		expect(manifest.agentCount).toBe(1 + 3);
	});

	it('names a tomaton for as many actors as there are agents of a different strategy to fill a session with', () => {
		expect(MOST_ACTORS).toBe(5);
		expect(jsonOnDisk('schema/tomaton.json').actors).toEqual({ min: 1, max: MOST_ACTORS });
	});
});

describe.each(DIRECTORIES)('the display strings of %s', (directory) => {
	const strings = jsonOnDisk(`metadata/${directory}/display-strings.json`);

	it('hold the title and a name for each agent, and nothing else', () => {
		expect(Object.keys(strings).sort()).toEqual(['agents', 'app']);
		expect(strings.agents).toHaveLength(manifest.agentCount);
	});

	it('have no empty text and no name that two agents share', () => {
		expect(strings.app.length).toBeGreaterThan(0);
		expect(new Set(strings.agents).size).toBe(strings.agents.length);
		for (const name of strings.agents) {
			expect(name.trim().length).toBeGreaterThan(0);
		}
	});
});

describe('the display strings of the default locale directory', () => {
	it("are the one place of the app's title and of each agent's name, in the order of their numbers", () => {
		expect(jsonOnDisk('schema/tomaton.json').name).toBeUndefined();
		expect(AGENTS.map((_, number) => jsonOnDisk(`schema/agents/${number}.json`).name)).toEqual(AGENTS.map(() => undefined));
		expect(jsonOnDisk('metadata/en/display-strings.json')).toEqual({ app: 'Clover Hour', agents: ['Drone', 'Forager', 'Planner', 'Oracle'] });
	});
});

/** The keys of every text of `value`, as paths, in order: the shape of the app strings. */
const shapeOf = (value: unknown, path = ''): ReadonlyArray<string> =>
	typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, inner]) => shapeOf(inner, `${path}/${key}`)) : [path];

/** Every text of `value`, by its path. */
const textsOf = (value: unknown, path = ''): ReadonlyArray<readonly [string, string]> =>
	typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, inner]) => textsOf(inner, `${path}/${key}`)) : [[path, String(value)]];

/** The places for values in a text, `{name}`, sorted. */
const placesOf = (text: string): ReadonlyArray<string> => [...text.matchAll(/\{([A-Za-z0-9]+)\}/gu)].map((found) => found[1] ?? '').sort();

describe('the app strings', () => {
	const english = jsonOnDisk('metadata/en/app-strings.json');

	it('have the same shape in every locale directory as in English, every text of one a text of the other', () => {
		for (const directory of DIRECTORIES) {
			expect(shapeOf(jsonOnDisk(`metadata/${directory}/app-strings.json`)), directory).toEqual(shapeOf(english));
		}
	});

	it('name the nine flowers, one for each place of the meadow', () => {
		for (const directory of DIRECTORIES) {
			const flowers = jsonOnDisk(`metadata/${directory}/app-strings.json`).flowers;
			expect(flowers, directory).toHaveLength(FLOWER_COUNT);
			expect(new Set(flowers).size, directory).toBe(FLOWER_COUNT);
		}
	});

	it('leave no text empty, and fill the same places for values in every locale as English does', () => {
		const englishTexts = new Map(textsOf(english));
		for (const directory of DIRECTORIES) {
			for (const [path, text] of textsOf(jsonOnDisk(`metadata/${directory}/app-strings.json`))) {
				expect(text.trim().length, `${directory}${path}`).toBeGreaterThan(0);
				expect(placesOf(text), `${directory}${path}`).toEqual(placesOf(englishTexts.get(path) ?? ''));
			}
		}
	});

	it('say in each locale other than English something other than the English text, for every text that holds a word', () => {
		const englishTexts = new Map(textsOf(english));
		// Texts that read the same in any of the languages: only numbers and places for values.
		const isWordless = (text: string): boolean => text.replace(/\{[A-Za-z0-9]+\}/gu, '').replace(/[\s·:.,()0-9]/gu, '') === '';
		for (const directory of DIRECTORIES.filter((other) => other !== 'en')) {
			for (const [path, text] of textsOf(jsonOnDisk(`metadata/${directory}/app-strings.json`))) {
				if (!isWordless(englishTexts.get(path) ?? '')) {
					expect(text, `${directory}${path}`).not.toBe(englishTexts.get(path));
				}
			}
		}
	});
});

describe('the icons', () => {
	it('the app has its icon, a square picture of its drawing in metadata-src/, at most 256 pixels a side and 64 KB', () => {
		const { width, height } = pngSizeOf('metadata/app-icon.png');
		expect(width).toBe(height);
		expect(width).toBeLessThanOrEqual(256);
		expect(bytesOf('metadata/app-icon.png')).toBeLessThanOrEqual(64 * 1024);
		expect(existsSync(join(appFolder, 'metadata-src', 'app-icon.svg'))).toBe(true);
	});

	it.each(AGENTS.map((agent, number) => [number, agent.sourceName] as const))('agent %i (%s) has its icon, a square picture of its drawing, at most 128 pixels a side and 16 KB', (number) => {
		const path = `metadata/agent-icons/${number}.png`;
		const { width, height } = pngSizeOf(path);
		expect(width).toBe(height);
		expect(width).toBeLessThanOrEqual(128);
		expect(bytesOf(path)).toBeLessThanOrEqual(16 * 1024);
		expect(existsSync(join(appFolder, 'metadata-src', 'agent-icons', `${number}.svg`))).toBe(true);
	});

	it('are all different drawings', () => {
		const icons = [...AGENTS.keys()].map((number) => readFileSync(join(appFolder, 'metadata', 'agent-icons', `${number}.png`)).toString('base64'));
		expect(new Set([...icons, readFileSync(join(appFolder, 'metadata', 'app-icon.png')).toString('base64')]).size).toBe(AGENTS.length + 1);
	});
});

describe('the build of npm run tomaton-apps:build, given the folder of clover-hour', () => {
	let outDirectory = '';
	let printed = '';

	beforeAll(async () => {
		outDirectory = join(mkdtempSync(join(tmpdir(), 'tomaton-app-clover-hour-')), 'dist');
		printed = await Effect.runPromise(
			buildApp({ appFolder, outDirectory }).pipe(
				Effect.map((files) => builtAppInWords({ appName: 'clover-hour', files, outDirectory })),
				Effect.catch((failure) => Effect.succeed(messageOfBuildFailure(failure))),
			),
		);
	}, BUILD_TIMEOUT_MS);

	afterAll(() => {
		rmSync(join(outDirectory, '..'), { recursive: true, force: true });
	});

	it('writes the app', () => {
		expect(printed).toContain('clover-hour built in');
	});

	it("holds the manifest, the tomaton, its agents by number, the metadata of each locale directory, the app's icon, the description's pictures, the agents' icons and the frontend, and nothing else", () => {
		const metadataOf = (directory: string) => ['app-strings.json', 'description.md', 'display-strings.json'].map((file) => `metadata/${directory}/${file}`);
		expect(filesUnder(outDirectory)).toEqual(
			[
				'frontend/script.js',
				'frontend/styles.css',
				'manifest.json',
				...AGENTS.map((_, number) => `metadata/agent-icons/${number}.png`),
				'metadata/app-icon.png',
				...DIRECTORIES.flatMap(metadataOf),
				'metadata/images/growth.png',
				'metadata/images/meadow.png',
				'metadata/images/schedule.png',
				'metadata/images/share.png',
				...AGENTS.map((_, number) => `schema/agents/${number}.json`),
				'schema/tomaton.json',
			].sort(),
		);
	});

	it("holds the manifest, schema/ and metadata/ as the app's folder has them", () => {
		const copied = filesUnder(outDirectory).filter((path) => !path.startsWith('frontend/'));
		for (const path of copied) {
			expect(readFileSync(join(outDirectory, path)).equals(readFileSync(join(appFolder, path))), path).toBe(true);
		}
	});

	it('is a valid app, as @tomatonapp/tomaton-app reads it from the directory written', () => {
		const read = Effect.runSync(readAppDirectory(outDirectory).pipe(Effect.flatMap(readApp)));
		expect(read.manifest).toEqual(manifest);
		expect(read.agents).toHaveLength(AGENTS.length);
		expect(read.directories.get('en')?.displayStrings.agents).toEqual(['Drone', 'Forager', 'Planner', 'Oracle']);
		expect([...read.directories.keys()].sort()).toEqual(DIRECTORIES);
		for (const directory of DIRECTORIES) {
			expect(read.directories.get(directory)?.description).toBe(onDisk(`metadata/${directory}/description.md`));
		}
	});

	it('holds the frontend built, which asks for nothing over the network and keeps nothing', () => {
		const script = readFileSync(join(outDirectory, 'frontend', 'script.js'), 'utf8');
		expect(script.length).toBeGreaterThan(10_000);
		expect(script).not.toMatch(/\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|new WebSocket\(/u);
		expect(readFileSync(join(outDirectory, 'frontend', 'styles.css'), 'utf8').length).toBeGreaterThan(0);
	});
});
