/**
 * Clover Hour's frame: what it draws and plays for what the site tells it
 * (`frame_messages.ts`), and what it tells the site: that a `show` is shown,
 * once its view change has been played to its end, and the flight the person
 * picked.
 *
 * It holds what it is drawing now and nothing more: the last `config` and
 * the last `show`, with how far the view change of that `show` has got and
 * whether a flight is being sent. It keeps nothing for later: no storage, no
 * view before the one it is shown, no setting.
 */
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConfigMessage, ShowMessage, TomatonAction } from '../messages.ts';
import { AskingChoices } from '../ux/action_choices.tsx';
import { CaptionBox } from './caption_box.tsx';
import { actionMessageOf, listenToSite, shownMessageOf, tellSite } from './frame_messages.ts';
import { Panel } from './panel.tsx';
import { makeSoundOutput, type SoundOutput } from './sound_output.ts';
import { Stage, type StageHandle } from './stage.tsx';
import { captionOfViewChange, isAskingFor, viewChangeOf } from './view_changes.ts';
import { useViewChangePlaying } from './view_change_playing.ts';
import { stageDrawingOfView } from './view_change_timeline.ts';
import { actorNamesOf, filledIn } from './words.ts';

/** A `show`, numbered in the order the frame was given them, so that one sent again is told from the one before. */
export interface Shown {
	readonly number: number;
	readonly show: ShowMessage;
}

/** What the frame holds of what the site told it: the last `config` and the last `show`, until each comes. */
export interface Told {
	readonly config: ConfigMessage | undefined;
	readonly shown: Shown | undefined;
}

/** What the frame holds before the site has told it anything. */
export const NOTHING_TOLD: Told = { config: undefined, shown: undefined };

/** What the frame holds once it is told `message`: a `config` in place of the last, or a `show` in place of the last, numbered after it. */
export const toldAfter = ({ told, message }: { readonly told: Told; readonly message: ConfigMessage | ShowMessage }): Told =>
	message.type === 'config' ? { ...told, config: message } : { ...told, shown: { number: (told.shown?.number ?? 0) + 1, show: message } };

/** What the site tells the frame, from when it is drawn: it listens, says `ready`, and holds each message as it comes. */
const useToldBySite = (): Told => {
	const [told, setTold] = useState<Told>(NOTHING_TOLD);
	useEffect(() => listenToSite((message) => setTold((now) => toldAfter({ told: now, message }))), []);
	return told;
};

/** The events that are a press a browser lets a page make sound after. */
const PRESS_EVENTS = ['pointerdown', 'keydown'] as const;

/**
 * Makes the audio of `soundOutput`, and lets it play, while sound is on: at
 * once, which a browser allows when the page that holds the frame lets it
 * play (`allow="autoplay"`), and again at each press in the frame, which a
 * browser always allows. Every sound is cut off once sound is turned off.
 */
const useSoundOpening = ({ soundOutput, isSoundOn }: { readonly soundOutput: SoundOutput; readonly isSoundOn: boolean }): void => {
	useEffect(() => {
		if (!isSoundOn) {
			soundOutput.cutOffAll();
			return undefined;
		}
		const open = (): void => {
			soundOutput.open();
			soundOutput.resume();
		};
		open();
		for (const name of PRESS_EVENTS) {
			window.addEventListener(name, open, true);
		}
		return () => {
			for (const name of PRESS_EVENTS) {
				window.removeEventListener(name, open, true);
			}
		};
	}, [soundOutput, isSoundOn]);
};

/**
 * Tells the site that the `show` numbered `showNumber` is shown, once its
 * view change has been played to its end, or at once for a view drawn at once:
 * the site counts the interval before the next view from then. Nothing for a
 * `show` whose view change a newer one ended.
 */
const useShownTelling = ({ showNumber, shownNumber, isViewChangeOver }: { readonly showNumber: number; readonly shownNumber: number; readonly isViewChangeOver: boolean }): void => {
	// `shownNumber`, the frame's own count, is among what the effect waits on, so that a `show` sent again, with the number it had, is said again.
	useEffect(() => {
		if (isViewChangeOver) {
			tellSite(shownMessageOf(showNumber));
		}
	}, [showNumber, shownNumber, isViewChangeOver]);
};

/** What the frame draws from, once it has been told who takes part and a view. */
interface FrameContentProps {
	readonly config: ConfigMessage;
	readonly shown: Shown;
	readonly soundOutput: SoundOutput;
}

/** The caption, the stage and the panel of the view change drawn, with the UX under the stage while the frame asks for a flight. */
export const FrameContent = ({ config, shown, soundOutput }: FrameContentProps): ReactNode => {
	const { strings, actors, locale } = config;
	const { show } = shown;
	useEffect(() => {
		document.documentElement.lang = locale;
	}, [locale]);
	const names = useMemo(() => actorNamesOf({ names: actors.map(({ name }) => name), strings }), [actors, strings]);
	const icons = useMemo(() => actors.map(({ icon }) => icon), [actors]);
	const viewChange = useMemo(() => viewChangeOf(show), [show]);
	const root = useRef<HTMLElement>(null);
	const stage = useRef<StageHandle>(null);
	const [sentFor, setSentFor] = useState<number | undefined>(undefined);
	useSoundOpening({ soundOutput, isSoundOn: show.isSoundOn });
	const progress = useViewChangePlaying({ shownNumber: shown.number, viewChange, stage, root, soundOutput, isSoundOn: show.isSoundOn });
	useShownTelling({ showNumber: show.showNumber, shownNumber: shown.number, isViewChangeOver: progress.isOver });
	const sendAction = useCallback(
		(action: TomatonAction) => {
			tellSite(actionMessageOf(action));
			setSentFor(shown.number);
		},
		[shown.number],
	);
	const caption = captionOfViewChange({ viewChange, names, strings, locale });
	const isAsking = isAskingFor({ show, isViewChangeOver: progress.isOver });
	return (
		<main ref={root} className="layout">
			<section className="stage" aria-label={strings.stage.label}>
				<CaptionBox caption={caption} moments={progress.moments} />
				<Stage ref={stage} label={filledIn({ text: strings.stage.after, values: { caption: caption.text } })} initial={stageDrawingOfView(viewChange.previousView ?? viewChange.view)} />
				{isAsking ? <AskingChoices key={shown.number} show={show} isSending={sentFor === shown.number} sendAction={sendAction} strings={strings} names={names} locale={locale} stage={stage} /> : null}
			</section>
			<Panel
				view={progress.moments.hasCounts || viewChange.previousView === undefined ? viewChange.view : viewChange.previousView}
				names={names}
				icons={icons}
				shownAs={show.actorIndex}
				result={progress.moments.hasResult ? viewChange.result : undefined}
				strings={strings}
			/>
		</main>
	);
};

/** What the frame draws before it has been told who takes part and a view: an empty page, with no words, since the words come with `config`. */
export const Waiting = (): ReactNode => <div className="waiting" aria-busy="true" />;

/** The frame: it listens to the site, says `ready`, and draws what it is told, an empty page until it has been told who takes part and a view. */
export const Frame = (): ReactNode => {
	const { config, shown } = useToldBySite();
	const soundOutput = useMemo(() => makeSoundOutput(), []);
	return config === undefined || shown === undefined ? <Waiting /> : <FrameContent config={config} shown={shown} soundOutput={soundOutput} />;
};
