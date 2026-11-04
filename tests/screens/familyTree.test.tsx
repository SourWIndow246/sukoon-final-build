// The family tree as a flowchart: eldest at the top, lines from parents down to children, who each
// person is the child of, the family-history conditions they carry, and a tap through to their page. Real navigation, real
// in-memory database.

import { PixelRatio, StyleSheet, Text as NativeText } from 'react-native';
import { fireEvent, screen, within } from '@testing-library/react-native';

import FamilyTreeRoute from '../../app/family-tree';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { EMPTY_TREE } from '../../src/family/treeCopy';
import { tokens } from '../../src/theme/tokens';
import { member } from '../db/fixtures';
import { closeDb, freshDb } from './currentDb';
import { renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);

let db: OpenDb;

function MemberStandIn() {
  return <NativeText>Member page stand-in</NativeText>;
}

const routes = { 'family-tree': FamilyTreeRoute, 'member/[id]': MemberStandIn };

async function seed() {
  await saveMember(db, member({ id: 'dadaji', name: 'Dadaji', relation: 'Grandfather', conditions: ['Sugar'] }));
  await saveMember(db, member({ id: 'dadi', name: 'Dadi', relation: 'Grandmother', familyFlags: ['thyroid'] }));
  await saveMember(db, member({ id: 'papa', name: 'Papa', relation: 'Father', parentIds: ['dadaji', 'dadi'] }));
  await saveMember(db, member({ id: 'aarav', name: 'Aarav', relation: 'Son', kind: 'Child', parentIds: ['papa'] }));
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Family tree', () => {
  it('draws the family as a flowchart, one box per person, with lines between them', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    expect(await screen.findByRole('header', { name: 'Family tree' })).toBeOnTheScreen();
    for (const name of ['Dadaji', 'Dadi', 'Papa', 'Aarav']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeOnTheScreen();
    }
    // Dadaji and Dadi to Papa, Papa to Aarav: two families, so two sets of lines.
    expect(screen.getAllByTestId(/^tree-link-/, { includeHiddenElements: true })).toHaveLength(2);
    expect(screen.queryByRole('header', { name: 'Oldest generation' })).not.toBeOnTheScreen();
  });

  it('puts the eldest at the top and the children below', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    const top = (name: string) => StyleSheet.flatten(screen.getByTestId(`tree-box-${name}`).props.style).top as number;
    await screen.findByTestId('tree-box-dadaji');
    expect(top('dadaji')).toBe(top('dadi'));
    expect(top('papa')).toBeGreaterThan(top('dadaji'));
    expect(top('aarav')).toBeGreaterThan(top('papa'));
  });

  it("makes the boxes taller when the phone's font size is larger, and lets conditions take two lines", async () => {
    await seed();
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.3);
    await renderScreens(routes, '/family-tree');

    const box = await screen.findByTestId('tree-box-dadaji');
    // What the name, the relation and two lines of conditions need at the normal font size.
    const t = tokens.type;
    const normal = t.bodyStrong.lineHeight + t.body.lineHeight + 2 * t.caption.lineHeight + 2 * tokens.space[2];
    expect(StyleSheet.flatten(box.props.style).height).toBeGreaterThan(normal * 1.2);
    expect(within(box).getByText('diabetes').props.numberOfLines).toBe(2);
  });

  it('scrolls sideways for a wide family', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');
    expect((await screen.findByTestId('tree-chart')).props.horizontal).toBe(true);
  });

  it('says whose child each person is when it is read out', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    expect(await screen.findByRole('button', { name: /^Papa, Father, Child of Dadaji and Dadi/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Aarav, Son, Child of Papa/ })).toBeOnTheScreen();
  });

  it('shows the family-history conditions a person carries', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    const dadaji = await screen.findByRole('button', { name: /^Dadaji/ });
    expect(within(dadaji).getByText('diabetes')).toBeOnTheScreen();
    expect(within(screen.getByRole('button', { name: /^Dadi/ })).getByText('thyroid')).toBeOnTheScreen();
  });

  it("opens a person's page when their box is tapped", async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    await fireEvent.press(await screen.findByRole('button', { name: /^Papa/ }));
    expect(await screen.findByText('Member page stand-in')).toBeOnTheScreen();
  });

  it('says how to start one when there is no family yet', async () => {
    await renderScreens(routes, '/family-tree');
    expect(await screen.findByText(EMPTY_TREE)).toBeOnTheScreen();
    expect(EMPTY_TREE).toBe('Add family members to see your family tree.');
  });

  it('draws one person on their own, with no lines', async () => {
    await saveMember(db, member({ id: 'a', name: 'Asha' }));
    await renderScreens(routes, '/family-tree');
    expect(await screen.findByRole('button', { name: /^Asha/ })).toBeOnTheScreen();
    expect(screen.queryAllByTestId(/^tree-link-/, { includeHiddenElements: true })).toHaveLength(0);
  });
});
