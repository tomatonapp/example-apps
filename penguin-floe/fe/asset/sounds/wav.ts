/**
 * A sound as the bytes of a WAV file: a RIFF header, a "fmt " chunk that
 * says the samples are PCM, mono, 16-bit, at SAMPLE_RATE, and a "data"
 * chunk that holds them, little-endian.
 */
import { SAMPLE_RATE, type Samples } from './synthesis.ts';

/** Bytes of a WAV file before its samples: the RIFF header and the "fmt " and "data" chunk headers. */
const HEADER_BYTES = 44;

/** Bytes of one sample: 16 bits, of one channel. */
const BYTES_PER_SAMPLE = 2;

/** What a sample of 1 becomes: the largest 16-bit sample. */
const LARGEST_SAMPLE = 32767;

/** The bytes of a WAV file that holds `samples`. */
export const toWavBytes = (samples: Samples): Uint8Array => {
	const dataByteCount = samples.length * BYTES_PER_SAMPLE;
	const bytes = new Uint8Array(HEADER_BYTES + dataByteCount);
	bytes.set(wavHeaderOf(dataByteCount));
	bytes.set(pcmBytesOf(samples), HEADER_BYTES);
	return bytes;
};

/** The bytes before the samples of a WAV file whose samples take `dataByteCount` bytes. */
const wavHeaderOf = (dataByteCount: number): Uint8Array => {
	const header = new DataView(new ArrayBuffer(HEADER_BYTES));
	writeText({ view: header, offset: 0, text: 'RIFF' });
	header.setUint32(4, HEADER_BYTES - 8 + dataByteCount, true);
	writeText({ view: header, offset: 8, text: 'WAVE' });
	writeText({ view: header, offset: 12, text: 'fmt ' });
	header.setUint32(16, 16, true); // the size of the rest of the "fmt " chunk
	header.setUint16(20, 1, true); // PCM
	header.setUint16(22, 1, true); // one channel
	header.setUint32(24, SAMPLE_RATE, true);
	header.setUint32(28, SAMPLE_RATE * BYTES_PER_SAMPLE, true); // bytes per second
	header.setUint16(32, BYTES_PER_SAMPLE, true); // bytes per sample of every channel
	header.setUint16(34, BYTES_PER_SAMPLE * 8, true); // bits per sample
	writeText({ view: header, offset: 36, text: 'data' });
	header.setUint32(40, dataByteCount, true);
	return new Uint8Array(header.buffer);
};

/** Writes the letters of `text`, one byte each, at `offset`. */
const writeText = ({ view, offset, text }: { readonly view: DataView; readonly offset: number; readonly text: string }): void => {
	for (const [index, letter] of [...text].entries()) {
		view.setUint8(offset + index, letter.charCodeAt(0));
	}
};

/** `samples` as 16-bit little-endian PCM. */
const pcmBytesOf = (samples: Samples): Uint8Array => {
	const pcm = new DataView(new ArrayBuffer(samples.length * BYTES_PER_SAMPLE));
	for (const [index, sample] of samples.entries()) {
		pcm.setInt16(index * BYTES_PER_SAMPLE, toPcmSample(sample), true);
	}
	return new Uint8Array(pcm.buffer);
};

/** A sample from -1 to 1 as a 16-bit whole number, held to that range should it be outside. */
const toPcmSample = (sample: number): number => Math.round(Math.min(1, Math.max(-1, sample)) * LARGEST_SAMPLE);
