// The family-history band. It is violet, never a lamp colour, which would look like a result, and its
// words stay readable on it in both themes (4.5:1).

import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { contrastRatio } from '../../src/domain/contrast';
import { FamilyHistoryBanner } from '../../src/member/dashboard/FamilyHistoryBanner';
import { familyHistoryOf } from '../../src/member/dashboard/familyHistory';
import { ThemeProvider, type ThemeMode } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { member } from '../db/fixtures';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useNavigation: () => ({ isFocused: () => true }),
  useFocusEffect: () => undefined,
}));

const dadi = member({ id: 'dadi', name: 'Savitri', age: 84, conditions: ['Diabetes'], relation: 'Dadi' });
const papa = member({ id: 'papa', name: 'Rajesh', age: 60, parentIds: ['dadi'], conditions: ['Diabetes'], relation: 'Papa' });
const me = member({ id: 'me', name: 'Asha', age: 30, parentIds: ['papa'] });
const family = [dadi, papa, me];

const renderBand = (mode: ThemeMode = 'dark') =>
  render(
    <ThemeProvider initialMode={mode}>
      <FamilyHistoryBanner member={me} history={familyHistoryOf('me', family)} lang="English" />
    </ThemeProvider>,
  );

it.each(['dark', 'light'] as const)('is readable and is no lamp colour in the %s theme', async (mode) => {
  await renderBand(mode);
  const palette = tokens.color[mode];
  const { color } = StyleSheet.flatten(screen.getByLabelText('Diabetes is noted for Savitri and Rajesh.').props.style);
  const name = StyleSheet.flatten(screen.getByText('Diabetes').props.style).color;

  expect(contrastRatio(color as string, palette.kinBand)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(name as string, palette.kinBand)).toBeGreaterThanOrEqual(4.5);
  for (const lamp of [palette.red, palette.yellow, palette.green]) {
    expect(JSON.stringify(screen.toJSON())).not.toContain(lamp);
  }
});

it('joins only a parent and their child: from Savitri to Rajesh to Asha', async () => {
  await renderBand();
  expect(screen.getAllByTestId('kin-link', { includeHiddenElements: true })).toHaveLength(2);
});
