// Who is who to one person: the facts behind the list view, the person sheet and the dimming.

import { kindOf, readLinks, type Links } from './family';
import type { LinkKind, TreePerson } from './types';

export type Sibling = { id: string; kind: 'full' | 'half' | 'step' };

export type Relations = {
  parents: { id: string; kind: LinkKind }[];
  partners: string[];
  /** 'half' only when both birth parents of both are known. */
  siblings: Sibling[];
  /** Eldest first. */
  children: { id: string; kind: LinkKind }[];
};

export type Relatives = {
  /** Everyone who shares a birth ancestor, nearest first. */
  blood: string[];
  partners: string[];
  /** Step parents, step children and step siblings. */
  step: string[];
  /** The partners' blood relatives and the blood relatives' partners, when not in a list above. */
  inLaws: string[];
  /**
   * Steps up to the shared ancestor and down again, for each blood relative: a parent is 1 up 0 down,
   * a child 0 1, a brother or sister 1 1, an aunt or uncle 2 1, a niece or nephew 1 2, a cousin 2 2.
   */
  closeness: Record<string, { up: number; down: number }>;
};

/** Parents, partners, brothers and sisters, and children, for a sentence about one person. */
export function describe(people: readonly TreePerson[], id: string): Relations {
  return describer(people)(id);
}

/** The same for one person after another, reading the family only once: for a sentence about everybody. */
export function describer(people: readonly TreePerson[]): (id: string) => Relations {
  const links = readLinks(people);
  const byId = new Map<string, TreePerson>();
  for (const person of people) if (!byId.has(person.id)) byId.set(person.id, person);
  return (id) => relationsOf(links, byId, id);
}

function relationsOf(links: Links, byId: ReadonlyMap<string, TreePerson>, id: string): Relations {
  const me = links.indexOf.get(id);
  if (me === undefined) return { parents: [], partners: [], siblings: [], children: [] };
  const person = byId.get(id) as TreePerson;
  const name = (i: number) => links.ids[i];
  const mine = new Set([...links.birth[me], ...links.step[me]]);
  const order = [...new Set(person.parentIds)].map((p) => links.indexOf.get(p));
  return {
    parents: order.flatMap((p) => (p !== undefined && mine.has(p) ? [{ id: name(p), kind: kindOf(person, name(p)) }] : [])),
    partners: links.partners[me].map(name),
    siblings: siblingsOf(links, me).map(({ index, kind }) => ({ id: name(index), kind })),
    children: links.children[me].map((c) => ({ id: name(c), kind: links.birth[c].includes(me) ? 'birth' : 'step' })),
  };
}

function siblingsOf(links: Links, me: number): { index: number; kind: Sibling['kind'] }[] {
  const { birth, step, children } = links;
  const found = new Set([...birth[me], ...step[me]].flatMap((p) => children[p]));
  found.delete(me);
  return [...found].map((index) => {
    const shared = birth[index].filter((p) => birth[me].includes(p)).length;
    if (shared === 0) return { index, kind: 'step' as const };
    const allKnown = birth[me].length === 2 && birth[index].length === 2;
    return { index, kind: allKnown && shared === 1 ? ('half' as const) : ('full' as const) };
  });
}

/** Blood relatives, partners, step family and in-laws of one person. */
export function relativesOf(people: readonly TreePerson[], id: string): Relatives {
  const links = readLinks(people);
  const me = links.indexOf.get(id);
  if (me === undefined) return { blood: [], partners: [], step: [], inLaws: [], closeness: {} };
  const name = (i: number) => links.ids[i];
  const near = bloodOf(links, me);
  const blood = [...near.keys()].sort((a, b) => {
    const [p, q] = [near.get(a)!, near.get(b)!];
    return p.up + p.down - (q.up + q.down) || p.down - q.down || a - b;
  });
  const partners = links.partners[me];

  const taken = new Set([me, ...blood, ...partners]);
  const step = [
    ...links.step[me],
    ...links.children[me].filter((c) => !links.birth[c].includes(me)),
    ...siblingsOf(links, me).flatMap((s) => (s.kind === 'step' ? [s.index] : [])),
  ].filter((i) => !taken.has(i) && taken.add(i));
  const inLaws = [...partners.flatMap((p) => [...bloodOf(links, p).keys()]), ...blood.flatMap((b) => links.partners[b])].filter(
    (i) => !taken.has(i) && taken.add(i),
  );

  return {
    blood: blood.map(name),
    partners: partners.map(name),
    step: step.map(name),
    inLaws: inLaws.map(name),
    closeness: Object.fromEntries(blood.map((i) => [name(i), near.get(i)!])),
  };
}

function bloodOf(links: Links, me: number): Map<number, { up: number; down: number }> {
  const childrenByBirth = (i: number) => links.children[i].filter((c) => links.birth[c].includes(i));
  const climbed = new Map([[me, 0]]);
  for (const [i, up] of climbed) for (const p of links.birth[i]) if (!climbed.has(p)) climbed.set(p, up + 1);

  const found = new Map<number, { up: number; down: number }>();
  for (const [ancestor, up] of climbed) {
    const reached = new Map([[ancestor, 0]]);
    for (const [i, down] of reached) {
      const best = found.get(i);
      if (best && best.up + best.down <= up + down) continue; // already nearer another way, and so is everyone below
      found.set(i, { up, down });
      for (const c of childrenByBirth(i)) if (!reached.has(c)) reached.set(c, down + 1);
    }
  }
  found.delete(me);
  return found;
}
