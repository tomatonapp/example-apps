/**
 * Writes the tomaton and its agents as the JSON files that are run.
 *
 *   node example-apps/penguin-floe/schema-src/write.ts
 *
 * Run it after changing anything in this folder. A test fails when the
 * files are out of date.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { penguinFloeTomaton } from './tomaton.ts';
import { AGENTS } from './agents/index.ts';

/** The text of a JSON file as it is written: tabs, and a line break at the end. */
const jsonText = (value: unknown): string => `${JSON.stringify(value, null, '\t')}\n`;

/** The text of each file this folder generates, by its path inside `schema/`: the tomaton, and each agent in `agents/`, by its number. */
export const schemaFiles = (): Readonly<Record<string, string>> => ({
	'tomaton.json': jsonText(penguinFloeTomaton()),
	...Object.fromEntries(AGENTS.map(({ makeAgent }, number) => [`agents/${number}.json`, jsonText(makeAgent())])),
});

// Only when run as a program: the test imports this file for `schemaFiles`.
if (process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/'))) {
	mkdirSync(new URL('../schema/agents/', import.meta.url), { recursive: true });
	for (const [name, text] of Object.entries(schemaFiles())) {
		writeFileSync(new URL(`../schema/${name}`, import.meta.url), text);
		console.log(`wrote schema/${name}`);
	}
}
