import sections from '../../data/section-guides.json';
import raw from '../../data/direction-guides.json';
import {programs, directionPrograms, typePath, type ProgramType} from './catalog';
import type {Collection, Guide} from './collections';

type DirectionGuide = Collection & {
  type: ProgramType;
  seoTitle: string;
  guide: Guide & {shortcuts: {href: string; label: string}[]};
};

// Direction pages keep the original URLs and include every program in the direction.
const directions = new Map<string, DirectionGuide>();
for (const row of raw) {
  if (directions.has(row.path) || (row.type !== 'pk' && row.type !== 'pp')) {
    throw new Error('Invalid direction: ' + row.path);
  }
  const cards: Guide['cards'] = {};
  for (const [slug, card] of Object.entries(row.guide.cards)) {
    if (card) cards[slug] = card;
  }
  directions.set(row.path, {
    ...row, type: row.type,
    guide: {...row.guide, photo: row.guide.photo as Guide['photo'], cards}
  });
}
for (const page of directions.values()) {
  const id = page.path.split('/')[2];
  const items = directionPrograms(page.type, id);
  const listed = new Set(page.programIds);
  if (page.path !== typePath(page.type) + '/' + id || items.length !== listed.size ||
      listed.size !== page.programIds.length || items.some(p => !listed.has(p.slug) || !page.guide.cards[p.slug])) {
    throw new Error('Check direction membership: ' + page.path);
  }
  const alternative = directions.get(page.guide.related[0].href);
  if (!alternative || alternative.type === page.type || alternative.guide.related[0].href !== page.path) {
    throw new Error('Check course type switch: ' + page.path);
  }
}
// These pages feature a selection. The searchable catalog retains the rest of the direction.
for (const row of sections) {
  const {type, guide} = row;
  if ((type !== 'pk' && type !== 'pp') || (guide.mode !== 'catalog' && guide.mode !== 'direction')) {
    throw new Error('Invalid section: ' + row.path);
  }
  const cards: Guide['cards'] = {};
  for (const [slug, card] of Object.entries(guide.cards)) {
    if (card) cards[slug] = card;
  }
  const section: DirectionGuide = {
    ...row, type, guide: {...guide, mode: guide.mode, photo: guide.photo as Guide['photo'], cards}
  };
  const direction = section.path.split('/')[2];
  const source = direction ? directionPrograms(section.type, direction) : programs.filter(p => p.type === section.type);
  const ids = new Set(source.map(p => p.slug));
  if (directions.has(section.path) || !section.programIds.length ||
      new Set(section.programIds).size !== section.programIds.length ||
      section.programIds.some(id => !ids.has(id) || !section.guide.cards[id])) {
    throw new Error('Invalid featured programs: ' + section.path);
  }
  directions.set(section.path, section);
}
export const getDirectionGuide = (path: string) => directions.get(path);
