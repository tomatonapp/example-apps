/**
 * Writes the frame's sounds, each made by `sounds.ts`, as WAV files in this
 * folder.
 *
 *   node example-apps/penguin-floe/fe/asset/sounds/write.ts
 *
 * Run it after changing anything in this folder:
 * `test/sounds.test.ts` fails when the files are out of date.
 */
import { writeFileSync } from 'node:fs';
import { SOUNDS } from './sounds.ts';
import { toWavBytes } from './wav.ts';

/** The bytes of each WAV file this folder holds, by its file name. */
export const soundFiles = (): Readonly<Record<string, Uint8Array>> =>
	Object.fromEntries(Object.entries(SOUNDS).map(([fileName, makeSound]) => [fileName, toWavBytes(makeSound())]));

// Only when run as a program: the test imports this file for `soundFiles`.
if (process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/'))) {
	for (const [fileName, bytes] of Object.entries(soundFiles())) {
		writeFileSync(new URL(fileName, import.meta.url), bytes);
		console.log(`wrote fe/asset/sounds/${fileName} (${bytes.byteLength} bytes)`);
	}
}
