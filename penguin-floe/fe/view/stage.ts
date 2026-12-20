/**
 * The stage, drawn with three.js: a floe of white ice, its 6 × 6 cells, on
 * a dark sea under a pale polar sky, with icebergs far off and floes of
 * ice bobbing round it; the ice blocks; each fishing hole, with its fish
 * swimming round in it; the penguins of both colonies, told apart by their
 * scarves, which stand, slide on their bellies, hop and sink; the splash
 * where one falls in; and words that rise over the floe.
 *
 * It draws what it is given (`StageDrawing`), and keeps it, so that a page
 * that is turned with the mouse (OrbitControls: drag to look round, scroll
 * to come closer) is drawn again at every frame; on a narrow page a finger
 * that swipes up or down scrolls the frame, and only one that swipes to the
 * side turns the view. While the UX asks, an arrow floats on the water at
 * the end of every lane the rules allow; the
 * one pointed at is lit, its lane glows and rings mark where each penguin
 * of the shot would stop; pointing at an arrow points at it, and a click
 * that moved less than a few pixels takes the shot.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BLOCK_COUNT, CELLS, EDGE, LANES, LANE_COUNT, MOST_FISH, SHOT_COUNT } from '../../schema-src/board.ts';
import { COLONY_COLOURS, COLOURS } from './colours.ts';
import { CELL_SPACING, ICE_TOP, cellPointOf, headingOfLane, lanePointOf } from './stage_layout.ts';
import type { LabelDrawing, PenguinDrawing, SplashDrawing, StageDrawing } from './view_change_timeline.ts';

/** The size of the stage's box on the page, in pixels. */
export interface StageSize {
	readonly width: number;
	readonly height: number;
}

/** Where one penguin of a shot pointed at would stop: the step of its lane, and whose it is. */
export interface PreviewStop {
	readonly step: number;
	readonly holder: number;
}

/** What the stage shows while the UX asks for a shot. */
export interface StageChoosing {
	/** The lanes the rules allow. */
	readonly allowed: ReadonlyArray<number>;
	/** The lane pointed at, if any, and where each penguin of its shot would stop. */
	readonly pointed: number | undefined;
	readonly preview: ReadonlyArray<PreviewStop>;
	/** Called with the lane the pointer is over, or undefined when it is over none the rules allow. */
	readonly onPoint: (lane: number | undefined) => void;
	/** Called with the lane clicked. */
	readonly onPick: (lane: number) => void;
}

/** The stage on a canvas. */
export interface Stage {
	readonly draw: (drawing: StageDrawing) => void;
	readonly choose: (choosing: StageChoosing | undefined) => void;
	readonly resize: (options: { readonly size: StageSize; readonly pixelRatio: number }) => void;
	readonly dispose: () => void;
}

/** How many penguins the stage can draw at once: every one of the session, and one more coming in. */
const PENGUIN_POOL = SHOT_COUNT + 2;
/** How many labels the stage can draw at once. */
const LABEL_POOL = EDGE + 2;
/** How many drops a splash throws up. */
const DROPS = 14;
/** How far a press may move, in pixels, and still be a click that shoots. */
const CLICK_SLOP = 6;
/** How far out on the water, in cells, the arrow of a lane floats. */
const ARROW_STEP = -1.15;

/** A number that seems random but is the same each time for `index`, from 0 to 1. */
const scatter = (index: number): number => {
	const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
	return value - Math.floor(value);
};

/** The sea to the horizon, and a ring of foam round the floe. */
const makeSea = (): THREE.Group => {
	const group = new THREE.Group();
	const sea = new THREE.Mesh(new THREE.CircleGeometry(80, 64), new THREE.MeshStandardMaterial({ color: COLOURS.sea, roughness: 0.32, metalness: 0.15 }));
	sea.rotation.x = -Math.PI / 2;
	sea.receiveShadow = true;
	const half = (EDGE / 2) * CELL_SPACING + 0.3;
	const foam = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 + 0.5, half * 2 + 0.5), new THREE.MeshBasicMaterial({ color: COLOURS.foam, transparent: true, opacity: 0.18, depthWrite: false }));
	foam.rotation.x = -Math.PI / 2;
	foam.position.y = 0.01;
	group.add(sea, foam);
	return group;
};

/** The floe: a slab of ice standing out of the sea, its cells each a tile of snow-white ice. */
const makeFloe = (): THREE.Group => {
	const group = new THREE.Group();
	const width = EDGE * CELL_SPACING + 0.36;
	const slab = new THREE.Mesh(new THREE.BoxGeometry(width, ICE_TOP + 0.6, width), new THREE.MeshStandardMaterial({ color: COLOURS.iceSide, roughness: 0.4 }));
	slab.position.y = (ICE_TOP - 0.6) / 2 - 0.02;
	slab.castShadow = true;
	slab.receiveShadow = true;
	group.add(slab);
	for (const cell of CELLS) {
		const point = cellPointOf(cell);
		const shade = 0.96 + 0.04 * scatter(cell);
		const tile = new THREE.Mesh(
			new THREE.BoxGeometry(CELL_SPACING - 0.07, 0.04, CELL_SPACING - 0.07),
			new THREE.MeshStandardMaterial({
				color: new THREE.Color(COLOURS.ice).multiplyScalar(shade),
				emissive: COLOURS.ice,
				emissiveIntensity: 0.22,
				roughness: 0.55,
			}),
		);
		tile.position.set(point.x, ICE_TOP - 0.02, point.z);
		tile.receiveShadow = true;
		group.add(tile);
	}
	return group;
};

/** The icebergs far off, and small floes of ice bobbing near, each with the phase it bobs at. */
const makeIcebergs = (): { readonly group: THREE.Group; readonly bobbing: ReadonlyArray<THREE.Mesh> } => {
	const group = new THREE.Group();
	const material = new THREE.MeshStandardMaterial({ color: COLOURS.berg, roughness: 0.6, flatShading: true });
	for (let index = 0; index < 14; index++) {
		const angle = (index / 14) * Math.PI * 2 + scatter(index) * 0.3;
		const distance = 20 + scatter(index + 50) * 16;
		const size = 1.2 + scatter(index + 80) * 2.6;
		const berg = new THREE.Mesh(index % 2 === 0 ? new THREE.ConeGeometry(size, size * 1.8, 6) : new THREE.DodecahedronGeometry(size, 0), material);
		berg.position.set(Math.cos(angle) * distance, size * 0.45, Math.sin(angle) * distance);
		berg.rotation.y = scatter(index + 120) * Math.PI;
		group.add(berg);
	}
	const bobbing = Array.from({ length: 9 }, (_, index) => {
		const angle = (index / 9) * Math.PI * 2 + 0.5;
		const distance = (EDGE / 2) * CELL_SPACING + 2.6 + scatter(index + 200) * 3;
		const chunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 + scatter(index + 220) * 0.45, 0.4 + scatter(index + 240) * 0.45, 0.16, 6), material);
		chunk.position.set(Math.cos(angle) * distance, 0.04, Math.sin(angle) * distance);
		chunk.userData.phase = index * 1.7;
		group.add(chunk);
		return chunk;
	});
	return { group, bobbing };
};

/** An ice block: a translucent cube of blue ice. */
const makeBlock = (): THREE.Mesh => {
	const block = new THREE.Mesh(
		new THREE.BoxGeometry(CELL_SPACING * 0.78, 0.82, CELL_SPACING * 0.78),
		new THREE.MeshStandardMaterial({ color: COLOURS.block, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.86, emissive: COLOURS.block, emissiveIntensity: 0.12 }),
	);
	block.castShadow = true;
	return block;
};

/** One fishing hole: the dark water in the ice, and its fish, which swim round in it. */
interface HoleMesh {
	readonly water: THREE.Mesh;
	readonly fish: ReadonlyArray<THREE.Group>;
}

/** A little orange fish: a body and a tail, its head to -z. */
const makeFish = (material: THREE.Material): THREE.Group => {
	const fish = new THREE.Group();
	const body = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 6), material);
	body.scale.set(0.7, 0.55, 1.5);
	const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 4), material);
	tail.rotation.x = -Math.PI / 2;
	tail.position.z = 0.14;
	fish.add(body, tail);
	return fish;
};

const makeHole = ({ cell, fishMaterial }: { readonly cell: number; readonly fishMaterial: THREE.Material }): HoleMesh => {
	const point = cellPointOf(cell);
	const water = new THREE.Mesh(new THREE.CircleGeometry(0.4, 28), new THREE.MeshStandardMaterial({ color: COLOURS.hole, roughness: 0.2 }));
	water.rotation.x = -Math.PI / 2;
	water.position.set(point.x, ICE_TOP + 0.004, point.z);
	const fish = Array.from({ length: MOST_FISH }, () => makeFish(fishMaterial));
	return { water, fish };
};

/** Shows the hole of `cell` with `count` fish swimming round in it, or hides it. */
const placeHole = ({ hole, cell, count, seconds }: { readonly hole: HoleMesh; readonly cell: number; readonly count: number; readonly seconds: number }): void => {
	hole.water.visible = count > 0;
	const point = cellPointOf(cell);
	hole.fish.forEach((fish, index) => {
		fish.visible = index < count;
		const angle = seconds * (0.9 + 0.1 * (cell % 3)) + (index * Math.PI * 2) / Math.max(1, count) + cell;
		fish.position.set(point.x + Math.cos(angle) * 0.25, ICE_TOP + 0.03 + 0.01 * Math.sin(seconds * 6 + index), point.z + Math.sin(angle) * 0.25);
		fish.rotation.y = -angle;
	});
};

/** A penguin: its body, which tips forward onto its belly about its feet, its flippers, and the scarf of its colony. */
interface PenguinMesh {
	readonly group: THREE.Group;
	readonly pose: THREE.Group;
	readonly flippers: ReadonlyArray<THREE.Mesh>;
	readonly scarf: THREE.MeshStandardMaterial;
}

const makePenguin = (): PenguinMesh => {
	const group = new THREE.Group();
	const pose = new THREE.Group();
	const back = new THREE.MeshStandardMaterial({ color: COLOURS.penguinBack, roughness: 0.6 });
	const belly = new THREE.MeshStandardMaterial({ color: COLOURS.penguinBelly, roughness: 0.7 });
	const orange = new THREE.MeshStandardMaterial({ color: COLOURS.beak, roughness: 0.5 });
	const scarf = new THREE.MeshStandardMaterial({ color: COLONY_COLOURS[0]?.scarf ?? 0xffffff, roughness: 0.7 });
	const body = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), back);
	body.scale.set(1, 1.3, 0.95);
	body.position.y = 0.4;
	body.castShadow = true;
	const front = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), belly);
	front.scale.set(0.86, 1.2, 0.7);
	front.position.set(0, 0.38, -0.1);
	const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), back);
	head.position.y = 0.8;
	head.castShadow = true;
	const face = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), belly);
	face.scale.set(1, 0.85, 0.6);
	face.position.set(0, 0.79, -0.1);
	const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), orange);
	beak.rotation.x = -Math.PI / 2;
	beak.position.set(0, 0.78, -0.24);
	const eyeMaterial = new THREE.MeshBasicMaterial({ color: COLOURS.eye });
	const eyes = [-0.07, 0.07].map((x) => {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eyeMaterial);
		eye.position.set(x, 0.85, -0.17);
		return eye;
	});
	const feet = [-0.09, 0.09].map((x) => {
		const foot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), orange);
		foot.scale.set(1, 0.35, 1.5);
		foot.position.set(x, 0.03, -0.1);
		return foot;
	});
	const flippers = [-1, 1].map((side) => {
		const flipper = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), back);
		flipper.scale.set(0.3, 1.1, 0.7);
		flipper.position.set(side * 0.27, 0.44, 0.02);
		flipper.rotation.z = side * 0.25;
		return flipper;
	});
	const neck = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 20), scarf);
	neck.rotation.x = Math.PI / 2;
	neck.position.y = 0.64;
	const end = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.04), scarf);
	end.position.set(0.08, 0.52, 0.21);
	end.rotation.z = 0.2;
	pose.add(body, front, head, face, beak, ...eyes, ...feet, ...flippers, neck, end);
	group.add(pose);
	return { group, pose, flippers, scarf };
};

/** Puts a penguin where `drawing` says, or hides it: facing its way, tipped onto its belly, hopping, sinking, and swaying a little while it stands. */
const placePenguin = ({ penguin, drawing, index, seconds }: { readonly penguin: PenguinMesh; readonly drawing: PenguinDrawing | undefined; readonly index: number; readonly seconds: number }): void => {
	penguin.group.visible = drawing !== undefined && drawing.sink < 1;
	if (drawing === undefined) {
		return;
	}
	const { x, y, z } = drawing.position;
	const isStanding = drawing.belly === 0 && drawing.hop === 0 && drawing.sink === 0;
	penguin.group.position.set(x, y + drawing.hop - 0.95 * drawing.sink - 0.12 * drawing.belly, z);
	penguin.group.rotation.y = drawing.heading;
	penguin.pose.rotation.x = -1.35 * drawing.belly;
	penguin.pose.rotation.z = isStanding ? 0.05 * Math.sin(seconds * 1.6 + index * 1.3) : 0;
	const flap = drawing.hop > 0 ? 0.6 + 0.5 * Math.sin(seconds * 24) : 0.25 + 0.6 * drawing.belly;
	penguin.flippers.forEach((flipper, side) => {
		flipper.rotation.z = (side === 0 ? -1 : 1) * flap;
	});
	penguin.scarf.color.setHex(COLONY_COLOURS[drawing.holder]?.scarf ?? 0xffffff);
};

/** A sprite of text, drawn on a canvas of its own. */
interface TextSprite {
	readonly sprite: THREE.Sprite;
	readonly write: (options: { readonly text: string; readonly colour: string; readonly stroke: string; readonly size: number }) => void;
}

/** A sprite that shows a short text over everything, drawn again when the text changes. */
const makeTextSprite = (): TextSprite => {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 128;
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false }));
	sprite.renderOrder = 10;
	let written = '';
	return {
		sprite,
		write: ({ text, colour, stroke, size }) => {
			const key = `${text}|${colour}|${stroke}`;
			sprite.scale.set(size * 2, size, 1);
			if (key === written) {
				return;
			}
			written = key;
			const context = canvas.getContext('2d');
			if (context === null) {
				return;
			}
			context.clearRect(0, 0, canvas.width, canvas.height);
			context.font = '800 84px system-ui, sans-serif';
			context.textAlign = 'center';
			context.textBaseline = 'middle';
			context.lineJoin = 'round';
			context.lineWidth = 16;
			context.strokeStyle = stroke;
			context.strokeText(text, canvas.width / 2, canvas.height / 2);
			context.fillStyle = colour;
			context.fillText(text, canvas.width / 2, canvas.height / 2);
			texture.needsUpdate = true;
		},
	};
};

/** Puts a label where `drawing` says. */
const placeLabel = ({ label, drawing }: { readonly label: TextSprite; readonly drawing: LabelDrawing | undefined }): void => {
	label.sprite.visible = drawing !== undefined && drawing.opacity > 0;
	if (drawing === undefined) {
		return;
	}
	label.write({ text: drawing.text, colour: drawing.colour, stroke: 'rgba(255, 255, 255, 0.94)', size: 0.95 });
	label.sprite.position.set(drawing.position.x, drawing.position.y, drawing.position.z);
	label.sprite.material.opacity = drawing.opacity;
};

/** A splash: a ring of foam that spreads, and drops thrown up. */
interface SplashMeshes {
	readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
	readonly drops: ReadonlyArray<THREE.Mesh>;
}

const makeSplash = (): SplashMeshes => {
	const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32), new THREE.MeshBasicMaterial({ color: COLOURS.foam, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
	ring.rotation.x = -Math.PI / 2;
	const dropMaterial = new THREE.MeshStandardMaterial({ color: COLOURS.foam, roughness: 0.2 });
	const dropGeometry = new THREE.SphereGeometry(0.05, 6, 4);
	return { ring, drops: Array.from({ length: DROPS }, () => new THREE.Mesh(dropGeometry, dropMaterial)) };
};

/** Shows `splash`, or nothing. */
const placeSplash = ({ meshes, splash }: { readonly meshes: SplashMeshes; readonly splash: SplashDrawing | undefined }): void => {
	meshes.ring.visible = splash !== undefined;
	for (const drop of meshes.drops) {
		drop.visible = splash !== undefined;
	}
	if (splash === undefined) {
		return;
	}
	const { x, z } = splash.position;
	meshes.ring.position.set(x, 0.03, z);
	meshes.ring.scale.setScalar(0.6 + 2.4 * splash.burst);
	meshes.ring.material.opacity = 0.8 * (1 - splash.burst);
	meshes.drops.forEach((drop, index) => {
		const angle = (index / DROPS) * Math.PI * 2 + scatter(index) * 0.5;
		const reach = (0.2 + 0.7 * scatter(index + 30)) * splash.burst;
		const height = (1.2 + scatter(index + 60)) * splash.burst * (1 - splash.burst) * 2.2;
		drop.position.set(x + Math.cos(angle) * reach, height, z + Math.sin(angle) * reach);
	});
};

/** What the stage shows while the UX asks: an arrow at each lane's end, with a target to hit it by, the glow along the lane pointed at, and rings where its penguins would stop. */
interface ChoosingMeshes {
	readonly arrows: ReadonlyArray<THREE.Mesh<THREE.ConeGeometry, THREE.MeshStandardMaterial>>;
	readonly targets: ReadonlyArray<THREE.Mesh>;
	readonly glows: ReadonlyArray<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>;
	readonly rings: ReadonlyArray<THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>;
}

const makeChoosingMeshes = (): ChoosingMeshes => {
	const arrowGeometry = new THREE.ConeGeometry(0.24, 0.5, 3);
	const targetMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
	const arrows = Array.from({ length: LANE_COUNT }, (_, lane) => {
		const arrow = new THREE.Mesh(arrowGeometry, new THREE.MeshStandardMaterial({ color: COLOURS.lane, emissive: COLOURS.lane, emissiveIntensity: 0.45, roughness: 0.4 }));
		arrow.rotation.order = 'YXZ';
		arrow.rotation.y = headingOfLane(lane);
		arrow.rotation.x = -Math.PI / 2;
		arrow.userData.lane = lane;
		return arrow;
	});
	const targets = Array.from({ length: LANE_COUNT }, (_, lane) => {
		const target = new THREE.Mesh(new THREE.BoxGeometry(CELL_SPACING * 0.9, 0.5, CELL_SPACING * 0.9), targetMaterial);
		const point = lanePointOf({ lane, step: ARROW_STEP });
		target.position.set(point.x, 0.2, point.z);
		target.userData.lane = lane;
		return target;
	});
	const glows = Array.from({ length: EDGE }, () => {
		const glow = new THREE.Mesh(new THREE.PlaneGeometry(CELL_SPACING - 0.12, CELL_SPACING - 0.12), new THREE.MeshBasicMaterial({ color: COLOURS.lane, transparent: true, opacity: 0.34, depthWrite: false }));
		glow.rotation.x = -Math.PI / 2;
		return glow;
	});
	const rings = Array.from({ length: EDGE + 1 }, () => {
		const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
		ring.rotation.x = -Math.PI / 2;
		return ring;
	});
	return { arrows, targets, glows, rings };
};

/** Shows `choosing` on the water and the ice, or nothing. */
const placeChoosing = ({ meshes, choosing, seconds }: { readonly meshes: ChoosingMeshes; readonly choosing: StageChoosing | undefined; readonly seconds: number }): void => {
	meshes.arrows.forEach((arrow, lane) => {
		const isAllowed = choosing?.allowed.includes(lane) ?? false;
		const isPointed = choosing?.pointed === lane;
		arrow.visible = isAllowed;
		const point = lanePointOf({ lane, step: ARROW_STEP + (isPointed ? 0.12 * Math.sin(seconds * 8) : 0) });
		arrow.position.set(point.x, 0.32 + 0.05 * Math.sin(seconds * 2.4 + lane), point.z);
		arrow.scale.setScalar(isPointed ? 1.3 : 1);
		arrow.material.color.setHex(isPointed ? COLOURS.pointed : COLOURS.lane);
		arrow.material.emissiveIntensity = isPointed ? 0.8 : 0.35 + 0.15 * Math.sin(seconds * 3 + lane * 0.5);
	});
	const pointed = choosing?.pointed;
	const cells = pointed === undefined ? [] : (LANES[pointed] ?? []);
	meshes.glows.forEach((glow, step) => {
		const cell = cells[step];
		glow.visible = cell !== undefined;
		if (cell !== undefined) {
			const point = cellPointOf(cell);
			glow.position.set(point.x, ICE_TOP + 0.012, point.z);
			glow.material.opacity = 0.22 + 0.08 * Math.sin(seconds * 4 - step * 0.8);
		}
	});
	meshes.rings.forEach((ring, index) => {
		const stop = pointed === undefined ? undefined : choosing?.preview[index];
		ring.visible = stop !== undefined;
		if (stop !== undefined && pointed !== undefined) {
			const point = lanePointOf({ lane: pointed, step: stop.step });
			ring.position.set(point.x, ICE_TOP + 0.02, point.z);
			ring.scale.setScalar(1 + 0.08 * Math.sin(seconds * 5 + index));
			ring.material.color.setHex(COLONY_COLOURS[stop.holder]?.scarf ?? 0xffffff);
			ring.material.opacity = 0.9;
		}
	});
};

/**
 * Puts `camera` back at `position`, with nothing left of a turn `controls` had begun: with damping they would carry it on, so what
 * is left of it is let go of at once, undamped, before the camera is put back.
 */
const putCameraBack = ({ controls, camera, position }: { readonly controls: OrbitControls; readonly camera: THREE.Camera; readonly position: THREE.Vector3 }): void => {
	const isDamped = controls.enableDamping;
	controls.enableDamping = false;
	controls.update();
	controls.enableDamping = isDamped;
	camera.position.copy(position);
	controls.update();
};

/** The stage, made on `canvas`; throws when the page cannot draw with WebGL. */
export const makeStage = (canvas: HTMLCanvasElement): Stage => {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(COLOURS.sky);
	scene.fog = new THREE.Fog(COLOURS.mist, 18, 52);
	const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
	camera.position.set(0, 9.6, 9.8);
	const controls = new OrbitControls(camera, canvas);
	controls.target.set(0, 0, 0.4);
	controls.enablePan = false;
	controls.enableDamping = true;
	controls.minDistance = 5;
	controls.maxDistance = 26;
	controls.maxPolarAngle = Math.PI * 0.46;
	controls.update();
	// OrbitControls sets `touch-action: none` on the canvas; taken off, the stylesheet's holds, which lets a swipe up or down scroll a narrow page.
	canvas.style.removeProperty('touch-action');
	scene.add(new THREE.HemisphereLight(COLOURS.fill, COLOURS.seaDeep, 1.2));
	const sun = new THREE.DirectionalLight(COLOURS.sunLight, 2.0);
	sun.position.set(-6, 13, 7);
	sun.castShadow = true;
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.camera.left = -10;
	sun.shadow.camera.right = 10;
	sun.shadow.camera.top = 10;
	sun.shadow.camera.bottom = -10;
	sun.shadow.bias = -0.0015;
	scene.add(sun);
	const icebergs = makeIcebergs();
	const fishMaterial = new THREE.MeshStandardMaterial({ color: COLOURS.fish, roughness: 0.5, emissive: COLOURS.fish, emissiveIntensity: 0.2 });
	const holes = CELLS.map((cell) => makeHole({ cell, fishMaterial }));
	const blocks = Array.from({ length: BLOCK_COUNT }, () => makeBlock());
	const penguins = Array.from({ length: PENGUIN_POOL }, () => makePenguin());
	const labels = Array.from({ length: LABEL_POOL }, () => makeTextSprite());
	const splash = makeSplash();
	const choosingMeshes = makeChoosingMeshes();
	scene.add(
		makeSea(),
		makeFloe(),
		icebergs.group,
		...holes.flatMap((hole) => [hole.water, ...hole.fish]),
		...blocks,
		...penguins.map((penguin) => penguin.group),
		...labels.map((label) => label.sprite),
		splash.ring,
		...splash.drops,
		...choosingMeshes.arrows,
		...choosingMeshes.targets,
		...choosingMeshes.glows,
		...choosingMeshes.rings,
	);

	let drawing: StageDrawing | undefined;
	let choosing: StageChoosing | undefined;
	const startedAt = performance.now();
	const raycaster = new THREE.Raycaster();

	const drawFloe = (now: StageDrawing, seconds: number): void => {
		holes.forEach((hole, cell) => placeHole({ hole, cell, count: now.fish[cell] ?? 0, seconds }));
		blocks.forEach((block, index) => {
			const cell = now.blocks[index];
			block.visible = cell !== undefined;
			if (cell !== undefined) {
				const point = cellPointOf(cell);
				block.position.set(point.x, ICE_TOP + 0.41, point.z);
			}
		});
		penguins.forEach((penguin, index) => placePenguin({ penguin, drawing: now.penguins[index], index, seconds }));
		labels.forEach((label, index) => placeLabel({ label, drawing: now.labels[index] }));
		placeSplash({ meshes: splash, splash: now.splash });
	};

	let frame = 0;
	const render = (): void => {
		const seconds = (performance.now() - startedAt) / 1000;
		controls.update();
		for (const chunk of icebergs.bobbing) {
			chunk.position.y = 0.04 + 0.04 * Math.sin(seconds * 1.3 + (chunk.userData.phase as number));
			chunk.rotation.z = 0.04 * Math.sin(seconds * 0.9 + (chunk.userData.phase as number));
		}
		if (drawing !== undefined) {
			drawFloe(drawing, seconds);
		}
		placeChoosing({ meshes: choosingMeshes, choosing, seconds });
		renderer.render(scene, camera);
		frame = window.requestAnimationFrame(render);
	};
	frame = window.requestAnimationFrame(render);

	/** The lane whose arrow is under the pointer at `event`, if the rules allow it. */
	const laneUnder = (event: PointerEvent): number | undefined => {
		const box = canvas.getBoundingClientRect();
		raycaster.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1), camera);
		const allowed = choosing?.allowed ?? [];
		const [hit] = raycaster.intersectObjects([...choosingMeshes.targets.filter((_, lane) => allowed.includes(lane))], false);
		return hit === undefined ? undefined : (hit.object.userData.lane as number);
	};
	let pressedAt: { readonly x: number; readonly y: number } | undefined;
	/** Where the camera was when a finger touched the stage. */
	let cameraAtTouch: THREE.Vector3 | undefined;
	const onPointerDown = (event: PointerEvent): void => {
		pressedAt = { x: event.clientX, y: event.clientY };
		cameraAtTouch = event.pointerType === 'touch' ? camera.position.clone() : undefined;
	};
	/** A finger's swipe the page took to scroll: the controls turned the view by its first moves, so it is put back as it was when the finger touched. */
	const onPointerCancel = (): void => {
		if (cameraAtTouch !== undefined) {
			putCameraBack({ controls, camera, position: cameraAtTouch });
			cameraAtTouch = undefined;
		}
	};
	const onPointerMove = (event: PointerEvent): void => {
		if (choosing === undefined || event.buttons !== 0) {
			return;
		}
		const lane = laneUnder(event);
		canvas.style.cursor = lane === undefined ? '' : 'pointer';
		if (lane !== choosing.pointed) {
			choosing.onPoint(lane);
		}
	};
	const onPointerUp = (event: PointerEvent): void => {
		const pressed = pressedAt;
		pressedAt = undefined;
		if (choosing === undefined || pressed === undefined || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > CLICK_SLOP) {
			return;
		}
		const lane = laneUnder(event);
		if (lane !== undefined) {
			choosing.onPick(lane);
		}
	};
	canvas.addEventListener('pointerdown', onPointerDown);
	canvas.addEventListener('pointermove', onPointerMove);
	canvas.addEventListener('pointerup', onPointerUp);
	canvas.addEventListener('pointercancel', onPointerCancel);

	return {
		draw: (now) => {
			drawing = now;
		},
		choose: (now) => {
			choosing = now;
			if (now === undefined) {
				canvas.style.cursor = '';
			}
		},
		resize: ({ size, pixelRatio }) => {
			renderer.setPixelRatio(pixelRatio);
			renderer.setSize(size.width, size.height, false);
			camera.aspect = size.width / Math.max(1, size.height);
			camera.updateProjectionMatrix();
		},
		dispose: () => {
			window.cancelAnimationFrame(frame);
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerup', onPointerUp);
			canvas.removeEventListener('pointercancel', onPointerCancel);
			controls.dispose();
			renderer.dispose();
		},
	};
};
