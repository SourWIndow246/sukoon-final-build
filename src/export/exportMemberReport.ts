// Make one person's health summary into a PDF and hand it to the Android share sheet. The PDF is
// built on the phone and goes nowhere on its own: it only leaves when the person picks an app
// to send it to.

import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { relationOf } from '../ai/AiEngine';
import { listCheckins, messagesFor } from '../db/checkins';
import type { Db } from '../db/Db';
import { getMember } from '../db/members';
import { listPrescriptions } from '../db/prescriptions';
import { pick } from '../domain/language';
import type { Lang } from '../domain/types';
import { memberReportHtml, type ReportCheckin } from './pdf';
import { reportFileName } from './reportName';
import { deleteReportFile, deleteSavedReports, rememberReport } from './reportFiles';

/** What the share sheet is called, so the person knows who this is for. */
export const shareTitle = (lang: Lang): string => pick(lang, 'Share with your doctor', 'अपने डॉक्टर को भेजें', 'Apne doctor ko bhejein');

/** A4 in points, the paper Indian clinics print on. */
const A4 = { width: 595, height: 842 };

/**
 * Give the printed file its readable name, next to where it was printed. Returns where the file now
 * is: the printed address itself if it could not be renamed, so the export still goes ahead. Sukoon's
 * own earlier reports are already gone by now (deleteSavedReports), so a file that still has the
 * name is not Sukoon's, and is left alone.
 */
async function rename(uri: string, name: string, leftBehind: string[]): Promise<string> {
  try {
    const target = new File(uri.slice(0, uri.lastIndexOf('/') + 1) + name);
    if (target.uri === uri || target.exists) return uri;
    await new File(uri).copy(target);
    // A printed copy that will not go is still Sukoon's to clear: it is remembered with the new one.
    if (!deleteReportFile(uri)) leftBehind.push(uri);
    return target.uri;
  } catch {
    return uri;
  }
}

/** What the screen says when the PDF could not be made or shared. */
export const exportFailed = (lang: Lang): string =>
  pick(lang, "Couldn't make the PDF. Please try again.", 'PDF नहीं बन पाया। कृपया दोबारा कोशिश करें।', 'PDF nahi ban paya. Dobara koshish kijiye.');
/** The same in English, for screens that do not pass a language yet. */
export const EXPORT_FAILED = exportFailed('English');

/**
 * Build the PDF for this person, with every check-in they have, and open the share sheet for it. Resolves true once the
 * sheet is open, and false if the person is not on this phone or anything went wrong, so the
 * screen can say so. It never throws. The PDF is in English for the doctor; `lang` is only for the share sheet's title.
 *
 * The PDF is plain text on a phone whose database is encrypted, so earlier reports are deleted
 * first (see reportFiles.ts). The one made now stays, so the share sheet is never raced; it goes
 * at the next export or at sign-out.
 */
export async function exportMemberReport(db: Db, memberId: string, now: Date = new Date(), lang: Lang = 'English'): Promise<boolean> {
  await deleteSavedReports(db);
  try {
    const member = await getMember(db, memberId, now);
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
        doctorFeedback: checkin.doctorFeedback ?? undefined,
      });
    }

    const prescriptions = await listPrescriptions(db, memberId);

    const printed = await Print.printToFileAsync({ html: memberReportHtml(member, entries, now, prescriptions), ...A4 });
    const leftBehind: string[] = [];
    // The relation, with any name in it taken out, the same as the smart chat is sent.
    const uri = await rename(printed.uri, reportFileName(relationOf(member), now), leftBehind);
    try {
      for (const left of leftBehind) await rememberReport(db, left);
      await rememberReport(db, uri);
    } catch {
      // Nothing would know to delete it later, so it must not be left behind.
      deleteReportFile(uri);
      return false;
    }
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: shareTitle(lang) });
    return true;
  } catch {
    return false;
  }
}
