// The health summary a person hands to their doctor, as the HTML that expo-print turns into a PDF.
//
// This file is a printed document, not app UI. Its small style sheet is plain black on white so it
// prints well and reads the same whatever theme the app is in, which is why it is the one file
// outside the design-system rule on raw colours (tests/ui/kit.test.tsx lists it by name). Every
// word a person typed is escaped before it goes in, and nothing here leaves the phone: the only
// way out is the share sheet the person opens themselves.

import { ageIsKnown } from '../domain/age';
import type { CheckinMessage, DoctorFeedback } from '../db/checkins';
import type { Prescription } from '../db/prescriptions';
import { ageText, formatDate, formatDateTime, formatDay } from '../domain/dateText';
import { lightLabel } from '../domain/lightWords';
import type { Light, Member, TriageSuggestion } from '../domain/types';
import { weatherThen } from '../result/aboutCopy';
import { verdictLabel } from '../result/doctorCopy';
import type { Weather } from '../weather/weather';
import {
  PDF_AGE_LIVED_TO,
  PDF_AI_TAG,
  PDF_DISCLAIMER,
  PDF_DOCTOR_SAID,
  PDF_NO_DOCTOR,
  PDF_PRACTICE_NOTE,
  PDF_PRACTICE_TAG,
} from './pdfCopy';

/** One check-in as the report needs it. `s` is the result, missing while a check-in is unfinished. */
export type ReportCheckin = {
  /** ISO 8601 timestamp. */
  startedAt: string;
  light: Light | null;
  s?: TriageSuggestion;
  messages: Pick<CheckinMessage, 'role' | 'text'>[];
  /**
   * Whether the check-in was the practice conversation (true) or the smart AI chat (false). A result
   * that says it is practice counts too. Left out, the report says neither.
   */
  practice?: boolean;
  /** The weather the check-in was made in, when there was any. */
  weather?: Weather;
  /** What the doctor said about the result, when the person has said. */
  doctorFeedback?: DoctorFeedback;
};

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Make text safe to put inside HTML, whatever a person typed. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

const NOT_RECORDED = 'Not recorded';
const NONE_RECORDED = 'None recorded';

const ROLE_WORDS: Record<CheckinMessage['role'], string> = { assistant: 'Sukoon', user: 'Answer' };

const STYLE = `
  body { font-family: sans-serif; font-size: 12pt; line-height: 1.45; color: #000; background: #fff; margin: 0; padding: 24px; }
  h1 { font-size: 22pt; margin: 0 0 4px; }
  h2 { font-size: 15pt; margin: 22px 0 8px; border-bottom: 1px solid #000; padding-bottom: 3px; }
  h3 { font-size: 13pt; margin: 0 0 4px; }
  h4 { font-size: 11pt; margin: 10px 0 2px; }
  p { margin: 4px 0; }
  ul, ol { margin: 2px 0 6px; padding-left: 22px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; vertical-align: top; padding: 3px 12px 3px 0; }
  th { width: 34%; font-weight: bold; }
  .note { white-space: pre-wrap; }
  .checkin { border: 1px solid #000; border-radius: 6px; padding: 10px 14px; margin: 10px 0; page-break-inside: avoid; }
  .tag { display: inline-block; border: 1px solid #000; border-radius: 4px; padding: 0 6px; font-size: 10pt; margin-left: 6px; }
  .role { font-weight: bold; }
  .quiet { color: #333; }
  .disclaimer { margin-top: 26px; border-top: 1px solid #000; padding-top: 8px; font-weight: bold; }
  .made { font-size: 10pt; color: #333; }
`;

function list(items: string[]): string {
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

/** A comma-less list of what was recorded, or the plain words for nothing. */
function listOrNone(items: string[]): string {
  return items.length === 0 ? `<p class="quiet">${NONE_RECORDED}</p>` : list(items);
}

function row(label: string, value: string | undefined): string {
  const shown = value === undefined || value.trim() === '' ? NOT_RECORDED : escapeHtml(value);
  return `<tr><th>${label}</th><td>${shown}</td></tr>`;
}

function profile(member: Member): string {
  const age = ageIsKnown(member) ? ageText(member.age, 'English', member.ageMonths) : undefined;
  const rows = [
    row('Name', member.name),
    row('Age', member.passedAway && age !== undefined ? `${age} (${PDF_AGE_LIVED_TO})` : age),
    row('Gender', member.gender === 'Unspecified' ? '—' : member.gender),
    row('Blood group', member.bloodGroup),
    row('Height', member.heightCm === undefined ? undefined : `${member.heightCm} cm`),
    row('Weight', member.weightKg === undefined ? undefined : `${member.weightKg} kg`),
  ];
  return `<h2>Profile</h2><table>${rows.join('')}</table>`;
}

function healthDetails(member: Member): string {
  const vaccines =
    member.vaccines.trim() === ''
      ? `<p class="quiet">${NONE_RECORDED}</p>`
      : `<p class="note">${escapeHtml(member.vaccines)}</p>`;
  return [
    '<h2>Health details</h2>',
    `<h4>Conditions</h4>${listOrNone(member.conditions)}`,
    `<h4>Allergies</h4>${listOrNone(member.allergies)}`,
    `<h4>Medicines</h4>${listOrNone(member.medicines)}`,
    `<h4>Vaccination notes</h4>${vaccines}`,
  ].join('');
}

function prescriptionSection(p: Prescription): string {
  return [
    '<section class="checkin">',
    `<h3>${escapeHtml(formatDay(p.visitDate))}</h3>`,
    `<table>${row('Doctor', p.doctor)}</table>`,
    `<h4>Medicines written on it</h4>${listOrNone(p.medicines)}`,
    p.notes.trim() === '' ? '' : `<h4>Notes</h4><p class="note">${escapeHtml(p.notes)}</p>`,
    '</section>',
  ].join('');
}

/** What each doctor visit left behind, as the person typed it. No photos: they stay on the phone. */
function prescriptionsSection(prescriptions: Prescription[]): string {
  if (prescriptions.length === 0) return '';
  return `<h2>Prescriptions</h2>${prescriptions.map(prescriptionSection).join('')}`;
}

function conversation(messages: ReportCheckin['messages']): string {
  if (messages.length === 0) return '';
  const lines = messages.map(
    (message) =>
      `<li><span class="role">${ROLE_WORDS[message.role]}</span>: ${escapeHtml(message.text)}</li>`,
  );
  return `<h4>Conversation</h4><ol>${lines.join('')}</ol>`;
}

function result(s: TriageSuggestion | undefined): string {
  if (s === undefined) return '';
  return [
    `<p><strong>${escapeHtml(s.heading)}</strong></p>`,
    s.reasons.length === 0 ? '' : `<h4>Why</h4>${list(s.reasons)}`,
    s.doNow.length === 0 ? '' : `<h4>What to do</h4>${list(s.doNow)}`,
  ].join('');
}

/** What the doctor made of it. When no doctor was seen, nobody said anything, so the line says just that. */
function doctorLine(feedback: DoctorFeedback | undefined): string {
  if (feedback === undefined) return '';
  const said =
    feedback.verdict === 'none'
      ? `<strong>${PDF_NO_DOCTOR}</strong>`
      : `<strong>${PDF_DOCTOR_SAID}:</strong> ${escapeHtml(verdictLabel(feedback.verdict, 'English'))}`;
  return `<p>${said}${feedback.note === '' ? '' : ` &mdash; ${escapeHtml(feedback.note)}`}</p>`;
}

function checkinSection(checkin: ReportCheckin): string {
  const practice = checkin.practice === true || checkin.s?.practice === true;
  const ai = !practice && checkin.practice === false;
  const when = formatDateTime(new Date(checkin.startedAt));
  const word = lightLabel(checkin.light, 'English');

  return [
    '<section class="checkin">',
    `<h3>${escapeHtml(when)} &mdash; ${escapeHtml(word)}${practice ? `<span class="tag">${PDF_PRACTICE_TAG}</span>` : ''}${ai ? `<span class="tag">${PDF_AI_TAG}</span>` : ''}</h3>`,
    practice ? `<p class="quiet">${PDF_PRACTICE_NOTE}</p>` : '',
    checkin.weather === undefined ? '' : `<p class="quiet">${escapeHtml(weatherThen(checkin.weather, 'English'))}</p>`,
    result(checkin.s),
    doctorLine(checkin.doctorFeedback),
    conversation(checkin.messages),
    '</section>',
  ].join('');
}

function checkinsSection(checkins: ReportCheckin[]): string {
  const body =
    checkins.length === 0 ? '<p class="quiet">No check-ins yet.</p>' : checkins.map(checkinSection).join('');
  return `<h2>Check-ins</h2>${body}`;
}

/**
 * The whole page: who the person is, their health details, every check-in with its result and the
 * conversation behind it (in the order given, so pass newest first), then the disclaimer and who
 * made it. Prescriptions, if there are any (also newest first), come before the check-ins; they are
 * text only, with no photos. Everything typed by a person is escaped.
 */
export function memberReportHtml(
  member: Member,
  checkins: ReportCheckin[],
  generatedAt: Date,
  prescriptions: Prescription[] = [],
): string {
  const name = escapeHtml(member.name);
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>Health summary for ${name}</title>`,
    `<style>${STYLE}</style>`,
    '</head>',
    '<body>',
    `<h1>Health summary: ${name}</h1>`,
    '<p class="quiet">Prepared to share with a doctor.</p>',
    profile(member),
    healthDetails(member),
    prescriptionsSection(prescriptions),
    checkinsSection(checkins),
    `<p class="disclaimer">${escapeHtml(PDF_DISCLAIMER)}</p>`,
    `<p class="made">Made with Sukoon on ${formatDate(generatedAt)}</p>`,
    '</body>',
    '</html>',
  ].join('\n');
}
