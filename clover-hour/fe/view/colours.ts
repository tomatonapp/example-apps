/** The colours of the meadow and of each bee's stripe: a bee's colour is its actor's, so that the stage, the panel and the UX name the same bee by the same colour. */
export const BEE_COLOURS: ReadonlyArray<string> = ['#e4573d', '#7b5cd6', '#1fa89a', '#2f7de1', '#d6479a'];

/** The colour of the bee of actor `actorIndex`. */
export const colourOfBee = (actorIndex: number): string => BEE_COLOURS[actorIndex % BEE_COLOURS.length] ?? '#e4573d';

export const PETAL_COLOURS: ReadonlyArray<string> = ['#ff9ec4', '#ffd166', '#b8a2ff', '#ff8f6b', '#7fd6c2', '#f7a8e0', '#ffe27a', '#9bd1ff', '#ffb36b'];
export const CENTRE_COLOUR = '#f6b81c';
export const GRASS_COLOUR = '#bfe3a1';
