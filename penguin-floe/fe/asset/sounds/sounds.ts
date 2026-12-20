/**
 * The frame's sounds, by the name of the file each is written to, and how
 * each is made from tones, noise and envelopes (`synthesis.ts`): a penguin
 * sliding on the ice, a bump of one penguin into another, a chirp for a
 * penguin that stops on fish, a splash for a penguin lost in a fault, and
 * bells at the end of the session.
 *
 * Each is short, starts and ends at silence, and keeps most of what it is
 * made of between 300 Hz and 5 kHz, which a laptop's speakers play.
 */
import {
	type Curve,
	type Samples,
	bandPassed,
	glidingPhase,
	heldEnvelope,
	highPassed,
	makeRandomNumbers,
	mixed,
	noise,
	readyForFile,
	steadyPhase,
	strikeEnvelope,
	sweptBandPassed,
	tone,
	withEnvelope,
} from './synthesis.ts';

/** The frequencies of the notes the sounds play, in hertz, all in D major. */
const NOTE = { A4: 440, D5: 587.33, Fs5: 739.99, A5: 880, D6: 1174.66, E6: 1318.51, Fs6: 1479.98, A6: 1760 } as const;

/** The seed of the noise of each sound that has noise in it. */
const NOISE_SEED = { slide: 71, bump: 75, splash: 79 } as const;

/** How loud a sound of every view change (the slide and the bump) is over its loudest 50 ms, in decibels below full scale. */
const FREQUENT_DECIBELS = -16;
/** How loud any other sound is over its loudest 50 ms. */
const OCCASIONAL_DECIBELS = -13;
/** Below this frequency, in hertz, a laptop's speakers give out little. */
const SMALL_SPEAKER_CUTOFF = 250;
/** `samples` with what lies below `cutoff` hertz taken out steeply. */
const withoutLowTones = ({ samples, cutoff }: { readonly samples: Samples; readonly cutoff: number }): Samples => highPassed({ samples: highPassed({ samples, cutoff }), cutoff });

/** A bell on `frequency`: a clear tone with a bell's partials, dying away in about `decay` seconds. */
const bellNote = ({ frequency, seconds, decay }: { readonly frequency: number; readonly seconds: number; readonly decay: number }): Samples =>
	tone({
		seconds,
		phaseAt: steadyPhase(frequency),
		partials: [
			{ ratio: 1, gain: 1, envelope: strikeEnvelope({ attack: 0.0015, decay }) },
			{ ratio: 2.0, gain: 0.45, envelope: strikeEnvelope({ attack: 0.001, decay: decay * 0.6 }) },
			{ ratio: 2.76, gain: 0.3, envelope: strikeEnvelope({ attack: 0.001, decay: decay * 0.4 }) },
			{ ratio: 5.4, gain: 0.12, envelope: strikeEnvelope({ attack: 0.0008, decay: decay * 0.2 }) },
		],
	});

/** A roar of `seconds` of noise round `center` hertz, swelling and fading by `envelope`. */
const roar = ({ seed, seconds, center, quality, envelope }: { readonly seed: number; readonly seconds: number; readonly center: number; readonly quality: number; readonly envelope: Curve }): Samples =>
	withEnvelope({ samples: bandPassed({ samples: noise({ seconds, nextRandom: makeRandomNumbers(seed) }), center, quality }), envelope });

/** slide.wav: a penguin slides on its belly over the ice: a hiss that rises and thins as it goes. */
const iceSlide = (): Samples =>
	readyForFile({
		samples: withoutLowTones({
			samples: withEnvelope({
				samples: sweptBandPassed({ samples: noise({ seconds: 0.5, nextRandom: makeRandomNumbers(NOISE_SEED.slide) }), centerAt: (time) => 2200 + 3600 * time, quality: 2.2 }),
				envelope: heldEnvelope({ attack: 0.012, hold: 0.18, release: 0.28 }),
			}),
			cutoff: SMALL_SPEAKER_CUTOFF,
		}),
		loudestWindowDecibels: FREQUENT_DECIBELS,
		fadeOut: 0.08,
	});

/** bump.wav: one penguin bumps into another: a soft, round bonk that falls, with a pat of noise on it. */
const penguinBump = (): Samples =>
	readyForFile({
		samples: withoutLowTones({
			samples: mixed({
				seconds: 0.3,
				parts: [
					{ samples: tone({ seconds: 0.26, phaseAt: glidingPhase({ from: NOTE.D5, to: NOTE.A4, seconds: 0.1 }), partials: [{ ratio: 1, gain: 1, envelope: strikeEnvelope({ attack: 0.002, decay: 0.06 }) }, { ratio: 2, gain: 0.35, envelope: strikeEnvelope({ attack: 0.001, decay: 0.03 }) }] }), at: 0, gain: 1 },
					{ samples: roar({ seed: NOISE_SEED.bump, seconds: 0.05, center: 1400, quality: 1.4, envelope: strikeEnvelope({ attack: 0.001, decay: 0.01 }) }), at: 0, gain: 0.5 },
				],
			}),
			cutoff: SMALL_SPEAKER_CUTOFF,
		}),
		loudestWindowDecibels: FREQUENT_DECIBELS,
		fadeOut: 0.06,
	});

/** fish.wav: a penguin stops on a fishing hole: two quick chirps that rise, the second the higher. */
const fishChirp = (): Samples =>
	readyForFile({
		samples: mixed({
			seconds: 0.45,
			parts: [
				{ samples: tone({ seconds: 0.12, phaseAt: glidingPhase({ from: NOTE.A5, to: NOTE.D6, seconds: 0.08 }), partials: [{ ratio: 1, gain: 1, envelope: heldEnvelope({ attack: 0.004, hold: 0.04, release: 0.05 }) }] }), at: 0, gain: 0.8 },
				{ samples: tone({ seconds: 0.3, phaseAt: glidingPhase({ from: NOTE.D6, to: NOTE.Fs6, seconds: 0.08 }), partials: [{ ratio: 1, gain: 1, envelope: strikeEnvelope({ attack: 0.004, decay: 0.09 }) }, { ratio: 2, gain: 0.2, envelope: strikeEnvelope({ attack: 0.002, decay: 0.04 }) }] }), at: 0.11, gain: 1 },
			],
		}),
		loudestWindowDecibels: OCCASIONAL_DECIBELS,
		fadeOut: 0.08,
	});

/** splash.wav: a penguin is lost in the water: a splash of noise that falls away, under a note that sinks. */
const waterSplash = (): Samples =>
	readyForFile({
		samples: withoutLowTones({
			samples: mixed({
				seconds: 0.7,
				parts: [
					{ samples: withEnvelope({ samples: sweptBandPassed({ samples: noise({ seconds: 0.6, nextRandom: makeRandomNumbers(NOISE_SEED.splash) }), centerAt: (time) => 3200 - 3000 * time, quality: 0.9 }), envelope: strikeEnvelope({ attack: 0.003, decay: 0.12 }) }), at: 0, gain: 1 },
					{ samples: tone({ seconds: 0.4, phaseAt: glidingPhase({ from: NOTE.A5, to: NOTE.A4, seconds: 0.3 }), partials: [{ ratio: 1, gain: 1, envelope: heldEnvelope({ attack: 0.01, hold: 0.12, release: 0.2 }) }] }), at: 0.02, gain: 0.45 },
				],
			}),
			cutoff: SMALL_SPEAKER_CUTOFF,
		}),
		loudestWindowDecibels: OCCASIONAL_DECIBELS,
		fadeOut: 0.15,
	});

/** The notes of result.wav: four bells that run up, then the chord held. */
const RESULT_NOTES: ReadonlyArray<{ readonly frequency: number; readonly at: number; readonly decay: number; readonly gain: number }> = [
	{ frequency: NOTE.D5, at: 0, decay: 0.12, gain: 0.6 },
	{ frequency: NOTE.Fs5, at: 0.12, decay: 0.12, gain: 0.62 },
	{ frequency: NOTE.A5, at: 0.24, decay: 0.12, gain: 0.64 },
	{ frequency: NOTE.D6, at: 0.36, decay: 0.12, gain: 0.66 },
	{ frequency: NOTE.D6, at: 0.52, decay: 0.4, gain: 0.8 },
	{ frequency: NOTE.Fs6, at: 0.52, decay: 0.4, gain: 0.6 },
	{ frequency: NOTE.A6, at: 0.52, decay: 0.35, gain: 0.5 },
	{ frequency: NOTE.A4, at: 0.52, decay: 0.4, gain: 0.3 },
];

/** result.wav: the session is over: four bells run up to a chord, which rings out. */
const finishChime = (): Samples =>
	readyForFile({
		samples: mixed({ seconds: 1.5, parts: RESULT_NOTES.map(({ frequency, at, decay, gain }) => ({ samples: bellNote({ frequency, seconds: 1.5 - at, decay }), at, gain })) }),
		loudestWindowDecibels: OCCASIONAL_DECIBELS,
		fadeOut: 0.3,
	});

/** Each of the frame's sounds, by the name of its file: the function that makes it. */
export const SOUNDS: Readonly<Record<string, () => Samples>> = {
	'slide.wav': iceSlide,
	'bump.wav': penguinBump,
	'fish.wav': fishChirp,
	'splash.wav': waterSplash,
	'result.wav': finishChime,
};
