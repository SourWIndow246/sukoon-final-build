import { useState } from 'react';

import type { Member, ParentKind } from '../domain/types';
import { useLang } from '../i18n';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';
import { Chips, Field } from './Field';
import { memberCopy, type MemberCopy } from './memberCopy';
import { PeoplePicker } from './PeoplePicker';
import { parentOfParent } from './people';
import { openParentKinds } from './start';

export type ParentLinks = Pick<Member, 'parentIds' | 'parentKinds'>;

const KINDS: ParentKind[] = ['birth', 'step'];
const kindName = (kind: ParentKind, words: MemberCopy) => (kind === 'birth' ? words.birth : words.stepKind);

/** "By birth" or "Step or adoptive". One that there is no room for cannot be pressed. */
export function ParentKindChips({ kind, open, onChange }: { kind: ParentKind; open: ParentKind[]; onChange: (kind: ParentKind) => void }) {
  const words = memberCopy(useLang());
  return (
    <Chips>
      {KINDS.map((option) => (
        <Chip key={option} label={kindName(option, words)} selected={kind === option} disabled={!open.includes(option)} onPress={() => onChange(option)} />
      ))}
    </Chips>
  );
}

type ParentPickerProps = {
  /** Who can be picked: already without the member themself and anyone who would make a loop. */
  options: Member[];
  alone: boolean;
  links: ParentLinks;
  age: number | undefined;
  onChange: (links: ParentLinks) => void;
};

/** Up to two parents by birth, who pass on family history, and up to two step or adoptive ones, who do not. */
export function ParentPicker({ options, alone, links, age, onChange }: ParentPickerProps) {
  const words = memberCopy(useLang());
  const [wanted, setWanted] = useState<ParentKind>('birth');
  const room = openParentKinds(links);
  const kind = room.includes(wanted) ? wanted : (room[0] ?? wanted);
  const twice = parentOfParent(links.parentIds, links.parentKinds, options);

  function toggle(id: string) {
    if (links.parentIds.includes(id)) {
      const { [id]: _gone, ...parentKinds } = links.parentKinds;
      onChange({ parentIds: links.parentIds.filter((parentId) => parentId !== id), parentKinds });
    } else if (room.length > 0) {
      onChange({ parentIds: [...links.parentIds, id], parentKinds: { ...links.parentKinds, [id]: kind } });
    }
  }

  return (
    <PeoplePicker
      label={words.parents}
      hint={words.parentsHint}
      testID="field-parents"
      addLabel={words.addParent}
      options={options}
      alone={alone}
      picked={links.parentIds}
      onToggle={toggle}
      full={room.length === 0 ? words.parentsFull : undefined}
      as="parent"
      age={age}
      noteOf={(id) => kindName(links.parentKinds[id] ?? 'birth', words)}
      above={
        <Field label={words.howRelated} testID="field-parentKind">
          <ParentKindChips kind={kind} open={room} onChange={setWanted} />
        </Field>
      }
    >
      {twice === null ? null : <Text accessibilityLiveRegion="polite">{words.elderToo(twice.elder.name, twice.younger.name)}</Text>}
    </PeoplePicker>
  );
}
