/**
 * The sound output (`sound_output.ts`), with a stand-in for Web Audio:
 * nothing until it is first opened, which makes the audio once; several
 * sounds at once, up to a limit, through a limiter; every sound cut off for
 * a view drawn at once or a skipped view change; and every sound played at the
 * speed it was made.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SOUND_NAMES } from '../fe/asset/sounds/index.ts';
import { MOST_SOUNDS_AT_ONCE, makeSoundOutput, type SoundFiles } from '../fe/view/sound_output.ts';

/** Each sound as the script holds it, a data: URL in base64, whose bytes are the sound's name, which the stand-in decodes. */
const SOUND_FILES = Object.fromEntries(SOUND_NAMES.map((sound) => [sound, `data:audio/wav;base64,${btoa(sound)}`])) as SoundFiles;

/** What the stand-in for Web Audio was asked, for the tests of the sound output. */
interface FakeAudio {
	/** What was played, in order: "start <sound>" when a sound started, "stop <sound>" when it was cut off, "resume" when the audio was let go on. */
	readonly heard: ReadonlyArray<string>;
	/** How many outputs (`AudioContext`s) were made. */
	readonly outputCount: () => number;
	/** What each sound started was connected to, in order. */
	readonly connections: ReadonlyArray<string>;
	/** Finishes decoding every sound asked for so far, and waits until what waited for them has run. */
	readonly finishDecoding: () => Promise<void>;
	/** Lets the sound that started `place`-th (from 0) play to its end. */
	readonly endSound: (place: number) => void;
}

/** The audio the stand-in decodes a sound into: the sound's name. */
interface FakeAudioBuffer {
	readonly name: string;
}

/** Waits until what follows every promise settled so far has run. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Puts a stand-in for Web Audio's `AudioContext` in place before each test
 * of the `describe` it is called in, and takes it away after each. It
 * decodes a sound only when the test says (`finishDecoding`), keeps what was
 * started and cut off, and ends a sound only when the test says (`endSound`).
 */
const useFakeAudio = (): FakeAudio => {
	const heard: string[] = [];
	const connections: string[] = [];
	const unfinishedDecodings: Array<() => void> = [];
	const endings: Array<() => void> = [];
	let outputCount = 0;
	class FakeAudioContext {
		readonly destination = { name: 'speakers' };
		constructor() {
			outputCount += 1;
		}
		decodeAudioData(bytes: ArrayBuffer): Promise<FakeAudioBuffer> {
			return new Promise((resolve) => {
				unfinishedDecodings.push(() => resolve({ name: new TextDecoder().decode(bytes) }));
			});
		}
		resume(): Promise<void> {
			heard.push('resume');
			return Promise.resolve();
		}
		createDynamicsCompressor() {
			const parameter = () => ({ value: 0 });
			return { name: 'limiter', threshold: parameter(), knee: parameter(), ratio: parameter(), attack: parameter(), release: parameter(), connect: (to: { readonly name: string }) => connections.push(`limiter -> ${to.name}`) };
		}
		createGain() {
			const gain = { name: 'gain', gain: { value: 1 }, connect: (to: { readonly name: string }) => connections.push(`gain ${gain.gain.value} -> ${to.name}`) };
			return gain;
		}
		createBufferSource() {
			const listeners: Array<() => void> = [];
			const source = {
				buffer: undefined as FakeAudioBuffer | undefined,
				playbackRate: { value: 1 },
				connect: (to: { readonly name: string; readonly gain?: { readonly value: number } }): void => {
					connections.push(`${source.buffer?.name} -> ${to.name}${to.gain === undefined ? '' : ` ${to.gain.value}`}`);
				},
				addEventListener: (_type: 'ended', listener: () => void): void => {
					listeners.push(listener);
				},
				start: (): void => {
					heard.push(`start ${source.buffer?.name}${source.playbackRate.value === 1 ? '' : ` at ${Math.round(source.playbackRate.value * 1000) / 1000}x`}`);
					endings.push(() => {
						for (const listener of listeners) {
							listener();
						}
					});
				},
				stop: (): void => {
					heard.push(`stop ${source.buffer?.name}`);
				},
			};
			return source;
		}
	}
	beforeEach(() => {
		heard.length = 0;
		connections.length = 0;
		unfinishedDecodings.length = 0;
		endings.length = 0;
		outputCount = 0;
		vi.stubGlobal('AudioContext', FakeAudioContext);
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});
	const finishDecoding = async (): Promise<void> => {
		await settle();
		for (const finish of unfinishedDecodings.splice(0)) {
			finish();
		}
		await settle();
	};
	return { heard, connections, outputCount: () => outputCount, finishDecoding, endSound: (place) => endings[place]?.() };
};

describe('the sound output', () => {
	const audio = useFakeAudio();

	/** What was started and stopped, without the audio going on as each sound starts, which it does to be sure it plays. */
	const startsAndStops = (): ReadonlyArray<string> => audio.heard.filter((line) => line !== 'resume');

	/** An output opened, every sound decoded. */
	const opened = async () => {
		const soundOutput = makeSoundOutput(SOUND_FILES);
		soundOutput.open();
		await audio.finishDecoding();
		return soundOutput;
	};

	it('plays nothing and makes no audio before it is first opened', async () => {
		const soundOutput = makeSoundOutput(SOUND_FILES);
		soundOutput.play({ sound: 'slide' });
		await audio.finishDecoding();
		expect([startsAndStops(), audio.outputCount()]).toEqual([[], 0]);
	});

	it('opened, makes the audio once and plays nothing of its own', async () => {
		const soundOutput = await opened();
		soundOutput.open();
		expect([startsAndStops(), audio.outputCount()]).toEqual([[], 1]);
	});

	it('plays only the sound asked for last while the sounds are decoded, and nothing once cut off', async () => {
		const soundOutput = makeSoundOutput(SOUND_FILES);
		soundOutput.open();
		soundOutput.play({ sound: 'fish' });
		soundOutput.play({ sound: 'slide' });
		await audio.finishDecoding();
		expect(startsAndStops()).toEqual(['start slide']);
		const cut = makeSoundOutput(SOUND_FILES);
		cut.open();
		cut.play({ sound: 'fish' });
		cut.cutOffAll();
		await audio.finishDecoding();
		expect(startsAndStops()).toEqual(['start slide']);
	});

	it(`plays each sound over the ones playing, at most ${MOST_SOUNDS_AT_ONCE} at once, cutting off the one that started first`, async () => {
		const soundOutput = await opened();
		for (let count = 0; count < MOST_SOUNDS_AT_ONCE; count++) {
			soundOutput.play({ sound: 'slide' });
		}
		expect(startsAndStops().filter((line) => line.startsWith('stop'))).toEqual([]);
		soundOutput.play({ sound: 'bump' });
		expect(startsAndStops().slice(-2)).toEqual(['stop slide', 'start bump']);
	});

	it('counts no sound that has played to its end among those playing', async () => {
		const soundOutput = await opened();
		soundOutput.play({ sound: 'slide' });
		audio.endSound(0);
		for (let count = 0; count < MOST_SOUNDS_AT_ONCE; count++) {
			soundOutput.play({ sound: 'slide' });
		}
		expect(startsAndStops().filter((line) => line.startsWith('stop'))).toEqual([]);
	});

	it('cuts off every sound playing, as a view drawn at once or a skipped view change does, and plays the next sound asked for', async () => {
		const soundOutput = await opened();
		soundOutput.play({ sound: 'fish' });
		soundOutput.play({ sound: 'slide' });
		soundOutput.cutOffAll();
		soundOutput.play({ sound: 'bump' });
		expect(startsAndStops()).toEqual(['start fish', 'start slide', 'stop fish', 'stop slide', 'start bump']);
	});

	it('lets the audio go on when it is resumed, after a press', async () => {
		const soundOutput = await opened();
		const before = audio.heard.length;
		soundOutput.resume();
		expect(audio.heard.slice(before)).toEqual(['resume']);
	});

	it('plays a sound softer through a gain, and every sound at the speed it was made', async () => {
		const soundOutput = await opened();
		soundOutput.play({ sound: 'result', volume: 0.5 });
		soundOutput.play({ sound: 'fish', volume: 1 });
		soundOutput.play({ sound: 'bump' });
		expect([startsAndStops(), audio.connections.slice(1)]).toEqual([
			['start result', 'start fish', 'start bump'],
			['gain 0.5 -> limiter', 'result -> gain 0.5', 'fish -> limiter', 'bump -> limiter'],
		]);
	});

	it('plays every sound through a limiter before the speakers', async () => {
		const soundOutput = await opened();
		soundOutput.play({ sound: 'result' });
		expect(audio.connections).toEqual(['limiter -> speakers', 'result -> limiter']);
	});
});
