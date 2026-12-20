/**
 * The sounds the frame may play, by name, and where each one's hit falls. A
 * sound `write.ts` writes is listed here too, so that the frame can play it.
 */
import bump from './bump.wav';
import fish from './fish.wav';
import result from './result.wav';
import slide from './slide.wav';
import splash from './splash.wav';

/** Each sound's file, as the data: URL it is built into the script as, by the sound's name (its file's name without `.wav`). */
export const SOUND_FILES = {
	slide,
	bump,
	fish,
	splash,
	result,
} as const;

export type SoundName = keyof typeof SOUND_FILES;

/** The name of every sound, in the order of `SOUND_FILES`. */
export const SOUND_NAMES = Object.keys(SOUND_FILES) as ReadonlyArray<SoundName>;

/**
 * Where each sound's hit falls, in seconds from its start: the start of its
 * loudest 2 ms, which `test/sounds.test.ts` measures in the files. A cue
 * says when its sound's hit lands, and the sound starts that long before.
 *
 * | sound  | its hit                                        |
 * |--------|------------------------------------------------|
 * | slide  | the hiss at its fullest                        |
 * | bump   | the bonk                                       |
 * | fish   | the second chirp                               |
 * | splash | the splash                                     |
 * | result | the chord, after four bells that run up to it  |
 */
export const SOUND_HITS: Readonly<Record<SoundName, number>> = {
	slide: 0.045,
	bump: 0.005,
	fish: 0.121,
	splash: 0.036,
	result: 0.527,
};
