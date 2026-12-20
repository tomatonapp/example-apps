/**
 * What the frame's sounds are made of: tones, noise, envelopes and filters,
 * and how they are put together. A sound is a list of samples, numbers from
 * -1 to 1 taken SAMPLE_RATE times a second.
 *
 * Nothing here reads a clock or Math.random: noise comes from a seeded
 * sequence, so a sound is made of the same samples every time.
 */

/** Samples in one second of every sound. */
export const SAMPLE_RATE = 22050;

/** A sound: samples at SAMPLE_RATE, each from -1 to 1. */
export type Samples = Float64Array;

/** A value that changes with time, given in seconds from the start of a sound: an envelope, or the phase of a tone. */
export type Curve = (time: number) => number;

/** Below this frequency a sound only drifts, so `readyForFile` takes it out. */
const DRIFT_CUTOFF = 30;

/** How long every sound takes to fade in from silence, in seconds: short enough to keep a knock sharp. */
const FADE_IN_SECONDS = 0.001;

/** How many samples `seconds` of sound take. */
export const sampleCountOf = (seconds: number): number => Math.round(seconds * SAMPLE_RATE);

/** `seconds` of sound that follows `curve`, which is read once for each sample, in order. */
export const samplesOf = ({ seconds, curve }: { readonly seconds: number; readonly curve: Curve }): Samples =>
	Float64Array.from({ length: sampleCountOf(seconds) }, (_, index) => curve(index / SAMPLE_RATE));

/**
 * A seeded sequence of numbers from 0 (included) to 1 (excluded): each call
 * of what comes back gives the next one. The same seed always gives the same
 * sequence (it is mulberry32).
 */
export const makeRandomNumbers = (seed: number): (() => number) => {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), state | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
};

/** A number from `low` to `high`: the next of `nextRandom`, moved into that range. */
export const randomBetween = ({ nextRandom, low, high }: { readonly nextRandom: () => number; readonly low: number; readonly high: number }): number =>
	low + (high - low) * nextRandom();

/** `seconds` of white noise, every sample the next number of `nextRandom`. */
export const noise = ({ seconds, nextRandom }: { readonly seconds: number; readonly nextRandom: () => number }): Samples =>
	samplesOf({ seconds, curve: () => randomBetween({ nextRandom, low: -1, high: 1 }) });

/** The phase, in radians, of a tone that keeps to `frequency` hertz. */
export const steadyPhase =
	(frequency: number): Curve =>
	(time) =>
		2 * Math.PI * frequency * time;

/** The phase of a tone that glides from `from` hertz to `to` hertz in `seconds`, evenly in pitch. */
export const glidingPhase = ({ from, to, seconds }: { readonly from: number; readonly to: number; readonly seconds: number }): Curve => {
	const growthPerSecond = Math.log(to / from) / seconds;
	if (growthPerSecond === 0) {
		return steadyPhase(from);
	}
	return (time) => (2 * Math.PI * from * Math.expm1(growthPerSecond * time)) / growthPerSecond;
};

/** The phase of a tone that starts at `from` hertz and falls or rises towards `to` hertz, most of the way in `settle` seconds, as a drum's pitch drops once it is struck. */
export const settlingPhase =
	({ from, to, settle }: { readonly from: number; readonly to: number; readonly settle: number }): Curve =>
	(time) =>
		2 * Math.PI * (to * time - (from - to) * settle * Math.expm1(-time / settle));

/** The loudness of something struck: it rises in about `attack` seconds, then dies away, by about two thirds every `decay` seconds. */
export const strikeEnvelope =
	({ attack, decay }: { readonly attack: number; readonly decay: number }): Curve =>
	(time) =>
		-Math.expm1(-time / attack) * Math.exp(-time / decay);

/** Goes from 0 to 1 as `fraction` goes from 0 to 1, along half a cosine, so it has no corner at either end. */
export const smoothRiseAt = (fraction: number): number => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, fraction)))) / 2;

/** The loudness of a held note: it swells in `attack` seconds, holds for `hold` and fades in `release`, each change a smooth rise or fall. Silent before and after. */
export const heldEnvelope =
	({ attack, hold, release }: { readonly attack: number; readonly hold: number; readonly release: number }): Curve =>
	(time) => {
		if (time < attack + hold) {
			return smoothRiseAt(time / attack);
		}
		return 1 - smoothRiseAt((time - attack - hold) / release);
	};

/** One sine of a tone: `ratio` times the tone's frequency, as loud as `gain` times its envelope. A ratio that is not a whole number sounds like a bell or a wooden bar. */
export interface TonePartial {
	readonly ratio: number;
	readonly gain: number;
	readonly envelope: Curve;
}

/** `seconds` of a tone: each of its partials, a sine at its ratio of `phaseAt`, added together. */
export const tone = ({ seconds, phaseAt, partials }: { readonly seconds: number; readonly phaseAt: Curve; readonly partials: ReadonlyArray<TonePartial> }): Samples =>
	samplesOf({ seconds, curve: (time) => partialsAt({ time, phase: phaseAt(time), partials }) });

/** The value of a tone's partials, added, at one moment of the tone. */
const partialsAt = ({ time, phase, partials }: { readonly time: number; readonly phase: number; readonly partials: ReadonlyArray<TonePartial> }): number =>
	partials.reduce((total, partial) => total + partial.gain * partial.envelope(time) * Math.sin(partial.ratio * phase), 0);

/** `samples`, each multiplied by the value of `envelope` at its time. */
export const withEnvelope = ({ samples, envelope }: { readonly samples: Samples; readonly envelope: Curve }): Samples =>
	samples.map((sample, index) => sample * envelope(index / SAMPLE_RATE));

/** What a two-pole filter multiplies by, already divided by its a0 (from Robert Bristow-Johnson's audio filter cookbook). */
interface FilterCoefficients {
	readonly b0: number;
	readonly b1: number;
	readonly b2: number;
	readonly a1: number;
	readonly a2: number;
}

/** The two values every filter of the cookbook is worked out from: the cosine of its frequency as an angle per sample, and its alpha. */
const filterShapeOf = ({ frequency, quality }: { readonly frequency: number; readonly quality: number }): { readonly cosine: number; readonly alpha: number } => {
	const angle = (2 * Math.PI * frequency) / SAMPLE_RATE;
	return { cosine: Math.cos(angle), alpha: Math.sin(angle) / (2 * quality) };
};

/** `samples` passed through a two-pole filter. */
const filtered = ({ samples, coefficients }: { readonly samples: Samples; readonly coefficients: FilterCoefficients }): Samples => {
	const { b0, b1, b2, a1, a2 } = coefficients;
	const output = new Float64Array(samples.length);
	let [input1, input2, output1, output2] = [0, 0, 0, 0];
	for (const [index, input] of samples.entries()) {
		const value = b0 * input + b1 * input1 + b2 * input2 - a1 * output1 - a2 * output2;
		output[index] = value;
		[input1, input2, output1, output2] = [input, input1, value, output1];
	}
	return output;
};

/** `samples` with what lies above `cutoff` hertz taken out, more the higher it is. */
export const lowPassed = ({ samples, cutoff }: { readonly samples: Samples; readonly cutoff: number }): Samples => {
	const { cosine, alpha } = filterShapeOf({ frequency: cutoff, quality: Math.SQRT1_2 });
	const a0 = 1 + alpha;
	return filtered({ samples, coefficients: { b0: (1 - cosine) / 2 / a0, b1: (1 - cosine) / a0, b2: (1 - cosine) / 2 / a0, a1: (-2 * cosine) / a0, a2: (1 - alpha) / a0 } });
};

/** `samples` with what lies below `cutoff` hertz taken out, more the lower it is. */
export const highPassed = ({ samples, cutoff }: { readonly samples: Samples; readonly cutoff: number }): Samples => {
	const { cosine, alpha } = filterShapeOf({ frequency: cutoff, quality: Math.SQRT1_2 });
	const a0 = 1 + alpha;
	return filtered({ samples, coefficients: { b0: (1 + cosine) / 2 / a0, b1: -(1 + cosine) / a0, b2: (1 + cosine) / 2 / a0, a1: (-2 * cosine) / a0, a2: (1 - alpha) / a0 } });
};

/** Only what lies near `center` hertz of `samples`: the higher `quality`, the narrower the band. */
export const bandPassed = ({ samples, center, quality }: { readonly samples: Samples; readonly center: number; readonly quality: number }): Samples => {
	const { cosine, alpha } = filterShapeOf({ frequency: center, quality });
	const a0 = 1 + alpha;
	return filtered({ samples, coefficients: { b0: alpha / a0, b1: 0, b2: -alpha / a0, a1: (-2 * cosine) / a0, a2: (1 - alpha) / a0 } });
};

/**
 * Only what lies near a center that moves, `centerAt(time)` hertz, of
 * `samples`: the higher `quality`, the narrower the band. It is a
 * state-variable filter (Andrew Simper's, from the trapezoidal rule), which
 * stays steady while its center moves, as the cookbook's filters above do
 * not; at its center it passes a tone unchanged.
 */
export const sweptBandPassed = ({ samples, centerAt, quality }: { readonly samples: Samples; readonly centerAt: Curve; readonly quality: number }): Samples => {
	const damping = 1 / quality;
	const output = new Float64Array(samples.length);
	let [bandState, lowState] = [0, 0];
	for (const [index, input] of samples.entries()) {
		const tuning = Math.tan((Math.PI * centerAt(index / SAMPLE_RATE)) / SAMPLE_RATE);
		const band = (bandState + tuning * (input - lowState)) / (1 + tuning * (tuning + damping));
		const low = lowState + tuning * band;
		[bandState, lowState] = [2 * band - bandState, 2 * low - lowState];
		output[index] = damping * band;
	}
	return output;
};

/** One sound in a mix: its samples, when it starts, in seconds, and how loud it is there. */
export interface MixPart {
	readonly samples: Samples;
	readonly at: number;
	readonly gain: number;
}

/** `seconds` of sound with every part added in at its time; what would run past the end is cut off. */
export const mixed = ({ seconds, parts }: { readonly seconds: number; readonly parts: ReadonlyArray<MixPart> }): Samples => {
	const mix = new Float64Array(sampleCountOf(seconds));
	for (const part of parts) {
		addPart({ mix, part });
	}
	return mix;
};

/** Adds one part into a mix that is being made. */
const addPart = ({ mix, part }: { readonly mix: Samples; readonly part: MixPart }): void => {
	const start = sampleCountOf(part.at);
	const end = Math.min(mix.length, start + part.samples.length);
	for (let index = start; index < end; index++) {
		mix[index] = (mix[index] ?? 0) + part.gain * (part.samples[index - start] ?? 0);
	}
};

/** `samples` faded in from silence over `fadeIn` seconds and out to silence over the last `fadeOut`, so the first and the last sample are 0. */
export const withFades = ({ samples, fadeIn, fadeOut }: { readonly samples: Samples; readonly fadeIn: number; readonly fadeOut: number }): Samples => {
	const fadeInCount = sampleCountOf(fadeIn);
	const fadeOutCount = sampleCountOf(fadeOut);
	return samples.map((sample, index) => sample * Math.min(smoothRiseAt(index / fadeInCount), smoothRiseAt((samples.length - 1 - index) / fadeOutCount)));
};

/**
 * How long a stretch of sound its loudness is measured over, in seconds:
 * about as long as the ear takes to hear a short sound at its full
 * loudness. A knock's peak lasts a thousandth of a second and says little
 * of how loud it is heard; its loudest 50 ms say it.
 */
export const LOUDNESS_WINDOW_SECONDS = 0.05;

/** How loud the loudest LOUDNESS_WINDOW_SECONDS of `samples` are: the root mean square of the samples of the window where it is largest (a sound shorter than the window is taken as followed by silence). */
export const loudestWindowOf = (samples: Samples): number => {
	const windowCount = sampleCountOf(LOUDNESS_WINDOW_SECONDS);
	let windowEnergy = 0;
	let loudestEnergy = 0;
	for (const [index, sample] of samples.entries()) {
		const leaving = samples[index - windowCount] ?? 0;
		windowEnergy += sample * sample - leaving * leaving;
		loudestEnergy = Math.max(loudestEnergy, windowEnergy);
	}
	return Math.sqrt(loudestEnergy / windowCount);
};

/** `samples`, all made louder or softer by one factor, so that their loudest 50 ms (`loudestWindowOf`) are `decibels` below full scale (-6 is about half of it). */
export const scaledToLoudness = ({ samples, decibels }: { readonly samples: Samples; readonly decibels: number }): Samples => {
	const factor = 10 ** (decibels / 20) / loudestWindowOf(samples);
	return samples.map((sample) => sample * factor);
};

/** A sound as it goes into its file: without any drift below what is heard, faded in and out so it starts and ends at silence, and as loud as `loudestWindowDecibels` over its loudest 50 ms. */
export const readyForFile = ({
	samples,
	loudestWindowDecibels,
	fadeOut,
}: {
	readonly samples: Samples;
	readonly loudestWindowDecibels: number;
	readonly fadeOut: number;
}): Samples => {
	const steady = highPassed({ samples, cutoff: DRIFT_CUTOFF });
	const faded = withFades({ samples: steady, fadeIn: FADE_IN_SECONDS, fadeOut });
	return scaledToLoudness({ samples: faded, decibels: loudestWindowDecibels });
};
