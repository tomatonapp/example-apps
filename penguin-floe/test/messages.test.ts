/** The types the frontend is written against, `fe/messages.ts`, are the ones `npm run tomaton-app:types` generates: run it again when the view, the info, the action or the app strings change. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readFrontendTypes } from '@tomatonapp/tomaton-app';
import { readTypeSourcesOfDirectory } from '@tomatonapp/tomaton-app/directory';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';

const APP_FOLDER = fileURLToPath(new URL('..', import.meta.url));

describe('fe/messages.ts', () => {
	it('is what npm run tomaton-app:types -- example-apps/penguin-floe example-apps/penguin-floe/fe/messages.ts writes', () => {
		const generated = Effect.runSync(readTypeSourcesOfDirectory(APP_FOLDER).pipe(Effect.flatMap(readFrontendTypes)));
		expect(readFileSync(new URL('../fe/messages.ts', import.meta.url), 'utf8')).toBe(generated);
	});
});
