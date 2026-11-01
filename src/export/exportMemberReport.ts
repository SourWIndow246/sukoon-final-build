// Make one person's health summary into a PDF and hand it to the Android share sheet. The PDF is
// built on the phone and goes nowhere on its own: it only leaves when the person picks an app
// to send it to.

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { listCheckins, messagesFor } from '../db/checkins';
import type { Db } from '../db/Db';
import { getMember } from '../db/members';
import { listPrescriptions } from '../db/prescriptions';
import { memberReportHtml, type ReportCheckin } from './pdf';
import { deleteReportFile, deleteSavedReports, rememberReport } from './reportFiles';

/** What the share sheet is called, so the person knows who this is for. */
export const SHARE_TITLE = 'Share with your doctor';

/** What the screen says when the PDF could not be made or shared. */
export const EXPORT_FAILED = "Couldn't make the PDF. Please try again.";

/**
 * Build the PDF for this person, with every check-in they have (the free plan's limit on what
 * History shows does not apply here), and open the share sheet for it. Resolves true once the
 * sheet is open, and false if the person is not on this phone or anything went wrong, so the
 * screen can say so. It never throws.
 *
 * The PDF is plain text on a phone whose database is encrypted, so earlier reports are deleted
 * first (see reportFiles.ts). The one made now stays, so the share sheet is never raced; it goes
 * at the next export or at sign-out.
 */
export async function exportMemberReport(db: Db, memberId: string, now: Date = new Date()): Promise<boolean> {
  await deleteSavedReports(db);
  try {
    const member = await getMember(db, memberId);
    if (member === null) return false;

    const checkins = await listCheckins(db, { memberId });
    const entries: ReportCheckin[] = [];
    for (const checkin of checkins) {
      entries.push({
        startedAt: checkin.startedAt,
        light: checkin.light,
        s: checkin.triageSuggestion ?? undefined,
        messages: await messagesFor(db, checkin.id),
        practice: checkin.practice,
        weather: checkin.weather ?? undefined,
      });
    }

    const prescriptions = await listPrescriptions(db, memberId);

    const { uri } = await Print.printToFileAsync({ html: memberReportHtml(member, entries, now, prescriptions) });
    try {
      await rememberReport(db, uri);
    } catch {
      // Nothing would know to delete it later, so it must not be left behind.
      deleteReportFile(uri);
      return false;
    }
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: SHARE_TITLE });
    return true;
  } catch {
    return false;
  }
}
