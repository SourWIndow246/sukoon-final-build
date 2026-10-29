// Making the PDF and opening the share sheet, against a real in-memory database. The print and
// share modules are native, so each is replaced by a mock that records how it was called.

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { addMessage, finishCheckin, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { exportMemberReport } from '../../src/export/exportMemberReport';
import { member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from '../screens/currentDb';

jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));

const printToFile = Print.printToFileAsync as jest.Mock;
const share = Sharing.shareAsync as jest.Mock;

const now = new Date(2026, 9, 30, 12, 0);

let db: OpenDb;

/** A check-in for this member that started at this time and (unless `open`) ended with this light. */
async function checkinAt(
  memberId: string,
  at: Date,
  options: { light?: 'green' | 'yellow' | 'red'; heading?: string; words?: string[]; practice?: boolean } = {},
): Promise<string> {
  let n = 0;
  const deps = { newId: () => `${memberId}-${at.getTime()}-${n++}`, now: () => at.toISOString() };
  const id = await startCheckin(db, memberId, options.practice ?? false, deps);
  for (const [index, text] of (options.words ?? []).entries()) {
    await addMessage(db, id, { role: index % 2 === 0 ? 'assistant' : 'user', text }, deps);
  }
  if (options.light) {
    await finishCheckin(db, id, suggestion(options.light, { heading: options.heading ?? 'A heading' }), deps);
  }
  return id;
}

beforeEach(async () => {
  db = await freshDb();
  await saveMember(db, member({ id: 'mother', name: 'Sunita Devi', age: 64, conditions: ['Diabetes'] }));
  await saveMember(db, member({ id: 'father', name: 'Mohan Lal', age: 67 }));
  printToFile.mockReset().mockResolvedValue({ uri: 'file:///cache/Print/report.pdf', numberOfPages: 1 });
  share.mockReset().mockResolvedValue(undefined);
});

afterEach(async () => {
  await closeDb();
});

describe('exportMemberReport', () => {
  it('prints the report to a file, then opens the share sheet for that file as a PDF', async () => {
    const ok = await exportMemberReport(db, 'mother', now);

    expect(ok).toBe(true);
    expect(printToFile).toHaveBeenCalledTimes(1);
    expect(printToFile).toHaveBeenCalledWith({ html: expect.stringContaining('Sunita Devi') });
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith('file:///cache/Print/report.pdf', {
      mimeType: 'application/pdf',
      dialogTitle: 'Share with your doctor',
    });
    expect(printToFile.mock.invocationCallOrder[0]).toBeLessThan(share.mock.invocationCallOrder[0]);
  });

  it('puts every check-in of the person in it, however many, with its conversation', async () => {
    // Twelve: more than the ten the free plan shows in History.
    for (let day = 1; day <= 12; day++) {
      await checkinAt('mother', new Date(2026, 8, day, 10, 0), {
        light: 'green',
        heading: `Heading number ${day}`,
        words: [`Question ${day}`, `Answer ${day}`],
      });
    }

    await exportMemberReport(db, 'mother', now);

    const { html } = printToFile.mock.calls[0][0] as { html: string };
    for (let day = 1; day <= 12; day++) {
      expect(html).toContain(`Heading number ${day}`);
      expect(html).toContain(`Question ${day}`);
      expect(html).toContain(`Answer ${day}`);
    }
  });

  it("lists the newest check-in first and leaves other people's out", async () => {
    await checkinAt('mother', new Date(2026, 8, 1, 10, 0), { light: 'green', heading: 'Older one' });
    await checkinAt('mother', new Date(2026, 9, 5, 10, 0), { light: 'red', heading: 'Newer one' });
    await checkinAt('father', new Date(2026, 9, 6, 10, 0), { light: 'yellow', heading: 'His check-in' });

    await exportMemberReport(db, 'mother', now);

    const { html } = printToFile.mock.calls[0][0] as { html: string };
    expect(html.indexOf('Newer one')).toBeLessThan(html.indexOf('Older one'));
    expect(html).not.toContain('His check-in');
    expect(html).not.toContain('Mohan Lal');
  });

  it('includes an unfinished check-in as not finished, and carries the practice flag across', async () => {
    await checkinAt('mother', new Date(2026, 9, 5, 10, 0), { words: ['Where does it hurt?', 'My knee'], practice: true });

    await exportMemberReport(db, 'mother', now);

    const { html } = printToFile.mock.calls[0][0] as { html: string };
    expect(html).toContain('Not finished');
    expect(html).toContain('My knee');
    expect(html).toContain('Practice conversation — not a medical assessment');
  });

  it('dates the report from the moment it was made', async () => {
    await exportMemberReport(db, 'mother', now);

    const { html } = printToFile.mock.calls[0][0] as { html: string };
    expect(html).toContain('Made with Sukoon on 30 Oct 2026');
  });

  it('reports failure, and opens nothing, for someone who is not on this phone', async () => {
    const ok = await exportMemberReport(db, 'nobody', now);

    expect(ok).toBe(false);
    expect(printToFile).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });

  it('reports failure, and does not open the share sheet, when the PDF cannot be made', async () => {
    printToFile.mockRejectedValue(new Error('no printer service'));

    expect(await exportMemberReport(db, 'mother', now)).toBe(false);
    expect(share).not.toHaveBeenCalled();
  });

  it('reports failure when the share sheet cannot open', async () => {
    share.mockRejectedValue(new Error('no app to share with'));

    expect(await exportMemberReport(db, 'mother', now)).toBe(false);
  });

  it('reports failure when the database cannot be read', async () => {
    jest.spyOn(db, 'all').mockRejectedValue(new Error('disk error'));

    expect(await exportMemberReport(db, 'mother', now)).toBe(false);
    expect(printToFile).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
