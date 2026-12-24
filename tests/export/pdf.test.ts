// The printed health summary for a doctor: what it says, that it escapes everything a person
// typed, and that it never uses the word the app promises not to.

import { DISCLAIMER } from '../../src/auth/consent';
import type { Prescription } from '../../src/db/prescriptions';
import { memberReportHtml, type ReportCheckin } from '../../src/export/pdf';
import { member, suggestion } from '../db/fixtures';

// Noon on the day, so the date reads the same in every time zone.
const generatedAt = new Date(2026, 9, 30, 12, 0);

const mother = member({
  id: 'mother',
  name: 'Sunita Devi',
  age: 64,
  gender: 'Female',
  heightCm: 158,
  weightKg: 62,
  bloodGroup: 'B+',
  conditions: ['Diabetes', 'High blood pressure'],
  allergies: ['Penicillin'],
  medicines: ['Metformin', 'Amlodipine'],
  vaccines: 'Flu shot in 2025\nCovid booster done',
});

function checkin(overrides: Partial<ReportCheckin> = {}): ReportCheckin {
  return {
    startedAt: new Date(2026, 9, 20, 15, 30).toISOString(),
    light: 'yellow',
    s: suggestion('yellow', {
      heading: 'Keep a close watch',
      reasons: ['Fever for two days'],
      doNow: ['Rest', 'Drink water'],
    }),
    messages: [
      { role: 'assistant', text: 'How long has the fever lasted?' },
      { role: 'user', text: 'Two days' },
    ],
    ...overrides,
  };
}

describe('memberReportHtml: the person', () => {
  const html = memberReportHtml(mother, [], generatedAt);

  it('is a complete page that declares its text as UTF-8', () => {
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<meta charset="utf-8">');
    expect(html.trimEnd().endsWith('</html>')).toBe(true);
  });

  it('names the person and gives their age, gender, blood group, height and weight', () => {
    expect(html).toContain('Sunita Devi');
    expect(html).toContain('64 years');
    expect(memberReportHtml(member({ id: 'tara', age: 0, ageMonths: 8 }), [], generatedAt)).toContain('<td>8 months</td>');
    expect(memberReportHtml(member({ id: 'p', age: 88, passedAway: true }), [], generatedAt)).toContain('<td>88 years (when they passed away)</td>');
    // An age nobody knows is never made up.
    const unknown = memberReportHtml(member({ id: 'p', age: 75, passedAway: true, ageNotedOn: null }), [], generatedAt);
    expect(unknown).not.toContain('75 years');
    expect(unknown).toContain('<th>Age</th><td>Not recorded</td>');
    expect(html).toContain('Female');
    expect(html).toContain('B+');
    expect(html).toContain('158 cm');
    expect(html).toContain('62 kg');
  });

  it('lists conditions, allergies, medicines and vaccination notes', () => {
    for (const text of ['Diabetes', 'High blood pressure', 'Penicillin', 'Metformin', 'Amlodipine']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('Flu shot in 2025');
    expect(html).toContain('Covid booster done');
  });

  it('says plainly what was never filled in, rather than leaving a blank', () => {
    const bare = memberReportHtml(member({ id: 'bare', name: 'Bare', age: 1 }), [], generatedAt);

    expect(bare).toContain('1 year');
    expect(bare).not.toContain('1 years');
    expect(bare.match(/Not recorded/g)?.length).toBeGreaterThanOrEqual(3);
    expect(bare).toContain('None recorded');
  });

  it('says so when there are no check-ins', () => {
    expect(html).toContain('No check-ins yet.');
  });
});

describe('memberReportHtml: check-ins', () => {
  it('shows every check-in with its date, how it went and the engine words', () => {
    const html = memberReportHtml(
      mother,
      [
        checkin(),
        checkin({
          startedAt: new Date(2026, 8, 3, 8, 15).toISOString(),
          light: 'red',
          s: suggestion('red', { heading: 'Go to hospital', reasons: ['Chest pain'], doNow: ['Call 112'] }),
        }),
        checkin({
          startedAt: new Date(2026, 7, 11, 19, 0).toISOString(),
          light: 'green',
          s: suggestion('green', { heading: 'Rest at home', reasons: ['Mild cough'], doNow: ['Warm water'] }),
        }),
      ],
      generatedAt,
    );

    expect(html).toContain('20 Oct 2026, 3:30 pm');
    expect(html).toContain('3 Sep 2026, 8:15 am');
    expect(html).toContain('11 Aug 2026, 7:00 pm');
    for (const word of ['Watch closely', 'Urgent', 'Care at home']) expect(html).toContain(word);
    for (const text of [
      'Keep a close watch',
      'Fever for two days',
      'Rest',
      'Drink water',
      'Go to hospital',
      'Chest pain',
      'Call 112',
      'Rest at home',
      'Mild cough',
      'Warm water',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('No check-ins yet.');
  });

  it('keeps the check-ins in the order given, newest first as History lists them', () => {
    const html = memberReportHtml(
      mother,
      [
        checkin({ startedAt: new Date(2026, 9, 20, 15, 30).toISOString() }),
        checkin({ startedAt: new Date(2026, 8, 3, 8, 15).toISOString() }),
      ],
      generatedAt,
    );

    expect(html.indexOf('20 Oct 2026')).toBeLessThan(html.indexOf('3 Sep 2026'));
  });

  it('prints the conversation, every question and answer, with who said it', () => {
    const html = memberReportHtml(
      mother,
      [
        checkin({
          messages: [
            { role: 'assistant', text: 'Does the pain spread to your arm?' },
            { role: 'user', text: 'No, only the chest' },
            { role: 'assistant', text: 'Any trouble breathing?' },
            { role: 'user', text: 'A little' },
          ],
        }),
      ],
      generatedAt,
    );

    const order = ['Does the pain spread to your arm?', 'No, only the chest', 'Any trouble breathing?', 'A little'].map(
      (line) => html.indexOf(line),
    );
    expect(order.every((at) => at > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(html.match(/class="role">Sukoon</g)).toHaveLength(2);
    expect(html.match(/class="role">Answer</g)).toHaveLength(2);
  });

  it('shows a check-in that was never finished as not finished, with what was said', () => {
    const html = memberReportHtml(
      mother,
      [checkin({ light: null, s: undefined, messages: [{ role: 'user', text: 'My head hurts' }] })],
      generatedAt,
    );

    expect(html).toContain('Not finished');
    expect(html).toContain('My head hurts');
  });

  it('marks practice check-ins as practice, never as a medical assessment', () => {
    const html = memberReportHtml(
      mother,
      [checkin({ practice: true, s: suggestion('yellow', { practice: true }) })],
      generatedAt,
    );

    expect(html).toContain('Practice result');
    expect(html).toContain('Practice conversation — not a medical assessment');
  });

  it('leaves the practice wording out of a smart-chat check-in, and labels it an AI suggestion', () => {
    const html = memberReportHtml(mother, [checkin({ practice: false })], generatedAt);

    expect(html).not.toContain('Practice');
    expect(html).toContain('AI suggestion — not a medical assessment');
  });

  it('does not call a practice check-in an AI suggestion, nor one that does not say what it was', () => {
    const practice = memberReportHtml(mother, [checkin({ practice: true })], generatedAt);
    const unsaid = memberReportHtml(mother, [checkin({ practice: undefined })], generatedAt);

    expect(practice).not.toContain('AI suggestion');
    expect(unsaid).not.toContain('AI suggestion');
    expect(unsaid).not.toContain('Practice');
  });

  it('labels a practice result that sits on a check-in marked as not practice as practice only', () => {
    const html = memberReportHtml(
      mother,
      [checkin({ practice: false, s: suggestion('yellow', { practice: true }) })],
      generatedAt,
    );

    expect(html).toContain('Practice result');
    expect(html).not.toContain('AI suggestion');
  });
});

describe('memberReportHtml: the ending', () => {
  const html = memberReportHtml(mother, [checkin()], generatedAt);

  it('ends with the disclaimer, exactly, and then who made it and when', () => {
    expect(html).toContain(DISCLAIMER);
    expect(html).toContain('Made with Sukoon on 30 Oct 2026');
    expect(html.indexOf(DISCLAIMER)).toBeGreaterThan(html.indexOf('Fever for two days'));
    expect(html.indexOf('Made with Sukoon on')).toBeGreaterThan(html.indexOf(DISCLAIMER));
    expect(html.slice(html.indexOf('Made with Sukoon on'))).toMatch(
      /^Made with Sukoon on 30 Oct 2026<\/p>\s*<\/body>\s*<\/html>\s*$/,
    );
  });

  it('never uses the word "diagnosis" anywhere in the page', () => {
    const full = memberReportHtml(
      mother,
      [checkin(), checkin({ light: null, s: undefined, practice: true })],
      generatedAt,
    );

    expect(full.toLowerCase()).not.toContain('diagnosis');
    expect(html.toLowerCase()).not.toContain('diagnosis');
  });
});

describe('memberReportHtml: everything a person typed is escaped', () => {
  const attack = '<script>alert("x")</script>';
  const hostile = memberReportHtml(
    member({
      id: 'x',
      name: `Ravi ${attack}`,
      age: 30,
      bloodGroup: '<b>O+</b>',
      conditions: [`Asthma ${attack}`],
      allergies: ['Nuts & "seeds"'],
      medicines: ["Aspirin's <img src=x onerror=alert(1)>"],
      vaccines: `<i>none</i> ${attack}`,
    }),
    [
      checkin({
        s: suggestion('yellow', { heading: `Head ${attack}`, reasons: [attack], doNow: [attack] }),
        messages: [
          { role: 'assistant', text: `Q ${attack}` },
          { role: 'user', text: `A ${attack}` },
        ],
      }),
    ],
    generatedAt,
  );

  it('never lets a typed tag through as a tag', () => {
    expect(hostile).not.toContain('<script');
    expect(hostile).not.toContain('<img');
    expect(hostile).not.toContain('<b>O+');
    expect(hostile).not.toContain('<i>none');
    expect(hostile).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  });

  it('escapes ampersands, quotes and apostrophes', () => {
    expect(hostile).toContain('Nuts &amp; &quot;seeds&quot;');
    expect(hostile).toContain('Aspirin&#39;s &lt;img');
  });

  it('escapes the name in the title as well as the body', () => {
    const title = hostile.match(/<title>(.*?)<\/title>/)?.[1] ?? '';
    expect(title).toContain('Ravi');
    expect(title).not.toContain('<');
  });

  it('escapes the typed words in every check-in section', () => {
    const scripts = hostile.match(/&lt;script&gt;/g) ?? [];
    // name x2 (title and heading), condition, vaccine note, check-in heading, reason, step, question, answer
    expect(scripts.length).toBeGreaterThanOrEqual(8);
  });
});

describe('gender in the profile', () => {
  it('prints the chosen gender', () => {
    expect(memberReportHtml(mother, [], generatedAt)).toMatch(/<th>Gender<\/th><td>Female<\/td>/);
  });

  it('prints a dash when no gender was chosen, never a guess', () => {
    const page = memberReportHtml(member({ id: 'papa', name: 'Papa', age: 54, gender: 'Unspecified' }), [], generatedAt);
    expect(page).toMatch(/<th>Gender<\/th><td>—<\/td>/);
    expect(page).not.toContain('Unspecified');
    expect(page).not.toMatch(/<th>Gender<\/th><td>Other<\/td>/);
  });
});

describe('when no doctor was seen', () => {
  it('says so by itself, never as something the doctor said', () => {
    const feedback = { verdict: 'none' as const, note: 'Going on <Monday>', at: '2026-10-21T10:00:00.000Z' };
    const html = memberReportHtml(mother, [checkin({ doctorFeedback: feedback })], generatedAt);

    expect(html).toContain('<strong>No doctor visit after this check-in</strong> &mdash; Going on &lt;Monday&gt;');
    expect(html).not.toContain('What the doctor said');
  });
});

describe('weather in a check-in', () => {
  const weather = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-20T10:00:00.000Z' };

  it('shows the weather line for a check-in that had weather', () => {
    const html = memberReportHtml(mother, [checkin({ weather })], generatedAt);

    // Read weeks later by a doctor, so never "now" or "near you".
    expect(html).toContain('Weather at the time: 41°C, felt like 44°C.');
    expect(html).not.toContain('near you');
  });

  it('shows no weather line for a check-in without weather', () => {
    const html = memberReportHtml(mother, [checkin()], generatedAt);

    expect(html).not.toContain('Weather');
  });

  it('escapes the weather line like every other line', () => {
    const odd = { ...weather, tempC: '<script>alert(1)</script>' as unknown as number };

    const html = memberReportHtml(mother, [checkin({ weather: odd })], generatedAt);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('prescriptions', () => {
  const rx = (overrides: Partial<Prescription> = {}): Prescription => ({
    id: 'rx-1',
    memberId: 'mother',
    visitDate: '2026-10-12',
    doctor: 'Dr Sharma',
    medicines: ['Paracetamol', 'Cetirizine'],
    notes: 'Review in two weeks',
    photoPath: null,
    createdAt: '2026-10-12T10:00:00.000Z',
    ...overrides,
  });

  it('has a Prescriptions section with date, doctor, medicines and notes, escaped, and no photo', () => {
    const html = memberReportHtml(mother, [], generatedAt, [
      rx({ photoPath: 'file:///docs/prescriptions/a.jpg' }),
      rx({
        id: 'rx-2',
        visitDate: '2026-08-01',
        doctor: '<b>Dr "Rao" & Co</b>',
        medicines: ['<script>alert(1)</script>'],
        notes: "<img src=x onerror=alert('n')>",
      }),
    ]);

    expect(html).toContain('<h2>Prescriptions</h2>');
    expect(html).toContain('12 Oct 2026');
    expect(html).toContain('Dr Sharma');
    expect(html).toContain('<li>Paracetamol</li>');
    expect(html).toContain('<li>Cetirizine</li>');
    expect(html).toContain('Review in two weeks');
    expect(html).toContain('1 Aug 2026');
    expect(html).toContain('&lt;b&gt;Dr &quot;Rao&quot; &amp; Co&lt;/b&gt;');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(&#39;n&#39;)&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>Dr');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('a.jpg');
  });

  it('keeps the order it is given (newest first) and puts the section before the check-ins', () => {
    const html = memberReportHtml(mother, [checkin()], generatedAt, [
      rx({ doctor: 'Newer doc', visitDate: '2026-10-12' }),
      rx({ id: 'rx-2', doctor: 'Older doc', visitDate: '2026-08-01' }),
    ]);

    expect(html.indexOf('Newer doc')).toBeLessThan(html.indexOf('Older doc'));
    expect(html.indexOf('<h2>Prescriptions</h2>')).toBeLessThan(html.indexOf('<h2>Check-ins</h2>'));
  });

  it('still reads when a prescription has no doctor, medicines or notes', () => {
    const html = memberReportHtml(mother, [], generatedAt, [rx({ doctor: '', medicines: [], notes: '' })]);

    expect(html).toContain('12 Oct 2026');
    expect(html).toContain('Not recorded');
  });

  it('has no Prescriptions section with none', () => {
    expect(memberReportHtml(mother, [], generatedAt, [])).not.toContain('Prescriptions');
    expect(memberReportHtml(mother, [], generatedAt)).not.toContain('Prescriptions');
  });
});

describe('what the doctor said', () => {
  it('adds it, with the note, to that check-in', () => {
    const html = memberReportHtml(
      mother,
      [checkin({ doctorFeedback: { verdict: 'more', note: 'Sent for an <X-ray>', at: '2026-10-21T10:00:00.000Z' } })],
      generatedAt,
    );
    expect(html).toContain('What the doctor said');
    expect(html).toContain('More serious than Sukoon said');
    expect(html).toContain('Sent for an &lt;X-ray&gt;');
  });

  it('says nothing about a doctor for a check-in without an answer', () => {
    expect(memberReportHtml(mother, [checkin()], generatedAt)).not.toContain('What the doctor said');
  });
});
