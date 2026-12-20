/**
 * Penguin Floe's sounds (`fe/asset/sounds`), as TypeScript sees an import of
 * one: a data: URL, which is what esbuild makes of a .wav when the frontend
 * is bundled. The frame may load nothing, so every sound is inside the
 * script this way.
 */
declare module '*.wav' {
	const sound: string;
	export default sound;
}
