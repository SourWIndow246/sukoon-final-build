// What the person form opens with: a saved person as they are, or a new one already joined to whoever
// they were added beside.

import { PARENTS_MAX, STEP_PARENTS_MAX, birthParentIds, siblingLinks } from '../domain/family';
import type { Member, ParentKind } from '../domain/types';
import { relationBeside, type RelativeLink } from './relations';

/** The one a new person is being added beside, and how. */
export type Beside = { base: Member; link: RelativeLink };

/** The links a new person starts with. A new parent has none of their own yet: the link is the child's (see parentKindFor). */
export function linksBeside({ base, link }: Beside): Pick<Member, 'parentIds' | 'parentKinds' | 'partnerIds'> {
  switch (link) {
    case 'child': {
      // With one partner the child is most likely of both; with none or several it is not for us to say.
      const parentIds = base.partnerIds.length === 1 ? [base.id, base.partnerIds[0]] : [base.id];
      return { parentIds, parentKinds: Object.fromEntries(parentIds.map((id) => [id, 'birth' as const])), partnerIds: [] };
    }
    case 'sibling':
      return { ...siblingLinks(base), partnerIds: [] };
    case 'partner':
      return { parentIds: [], parentKinds: {}, partnerIds: [base.id] };
    case 'parent':
      return { parentIds: [], parentKinds: {}, partnerIds: [] };
  }
}

/** The kinds of parent there is still room for. */
export function openParentKinds(child: Pick<Member, 'parentIds' | 'parentKinds'>): ParentKind[] {
  const birth = birthParentIds(child).length;
  return [
    ...(birth < PARENTS_MAX ? (['birth'] as const) : []),
    ...(child.parentIds.length - birth < STEP_PARENTS_MAX ? (['step'] as const) : []),
  ];
}

/** The relations worth offering first: Dadi and Dada for a new parent of Papa. */
export function likelyRelations(beside: Beside | null, baseIsYou: boolean): string[] {
  if (beside === null) return [];
  const relation = baseIsYou ? 'Self' : beside.base.relation;
  const both = (['Female', 'Male'] as const).map((gender) => relationBeside(relation, beside.link, gender));
  return [...new Set(both.filter((word) => word !== ''))];
}
