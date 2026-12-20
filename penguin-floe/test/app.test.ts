/**
 * Penguin Floe as a tomaton app: its
 * `manifest.json` and its display strings agree with the tomaton and its agents,
 * and the build `npm run tomaton-apps:build` runs (`buildApp`) writes from its
 * folder an app that `@tomatonapp/tomaton-app` reads as valid, as the site would.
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
import { ACTOR_COUNT } from '../schema-src/board.ts';
import { AGENTS } from '../schema-src/agents/index.ts';

const appFolder = fileURLToPath(new URL('..', import.meta.url));
/** Building the frontend takes a few seconds. */
const BUILD_TIMEOUT_MS = 60_000;

/** The text of `path`, from the app's folder. */
const onDisk = (path: string): string => readFileSync(join(appFolder, path), 'utf8');
const jsonOnDisk = (path: string): any => JSON.parse(onDisk(path));

/** Every file under `folder`, as its path from it, in order. */
const filesUnder = (folder: string): ReadonlyArray<string> =>
	readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(folder, join(entry.parentPath, entry.name)))
		.sort();

const manifest = jsonOnDisk('manifest.json');

describe('the manifest', () => {
	it('is the first version of an app, with two locale directories, English for American and British English, the default, and Japanese', () => {
		expect(manifest).toEqual({ schemaVersion: 1, agentCount: 4, localeDirectories: { 'en-US': 'en', 'en-GB': 'en', 'ja-JP': 'ja' }, defaultLocaleDirectory: 'en' });
	});

	it('counts the agents there are: the default agent, and three that follow a strategy, as an app has at least', () => {
		expect(manifest.agentCount).toBe(AGENTS.length);
		expect(manifest.agentCount).toBe(1 + Math.max(3, ACTOR_COUNT));
	});
});

describe('the display strings of the default locale directory', () => {
	const strings = jsonOnDisk(`metadata/${manifest.defaultLocaleDirectory}/display-strings.json`);

	it('hold the title and a name for each agent, and nothing else', () => {
		expect(Object.keys(strings).sort()).toEqual(['agents', 'app']);
		expect(strings.agents).toHaveLength(manifest.agentCount);
	});

	it("are the one place of the app's title and of each agent's name, in the order of their numbers", () => {
		expect(jsonOnDisk('schema/tomaton.json').name).toBeUndefined();
		expect(AGENTS.map((_, number) => jsonOnDisk(`schema/agents/${number}.json`).name)).toEqual(AGENTS.map(() => undefined));
		expect(strings).toEqual({ app: 'Penguin Floe', agents: ['Waddle', 'Gulp', 'Guard', 'Emperor'] });
	});

	it('are said in Japanese too, with as many names', () => {
		expect(jsonOnDisk('metadata/ja/display-strings.json')).toEqual({ app: 'ペンギン流氷', agents: ['ヨチヨチ', 'パクリ', 'マモリ', 'コウテイ'] });
	});
});

/** The keys of every text of `value`, as paths, in order: the shape of the app strings. */
const shapeOf = (value: unknown, path = ''): ReadonlyArray<string> =>
	typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, inner]) => shapeOf(inner, `${path}/${key}`)) : [path];

describe('the app strings', () => {
	it('have the same shape in Japanese as in English, every text of one a text of the other', () => {
		expect(shapeOf(jsonOnDisk('metadata/ja/app-strings.json'))).toEqual(shapeOf(jsonOnDisk('metadata/en/app-strings.json')));
	});
});

describe("the icons", () => {
	it("the app has its icon, a picture of its drawing in metadata-src/, which metadata-src/write.ts takes", () => {
		expect(existsSync(join(appFolder, 'metadata', 'app-icon.png'))).toBe(true);
		expect(existsSync(join(appFolder, 'metadata-src', 'app-icon.svg'))).toBe(true);
	});

	it.each(AGENTS.map((agent, number) => [number, agent.sourceName] as const))('Agent %i (%s) has its icon, a picture of its drawing in metadata-src/, which metadata-src/write.ts takes', (number) => {
		expect(existsSync(join(appFolder, 'metadata', 'agent-icons', `${number}.png`))).toBe(true);
		expect(existsSync(join(appFolder, 'metadata-src', 'agent-icons', `${number}.svg`))).toBe(true);
	});
});

describe('the build of npm run tomaton-apps:build, given the folder of penguin-floe', () => {
	let outDirectory = '';
	let printed = '';

	beforeAll(async () => {
		outDirectory = join(mkdtempSync(join(tmpdir(), 'tomaton-app-penguin-floe-')), 'dist');
		printed = await Effect.runPromise(
			buildApp({ appFolder, outDirectory }).pipe(
				Effect.map((files) => builtAppInWords({ appName: 'penguin-floe', files, outDirectory })),
				Effect.catch((failure) => Effect.succeed(messageOfBuildFailure(failure))),
			),
		);
	}, BUILD_TIMEOUT_MS);

	afterAll(() => {
		rmSync(join(outDirectory, '..'), { recursive: true, force: true });
	});

	it('writes the app', () => {
		expect(printed).toContain('penguin-floe built in');
	});

	it("holds the manifest, the tomaton, its agents by number, the metadata of its locale directories, the app's icon, the description's pictures, the agents' icons and the frontend, and nothing else", () => {
		expect(filesUnder(outDirectory)).toEqual([
			'frontend/script.js',
			'frontend/styles.css',
			'manifest.json',
			'metadata/agent-icons/0.png',
			'metadata/agent-icons/1.png',
			'metadata/agent-icons/2.png',
			'metadata/agent-icons/3.png',
			'metadata/app-icon.png',
			'metadata/en/app-strings.json',
			'metadata/en/description.md',
			'metadata/en/display-strings.json',
			'metadata/images/bump.png',
			'metadata/images/fault.png',
			'metadata/images/floe.png',
			'metadata/images/slide.png',
			'metadata/images/stuck.png',
			'metadata/ja/app-strings.json',
			'metadata/ja/description.md',
			'metadata/ja/display-strings.json',
			'schema/agents/0.json',
			'schema/agents/1.json',
			'schema/agents/2.json',
			'schema/agents/3.json',
			'schema/tomaton.json',
		]);
	});

	it('holds the manifest, schema/ and metadata/ as the app\'s folder has them', () => {
		const copied = filesUnder(outDirectory).filter((path) => !path.startsWith('frontend/'));
		for (const path of copied) {
			expect(readFileSync(join(outDirectory, path)).equals(readFileSync(join(appFolder, path))), path).toBe(true);
		}
	});

	it('is a valid app, as @tomatonapp/tomaton-app reads it from the directory written', () => {
		const read = Effect.runSync(readAppDirectory(outDirectory).pipe(Effect.flatMap(readApp)));
		expect(read.manifest).toEqual(manifest);
		expect(read.agents).toHaveLength(AGENTS.length);
		expect(read.directories.get('en')?.displayStrings.agents).toEqual(['Waddle', 'Gulp', 'Guard', 'Emperor']);
		expect([...read.directories.keys()].sort()).toEqual(['en', 'ja']);
		expect(read.directories.get('ja')?.description).toBe(onDisk('metadata/ja/description.md'));
		expect(read.directories.get('en')?.description).toBe(onDisk('metadata/en/description.md'));
	});

	it('holds the frontend built, with its sounds inside', () => {
		const script = readFileSync(join(outDirectory, 'frontend', 'script.js'), 'utf8');
		expect(script).toContain('data:audio/wave');
		expect(readFileSync(join(outDirectory, 'frontend', 'styles.css'), 'utf8').length).toBeGreaterThan(0);
	});
});
