// What the tree knows about a person, as sentences: for the list, the sheet and a screen reader. The
// same links the drawing uses, so the words and the picture can never disagree.

import { birthParentIds, bloodRelativeHistory, familyCondition, FAMILY_FLAGS, unlinkParent } from '../domain/family';
import { ageText } from '../domain/dateText';
import type { Lang, Member } from '../domain/types';
import { conditionLabel, relationLabel } from '../i18n/labels';
import { describer, trace, type Relations, type Trace, type TreePerson } from './banyan';
import { connected, readFamily } from './banyan/family';
import { treeCopy, type TreeCopy } from './treeCopy';

const known = (raw: readonly string[]) => [...new Set(raw.map(familyCondition).filter((c): c is string => c !== null))];
/** The family-history conditions this person has. */
export const hasOf = (m: Member) => known(m.conditions);
/** The ones only noted as running in their family. */
export const notedOf = (m: Member) => known(m.familyFlags);

/**
 * People as the tree takes them, with brothers and sisters eldest first by age. Someone who has died
 * is placed by birth date only: the age they lived to says nothing about when they were born.
 */
export function treePeople(members: readonly Member[], now: Date = new Date()): (Member & TreePerson)[] {
  const bornIn = (m: Member) => {
    if (m.bornOn !== null) return Number(m.bornOn.slice(0, 4)) + (Number(m.bornOn.slice(5, 7) || 6) - 1) / 12;
    if (m.passedAway) return null;
    return now.getFullYear() + now.getMonth() / 12 - (m.ageMonths === undefined ? m.age + 0.5 : m.ageMonths / 12);
  };
  return members.map((m) => {
    const born = bornIn(m);
    return born === null ? { ...m } : { ...m, bornOrder: born };
  });
}

/** Changes when somebody comes, goes or is linked differently, and not when a name or an age does. */
export function shapeOf(members: readonly Member[]): string {
  const text = members
    .map((m) => `${m.id}<${m.parentIds.map((p) => `${p}${m.parentKinds[p] === 'step' ? '~' : ''}`).sort().join('+')}=${[...m.partnerIds].sort().join('+')}`)
    .sort()
    .join(';');
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  return `${members.length}-${hash.toString(36)}`;
}

/** The conditions noted for anybody, in the order the app always lists them. */
export function conditionsIn(members: readonly Member[]): string[] {
  const found = new Set(members.flatMap((m) => [...hasOf(m), ...notedOf(m)]));
  return FAMILY_FLAGS.filter((flag) => found.has(flag));
}

/** Who a condition is noted for (`has`) and whose family it is in (`family`, by birth or by their own note). */
export type Traced = { condition: string; has: ReadonlySet<string>; family: ReadonlySet<string>; trace: Trace };

export function traceCondition(people: readonly (Member & TreePerson)[], condition: string): Traced {
  const found = trace(people, hasOf, condition, notedOf);
  return { condition, has: new Set(found.has), family: new Set([...found.family, ...found.noted]), trace: found };
}

/** "Diabetes is noted for Savitri, Vinod and Rajesh. It is in the family of Isha and Tara." */
export function tracedSentence({ condition, has, family }: Traced, members: readonly Member[], lang: Lang): string {
  // Eldest first, as the line runs.
  const inOrder = [...members].sort((a, b) => b.age - a.age);
  const named = (ids: ReadonlySet<string>) => inOrder.filter((m) => ids.has(m.id)).map((m) => m.name);
  return treeCopy(lang).noted(conditionLabel(condition, lang), named(has), named(family));
}

/** "Dadi, 74 years", "You, 21 years", "Pardadi, In our memory". */
export function aboutLine(m: Member, isYou: boolean, lang: Lang): string {
  const words = treeCopy(lang);
  const relation = isYou ? words.you : relationLabel(m.relation.trim(), lang);
  const age = m.passedAway ? words.inMemory : ageText(m.age, lang, m.ageMonths);
  return [relation, age].filter((part) => part !== '').join(', ');
}

/** Their links to other people, each as one short sentence. Only what the family has written down. */
export function linkSentences(m: Member, members: readonly Member[], lang: Lang): string[] {
  return sentencesFor(members, lang)(m);
}

/** linkSentences for one person after another: the tree and the list say it about everybody. */
export function sentencesFor(members: readonly Member[], lang: Lang): (m: Member) => string[] {
  const words = treeCopy(lang);
  const described = describer(members);
  const nameOf = new Map(members.map((other) => [other.id, other.name]));
  return (m) => sentencesAbout(m, described(m.id), nameOf, words);
}

function sentencesAbout(m: Member, links: Relations, nameOf: ReadonlyMap<string, string>, words: TreeCopy): string[] {
  const named = (ids: readonly string[]) => ids.map((id) => nameOf.get(id)).filter((name): name is string => name !== undefined);
  const byKind = (list: { id: string; kind: string }[], kind: string) => named(list.filter((l) => l.kind === kind).map((l) => l.id));

  const parents = byKind(links.parents, 'birth');
  const stepParents = byKind(links.parents, 'step');
  // Someone they only share a child with is not called their partner: nobody said so.
  const partners = named(links.partners.filter((id) => m.partnerIds.includes(id)));
  const others = named(links.partners.filter((id) => !m.partnerIds.includes(id)));
  const siblings = named(links.siblings.map((s) => s.id));
  const children = byKind(links.children, 'birth');
  const stepChildren = byKind(links.children, 'step');

  const sentences = [
    parents.length > 0 && words.childOf(parents),
    stepParents.length > 0 && words.stepChildOf(stepParents),
    partners.length > 0 && words.partner(partners),
    siblings.length > 0 && words.siblings(siblings),
    children.length > 0 && words.parentOf(children, partners.length > 0 ? [] : others),
    stepChildren.length > 0 && words.stepParentOf(stepChildren),
  ].filter((s): s is string => s !== false);
  return sentences.length > 0 ? sentences : [words.noLinks];
}

/** What is noted about their health, "has" and "in their family" kept apart. */
export function healthSentences(m: Member, lang: Lang): string[] {
  const words = treeCopy(lang);
  const label = (raw: string) => conditionLabel(raw, lang);
  const own = new Set(hasOf(m));
  const family = notedOf(m).filter((c) => !own.has(c));
  return [m.conditions.length > 0 && words.has(m.conditions.map(label)), family.length > 0 && words.familyHas(family.map(label))].filter(
    (s): s is string => s !== false,
  );
}

export type Section = { key: string; title: string; data: Member[] };

/**
 * The list: your own family by generation, eldest first, each under a heading; other families that are
 * not joined to it, one heading each; then everyone who is not linked yet.
 */
export function listSections(members: readonly Member[], selfId: string | null, lang: Lang): Section[] {
  if (members.length === 0) return [];
  const words = treeCopy(lang);
  const family = readFamily(treePeople(members));
  const byId = new Map(members.map((m) => [m.id, m]));
  const groups = connected(family);
  const linked = groups.filter((g) => g.length > 1).sort((a, b) => b.length - a.length);
  const self = selfId === null ? undefined : family.indexOf.get(selfId);
  const main = linked.find((g) => self !== undefined && g.includes(self)) ?? linked[0];
  const inOrder = (group: number[]) => [...group].sort((a, b) => family.generation[a] - family.generation[b] || a - b);
  const people = (group: number[]) => group.map((i) => byId.get(family.ids[i]) as Member);

  const sections: Section[] = [];
  if (main) {
    const rows = [...new Set(main.map((i) => family.generation[i]))].sort((a, b) => a - b);
    const mine = self !== undefined && main.includes(self) ? family.generation[self] : null;
    rows.forEach((row, n) => {
      const title = mine === null ? words.nth(n, n === rows.length - 1) : words.generation(row - mine);
      // Partners beside each other, as in the tree.
      const here = main.filter((i) => family.generation[i] === row);
      const placed: number[] = [];
      for (const i of here) for (const j of [i, ...family.partners[i]]) if (here.includes(j) && !placed.includes(j)) placed.push(j);
      sections.push({ key: `row-${row}`, title, data: people(placed) });
    });
  }
  for (const group of linked) {
    if (group === main) continue;
    const list = people(inOrder(group));
    sections.push({ key: `family-${list[0].id}`, title: words.familyOf(list[0].name), data: list });
  }
  const alone = groups.filter((g) => g.length === 1).flat();
  if (alone.length > 0) {
    // One person with nobody else is not "not linked yet": there is nobody to be linked to.
    const title = members.length === 1 ? words.title : words.notLinked;
    sections.push({ key: 'unlinked', title, data: people(alone) });
  }
  return sections;
}

/** For anybody in this list, the ids of the blood relatives their family history comes from. */
function bloodline(members: Member[]): (m: Member) => Set<string> {
  // The rules name a relative by name, and two people can share one, so they are asked with ids for names.
  const byId = new Map(members.map((m) => [m.id, { ...m, name: m.id }]));
  const children = new Map<string, string[]>();
  for (const m of members) {
    for (const parent of birthParentIds(m)) children.set(parent, [...(children.get(parent) ?? []), m.id]);
  }
  return (member) => {
    // Only their own line and their brothers and sisters, so that a very big family is not gone through
    // once for every person in it.
    const near = new Set([member.id, ...birthParentIds(member).flatMap((parent) => children.get(parent) ?? [])]);
    const up = [member.id];
    for (const id of up) {
      for (const parent of birthParentIds(byId.get(id) ?? member)) {
        if (byId.has(parent) && !up.includes(parent)) up.push(parent);
      }
    }
    for (const id of up) near.add(id);
    const theirs = [...near].map((id) => byId.get(id) as Member);
    return new Set(bloodRelativeHistory(member.id, theirs).map((note) => note.relative));
  };
}

/** Whose family history gets shorter when someone is taken out, and by which relatives. */
export function historyLost(id: string, members: readonly Member[]): { id: string; name: string; relatives: string[] }[] {
  const before = [...members];
  const after = unlinkParent(before, id);
  const [was, is] = [bloodline(before), bloodline(after)];
  const names = new Map(members.map((m) => [m.id, m.name]));
  const byId = new Map(before.map((m) => [m.id, m]));
  return after.flatMap((m) => {
    const left = is(m);
    const lost = [...was(byId.get(m.id) as Member)].filter((relative) => !left.has(relative));
    return lost.length > 0 ? [{ id: m.id, name: m.name, relatives: lost.map((relative) => names.get(relative) as string) }] : [];
  });
}
