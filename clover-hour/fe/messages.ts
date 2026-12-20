// Generated from schema/tomaton.json and metadata/en/app-strings.json by tomaton-app-types. Do not edit.
//
// The types of what this app's frontend and the site say to each other: the
// frame listens with window.addEventListener('message', ...) and reads a
// MessageToFrame, and sends a MessageToSite with window.parent.postMessage(message, '*').
// Four rules are the frontend's to keep: listen before saying "ready"; take a
// message only from the page that holds the frame (event.source === window.parent);
// end the view change being played when the next "show" arrives; and say "shown",
// with the number of the "show", once its view change has been played to its end.

/** What an actor, or the audience, is shown at one point of a session: the tomaton's `viewSchema`. */
export type View = {
	readonly scene: number;
	readonly phase: ReadonlyArray<number>;
	readonly size: ReadonlyArray<number>;
	readonly ripening: ReadonlyArray<number>;
	readonly at: ReadonlyArray<number>;
	readonly tried: ReadonlyArray<number>;
	readonly tooFar: ReadonlyArray<number>;
	readonly gain: ReadonlyArray<number>;
	readonly carried: ReadonlyArray<number>;
};

/** What an actor chooses the action from, worked out for them alone: the tomaton's `infoSchema`. Never for the audience. */
export type Info = {
	readonly scene: number;
	readonly phase: ReadonlyArray<number>;
	readonly size: ReadonlyArray<number>;
	readonly ripening: ReadonlyArray<number>;
	readonly at: ReadonlyArray<number>;
	readonly tried: ReadonlyArray<number>;
	readonly tooFar: ReadonlyArray<number>;
	readonly gain: ReadonlyArray<number>;
	readonly carried: ReadonlyArray<number>;
};

/** The tomaton's one action, which an actor sends: the tomaton's `actionSchema`. */
export type TomatonAction = {
	readonly flower: number;
};

/** The app's own words in one locale, as metadata/en/app-strings.json has them: every locale directory's have this shape. */
export type Strings = {
	readonly stage: {
		readonly label: string;
		readonly after: string;
	};
	readonly flowers: readonly [string, string, string, string, string, string, string, string, string];
	readonly caption: {
		readonly start: string;
		readonly afterScenes: string;
		readonly standing: string;
		readonly flight: string;
		readonly flightTo: string;
		readonly flightStays: string;
		readonly flightTooFar: string;
		readonly share: string;
		readonly gained: string;
		readonly gainedNothing: string;
		readonly grew: string;
		readonly growOne: string;
		readonly solo: string;
		readonly most: string;
		readonly draw: string;
	};
	readonly panel: {
		readonly scene: string;
		readonly nectar: string;
		readonly result: string;
		readonly you: string;
		readonly inTheAudience: string;
		readonly legend: string;
		readonly open: string;
		readonly closed: string;
		readonly size: string;
	};
	readonly actors: {
		readonly unnamed: string;
		readonly numbered: string;
		readonly nobody: string;
	};
	readonly ux: {
		readonly ask: string;
		readonly sending: string;
		readonly chosen: string;
		readonly waiting: string;
		readonly flower: string;
		readonly stay: string;
		readonly tooFar: string;
	};
};

/** One actor of the session, in actor order, as the site tells the frame. */
export type Actor = {
	/** The name they take part under: a person's own, or an agent's in the person's locale. */
	readonly name: string;
	/** Their icon, a PNG as a data: URL: the site's for a person, the app's for an agent. */
	readonly icon: string;
	readonly isAgent: boolean;
};

/** What is not a view: who takes part, and the app strings of the person's locale. Sent once after `ready`, before any `show`, and again when the person's locale changes. */
export type ConfigMessage = {
	readonly type: 'config';
	readonly actors: ReadonlyArray<Actor>;
	readonly strings: Strings;
	/** Which of the app's locales the strings are. */
	readonly locale: string;
};

/**
 * A view to show. With `previousView`, the frame plays the view change
 * between the two, with its sounds and its caption; with `view` alone, it
 * draws it at once, with no animation and no sound. The newest `show` takes
 * the place of the one being played: the view change being played ends at
 * once. Once a `show` is shown, the frame says `shown` with its number.
 */
export type ShowMessage = {
	readonly type: 'show';
	/** Which `show` it is, counted by the site: the frame says it back in `shown`. */
	readonly showNumber: number;
	readonly view: View;
	/** The view before it, when the view change to `view` is to be played. */
	readonly previousView?: View;
	/** Whether sound is on: the frame plays no sound while it is off. */
	readonly isSoundOn: boolean;
	/** Whose view it is: an actor's index, or -1 for the audience. */
	readonly actorIndex: number;
	/** Whether the person is active now: when not, the frame offers no UX. Only with the latest view of the session. */
	readonly isActive: boolean;
	/** What the person chooses the action from, with the latest view of the session, whether or not they are active now; never for the audience. */
	readonly info?: Info;
	/** What the person sent for the scene, which they may change until it is applied. */
	readonly submittedAction?: TomatonAction;
	/** The actors the session waits for, by index. */
	readonly awaitedActors: ReadonlyArray<number>;
	/** How the session ended, once it is over: one score for each actor, a whole number; a higher score is better. */
	readonly result?: ReadonlyArray<number>;
};

/** What the site tells the frame. */
export type MessageToFrame = ConfigMessage | ShowMessage;

/** The frame can take messages: said once its listener is in place, with the version of the messages it speaks. */
export type ReadyMessage = { readonly type: 'ready'; readonly version: 1 };

/**
 * The `show` numbered `showNumber` is shown: its view change has been
 * played to its end, or its view, sent alone, has been drawn. Said once for
 * each `show`, and not for one whose view change a newer `show` ended. The
 * site counts the interval before the next view from when it is told, so a
 * frame that does not say it keeps the site waiting for the longest a view
 * change may take.
 */
export type ShownMessage = { readonly type: 'shown'; readonly showNumber: number };

/** The action the person chose, for the view shown: a value of the tomaton's `actionSchema`. */
export type ActionMessage = { readonly type: 'action'; readonly action: TomatonAction };

/** What the frame tells the site. */
export type MessageToSite = ReadyMessage | ShownMessage | ActionMessage;
