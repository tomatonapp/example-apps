/**
 * What the frame makes of the sessions it is shown: each view change is one shot,
 * its slides those the mirror gives, the stage starts each view change on the
 * view before and ends it on the view it arrives at, the last penguin of a
 * chain stops on the cell the view has it on, a shot sounds its slide, a
 * bump for each penguin bumped on and a chirp for each that stops on fish,
 * a fault ends in a splash, and the UX offers the lanes the mirror allows.
 */
import { describe, expect, it } from 'vitest';
import { EMPTY, LANES, ACTOR_COUNT, laneOf } from '../schema-src/board.ts';
import { boardAfterInTs, isAllowedAction, openLanesInTs } from '../schema-src/mirror.ts';
import { captionOfViewChange } from '../fe/view/view_changes.ts';
import { cellPointOf } from '../fe/view/stage_layout.ts';
import { stageDrawingAt, stageDrawingOfView, timelineOf } from '../fe/view/view_change_timeline.ts';
import { lanesOfSide, offeredLanesOf, previewOf, shotOfLane } from '../fe/ux/offered_actions.ts';
import { EVERY_PLAYED_VIEW_CHANGE, FAULTY_SESSION, MADE_UP_SOUND_HITS, NAMES, STRINGS, viewChangeWhere } from './view_fixtures.ts';

describe('the view changes of the sessions the tests watch', () => {
	it('are each one shot by the actor whose turn it was, sliding the floe as the mirror does, or a fault that leaves it', () => {
		for (const { seenAction, previousView, view } of EVERY_PLAYED_VIEW_CHANGE) {
			expect(seenAction.actorIndex).toBe(previousView.turn);
			expect(view.shots).toBe(previousView.shots + 1);
			expect(seenAction.isFault).toBe(!isAllowedAction({ info: previousView, actorIndex: seenAction.actorIndex, action: { side: seenAction.side, line: seenAction.line } }));
			const after = seenAction.isFault ? previousView.board : boardAfterInTs({ board: previousView.board, lane: seenAction.lane, shooter: seenAction.actorIndex });
			expect(view.board).toEqual(after);
		}
	});

	it('hold faults, chains of bumps and penguins that stop on fish among them', () => {
		expect(FAULTY_SESSION.shots.filter(({ after }) => after.fault)).not.toHaveLength(0);
		expect(viewChangeWhere((viewChange) => viewChange.seenAction.slides.length > 1)).toBeDefined();
		expect(viewChangeWhere((viewChange) => viewChange.seenAction.slides.some((slide) => slide.fish > 0))).toBeDefined();
	});

	it('slide, along the lane, the penguins the view before holds where the view after has them', () => {
		for (const { seenAction, previousView, view } of EVERY_PLAYED_VIEW_CHANGE) {
			const cells = LANES[seenAction.lane] ?? [];
			for (const slide of seenAction.slides) {
				expect(view.board[cells[slide.to] ?? -1]).toBe(slide.holder);
				if (slide.from >= 0) {
					expect(previousView.board[cells[slide.from] ?? -1]).toBe(slide.holder);
				}
				expect(slide.fish).toBe(view.fish[cells[slide.to] ?? -1]);
			}
		}
	});

	it('end on the stage as the view they arrive at is drawn alone', () => {
		for (const viewChange of EVERY_PLAYED_VIEW_CHANGE) {
			for (const isReducedMotion of [false, true]) {
				const timeline = timelineOf({ viewChange, isReducedMotion, soundHits: MADE_UP_SOUND_HITS });
				expect(stageDrawingAt({ timeline, time: timeline.duration })).toEqual(stageDrawingOfView(viewChange.view));
			}
		}
	});

	it('start on the stage with the penguins of the view before where they stood, and the one coming in still under the water', () => {
		for (const viewChange of EVERY_PLAYED_VIEW_CHANGE) {
			const timeline = timelineOf({ viewChange, isReducedMotion: false, soundHits: MADE_UP_SOUND_HITS });
			const { penguins } = stageDrawingAt({ timeline, time: 0 });
			const before = stageDrawingOfView(viewChange.previousView).penguins;
			expect(penguins.filter(({ sink }) => sink === 0)).toHaveLength(before.length);
			expect(penguins.filter(({ sink }) => sink === 1)).toHaveLength(1);
		}
	});

	it('bring the last penguin of a chain to the cell the view has it on, once the counts change', () => {
		const viewChange = viewChangeWhere((each) => each.seenAction.slides.length > 1);
		const timeline = timelineOf({ viewChange, isReducedMotion: false, soundHits: MADE_UP_SOUND_HITS });
		const last = viewChange.seenAction.slides.at(-1);
		const cell = (LANES[viewChange.seenAction.lane] ?? [])[last?.to ?? 0] ?? 0;
		const { penguins } = stageDrawingAt({ timeline, time: timeline.countsAt });
		expect(penguins.some(({ position, holder }) => holder === last?.holder && Math.abs(position.x - cellPointOf(cell).x) < 0.01 && Math.abs(position.z - cellPointOf(cell).z) < 0.01)).toBe(true);
	});

	it('sound a slide, a bump for each penguin bumped on and a chirp for each that stops on fish; a slide, a bump and a splash for a fault; the result at the end', () => {
		for (const viewChange of EVERY_PLAYED_VIEW_CHANGE) {
			const { seenAction } = viewChange;
			const sounds = timelineOf({ viewChange, isReducedMotion: false, soundHits: MADE_UP_SOUND_HITS }).cues.map(({ sound }) => sound);
			const atEnd = viewChange.result === undefined ? [] : ['result'];
			if (seenAction.isFault) {
				expect(sounds).toEqual(['slide', 'bump', 'splash', ...atEnd]);
				continue;
			}
			expect(sounds.filter((sound) => sound === 'slide')).toHaveLength(1);
			expect(sounds.filter((sound) => sound === 'bump')).toHaveLength(seenAction.slides.length - 1);
			expect(sounds.filter((sound) => sound === 'fish')).toHaveLength(seenAction.slides.filter(({ fish }) => fish > 0).length);
			expect(sounds.filter((sound) => sound === 'result')).toEqual(atEnd);
		}
	});

	it('are told in a caption with who slid in from where, and the result at the end', () => {
		const shot = viewChangeWhere((viewChange) => !viewChange.seenAction.isFault && viewChange.seenAction.actorIndex === 0);
		const values = { actor: 'Ann', side: STRINGS.sides[shot.seenAction.side] ?? '', line: String(shot.seenAction.line + 1) };
		expect(captionOfViewChange({ viewChange: shot, names: NAMES, strings: STRINGS }).text).toBe(STRINGS.caption.shot.replace(/\{(\w+)\}/gu, (_, key: keyof typeof values) => values[key]));
		const fault = viewChangeWhere((viewChange) => viewChange.seenAction.isFault);
		expect(captionOfViewChange({ viewChange: fault, names: NAMES, strings: STRINGS }).text).toContain(STRINGS.sides[fault.seenAction.side] ?? '?');
		const last = viewChangeWhere((viewChange) => viewChange.result !== undefined && viewChange.result[0] !== viewChange.result[1]);
		const winner = (last.result?.[0] ?? 0) > (last.result?.[1] ?? 0) ? 'Ann' : 'Gulp';
		expect(captionOfViewChange({ viewChange: last, names: NAMES, strings: STRINGS }).detail).toContain(winner);
	});

	it('cheer the winner at the end of a session: only their penguins hop', () => {
		const last = viewChangeWhere((viewChange) => viewChange.result !== undefined && viewChange.result[0] !== viewChange.result[1]);
		const timeline = timelineOf({ viewChange: last, isReducedMotion: false, soundHits: MADE_UP_SOUND_HITS });
		const winner = (last.result?.[0] ?? 0) > (last.result?.[1] ?? 0) ? 0 : 1;
		const hopping = Array.from({ length: 40 }, (_, index) => stageDrawingAt({ timeline, time: ((timeline.resultAt ?? 0) + (index / 40) * (timeline.duration - (timeline.resultAt ?? 0))) }))
			.flatMap(({ penguins }) => penguins)
			.filter(({ hop }) => hop > 0);
		expect(hopping.length).toBeGreaterThan(0);
		expect(new Set(hopping.map(({ holder }) => holder))).toEqual(new Set([winner]));
	});
});

describe('the shots the UX offers', () => {
	it('are the lanes the mirror allows, before every shot of the sessions', () => {
		for (const { previousView, seenAction } of EVERY_PLAYED_VIEW_CHANGE) {
			expect(offeredLanesOf(previousView)).toEqual(openLanesInTs(previousView.board));
			for (const lane of offeredLanesOf(previousView)) {
				expect(isAllowedAction({ info: previousView, actorIndex: seenAction.actorIndex, action: shotOfLane(lane) })).toBe(true);
				expect(laneOf(shotOfLane(lane))).toBe(lane);
			}
		}
	});

	it('are laid out on the map one arrow a lane, six to a side', () => {
		const lanes = [0, 1, 2, 3].flatMap(lanesOfSide);
		expect(lanes).toEqual(Array.from({ length: 24 }, (_, lane) => lane));
	});

	it('preview where each penguin would stop and the fish each colony would have after it', () => {
		for (const { previousView, seenAction, view } of EVERY_PLAYED_VIEW_CHANGE.filter((viewChange) => !viewChange.seenAction.isFault)) {
			const preview = previewOf({ info: previousView, actorIndex: seenAction.actorIndex, lane: seenAction.lane });
			expect(preview.stops).toEqual(seenAction.slides.map(({ to, holder }) => ({ step: to, holder })));
			const fish = Array.from({ length: ACTOR_COUNT }, (_, actor) => view.fish.reduce((total, count, cell) => total + (view.board[cell] === actor ? count : 0), 0));
			expect(preview.fish).toEqual(fish);
			expect(view.board[(preview.row - 1) * 6 + preview.column - 1]).not.toBe(EMPTY);
		}
	});
});
