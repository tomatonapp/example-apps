/**
 * Clover Hour's frame, put on the page: one sandboxed document that talks to
 * the site by the five messages (`ready`, `config`, `show`, `shown`,
 * `action`), draws each view on a stage of SVG, plays each scene's flights and
 * nectar from the view before, with sounds, and asks a person for the flight
 * to make.
 *
 * Reading order:
 *
 *   ../messages.ts           the five messages with this tomaton's view, info, action and app strings (generated)
 *   meadow_view.ts           the view as the frame reads it, and whether the session is over
 *   seen_scene.ts            the view change between two views: the flights of the bees, and the nectar shared
 *   words.ts                 the app strings with their places filled, and the actors' names
 *   caption.ts               the sentence of each view change
 *   colours.ts, stage_layout.ts  the colours, and where everything stands on the stage, as numbers
 *   view_change_timeline.ts  a view change as the stage plays it: what is drawn at each moment, its cues, when the counts change
 *   cue_track.ts             the cues of a view change, each played once when its time comes
 *   view_change_clock.ts     the clock a view change is played on, over the page's frames
 *   sound_output.ts          making and playing the sounds with Web Audio
 *   stage.tsx                the meadow drawn in SVG, and the flowers the UX offers
 *   caption_box.tsx          the caption over the stage
 *   panel.tsx                beside the stage: the scene, each actor's nectar, the result
 *   ../ux/                   what asks a person for a flight, in reading order:
 *     offered_actions.ts       the flowers the rules allow, and what each is like (`schema-src/mirror.ts`)
 *     action_choices.tsx       the nine buttons under the stage, and the rings on the stage
 *     ux.css                   their look
 *   frame_messages.ts        the frame's end of the messages: reading what the site sends, saying ready, telling it an action
 *   view_changes.ts          what a show makes the frame draw and play: its view change, its caption, whether the UX asks
 *   view_change_playing.ts   the view change of a show played on the clock, ended at once by the next show
 *   frame.tsx                the frame: what it holds of what it was told, and what it draws
 *   main.tsx                 the frame put on the page
 */
import { createRoot } from 'react-dom/client';
import './style.css';
import '../ux/ux.css';
import { Frame } from './frame.tsx';

/** The element the frame draws in: the page the site serves holds the script and the styles and nothing else, so the frame makes its own. */
const root = document.createElement('div');
root.id = 'frame';
document.body.append(root);
createRoot(root).render(<Frame />);
