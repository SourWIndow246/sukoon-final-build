// Reads the people into clean links, generations and families. Everything else in this folder
// works from this, so the drawing, the tracing and the list can never disagree.
//
// People are numbers here (their place in `ids`), which keeps a big family fast.

import type { LinkKind, TreePerson } from './types';

export type Links = {
  ids: string[];
  indexOf: Map<string, number>;
  birth: number[][];
  step: number[][];
  /** Children by any link, eldest first. */
  children: number[][];
  /** Saved partners and anyone who shares a child, in the order they were found. */
  partners: number[][];
};

/** Children of the same one or two parents, by the same kind of link. */
export type Union = { key: string; parents: number[]; kind: LinkKind; children: number[] };

export type Family = Links & {
  /** 0 is the eldest row of each connected family. */
  generation: number[];
  /** Partners who stand in the same row. */
  ties: [number, number][];
  unions: Union[];
};

const pairKey = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export const kindOf = (person: TreePerson, parentId: string): LinkKind =>
  person.parentKinds?.[parentId] === 'step' ? 'step' : 'birth';

/** The name of one limb. The layout and the trace both use it. */
export const limbKey = (links: Links, child: number, parents: number[]) =>
  `${links.ids[child]}<${parents.map((p) => links.ids[p]).sort().join('+')}`;

/** Links with the bad ones left out: people who are gone, a person as their own parent, and the link that closes a loop. */
export function readLinks(people: readonly TreePerson[]): Links {
  const indexOf = new Map<string, number>();
  const list: TreePerson[] = [];
  for (const person of people) {
    if (indexOf.has(person.id)) continue;
    indexOf.set(person.id, list.length);
    list.push(person);
  }
  const known = (ids: readonly string[], self: number) => {
    const found = new Set<number>();
    for (const id of ids) {
      const i = indexOf.get(id);
      if (i !== undefined && i !== self) found.add(i);
    }
    return [...found];
  };

  const parents = list.map((person, i) => known(person.parentIds, i));
  const state = new Uint8Array(list.length); // 1: being read, 2: done
  const cutLoops = (i: number) => {
    state[i] = 1;
    parents[i] = parents[i].filter((p) => {
      if (state[p] === 1) return false;
      if (state[p] === 0) cutLoops(p);
      return true;
    });
    state[i] = 2;
  };
  list.forEach((_, i) => state[i] === 0 && cutLoops(i));

  const birth = parents.map((ps, i) => ps.filter((p) => kindOf(list[i], list[p].id) === 'birth'));
  const step = parents.map((ps, i) => ps.filter((p) => kindOf(list[i], list[p].id) === 'step'));

  const bornAt = (i: number) => list[i].bornOrder ?? Number.MAX_SAFE_INTEGER;
  const children: number[][] = list.map(() => []);
  parents.forEach((ps, child) => ps.forEach((p) => children[p].push(child)));
  for (const kids of children) kids.sort((a, b) => bornAt(a) - bornAt(b) || a - b);

  const partners: number[][] = list.map(() => []);
  const seen = new Set<string>();
  const join = (a: number, b: number) => {
    const key = pairKey(a, b);
    if (a === b || seen.has(key)) return;
    seen.add(key);
    partners[a].push(b);
    partners[b].push(a);
  };
  // Sharing a child comes first: if two links cannot both be drawn side by side, that one matters more.
  list.forEach((_, i) => {
    if (birth[i].length >= 2) join(birth[i][0], birth[i][1]);
    if (step[i].length >= 2) join(step[i][0], step[i][1]);
    if (birth[i].length === 1 && step[i].length === 1) join(birth[i][0], step[i][0]);
  });
  list.forEach((person, i) => known(person.partnerIds ?? [], i).forEach((p) => join(i, p)));

  return { ids: list.map((p) => p.id), indexOf, birth, step, children, partners };
}

/** Links plus the row each person stands in and the families the limbs are drawn for. */
export function readFamily(people: readonly TreePerson[]): Family {
  const links = readLinks(people);
  const { ids, birth, step, children, partners } = links;
  const n = ids.length;
  const parentsOf = (i: number) => (step[i].length === 0 ? birth[i] : [...birth[i], ...step[i]]);

  // Partners share a row, so each set of partners is one block. A tie that would put someone level
  // with their own descendant is left out.
  const block = ids.map((_, i) => i);
  const members = ids.map((_, i) => [i]);
  const reaches = (from: number, to: number) => {
    const seen = new Set([from]);
    const queue = [from];
    for (const b of queue) {
      for (const m of members[b]) {
        for (const child of children[m]) {
          const next = block[child];
          if (next === to) return true;
          if (!seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
      }
    }
    return false;
  };
  const ties: [number, number][] = [];
  const tied = new Set<string>();
  const tryTie = (a: number, b: number) => {
    const key = pairKey(a, b);
    if (tied.has(key)) return;
    const [keep, gone] = [block[a], block[b]];
    if (keep !== gone) {
      if (reaches(keep, gone) || reaches(gone, keep)) return;
      for (const m of members[gone]) block[m] = keep;
      members[keep].push(...members[gone]);
      members[gone] = [];
    }
    tied.add(key);
    ties.push([a, b]);
  };
  const shareChild = (a: number, b: number) => children[a].some((c) => children[b].includes(c));
  for (const together of [true, false]) {
    partners.forEach((list, a) => list.forEach((b) => a < b && shareChild(a, b) === together && tryTie(a, b)));
  }

  // Each block one row above its deepest parents.
  const row = new Array<number>(n).fill(-1);
  const rowOf = (b: number): number => {
    if (row[b] >= 0) return row[b];
    let deepest = 0;
    for (const m of members[b]) for (const p of parentsOf(m)) deepest = Math.max(deepest, rowOf(block[p]) + 1);
    row[b] = deepest;
    return deepest;
  };
  const edges: [number, number][] = [];
  ids.forEach((_, i) => parentsOf(i).forEach((p) => edges.push([block[p], block[i]])));
  ids.forEach((_, i) => rowOf(block[i]));
  shorten(edges, row, n);

  const generation = ids.map((_, i) => row[block[i]]);
  for (const group of connected(links)) {
    const eldest = Math.min(...group.map((i) => generation[i]));
    for (const i of group) generation[i] -= eldest;
  }

  const unions = new Map<string, Union>();
  const addUnion = (child: number, list: number[], kind: LinkKind) => {
    const left = [...list].sort((a, b) => a - b);
    while (left.length > 0) {
      const a = left.shift() as number;
      const mate = left.findIndex((b) => tied.has(pairKey(a, b)));
      const pair = mate < 0 ? [a] : [a, left.splice(mate, 1)[0]];
      const key = `${kind}:${pair.map((p) => ids[p]).sort().join('+')}`;
      const union = unions.get(key);
      if (union) union.children.push(child);
      else unions.set(key, { key, parents: pair, kind, children: [child] });
    }
  };
  ids.forEach((_, i) => {
    addUnion(i, birth[i], 'birth');
    addUnion(i, step[i], 'step');
  });
  for (const union of unions.values()) {
    const order = children[union.parents[0]];
    union.children.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  return { ...links, generation, ties, unions: [...unions.values()] };
}

/** People joined by any link, each group in input order, the group of the first person first. */
export function connected(links: Links): number[][] {
  const group = new Array<number>(links.ids.length).fill(-1);
  const groups: number[][] = [];
  links.ids.forEach((_, start) => {
    if (group[start] >= 0) return;
    const queue = [start];
    group[start] = groups.length;
    for (const i of queue) {
      for (const near of [links.birth[i], links.step[i], links.children[i], links.partners[i]]) {
        for (const j of near) {
          if (group[j] >= 0) continue;
          group[j] = groups.length;
          queue.push(j);
        }
      }
    }
    groups.push(queue.sort((a, b) => a - b));
  });
  return groups;
}

/**
 * Moves people to nearer rows where that makes the links shorter, so a side of the family that goes
 * back fewer generations sits beside its own generation. A set of blocks held together by links that
 * are already as short as they can be moves as one.
 */
function shorten(edges: [number, number][], row: number[], n: number): void {
  const at: [number, number][][] = Array.from({ length: n }, () => []);
  for (const edge of edges) {
    at[edge[0]].push(edge);
    if (edge[1] !== edge[0]) at[edge[1]].push(edge);
  }
  const slack = ([p, c]: [number, number]) => row[c] - row[p] - 1;
  for (let moved = true; moved; ) {
    moved = false;
    for (const edge of edges) {
      if (slack(edge) <= 0) continue;
      const set = new Set([edge[0]]);
      for (const b of set) for (const e of at[b]) if (slack(e) === 0) set.add(e[0] === b ? e[1] : e[0]);
      if (set.has(edge[1])) continue;
      let up = 0;
      let down = 0;
      let upRoom = Infinity;
      let downRoom = Infinity;
      for (const b of set) {
        for (const e of at[b]) {
          if (set.has(e[0]) === set.has(e[1])) continue;
          if (e[0] === b) {
            up++;
            upRoom = Math.min(upRoom, slack(e));
          } else {
            down++;
            downRoom = Math.min(downRoom, slack(e));
          }
        }
      }
      if (up === down) continue;
      for (const b of set) row[b] += up > down ? upRoom : -downRoom;
      moved = true;
    }
  }
}
