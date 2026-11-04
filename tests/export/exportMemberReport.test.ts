// Making the PDF and opening the share sheet, against a real in-memory database. The print and
// share modules are native, so each is replaced by a mock that records how it was called.

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { addMessage, finishCheckin, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { addPrescription } from '../../src/db/prescriptions';
import { getSetting, setSetting } from '../../src/db/settings';
import { exportMemberReport } from '../../src/export/exportMemberReport';
import { member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from '../screens/currentDb';
import { deleted, files, makeReportFile, resetFiles, stuck, touched, uncopyable } from './fakeFileSystem';

jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => jest.requireActual('./fakeFileSystem').fileSystemMock);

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
  resetFiles();
  // expo-print writes a new PDF into the print cache each time.
  printToFile.mockReset().mockImplementation(async () => makeReportFile());
  share.mockReset().mockResolvedValue(undefined);
});

afterEach(async () => {
  await closeDb();
});

describe('the shared file', () => {
  it('is named for the relation and the day, never the person, and only the renamed file is left', async () => {
    await saveMember(db, member({ id: 'mummy', name: 'Kamla Devi', relation: 'Mummy' }));

    await exportMemberReport(db, 'mummy', now);

    const shared = share.mock.calls[0][0] as string;
    expect(shared).toBe('file:///cache/Print/Sukoon-Mummy-2026-10-30.pdf');
    expect(shared).not.toContain('Kamla');
    expect(files.has(shared)).toBe(true);
    expect(files.has('file:///cache/Print/report-1.pdf')).toBe(false);
    expect(JSON.parse((await getSetting(db, 'reportFiles')) as string)).toEqual([shared]);
  });

  it('takes the name out of a relation that holds it', async () => {
    await saveMember(db, member({ id: 'wife', name: 'Sunita', relation: 'Sunita (wife)' }));

    await exportMemberReport(db, 'wife', now);

    const shared = share.mock.calls[0][0] as string;
    expect(shared).not.toMatch(/sunita/i);
    expect(shared).toBe('file:///cache/Print/Sukoon-family-member-wife-2026-10-30.pdf');
  });

  it('remembers the printed file too when it cannot be deleted after the rename, so it is cleared later', async () => {
    printToFile.mockImplementation(async () => {
      const made = makeReportFile();
      stuck.add(made.uri);
      return made;
    });

    await exportMemberReport(db, 'mother', now);

    expect(JSON.parse((await getSetting(db, 'reportFiles')) as string)).toEqual(
      expect.arrayContaining(['file:///cache/Print/report-1.pdf', 'file:///cache/Print/Sukoon-Family-2026-10-30.pdf']),
    );
  });

  it('replaces its own older report of the same name made the same day', async () => {
    await exportMemberReport(db, 'mother', now);
    await exportMemberReport(db, 'mother', now);

    expect(share).toHaveBeenLastCalledWith('file:///cache/Print/Sukoon-Family-2026-10-30.pdf', expect.anything());
    expect(files.has('file:///cache/Print/Sukoon-Family-2026-10-30.pdf')).toBe(true);
  });

  it('shares the printed file as it is when it cannot be renamed', async () => {
    printToFile.mockImplementation(async () => {
      const made = makeReportFile();
      uncopyable.add(made.uri);
      return made;
    });

    await expect(exportMemberReport(db, 'mother', now)).resolves.toBe(true);

    expect(share).toHaveBeenCalledWith('file:///cache/Print/report-1.pdf', expect.anything());
  });
});

describe('exportMemberReport', () => {
  it('prints the report to a file, then opens the share sheet for that file as a PDF', async () => {
    const ok = await exportMemberReport(db, 'mother', now);

    expect(ok).toBe(true);
    expect(printToFile).toHaveBeenCalledTimes(1);
    expect(printToFile).toHaveBeenCalledWith({
      html: expect.stringContaining('Sunita Devi'),
      width: 595,
      height: 842,
    });
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith('file:///cache/Print/Sukoon-Family-2026-10-30.pdf', {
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

  it('carries the weather a check-in was made in into the report', async () => {
    const weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: new Date(2026, 9, 5, 10, 0).toISOString() };
    const id = await checkinAt('mother', new Date(2026, 9, 5, 10, 0), { light: 'yellow', words: ['Hello'] });
    await db.run('UPDATE checkins SET weather = ? WHERE id = ?', [JSON.stringify(weather), id]);

    await exportMemberReport(db, 'mother', now);

    const { html } = printToFile.mock.calls[0][0] as { html: string };
    expect(html).toContain('Weather near you now: 41°C, feels like 44°C.');
  });

  it("puts the person's prescriptions in it, newest visit first, and nobody else's", async () => {
    const base = { medicines: ['Paracetamol'], notes: '', photoPath: 'file:///docs/p.jpg' };
    let n = 0;
    const deps = { newId: () => `rx-${++n}`, now: () => '2026-10-30T09:00:00.000Z' };
    await addPrescription(db, { ...base, memberId: 'mother', visitDate: '2026-08-01', doctor: 'Dr Older' }, deps);
    await addPrescription(db, { ...base, memberId: 'mother', visitDate: '2026-10-12', doctor: 'Dr Newer' }, deps);
    await addPrescription(db, { ...base, memberId: 'father', visitDate: '2026-10-13', doctor: 'Dr His' }, deps);

    await exportMemberReport(db, 'mother', now);

    const { html } = printToFile.mock.calls[0][0] as { html: string };
    expect(html).toContain('Prescriptions');
    expect(html.indexOf('Dr Newer')).toBeLessThan(html.indexOf('Dr Older'));
    expect(html).not.toContain('Dr His');
    expect(html).not.toContain('p.jpg');
  });

  it('has no Prescriptions section for a person with none', async () => {
    await exportMemberReport(db, 'mother', now);

    const { html } = printToFile.mock.calls[0][0] as { html: string };
    expect(html).not.toContain('Prescriptions');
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

describe('exportMemberReport: the PDF does not pile up on the phone', () => {
  // One export a day, so each report has a name of its own.
  const day = (n: number) => new Date(2026, 9, 30 + n, 12, 0);
  const FIRST = 'file:///cache/Print/Sukoon-Family-2026-10-30.pdf';
  const SECOND = 'file:///cache/Print/Sukoon-Family-2026-10-31.pdf';
  const THIRD = 'file:///cache/Print/Sukoon-Family-2026-11-01.pdf';
  const PRINTED = /\/report-\d+\.pdf$/;
  const savedReports = async () => JSON.parse((await getSetting(db, 'reportFiles')) ?? '[]') as string[];
  /** What was deleted apart from the printed files that were renamed. */
  const deletedReports = () => deleted.filter((uri) => !PRINTED.test(uri));

  it('leaves the new file where it is for the share sheet, and remembers it', async () => {
    await exportMemberReport(db, 'mother', day(0));

    expect([...files]).toEqual([FIRST]);
    expect(deletedReports()).toEqual([]);
    expect(await savedReports()).toEqual([FIRST]);
  });

  it('deletes the earlier report at the start of the next export, and keeps the new one', async () => {
    await exportMemberReport(db, 'mother', day(0));
    await exportMemberReport(db, 'father', day(1));

    expect([...files]).toEqual([SECOND]);
    expect(deletedReports()).toEqual([FIRST]);
    expect(await savedReports()).toEqual([SECOND]);
  });

  it('deletes the earlier report before making the new one, so the share is never raced', async () => {
    await exportMemberReport(db, 'mother', day(0));
    let deletedByThen: string[] = [];
    printToFile.mockImplementationOnce(async () => {
      deletedByThen = deletedReports();
      return makeReportFile();
    });

    await exportMemberReport(db, 'mother', day(1));

    expect(deletedByThen).toEqual([FIRST]);
    expect(share).toHaveBeenLastCalledWith(SECOND, expect.anything());
    expect(files.has(SECOND)).toBe(true);
  });

  it('keeps only the newest report however many are made', async () => {
    for (let n = 0; n < 3; n++) await exportMemberReport(db, 'mother', day(n));

    expect([...files]).toEqual([THIRD]);
    expect(deletedReports()).toEqual([FIRST, SECOND]);
  });

  it('still makes and shares the PDF when an earlier one cannot be deleted, and tries again next time', async () => {
    await exportMemberReport(db, 'mother', day(0));
    stuck.add(FIRST);

    expect(await exportMemberReport(db, 'mother', day(1))).toBe(true);

    expect(share).toHaveBeenCalledTimes(2);
    expect(files.has(FIRST)).toBe(true);
    expect(files.has(SECOND)).toBe(true);
    // The one that would not go is still on the list, with the new one.
    expect(await savedReports()).toEqual([FIRST, SECOND]);

    stuck.delete(FIRST);
    await exportMemberReport(db, 'mother', day(2));

    expect([...files]).toEqual([THIRD]);
    expect(await savedReports()).toEqual([THIRD]);
  });

  it('is not troubled by an earlier report that is already gone', async () => {
    await exportMemberReport(db, 'mother', day(0));
    files.clear(); // the phone cleared its cache

    expect(await exportMemberReport(db, 'mother', day(1))).toBe(true);

    expect(deletedReports()).toEqual([]);
    expect(await savedReports()).toEqual([SECOND]);
  });

  it('never deletes a file it did not make, even one beside its own', async () => {
    const theirs = ['file:///cache/Print/someone-elses.pdf', 'file:///cache/Print/report-9.pdf', 'file:///cache/other.pdf'];
    for (const uri of theirs) files.add(uri);

    for (let n = 0; n < 3; n++) await exportMemberReport(db, 'mother', day(n));

    for (const uri of theirs) expect(files.has(uri)).toBe(true);
    const ours = (uri: string) => /\/(?:report-[123]|Sukoon-Family-[\d-]+)\.pdf$/.test(uri);
    expect(touched.every((uri) => ours(uri) && !theirs.includes(uri))).toBe(true);
  });

  it('does not take the name of a file it did not make, and shares the printed one instead', async () => {
    files.add(FIRST); // not on Sukoon's list, so not Sukoon's

    expect(await exportMemberReport(db, 'mother', day(0))).toBe(true);

    expect(files.has(FIRST)).toBe(true);
    expect(deleted).toEqual([]);
    expect(share).toHaveBeenCalledWith('file:///cache/Print/report-1.pdf', expect.anything());
    expect(await savedReports()).toEqual(['file:///cache/Print/report-1.pdf']);
  });

  it('carries on past a saved list that has been damaged', async () => {
    await setSetting(db, 'reportFiles', 'this is not json');

    expect(await exportMemberReport(db, 'mother', day(0))).toBe(true);

    expect(await savedReports()).toEqual([FIRST]);
  });

  it('deletes the new file, and says it failed, if it cannot remember where it put it', async () => {
    const run = jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    expect(await exportMemberReport(db, 'mother', day(0))).toBe(false);

    expect(run).toHaveBeenCalled();
    expect(files.size).toBe(0);
    expect(deletedReports()).toEqual([FIRST]);
    expect(share).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
