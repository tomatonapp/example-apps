/**
 * The frame's sounds: the files are what `write.ts` writes, every file is
 * listed in `index.ts` and nothing else is, and each sound's hit, the start
 * of its loudest 2 ms, is where `SOUND_HITS` says.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SOUND_HITS, SOUND_NAMES } from '../fe/asset/sounds/index.ts';
import { SOUNDS } from '../fe/asset/sounds/sounds.ts';
import { SAMPLE_RATE, type Samples } from '../fe/asset/sounds/synthesis.ts';
import { soundFiles } from '../fe/asset/sounds/write.ts';

const SOUNDS_FOLDER = new URL('../fe/asset/sounds/', import.meta.url);

/** Where the loudest 2 ms of `samples` start, in seconds. */
const hitOf = (samples: Samples): number => {
	const window = Math.round(0.002 * SAMPLE_RATE);
	let loudest = 0;
	let hit = 0;
	for (let start = 0; start + window <= samples.length; start++) {
		let energy = 0;
		for (let index = start; index < start + window; index++) {
			energy += (samples[index] ?? 0) ** 2;
		}
		if (energy > loudest) {
			loudest = energy;
			hit = start;
		}
	}
	return hit / SAMPLE_RATE;
};

describe("the frame's sounds", () => {
	it('are the files write.ts writes', () => {
		for (const [fileName, bytes] of Object.entries(soundFiles())) {
			expect(new Uint8Array(readFileSync(new URL(fileName, SOUNDS_FOLDER))), fileName).toEqual(bytes);
		}
	});

	it('are every file of the folder, each listed by its name', () => {
		const files = readdirSync(SOUNDS_FOLDER).filter((name) => name.endsWith('.wav'));
		expect(files.sort()).toEqual(Object.keys(SOUNDS).sort());
		expect([...SOUND_NAMES].sort()).toEqual(files.map((name) => name.replace('.wav', '')).sort());
	});

	it.each(SOUND_NAMES)('%s has its hit where SOUND_HITS says, to the millisecond', (name) => {
		const make = SOUNDS[`${name}.wav`];
		expect(make).toBeDefined();
		expect(Math.abs(hitOf((make as () => Samples)()) - SOUND_HITS[name])).toBeLessThan(0.001);
	});
});
