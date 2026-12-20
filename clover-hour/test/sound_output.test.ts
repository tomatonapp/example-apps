/**
 * The sound output (`fe/view/sound_output.ts`), with a stand-in for Web
 * Audio: nothing until it is first opened, which makes the audio once; each
 * sound is the notes it is made of, several at once up to a limit, through a
 * limiter; and every sound cut off for a view drawn at once or a skipped view
 * change. Every cue the timeline may play has a sound that is made.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOST_SOUNDS_AT_ONCE, NOTES, makeSoundOutput } from '../fe/view/sound_output.ts';
import type { SoundName } from '../fe/view/view_change_timeline.ts';

const SOUND_NAMES: ReadonlyArray<SoundName> = ['buzz', 'bonk', 'sip', 'bloom', 'open', 'chime'];

/** What the stand-in for Web Audio was asked. */
interface Heard {
	contexts: number;
	resumes: number;
	limiters: number;
	oscillators: Array<{ started: number; scheduledStops: number; cutOffs: number; type: string; ended: Array<() => void>; connectedTo: unknown }>;
	peaks: Array<number>;
}

let heard: Heard;

class FakeParam {
	value = 0;
	readonly values: Array<number> = [];
	setValueAtTime(value: number): void {
		this.values.push(value);
	}
	exponentialRampToValueAtTime(value: number): void {
		this.values.push(value);
	}
}

class FakeAudioContext {
	currentTime = 10;
	destination = { name: 'speakers' };
	constructor() {
		heard.contexts++;
	}
	resume(): Promise<void> {
		heard.resumes++;
		return Promise.resolve();
	}
	createDynamicsCompressor() {
		heard.limiters++;
		return { threshold: new FakeParam(), knee: new FakeParam(), ratio: new FakeParam(), attack: new FakeParam(), release: new FakeParam(), connect: () => undefined };
	}
	createGain() {
		const gain = new FakeParam();
		return {
			gain,
			connect: (_: unknown) => {
				heard.peaks.push(Math.max(...gain.values));
			},
		};
	}
	createOscillator() {
		const record = { started: 0, scheduledStops: 0, cutOffs: 0, type: '', ended: [] as Array<() => void>, connectedTo: undefined as unknown };
		heard.oscillators.push(record);
		const oscillator = {
			frequency: new FakeParam(),
			set type(value: string) {
				record.type = value;
			},
			connect: (target: unknown) => {
				record.connectedTo = target;
			},
			start: () => {
				record.started++;
			},
			// a stop with a time is the note's own end; a stop with none cuts it off
			stop: (when?: number) => {
				if (when === undefined) {
					record.cutOffs++;
				} else {
					record.scheduledStops++;
				}
			},
			addEventListener: (_: string, listener: () => void) => {
				record.ended.push(listener);
			},
		};
		return oscillator;
	}
}

beforeEach(() => {
	heard = { contexts: 0, resumes: 0, limiters: 0, oscillators: [], peaks: [] };
	vi.stubGlobal('AudioContext', FakeAudioContext);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('what the sounds are made of', () => {
	it('is notes for each sound the timeline plays, each within the range a speaker plays well and a loudness that cannot clip alone', () => {
		expect(Object.keys(NOTES).sort()).toEqual([...SOUND_NAMES].sort());
		for (const name of SOUND_NAMES) {
			expect(NOTES[name].length, name).toBeGreaterThan(0);
			for (const note of NOTES[name]) {
				expect(note.from, name).toBeGreaterThan(20);
				expect(note.to, name).toBeGreaterThan(20);
				expect(note.from, name).toBeLessThan(5000);
				expect(note.length, name).toBeGreaterThan(0);
				expect(note.length + note.at, name).toBeLessThan(2);
				expect(note.loudness, name).toBeGreaterThan(0);
				expect(note.loudness, name).toBeLessThanOrEqual(0.3);
			}
		}
	});
});

describe('the sound output', () => {
	it('makes nothing, and plays nothing, until it is opened', () => {
		const output = makeSoundOutput();
		output.play({ sound: 'sip' });
		output.cutOffAll();
		output.resume();
		expect(heard.contexts).toBe(0);
		expect(heard.oscillators).toHaveLength(0);
	});

	it('makes its audio once, however many times it is opened, with a limiter before the speakers', () => {
		const output = makeSoundOutput();
		output.open();
		output.open();
		expect(heard.contexts).toBe(1);
		expect(heard.limiters).toBe(1);
		expect(heard.oscillators).toHaveLength(0);
	});

	it.each(SOUND_NAMES)('plays %s as an oscillator for each of its notes, each started and stopped', (name) => {
		const output = makeSoundOutput();
		output.open();
		output.play({ sound: name });
		expect(heard.oscillators).toHaveLength(NOTES[name].length);
		expect(heard.oscillators.map((oscillator) => oscillator.type)).toEqual(NOTES[name].map((note) => note.wave));
		expect(heard.oscillators.every((oscillator) => oscillator.started === 1 && oscillator.scheduledStops === 1)).toBe(true);
		expect(heard.resumes).toBeGreaterThan(0);
	});

	it('plays a sound softer by its volume, and not louder than it was made, nor below nothing', () => {
		const output = makeSoundOutput();
		output.open();
		output.play({ sound: 'bonk', volume: 1 });
		output.play({ sound: 'bonk', volume: 0.5 });
		output.play({ sound: 'bonk', volume: 7 });
		output.play({ sound: 'bonk', volume: -2 });
		const [loud, soft, tooLoud, belowNothing] = heard.peaks;
		expect(soft).toBeCloseTo((loud ?? 0) / 2);
		expect(tooLoud).toBeCloseTo(loud ?? 0);
		expect(belowNothing).toBeLessThan(0.001);
	});

	it('plays several sounds at once, and cuts off the one that started first when one more than the limit is played', () => {
		const output = makeSoundOutput();
		output.open();
		for (let count = 0; count < MOST_SOUNDS_AT_ONCE; count++) {
			output.play({ sound: 'bonk' });
		}
		expect(heard.oscillators.every((oscillator) => oscillator.cutOffs === 0)).toBe(true);
		output.play({ sound: 'bonk' });
		expect(heard.oscillators[0]?.cutOffs).toBe(1);
		expect(heard.oscillators.slice(1).every((oscillator) => oscillator.cutOffs === 0)).toBe(true);
	});

	it('does not count a sound that has ended among those playing', () => {
		const output = makeSoundOutput();
		output.open();
		for (let count = 0; count < MOST_SOUNDS_AT_ONCE; count++) {
			output.play({ sound: 'bonk' });
		}
		heard.oscillators[0]?.ended.forEach((listener) => listener());
		output.play({ sound: 'bonk' });
		expect(heard.oscillators.every((oscillator) => oscillator.cutOffs === 0)).toBe(true);
	});

	it('cuts off every sound playing', () => {
		const output = makeSoundOutput();
		output.open();
		output.play({ sound: 'chime' });
		output.play({ sound: 'bloom' });
		output.cutOffAll();
		expect(heard.oscillators.every((oscillator) => oscillator.cutOffs === 1)).toBe(true);
		output.cutOffAll();
		expect(heard.oscillators.every((oscillator) => oscillator.cutOffs === 1)).toBe(true);
	});

	it('lets audio the browser held go on after a press', () => {
		const output = makeSoundOutput();
		output.open();
		const before = heard.resumes;
		output.resume();
		expect(heard.resumes).toBe(before + 1);
	});
});
