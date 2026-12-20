/**
 * What the frame's components draw (`fe/view/panel.tsx`, `caption_box.tsx`,
 * `stage.tsx`, `fe/ux/action_choices.tsx`), rendered to markup with no page:
 * every word they put on the page is in the app strings of the locale, so that
 * a person who reads Japanese is shown none of the English; the UX offers
 * only the flowers the rules allow; a flight sent is marked; and who the
 * scene waits for is said.
 */
import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ShowMessage } from '../fe/messages.ts';
import { AskingChoices } from '../fe/ux/action_choices.tsx';
import { CaptionBox } from '../fe/view/caption_box.tsx';
import { Panel } from '../fe/view/panel.tsx';
import { Stage, type StageHandle } from '../fe/view/stage.tsx';
import { EVERY_MOMENT, stageDrawingOfView } from '../fe/view/view_change_timeline.ts';
import { DIRECTORIES, STRINGS, stringsOf, viewOf } from './view_fixtures.ts';

const VIEW = viewOf({ at: [0, 8], scene: 2, carried: [5, 7], phase: [0, 1, 2, 3, 0, 1, 2, 3, 0], size: [1, 2, 3, 1, 2, 3, 1, 2, 3] });
const NAMES = ['Ada', 'Drone'];

const showOf = (extra: Partial<ShowMessage> = {}): ShowMessage => ({ type: 'show', showNumber: 1, view: VIEW, info: VIEW, isSoundOn: false, actorIndex: 0, isActive: true, awaitedActors: [0, 1], ...extra });

const choicesIn = ({ strings, show = showOf(), isSending = false }: { readonly strings: typeof STRINGS; readonly show?: ShowMessage; readonly isSending?: boolean }): string =>
	renderToStaticMarkup(<AskingChoices show={show} isSending={isSending} sendAction={() => undefined} strings={strings} names={NAMES} locale="en-US" stage={createRef<StageHandle>()} />);

/** The visible text of some markup: its tags taken out. */
const textOf = (markup: string): string => markup.replace(/<[^>]*>/gu, ' ').replace(/\s+/gu, ' ');

describe('the panel', () => {
	const panelIn = (strings: typeof STRINGS, shownAs = 0, result: ReadonlyArray<number> | undefined = undefined) => renderToStaticMarkup(<Panel view={VIEW} names={NAMES} icons={['', '']} shownAs={shownAs} result={result} strings={strings} />);

	it('shows the scene, each actor with what their bee carries, who the viewer is, and the legend', () => {
		const text = textOf(panelIn(STRINGS));
		expect(text).toContain('Scene 3 of 12');
		expect(text).toContain('Nectar carried');
		expect(text).toMatch(/Ada\s*You\s*5/u);
		expect(text).toMatch(/Drone\s*7/u);
		expect(text).toContain(STRINGS.panel.legend);
	});

	it('says the viewer is in the audience, and marks no actor as them', () => {
		const markup = panelIn(STRINGS, -1);
		expect(textOf(markup)).toContain('In the audience');
		expect(markup).not.toContain('card-you');
	});

	it('shows the result once there is one, and marks the actor with the most', () => {
		const markup = panelIn(STRINGS, 0, [5, 7]);
		expect(textOf(markup)).toContain('Result 5 \u2013 7');
		expect(markup).toMatch(/data-actor="1" data-best="true"/u);
		expect(markup).toMatch(/data-actor="0" data-best="false"/u);
	});

	it('does not count a scene past the last', () => {
		const markup = renderToStaticMarkup(<Panel view={viewOf({ at: [0], scene: 12 })} names={['A']} icons={['']} shownAs={0} result={undefined} strings={STRINGS} />);
		expect(textOf(markup)).toContain('Scene 12 of 12');
	});
});

describe('the caption box', () => {
	it('holds the sentence and the line under it, the line seen once the counts change, and as tall with no caption', () => {
		const seen = renderToStaticMarkup(<CaptionBox caption={{ text: 'The bees take off.', detail: 'Ada flies.' }} moments={EVERY_MOMENT} />);
		expect(seen).toContain('The bees take off.');
		expect(seen).toContain('data-seen="true"');
		const unseen = renderToStaticMarkup(<CaptionBox caption={undefined} moments={{ hasCounts: false, hasResult: false }} />);
		expect(unseen).toContain('data-seen="false"');
		expect(unseen).toContain('caption-text');
	});
});

describe('the stage', () => {
	it('draws nine flowers and each bee, labelled in words for someone who cannot see it', () => {
		const markup = renderToStaticMarkup(<Stage ref={createRef()} label="The meadow" initial={stageDrawingOfView(VIEW)} />);
		expect(markup).toContain('aria-label="The meadow"');
		expect(markup.match(/data-flower="/gu)).toHaveLength(9);
		expect(markup.match(/data-bee="/gu)).toHaveLength(2);
	});
});

describe('the UX that asks for a flight', () => {
	it('offers the flowers in reach of the bee and greys the rest, naming each in words', () => {
		const markup = choicesIn({ strings: STRINGS });
		expect(textOf(markup)).toContain(STRINGS.ux.ask);
		const offered = [...markup.matchAll(/data-flower="(\d)" data-open="(true|false)" data-offered="(true|false)"/gu)].map((found) => [Number(found[1]), found[3] === 'true'] as const);
		expect(offered.filter(([, isOffered]) => isOffered).map(([flower]) => flower)).toEqual([0, 1, 2, 3, 4, 6]);
		expect(markup.match(/disabled=""/gu)).toHaveLength(3);
		expect(markup).toContain('Stay on the north-west flower: closed, size 1');
		expect(markup).toContain('The south-east flower is too far for your bee');
	});

	it('marks the flight the person sent, and says whom the scene waits for', () => {
		const markup = choicesIn({ strings: STRINGS, show: showOf({ submittedAction: { flower: 4 }, awaitedActors: [1] }) });
		expect(markup).toMatch(/data-flower="4"[^>]*data-chosen="true"/u);
		expect(textOf(markup)).toContain('You picked the middle flower. Pick another to change it. Waiting for Drone\u2026');
	});

	it('offers nothing while the flight is being sent', () => {
		const markup = choicesIn({ strings: STRINGS, isSending: true });
		expect(textOf(markup)).toContain(STRINGS.ux.sending);
		expect(markup.match(/disabled=""/gu)).toHaveLength(9);
	});
});

describe.each(DIRECTORIES.filter((directory) => directory !== 'en'))('the components in %s', (directory) => {
	const strings = stringsOf(directory);

	it('draw no word of the English: what they show is in the locale\u2019s own strings', () => {
		const everything = [
			renderToStaticMarkup(<Panel view={VIEW} names={NAMES} icons={['', '']} shownAs={0} result={[5, 7]} strings={strings} />),
			renderToStaticMarkup(<Panel view={VIEW} names={NAMES} icons={['', '']} shownAs={-1} result={undefined} strings={strings} />),
			choicesIn({ strings }),
			choicesIn({ strings, show: showOf({ submittedAction: { flower: 4 }, awaitedActors: [1] }) }),
			choicesIn({ strings, isSending: true }),
			renderToStaticMarkup(<Stage ref={createRef()} label={strings.stage.label} initial={stageDrawingOfView(VIEW)} />),
		].map(textOf);
		const englishTexts = [STRINGS.panel.nectar, STRINGS.panel.you, STRINGS.panel.legend, STRINGS.panel.inTheAudience, STRINGS.panel.result, STRINGS.ux.ask, STRINGS.ux.sending, ...STRINGS.flowers];
		for (const text of everything) {
			for (const english of englishTexts) {
				expect(text, english).not.toContain(english);
			}
			expect(text).not.toMatch(/\{[A-Za-z0-9]+\}/u);
		}
		expect(everything.join(' ')).toContain(strings.ux.ask);
		expect(everything.join(' ')).toContain(strings.flowers[0] ?? '?');
	});
});
