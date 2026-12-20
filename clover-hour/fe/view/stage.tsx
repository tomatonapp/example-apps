/**
 * The meadow drawn in SVG: a flower for each of the nine places, its petals
 * open or closed and as big as its size, four dots under it for the next four
 * scenes (filled when it is open), bees with wings, drops of nectar in the air
 * and what each bee got. What it draws is a `StageDrawing`, handed to it from
 * outside by `draw`, and the flowers the UX offers while it asks, handed by
 * `choose`.
 */
import { type ReactNode, type Ref, useImperativeHandle, useState } from 'react';
import { FLOWERS, FLOWER_COUNT } from '../../schema-src/board.ts';
import { BEE_COLOURS, CENTRE_COLOUR, GRASS_COLOUR, PETAL_COLOURS, colourOfBee } from './colours.ts';
import { STAGE_SIDE, centreOfFlower } from './stage_layout.ts';
import type { BeeDrawing, FlowerDrawing, StageDrawing } from './view_change_timeline.ts';

/** The flowers the UX offers, and what is done with them. */
export interface StageChoosing {
	readonly offered: ReadonlyArray<number>;
	readonly pointed: number | undefined;
	/** The flower already sent for the scene, if any. */
	readonly chosen: number | undefined;
	readonly onPoint: (flower: number | undefined) => void;
	readonly onPick: (flower: number) => void;
}

/** What draws on the stage from outside it. */
export interface StageHandle {
	readonly draw: (drawing: StageDrawing) => void;
	readonly choose: (choosing: StageChoosing | undefined) => void;
}

const PETALS = 7;

/** The petals of a flower: seven ellipses round its middle that fan out as it opens and as it grows. */
const Petals = ({ flower, index }: { readonly flower: FlowerDrawing; readonly index: number }): ReactNode => {
	const length = 15 + 8 * flower.size;
	const colour = PETAL_COLOURS[index % PETAL_COLOURS.length];
	return (
		<g>
			{Array.from({ length: PETALS }, (_, petal) => {
				const openAngle = (petal * 360) / PETALS;
				const closedAngle = (petal - (PETALS - 1) / 2) * 5;
				const angle = closedAngle + (openAngle - closedAngle) * flower.open;
				return <ellipse key={petal} cx={0} cy={-length * (0.5 + 0.1 * flower.open)} rx={length * (0.2 + 0.16 * flower.open)} ry={length * 0.5} fill={colour} stroke="rgba(0,0,0,0.18)" strokeWidth={1} transform={`rotate(${angle})`} opacity={0.55 + 0.45 * flower.open} />;
			})}
		</g>
	);
};

/** One flower: its petals, middle, glow, pollen, and the four dots of its schedule. */
const Flower = ({ flower, index, choosing }: { readonly flower: FlowerDrawing; readonly index: number; readonly choosing: StageChoosing | undefined }): ReactNode => {
	const centre = centreOfFlower(index);
	const length = 15 + 8 * flower.size;
	const isOffered = choosing?.offered.includes(index) ?? false;
	const isPointed = choosing?.pointed === index;
	const isChosen = choosing?.chosen === index;
	return (
		<g transform={`translate(${centre.x} ${centre.y})`} data-flower={index} data-open={flower.open >= 0.5} data-size={Math.round(flower.size)}>
			<ellipse cx={0} cy={length * 0.7} rx={length * 0.9} ry={length * 0.22} fill="rgba(60,90,40,0.25)" />
			{isOffered ? <circle r={length + 12} fill="none" stroke={isPointed ? '#2a6f2a' : 'rgba(255,255,255,0.9)'} strokeWidth={isPointed ? 4 : 2.5} strokeDasharray={isPointed ? undefined : '5 4'} /> : null}
			{isChosen ? <circle r={length + 17} fill="none" stroke="#1d6b1d" strokeWidth={4} /> : null}
			<Petals flower={flower} index={index} />
			{flower.glow > 0 ? <circle r={length * 0.55 + flower.glow * 10} fill={CENTRE_COLOUR} opacity={flower.glow * 0.55} /> : null}
			<circle r={5 + 2 * flower.size} fill={CENTRE_COLOUR} stroke="rgba(120,70,0,0.6)" strokeWidth={1.5} />
			{flower.open > 0.5 ? <circle cx={2} cy={-2} r={2} fill="#fff6c2" opacity={0.8} /> : null}
			{flower.isRipening ? (
				<g fill="#f2d24a" opacity={0.9}>
					{[0, 1, 2, 3, 4].map((dust) => (
						<circle key={dust} cx={Math.cos(dust * 1.3) * (length * 0.9)} cy={Math.sin(dust * 1.3) * (length * 0.9)} r={2.2} />
					))}
				</g>
			) : null}
			{flower.pollen > 0 ? (
				<g fill="#f2d24a" opacity={1 - flower.pollen}>
					{Array.from({ length: 10 }, (_, dust) => (
						<circle key={dust} cx={Math.cos(dust * 0.628) * (length * (0.9 + flower.pollen * 0.9))} cy={Math.sin(dust * 0.628) * (length * (0.9 + flower.pollen * 0.9))} r={2.6} />
					))}
				</g>
			) : null}
			<g transform={`translate(0 ${length + 12})`} aria-hidden="true">
				{flower.schedule.map((isOpen, later) => (
					<circle key={later} cx={(later - 1.5) * 12} cy={0} r={3.6} fill={isOpen ? '#e0a100' : 'rgba(255,255,255,0.65)'} stroke={later === 0 ? '#3b3b3b' : 'rgba(0,0,0,0.25)'} strokeWidth={later === 0 ? 1.6 : 1} />
				))}
			</g>
			{isOffered ? <circle r={length + 12} fill="transparent" style={{ cursor: 'pointer' }} data-pick={index} onPointerEnter={() => choosing?.onPoint(index)} onPointerLeave={() => choosing?.onPoint(undefined)} onClick={() => choosing?.onPick(index)} /> : null}
		</g>
	);
};

/** One bee: a striped body in its actor's colour, two wings that beat while it flies, and its shadow on the grass. */
const Bee = ({ bee }: { readonly bee: BeeDrawing }): ReactNode => {
	const beat = bee.wings === 0 ? 0.35 : 0.2 + Math.abs(Math.sin(bee.wings)) * 0.9;
	return (
		<g data-bee={bee.actorIndex}>
			<ellipse cx={bee.x} cy={bee.y + 12} rx={9 - bee.lift * 0.08} ry={3} fill="rgba(0,0,0,0.22)" />
			<g transform={`translate(${bee.x} ${bee.y - bee.lift}) rotate(${(bee.lean * 180) / Math.PI})`}>
				<ellipse cx={-3} cy={-8} rx={6} ry={9 * beat} fill="rgba(235,245,255,0.85)" stroke="rgba(0,0,0,0.25)" transform="rotate(-25 -3 -8)" />
				<ellipse cx={5} cy={-8} rx={6} ry={9 * beat} fill="rgba(235,245,255,0.85)" stroke="rgba(0,0,0,0.25)" transform="rotate(25 5 -8)" />
				<ellipse cx={0} cy={0} rx={11} ry={8} fill="#ffcf2e" stroke="#2b2b2b" strokeWidth={1.4} />
				<path d="M -3 -7.5 L -3 7.5 M 3 -7 L 3 7" stroke="#2b2b2b" strokeWidth={2.4} />
				<circle cx={-9} cy={-1} r={4.6} fill="#2b2b2b" />
				<circle cx={9.5} cy={0} r={3.4} fill={colourOfBee(bee.actorIndex)} stroke="#2b2b2b" strokeWidth={1} />
				<rect x={-5} y={-11} width={10} height={3.2} rx={1.6} fill={colourOfBee(bee.actorIndex)} />
			</g>
		</g>
	);
};

/** The sky and the grass, with clover leaves in the grass. */
const Backdrop = (): ReactNode => (
	<g aria-hidden="true">
		<rect width={STAGE_SIDE} height={STAGE_SIDE} fill="#d7f0ff" />
		<ellipse cx={STAGE_SIDE / 2} cy={STAGE_SIDE + 40} rx={STAGE_SIDE * 0.8} ry={STAGE_SIDE * 0.72} fill={GRASS_COLOUR} />
		{[
			[28, 300],
			[330, 318],
			[60, 40],
			[310, 60],
			[180, 345],
			[345, 190],
			[16, 190],
		].map(([x, y]) => (
			<g key={`${x}-${y}`} transform={`translate(${x} ${y})`} fill="#6bb85a" opacity={0.7}>
				<circle cx={-4} cy={0} r={4.2} />
				<circle cx={4} cy={0} r={4.2} />
				<circle cx={0} cy={-5} r={4.2} />
			</g>
		))}
	</g>
);

interface StageProps {
	readonly ref: Ref<StageHandle>;
	/** What the stage shows, in words, for someone who cannot see it. */
	readonly label: string;
	/** What it draws before it is first handed a drawing. */
	readonly initial: StageDrawing;
}

/** The stage: the meadow, its bees and what the bees did, in a square that fills its box. */
export const Stage = ({ ref, label, initial }: StageProps): ReactNode => {
	const [drawing, setDrawing] = useState<StageDrawing>(initial);
	const [choosing, setChoosing] = useState<StageChoosing | undefined>(undefined);
	useImperativeHandle(ref, () => ({ draw: setDrawing, choose: setChoosing }), []);
	return (
		<div className="stage-box" data-stage>
			<svg className="stage-svg" viewBox={`0 0 ${STAGE_SIDE} ${STAGE_SIDE}`} role="img" aria-label={label}>
				<Backdrop />
				<g opacity={drawing.opacity}>
					{FLOWERS.slice(0, FLOWER_COUNT).map((flower) => (
						<Flower key={flower} flower={drawing.flowers[flower] as FlowerDrawing} index={flower} choosing={choosing} />
					))}
					{drawing.drops.map((drop, index) => (
						<g key={index} transform={`translate(${drop.x} ${drop.y})`}>
							<circle r={4.4} fill="#f3b516" stroke="#a66b00" strokeWidth={1.2} />
							<circle cx={-1.2} cy={-1.4} r={1.3} fill="#fff6c2" />
						</g>
					))}
					{drawing.bees.map((bee) => (
						<Bee key={bee.actorIndex} bee={bee} />
					))}
					{drawing.labels.map((label) => (
						<text key={label.actorIndex} x={label.x} y={label.y} textAnchor="middle" fontSize={17} fontWeight={800} fill={BEE_COLOURS[label.actorIndex % BEE_COLOURS.length]} stroke="#fff" strokeWidth={3} paintOrder="stroke" opacity={label.opacity}>
							{`+${label.gain}`}
						</text>
					))}
				</g>
			</svg>
		</div>
	);
};
