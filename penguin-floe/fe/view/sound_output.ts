/**
 * Playing Penguin Floe's sounds (`fe/asset/sounds`) with the Web Audio
 * API, several at once: the cues of a view change (`view_change_timeline.ts`)
 * may overlap, as two rings caught one after the other do, so each sound plays
 * over those playing until it ends, up to `MOST_SOUNDS_AT_ONCE`, beyond which
 * the oldest is cut off. They are played through a limiter, so that many at
 * once do not clip. A sound may be played softer than its file
 * (`SoundToPlay`), and always at the speed it was made.
 *
 * The frame may load nothing, a sound included: its policy has no
 * `media-src`, so an `<audio>` of a data: URL would be refused. Each sound
 * is inside the script as a data: URL, and decoded here, from its bytes,
 * into audio the frame plays itself.
 *
 * A browser lets a page make sound only after a press, so the audio the
 * sounds are played through is made when the frame first opens it
 * (`open`), which it does when a `show` says sound is on and again at each
 * press in the frame (`frame.tsx`). In Chrome a press on the page that holds
 * the frame is enough, as that page lets the frame play
 * (`allow="autoplay"`), unless the browser asks for a press in the frame
 * itself, as Chrome does on Android; `resume` lets audio that was held go
 * on then.
 */
import type { SoundName } from '../asset/sounds/index.ts';

/** The most sounds played at once: one more cuts off the one that started first. */
export const MOST_SOUNDS_AT_ONCE = 12;

/** Each sound's file by its name, as the data: URL it is inside the script as (`SOUND_FILES` of `fe/asset/sounds/index.ts`). */
export type SoundFiles = Readonly<Record<SoundName, string>>;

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
	/** Cuts off every sound playing, and one waiting to be decoded, as a view drawn at once or a skipped view change does. */
	readonly cutOffAll: () => void;
	/** Lets audio the browser held go on: after a press, which a browser lets a page make sound after. */
	readonly resume: () => void;
}

/** The audio the sounds are played through, once it is made. */
interface AudioOutput {
	/** Plays a sound over the sounds playing. A sound not decoded yet is played as soon as it is, unless another is asked for, or every sound is cut off, first. */
	readonly play: (soundToPlay: SoundToPlay) => void;
	/** Cuts off every sound playing, and one waiting to be decoded. */
	readonly cutOffAll: () => void;
	readonly resume: () => void;
}

/** A sound once it is decoded: its name, and the audio it was decoded into. */
interface DecodedSound {
	readonly sound: SoundName;
	readonly buffer: AudioBuffer;
}

/** The bytes of a file inside the script as a data: URL in base64, as esbuild's `dataurl` loader gives a binary file. Throws for a data: URL that is not in base64. */
const readBase64DataUrl = (dataUrl: string): ArrayBuffer => {
	const comma = dataUrl.indexOf(',');
	if (comma === -1 || !dataUrl.slice(0, comma).endsWith(';base64')) {
		throw new Error(`a sound is not inside the script in base64: ${dataUrl.slice(0, 40)}…`);
	}
	const text = atob(dataUrl.slice(comma + 1));
	return Uint8Array.from(text, (character) => character.charCodeAt(0)).buffer;
};

/** Starts decoding every sound of `soundFiles` in `context`, and has `onDecoded` called with each when it is ready; one that cannot be read or decoded is reported and left out. */
const startDecodingSounds = ({
	context,
	soundFiles,
	onDecoded,
}: {
	readonly context: AudioContext;
	readonly soundFiles: SoundFiles;
	readonly onDecoded: (decodedSound: DecodedSound) => void;
}): void => {
	for (const [sound, file] of Object.entries(soundFiles) as ReadonlyArray<[SoundName, string]>) {
		Promise.resolve()
			.then(() => context.decodeAudioData(readBase64DataUrl(file)))
			.then(
				(buffer) => onDecoded({ sound, buffer }),
				(error: unknown) => console.error(`the sound "${sound}" cannot be decoded`, error),
			);
	}
};

/** What the sounds of `context` are played through: a limiter before its speakers, which keeps many sounds at once from clipping. */
const makeLimiter = (context: AudioContext): AudioNode => {
	const limiter = context.createDynamicsCompressor();
	limiter.threshold.value = -3;
	limiter.knee.value = 3;
	limiter.ratio.value = 12;
	limiter.attack.value = 0.002;
	limiter.release.value = 0.15;
	limiter.connect(context.destination);
	return limiter;
};

/** What a sound played as loud as `volume` is connected to: `destination` itself at its full loudness, and otherwise a gain before it. */
const destinationAt = ({ context, destination, volume }: { readonly context: AudioContext; readonly destination: AudioNode; readonly volume: number }): AudioNode => {
	if (volume === 1) {
		return destination;
	}
	const gain = context.createGain();
	gain.gain.value = Math.max(0, Math.min(1, volume));
	gain.connect(destination);
	return gain;
};

/** Starts playing `buffer` through `destination`, as loud as `soundToPlay` asks, and gives what plays it, to cut it off with. */
const startPlaying = ({
	context,
	destination,
	buffer,
	soundToPlay,
}: {
	readonly context: AudioContext;
	readonly destination: AudioNode;
	readonly buffer: AudioBuffer;
	readonly soundToPlay: SoundToPlay;
}): AudioBufferSourceNode => {
	void context.resume();
	const source = context.createBufferSource();
	source.buffer = buffer;
	source.connect(destinationAt({ context, destination, volume: soundToPlay.volume ?? 1 }));
	source.start();
	return source;
};

/** The audio the sounds are played through, which starts decoding them all. */
const makeAudioOutput = (soundFiles: SoundFiles): AudioOutput => {
	const context = new AudioContext();
	const destination = makeLimiter(context);
	const buffers = new Map<SoundName, AudioBuffer>();
	/** The sounds playing, from the one that started first. */
	let playing: ReadonlyArray<AudioBufferSourceNode> = [];
	/** The sound asked for last while it was not decoded yet: it is played as soon as it is. */
	let waiting: SoundToPlay | undefined;
	const cutOffAll = (): void => {
		for (const source of playing) {
			source.stop();
		}
		playing = [];
		waiting = undefined;
	};
	const play = (soundToPlay: SoundToPlay): void => {
		const buffer = buffers.get(soundToPlay.sound);
		if (buffer === undefined) {
			waiting = soundToPlay;
			return;
		}
		const [oldest, ...others] = playing;
		if (oldest !== undefined && playing.length >= MOST_SOUNDS_AT_ONCE) {
			oldest.stop();
			playing = others;
		}
		const source = startPlaying({ context, destination, buffer, soundToPlay });
		source.addEventListener('ended', () => {
			playing = playing.filter((other) => other !== source);
		});
		playing = [...playing, source];
	};
	startDecodingSounds({
		context,
		soundFiles,
		onDecoded: ({ sound, buffer }) => {
			buffers.set(sound, buffer);
			if (waiting?.sound === sound) {
				const soundToPlay = waiting;
				waiting = undefined;
				play(soundToPlay);
			}
		},
	});
	const resume = (): void => {
		void context.resume();
	};
	return { play, cutOffAll, resume };
};

/** What the sounds of `soundFiles` are played through; the audio is made the first time it is opened. */
export const makeSoundOutput = (soundFiles: SoundFiles): SoundOutput => {
	let audio: AudioOutput | undefined;
	return {
		open: () => {
			audio ??= makeAudioOutput(soundFiles);
		},
		play: (soundToPlay) => audio?.play(soundToPlay),
		cutOffAll: () => audio?.cutOffAll(),
		resume: () => audio?.resume(),
	};
};
