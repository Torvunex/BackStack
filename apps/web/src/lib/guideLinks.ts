// No file reading here: the search palette (client code) imports these.
export const guideHref = (slug: string) => `/guides/${slug}`;
/** The guide's key in the search index, next to lesson slugs and `track-…`. */
export const guideKey = (slug: string) => `guide-${slug}`;
