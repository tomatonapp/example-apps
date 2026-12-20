/**
 * The colours of the stage and the panel: a floe of white ice on a dark
 * sea under a pale polar sky, translucent ice blocks, dark fishing holes
 * with orange fish, and the two colonies' penguins, told apart by the
 * colour of their scarves.
 */
export const COLOURS = {
	sky: 0xbcd6e8,
	mist: 0xdbe8f1,
	sea: 0x1d4f73,
	seaDeep: 0x123a57,
	ice: 0xf2f8fc,
	iceSide: 0xbad6ea,
	crack: 0x9cc3dd,
	block: 0x8fd3f0,
	hole: 0x0f3550,
	fish: 0xf28c38,
	berg: 0xe6f1f8,
	sunLight: 0xfff6e8,
	fill: 0xdcecf8,
	penguinBack: 0x1d2230,
	penguinBelly: 0xfbfbf8,
	beak: 0xf2a33a,
	eye: 0x10131a,
	foam: 0xffffff,
	lane: 0xfff0a8,
	pointed: 0xffffff,
	fault: '#c0392b',
	labelText: '#1d2230',
} as const;

/** Each colony's colours, by actor index: its scarves on the stage, its labels, and its colour on the page. */
export const COLONY_COLOURS: ReadonlyArray<{ readonly scarf: number; readonly label: string; readonly css: string }> = [
	{ scarf: 0xe4573d, label: '#c8432b', css: '#e4573d' },
	{ scarf: 0x7b5cd6, label: '#6446c2', css: '#7b5cd6' },
];
