/**
 * Playing Clover Hour's sounds with the Web Audio API, several at once: the
 * cues of a view change (`view_change_timeline.ts`) may overlap, so each sound
 * plays over those playing until it ends, up to `MOST_SOUNDS_AT_ONCE`, beyond
 * which the oldest is cut off. They are played through a limiter, so that
 * many at once do not clip.
 *
 * The frame may load nothing, so each sound is made here, by oscillators and
 * envelopes, when it is played: no file of sound is inside the script.
 *
 * A browser lets a page make sound only after a press, so the audio the
 * sounds are played through is made when the frame first opens it (`open`),
 * which it does when a `show` says sound is on and again at each press in
 * the frame (`frame.tsx`). In Chrome a press on the page that holds the frame
 * is enough, as that page lets the frame play (`allow="autoplay"`), unless the
 * browser asks for a press in the frame itself, as Chrome does on Android;
 * `resume` lets audio that was held go on then.
 */
import type { SoundName } from './view_change_timeline.ts';

/** The most sounds played at once: one more cuts off the one that started first. */
export const MOST_SOUNDS_AT_ONCE = 12;

/** A sound to play, by its name, as loud as `volume` says, from 0 to 1 of its own loudness (1 when not given). */
export interface SoundToPlay {
	readonly sound: SoundName;
	readonly volume?: number;
}

/** What the frame plays its sounds through: nothing until it is first opened, which makes the audio they are played through. */
export interface SoundOutput {
	/** Makes the audio the sounds are played through, if it is not made yet, and plays nothing. */
	readonly open: () => void;
	/** Plays a sound over the sounds playing; nothing before the audio is made. */
	readonly play: (soundToPlay: SoundToPlay) => void;
	/** Cuts off every sound playing, as a view drawn at once or a skipped view change does. */
	readonly cutOffAll: () => void;
	/** Lets audio the browser held go on: after a press, which a browser lets a page make sound after. */
	readonly resume: () => void;
}

/** One note of a sound: an oscillator that starts `at` seconds in, rises or falls from `from` to `to` hertz, and swells and dies away. */
interface Note {
	readonly wave: OscillatorType;
	readonly from: number;
	readonly to: number;
	readonly at: number;
	readonly length: number;
	readonly loudness: number;
}

/** What each sound is made of, note by note. */
export const NOTES: Readonly<Record<SoundName, ReadonlyArray<Note>>> = {
	buzz: [
		{ wave: 'sawtooth', from: 150, to: 210, at: 0, length: 0.7, loudness: 0.07 },
		{ wave: 'sawtooth', from: 154, to: 214, at: 0, length: 0.7, loudness: 0.05 },
	],
	bonk: [{ wave: 'sine', from: 260, to: 90, at: 0, length: 0.22, loudness: 0.22 }],
	sip: [
		{ wave: 'sine', from: 660, to: 880, at: 0, length: 0.1, loudness: 0.16 },
		{ wave: 'sine', from: 990, to: 1320, at: 0.08, length: 0.14, loudness: 0.14 },
	],
	bloom: [
		{ wave: 'triangle', from: 523, to: 523, at: 0, length: 0.5, loudness: 0.12 },
		{ wave: 'triangle', from: 659, to: 659, at: 0.06, length: 0.5, loudness: 0.1 },
		{ wave: 'triangle', from: 784, to: 784, at: 0.12, length: 0.55, loudness: 0.1 },
	],
	open: [
		{ wave: 'sine', from: 440, to: 600, at: 0, length: 0.25, loudness: 0.08 },
		{ wave: 'sine', from: 330, to: 250, at: 0.12, length: 0.25, loudness: 0.05 },
	],
	chime: [
		{ wave: 'sine', from: 523, to: 523, at: 0, length: 0.5, loudness: 0.14 },
		{ wave: 'sine', from: 659, to: 659, at: 0.14, length: 0.5, loudness: 0.14 },
		{ wave: 'sine', from: 784, to: 784, at: 0.28, length: 0.5, loudness: 0.14 },
		{ wave: 'sine', from: 1047, to: 1047, at: 0.42, length: 0.9, loudness: 0.16 },
	],
};

/** The audio the sounds are played through, once it is made. */
interface AudioOutput {
	readonly play: (soundToPlay: SoundToPlay) => void;
	readonly cutOffAll: () => void;
	readonly resume: () => void;
}

/** What the sounds of `context` are played through: a limiter before its speakers, which keeps many sounds at once from clipping. */
const makeLimiter = (context: AudioContext): AudioNode => {
	const limiter = context.createDynamicsCompressor();
	limiter.threshold.value = -6;
	limiter.knee.value = 6;
	limiter.ratio.value = 12;
	limiter.attack.value = 0.002;
	limiter.release.value = 0.15;
	limiter.connect(context.destination);
	return limiter;
};

/** Starts the notes of `soundToPlay` now, through `destination`, and gives the oscillators, to cut them off with. */
const startNotes = ({ context, destination, soundToPlay }: { readonly context: AudioContext; readonly destination: AudioNode; readonly soundToPlay: SoundToPlay }): ReadonlyArray<OscillatorNode> => {
	void context.resume();
	const volume = Math.max(0, Math.min(1, soundToPlay.volume ?? 1));
	return NOTES[soundToPlay.sound].map((note) => {
		const start = context.currentTime + note.at;
		const oscillator = context.createOscillator();
		oscillator.type = note.wave;
		oscillator.frequency.setValueAtTime(note.from, start);
		oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, note.to), start + note.length);
		const gain = context.createGain();
		gain.gain.setValueAtTime(0.0001, start);
		gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, note.loudness * volume), start + Math.min(0.03, note.length / 4));
		gain.gain.exponentialRampToValueAtTime(0.0001, start + note.length);
		oscillator.connect(gain);
		gain.connect(destination);
		oscillator.start(start);
		oscillator.stop(start + note.length + 0.05);
		return oscillator;
	});
};

/** The audio the sounds are played through. */
const makeAudioOutput = (): AudioOutput => {
	const context = new AudioContext();
	const destination = makeLimiter(context);
	/** The sounds playing, each as its oscillators, from the one that started first. */
	let playing: ReadonlyArray<ReadonlyArray<OscillatorNode>> = [];
	const cutOffAll = (): void => {
		for (const sound of playing) {
			for (const oscillator of sound) {
				try {
					oscillator.stop();
				} catch {
					// an oscillator that has stopped already
				}
			}
		}
		playing = [];
	};
	const play = (soundToPlay: SoundToPlay): void => {
		const [oldest, ...others] = playing;
		if (oldest !== undefined && playing.length >= MOST_SOUNDS_AT_ONCE) {
			for (const oscillator of oldest) {
				oscillator.stop();
			}
			playing = others;
		}
		const sound = startNotes({ context, destination, soundToPlay });
		sound[0]?.addEventListener('ended', () => {
			playing = playing.filter((other) => other !== sound);
		});
		playing = [...playing, sound];
	};
	return { play, cutOffAll, resume: () => void context.resume() };
};

/** What the sounds are played through; the audio is made the first time it is opened. */
export const makeSoundOutput = (): SoundOutput => {
	let audio: AudioOutput | undefined;
	return {
		open: () => {
			audio ??= makeAudioOutput();
		},
		play: (soundToPlay) => audio?.play(soundToPlay),
		cutOffAll: () => audio?.cutOffAll(),
		resume: () => audio?.resume(),
	};
};
