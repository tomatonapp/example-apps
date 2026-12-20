/**
 * What a view change shows of a scene, read from the two views alone
 * (`fe/view/seen_scene.ts`): the flights are those the actions sent were,
 * the nectar shared is what each bee was given, for every scene of sessions
 * proceeded from seeds among agents, and by hand for the edges.
 */
import { describe, expect, it } from 'vitest';
import { isOpenInTs } from '../schema-src/board.ts';
import { seenSceneOf } from '../fe/view/seen_scene.ts';
import { shownScenesOf, viewOf } from './view_fixtures.ts';

describe('a scene told from the views around it', { timeout: 120_000 }, () => {
	it('shows each flight as the action that was applied, and each nectar as what the bee was given, in every scene of sessions of two to five actors', async () => {
		const scenes = [
			...(await shownScenesOf({ agentNumbers: [1, 2], seeds: [1, 2, 3, 4] })),
			...(await shownScenesOf({ agentNumbers: [0, 1, 2, 3, 0], seeds: [5, 6] })),
			...(await shownScenesOf({ agentNumbers: [0], seeds: [7, 8] })),
		];
		expect(scenes.length).toBeGreaterThan(60);
		for (const { before, flown, after, sent } of scenes) {
			const viewOfFlights = flown ?? after;
			const seenFlying = seenSceneOf({ previousView: before, view: flown ?? after });
			if (flown !== undefined || after.at.some((flower, actorIndex) => flower !== before.at[actorIndex])) {
				expect(seenFlying.flights?.map((flight) => flight.aimedAt)).toEqual(sent);
				expect(seenFlying.flights?.map((flight) => flight.from)).toEqual(before.at);
				expect(seenFlying.flights?.map((flight) => flight.to)).toEqual(viewOfFlights.at);
				expect(seenFlying.flights?.map((flight) => flight.isTooFar)).toEqual(viewOfFlights.tooFar.map((far) => far === 1));
				expect(seenFlying.share).toBeUndefined();
			}
			const seenSharing = seenSceneOf({ previousView: flown ?? before, view: after });
			expect(seenSharing.share?.gains).toEqual(after.gain);
			expect(seenSharing.share?.gaveNectar.reduce((total, nectar) => total + nectar, 0)).toBe(after.gain.reduce((total, gain) => total + gain, 0));
			expect(seenSharing.share?.grown).toEqual(after.size.flatMap((size, flower) => (size > (before.size[flower] ?? 0) ? [flower] : [])));
			expect(seenSharing.share?.visited).toEqual([...new Set(after.at)].sort((one, other) => one - other));
			if (flown !== undefined) {
				expect(seenSharing.flights).toBeUndefined();
			}
		}
	});

	it('shows the flights and the nectar together when the view change spans a whole scene', async () => {
		const [scene] = await shownScenesOf({ agentNumbers: [1, 2], seeds: [1] });
		if (scene === undefined) {
			throw new Error('no scene');
		}
		const seen = seenSceneOf({ previousView: scene.before, view: scene.after });
		expect(seen.share).toBeDefined();
		expect(seen.flights?.map((flight) => flight.aimedAt)).toEqual(scene.sent);
	});

	it('shows only the nectar when no bee moved and none aimed anywhere new, as a scene of one bee staying has one view', () => {
		const before = viewOf({ at: [4], scene: 3, tried: [4] });
		const after = viewOf({ at: [4], scene: 4, tried: [4], gain: [3], carried: [3] });
		const seen = seenSceneOf({ previousView: before, view: after });
		expect(seen.flights).toBeUndefined();
		expect(seen.share?.gains).toEqual([3]);
	});

	it('shows a bee that was sent too far as staying, aiming at the flower it aimed at', () => {
		const before = viewOf({ at: [0, 8] });
		const flown = viewOf({ at: [0, 7], tried: [8, 7], tooFar: [1, 0] });
		const seen = seenSceneOf({ previousView: before, view: flown });
		expect(seen.flights).toEqual([
			{ actorIndex: 0, from: 0, to: 0, aimedAt: 8, isTooFar: true },
			{ actorIndex: 1, from: 8, to: 7, aimedAt: 7, isTooFar: false },
		]);
	});

	it('shows which flowers opened and closed between two scenes by the schedule', () => {
		const phase = [0, 1, 2, 3, 0, 1, 2, 3, 0];
		const before = viewOf({ at: [4], scene: 1, phase });
		const after = viewOf({ at: [4], scene: 2, phase, gain: [3], carried: [3] });
		const share = seenSceneOf({ previousView: before, view: after }).share;
		expect(share?.opened).toEqual(phase.flatMap((one, flower) => (!isOpenInTs({ phase: one, scene: 1 }) && isOpenInTs({ phase: one, scene: 2 }) ? [flower] : [])));
		expect(share?.closed).toEqual(phase.flatMap((one, flower) => (isOpenInTs({ phase: one, scene: 1 }) && !isOpenInTs({ phase: one, scene: 2 }) ? [flower] : [])));
		expect(share?.opened.length).toBeGreaterThan(0);
		expect(share?.closed.length).toBeGreaterThan(0);
	});
});
