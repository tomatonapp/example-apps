/**
 * Series of sessions on fixed seeds, to measure the agents, printed as the
 * tables the README holds.
 *
 *   node example-apps/clover-hour/test/series.ts [sessions]
 *
 * Each series is `sessions` sessions (100 unless given) on the seeds from
 * 1001, the order of the actors turned by the seed so that each agent takes
 * every place equally often. It is ahead, level or behind when it carried
 * home more, as much or less nectar than the best of the others; its score
 * rate counts a session level as half of one ahead, and its margin is its
 * nectar less the mean nectar of the others.
 */
import { AGENTS, type AgentSourceName } from '../schema-src/agents/index.ts';
import { meanOf, proceededAmongAgents, schemaOnDisk } from './sessions.ts';

const SESSIONS = Number(process.argv[2] ?? 100);
const FIRST_SEED = 1001;

const agentInputs = Object.fromEntries(AGENTS.map(({ sourceName }, number) => [sourceName, JSON.parse(schemaOnDisk(`agents/${number}.json`))])) as Readonly<Record<AgentSourceName, unknown>>;

/** What one series found of the first agent named in it. */
interface SeriesResult {
	readonly ahead: number;
	readonly level: number;
	readonly behind: number;
	readonly rate: number;
	readonly margin: number;
	readonly nectar: number;
	readonly unfinished: number;
	readonly tooFar: number;
}

/** `sessions` sessions of `subject` among `others` (the other actors' agents, in their order); `subject` sits at place `seed % actors`. */
const seriesOf = async ({ subject, others }: { readonly subject: AgentSourceName; readonly others: ReadonlyArray<AgentSourceName> }): Promise<SeriesResult> => {
	const actorCount = others.length + 1;
	let ahead = 0;
	let level = 0;
	let behind = 0;
	let unfinished = 0;
	let tooFar = 0;
	const margins: Array<number> = [];
	const nectars: Array<number> = [];
	for (let session = 0; session < SESSIONS; session++) {
		const seed = FIRST_SEED + session;
		const place = seed % actorCount;
		const names = [...others.slice(0, place), subject, ...others.slice(place)];
		const proceeded = await proceededAmongAgents({ agentInputs: names.map((name) => agentInputs[name]), seed });
		if (!proceeded.isOver) {
			unfinished++;
			continue;
		}
		tooFar += proceeded.scenes.reduce((total, { after }) => total + after.tooFar.reduce((sum, far) => sum + far, 0), 0);
		const mine = proceeded.result[place] ?? 0;
		const rivals = proceeded.result.filter((_, index) => index !== place);
		const best = Math.max(...rivals);
		if (mine > best) {
			ahead++;
		} else if (mine === best) {
			level++;
		} else {
			behind++;
		}
		margins.push(mine - meanOf(rivals));
		nectars.push(mine);
	}
	return { ahead, level, behind, rate: (ahead + level / 2) / SESSIONS, margin: meanOf(margins), nectar: meanOf(nectars), unfinished, tooFar };
};

const row = ({ label, result }: { readonly label: string; readonly result: SeriesResult }): string =>
	`| ${label} | ${result.ahead}, ${result.level}, ${result.behind} | ${(result.rate * 100).toFixed(1)}% | ${result.margin >= 0 ? '+' : ''}${result.margin.toFixed(2)} | ${result.nectar.toFixed(1)} | ${result.unfinished} | ${result.tooFar} |`;

const PAIRINGS: ReadonlyArray<{ readonly subject: AgentSourceName; readonly others: ReadonlyArray<AgentSourceName>; readonly label: string }> = [
	{ subject: 'forager', others: ['default'], label: 'Forager v Drone' },
	{ subject: 'planner', others: ['default'], label: 'Planner v Drone' },
	{ subject: 'oracle', others: ['default'], label: 'Oracle v Drone' },
	{ subject: 'forager', others: ['default', 'default', 'default'], label: 'Forager v 3 Drones' },
	{ subject: 'planner', others: ['default', 'default', 'default'], label: 'Planner v 3 Drones' },
	{ subject: 'oracle', others: ['default', 'default', 'default'], label: 'Oracle v 3 Drones' },
	{ subject: 'oracle', others: ['default', 'default', 'default', 'default'], label: 'Oracle v 4 Drones' },
	{ subject: 'planner', others: ['forager'], label: 'Planner v Forager' },
	{ subject: 'oracle', others: ['forager'], label: 'Oracle v Forager' },
	{ subject: 'oracle', others: ['planner'], label: 'Oracle v Planner' },
	{ subject: 'oracle', others: ['forager', 'planner'], label: 'Oracle v Forager and Planner' },
	{ subject: 'oracle', others: ['forager', 'forager'], label: 'Oracle v 2 Foragers' },
	{ subject: 'oracle', others: ['planner', 'planner', 'planner'], label: 'Oracle v 3 Planners' },
	{ subject: 'oracle', others: ['forager', 'forager', 'planner', 'planner'], label: 'Oracle v 2 Foragers and 2 Planners' },
	{ subject: 'planner', others: ['forager', 'forager'], label: 'Planner v 2 Foragers' },
	{ subject: 'default', others: ['default'], label: 'Drone v Drone' },
	{ subject: 'forager', others: ['forager'], label: 'Forager v Forager' },
	{ subject: 'oracle', others: ['oracle'], label: 'Oracle v Oracle' },
	{ subject: 'oracle', others: ['oracle', 'oracle', 'oracle', 'oracle'], label: 'Oracle v 4 Oracles' },
];

const wanted = process.argv[3];
console.log(`${SESSIONS} sessions each, seeds ${FIRST_SEED} to ${FIRST_SEED + SESSIONS - 1}\n`);
console.log('| Series | Ahead, level, behind | Score rate | Mean margin | Mean nectar | Unfinished | Flights too far |');
console.log('|---|---|---|---|---|---|---|');
for (const pairing of PAIRINGS) {
	if (wanted === undefined || pairing.label.includes(wanted)) {
		console.log(row({ label: pairing.label, result: await seriesOf(pairing) }));
	}
}
