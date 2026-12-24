// The look a person picks, when it cannot be saved: said in the language of the app.

import { act, render, screen } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import type { Lang } from '../../src/domain/types';
import { LanguageProvider } from '../../src/i18n';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { useSaveAppearance } from '../../src/theme/useSaveAppearance';
import { ToastProvider } from '../../src/ui/Toast';
import { closeDb, freshDb } from '../screens/currentDb';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('../screens/currentDb').dbProviderMock);

let db: OpenDb;
beforeEach(async () => {
  db = await freshDb();
});
afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

it.each<[Lang, string]>([
  ['English', 'Could not save your choice. Please try again.'],
  ['Hindi', 'आपकी पसंद सेव नहीं हुई। फिर से कोशिश करें।'],
  ['Hinglish', 'Aapki pasand save nahi hui. Phir se koshish karein.'],
])('says in %s that the look was not saved', async (lang, words) => {
  let save: ReturnType<typeof useSaveAppearance>;
  function Probe() {
    save = useSaveAppearance();
    return null;
  }
  await render(
    <LanguageProvider initialLang={lang}>
      <ThemeProvider>
        <ToastProvider>
          <Probe />
        </ToastProvider>
      </ThemeProvider>
    </LanguageProvider>,
  );
  jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

  await act(async () => expect(await save('light')).toBe(false));

  expect(screen.getByText(words)).toBeOnTheScreen();
});
