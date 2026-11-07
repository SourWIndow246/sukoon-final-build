// The family tree: generations from oldest to youngest, who each person is the child of, the
// family-history conditions they carry, and a tap through to their page. Real navigation, real
// in-memory database.

import { Text as NativeText } from 'react-native';
import { fireEvent, screen, within } from '@testing-library/react-native';

import FamilyTreeRoute from '../../app/family-tree';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { EMPTY_TREE } from '../../src/family/treeCopy';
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
  await closeDb();
});

describe('Family tree', () => {
  it('shows each generation, oldest first', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    expect(await screen.findByRole('header', { name: 'Family tree' })).toBeOnTheScreen();
    const headings = screen.getAllByRole('header').map((h) => h.props.children);
    expect(headings).toEqual(['Family tree', 'Oldest generation', 'Generation 2', 'Youngest generation']);
  });

  it('says whose child each person is', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    expect(await screen.findByText('Child of Dadaji and Dadi')).toBeOnTheScreen();
    expect(screen.getByText('Child of Papa')).toBeOnTheScreen();
  });

  it('shows the family-history conditions a person carries', async () => {
    await seed();
    await renderScreens(routes, '/family-tree');

    const dadaji = await screen.findByRole('button', { name: /^Dadaji/ });
    expect(within(dadaji).getByText('diabetes')).toBeOnTheScreen();
    expect(within(screen.getByRole('button', { name: /^Dadi/ })).getByText('thyroid')).toBeOnTheScreen();
  });

  it("opens a person's page when their card is tapped", async () => {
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

  it('calls a single generation just the family', async () => {
    await saveMember(db, member({ id: 'a', name: 'Asha' }));
    await renderScreens(routes, '/family-tree');
    expect(await screen.findByRole('header', { name: 'Your family' })).toBeOnTheScreen();
  });
});
