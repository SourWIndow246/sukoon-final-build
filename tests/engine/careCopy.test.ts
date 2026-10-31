import {
  closingMessage,
  emergencyResult,
  openingMessage,
  ownWordsLine,
  pleaseTapBestLine,
  pleaseTapLine,
  practiceResult,
  prescriptionLine,
  selfHarmLine,
  weatherLine,
} from '../../src/domain/careCopy';
import type { Light, Lang, TriageSuggestion } from '../../src/domain/types';
import { member } from '../db/fixtures';

const NOW = new Date(2026, 9, 29, 12, 0, 0);
/** ISO time for local noon, `days` calendar days before NOW. */
const endedDaysBefore = (days: number) => new Date(2026, 9, 29 - days, 12, 0, 0).toISOString();

const LANGS: Lang[] = ['English', 'Hindi', 'Hinglish'];
const LIGHTS: Light[] = ['green', 'yellow', 'red'];

const adult = member({ id: 'papa', name: 'Papa', age: 62 });
const child = member({ id: 'anaya', name: 'Anaya', age: 6, kind: 'Child' });

/** Every sentence a person would read on a result. */
function allText(r: TriageSuggestion): string[] {
  return [r.heading, ...r.reasons, ...r.doNow, ...r.watchFor, ...r.howToWatch, r.doctor];
}

describe('openingMessage', () => {
  it('starts a first check-in in Hinglish with the exact line', () => {
    expect(openingMessage('Papa', undefined, NOW, 'Hinglish')).toBe(
      'Aaiye baat karein. Papa ko aaj kya takleef hai?',
    );
  });

  it('starts a first check-in in English and Hindi', () => {
    expect(openingMessage('Papa', undefined, NOW, 'English')).toBe(
      "Let's talk. What is troubling Papa today?",
    );
    expect(openingMessage('Papa', undefined, NOW, 'Hindi')).toBe('आइए बात करें। Papa को आज क्या तकलीफ़ है?');
  });

  it('mentions the last check-in with its time ago and complaint, in Hinglish', () => {
    const previous = { endedAt: endedDaysBefore(20), complaint: 'acidity' };
    expect(openingMessage('Papa', previous, NOW, 'Hinglish')).toBe(
      'Papa, 20 din pehle aapne bataya tha: "acidity". Woh ab kaisi hai, aur aaj kya takleef hai?',
    );
  });

  it('mentions the last check-in in English and Hindi', () => {
    const previous = { endedAt: endedDaysBefore(20), complaint: 'acidity' };
    expect(openingMessage('Papa', previous, NOW, 'English')).toBe(
      'Papa, 20 days ago you told me: "acidity". How is that now, and what is troubling you today?',
    );
    expect(openingMessage('Papa', previous, NOW, 'Hindi')).toBe(
      'Papa, 20 दिन पहले आपने बताया था: "acidity"। वह अब कैसी है, और आज क्या तकलीफ़ है?',
    );
  });

  describe('context first, the question last', () => {
    const HOT = { tempC: 41, feelsLikeC: 44, humidity: 30, at: '2026-10-29T06:30:00.000Z' };
    const RX = { visitDate: '2026-10-12', doctor: 'Dr Sharma' };
    const previous = { endedAt: endedDaysBefore(20), complaint: 'acidity' };
    const QUESTION_ONLY = {
      English: "Let's talk. What is troubling Papa today?",
      Hinglish: 'Aaiye baat karein. Papa ko aaj kya takleef hai?',
      Hindi: 'आइए बात करें। Papa को आज क्या तकलीफ़ है?',
    } as const;
    const RECALL = {
      English: ['Papa, 20 days ago you told me: "acidity".', 'How is that now, and what is troubling you today?'],
      Hinglish: ['Papa, 20 din pehle aapne bataya tha: "acidity".', 'Woh ab kaisi hai, aur aaj kya takleef hai?'],
      Hindi: ['Papa, 20 दिन पहले आपने बताया था: "acidity"।', 'वह अब कैसी है, और आज क्या तकलीफ़ है?'],
    } as const;

    it.each(['English', 'Hinglish', 'Hindi'] as const)(
      'with no earlier check-in: weather, then prescription, then the question (%s)',
      (lang) => {
        expect(openingMessage('Papa', undefined, NOW, lang, HOT, RX)).toBe(
          [weatherLine(HOT, lang), prescriptionLine(RX, lang), QUESTION_ONLY[lang]].join(' '),
        );
      },
    );

    it.each(['English', 'Hinglish', 'Hindi'] as const)(
      'with an earlier check-in: the recall, weather, prescription, then the question (%s)',
      (lang) => {
        const [recall, question] = RECALL[lang];
        expect(openingMessage('Papa', previous, NOW, lang, HOT, RX)).toBe(
          [recall, weatherLine(HOT, lang), prescriptionLine(RX, lang), question].join(' '),
        );
      },
    );

    it('each mention alone still ends on the question', () => {
      expect(openingMessage('Papa', previous, NOW, 'English', undefined, RX)).toBe(
        `${RECALL.English[0]} ${prescriptionLine(RX, 'English')} ${RECALL.English[1]}`,
      );
      expect(openingMessage('Papa', undefined, NOW, 'English', HOT)).toBe(
        `${weatherLine(HOT, 'English')} ${QUESTION_ONLY.English}`,
      );
    });
  });

  it('says "yesterday" and "today" the way timeAgo does', () => {
    expect(openingMessage('Papa', { endedAt: endedDaysBefore(1), complaint: 'cough' }, NOW, 'Hinglish')).toContain(
      'Papa, kal aapne bataya tha',
    );
    expect(openingMessage('Papa', { endedAt: endedDaysBefore(0), complaint: 'cough' }, NOW, 'English')).toContain(
      'Papa, today you told me',
    );
  });

  it('cuts a complaint longer than 80 characters and adds an ellipsis', () => {
    const long = 'a'.repeat(79) + 'b' + 'THE REST MUST NOT SHOW';
    const text = openingMessage('Papa', { endedAt: endedDaysBefore(3), complaint: long }, NOW, 'English');
    expect(text).toContain(`"${'a'.repeat(79)}b…"`);
    expect(text).not.toContain('THE REST');
  });

  it('keeps a complaint of exactly 80 characters whole', () => {
    const exact = 'a'.repeat(80);
    const text = openingMessage('Papa', { endedAt: endedDaysBefore(3), complaint: exact }, NOW, 'English');
    expect(text).toContain(`"${exact}"`);
    expect(text).not.toContain('…');
  });

  it('puts a multi-line complaint on one line', () => {
    const text = openingMessage('Papa', { endedAt: endedDaysBefore(3), complaint: 'cough\n  since\tMonday ' }, NOW, 'English');
    expect(text).toContain('"cough since Monday"');
  });

  it('falls back to the first-check-in line when the last check-in has no usable complaint or date', () => {
    const first = openingMessage('Papa', undefined, NOW, 'Hinglish');
    expect(openingMessage('Papa', { endedAt: endedDaysBefore(5), complaint: '   ' }, NOW, 'Hinglish')).toBe(first);
    expect(openingMessage('Papa', { endedAt: 'not a date', complaint: 'cough' }, NOW, 'Hinglish')).toBe(first);
  });
});

describe('closingMessage', () => {
  it('thanks the person and points to what to do next', () => {
    expect(closingMessage('green', 'English')).toBe('Thank you. Here is what to do next.');
    expect(closingMessage('yellow', 'English')).toBe('Thank you. Here is what to do next.');
  });

  it('is more urgent for red, in every language', () => {
    for (const lang of LANGS) {
      expect(closingMessage('red', lang)).not.toBe(closingMessage('green', lang));
      expect(closingMessage('red', lang)).not.toMatch(/thank|धन्यवाद|dhanyavaad/i);
    }
  });

  it('is never empty', () => {
    for (const lang of LANGS) for (const light of LIGHTS) expect(closingMessage(light, lang).trim()).not.toBe('');
  });
});

describe('practiceResult', () => {
  it.each(LIGHTS.flatMap((light) => LANGS.map((lang) => [light, lang] as const)))(
    '%s in %s is a complete practice suggestion',
    (light, lang) => {
      const r = practiceResult(light, lang, adult);
      expect(r.light).toBe(light);
      expect(r.practice).toBe(true);
      expect(r.heading.trim()).not.toBe('');
      expect(r.reasons.length).toBeGreaterThanOrEqual(1);
      expect(r.reasons.length).toBeLessThanOrEqual(3);
      expect(r.doNow.length).toBeGreaterThanOrEqual(1);
      expect(r.watchFor.length).toBeGreaterThanOrEqual(1);
      expect(r.doctor.trim()).not.toBe('');
      expect(Object.keys(r).sort()).toEqual(
        ['doNow', 'doctor', 'heading', 'howToWatch', 'light', 'practice', 'reasons', 'watchFor'],
      );
    },
  );

  it('green: home care, what to watch, and nothing to measure', () => {
    const r = practiceResult('green', 'English', adult);
    expect(r.heading).toBe('Some care at home');
    expect(r.howToWatch).toEqual([]);
    expect(r.watchFor.join(' ')).toMatch(/breathing/);
  });

  it('yellow: what to watch, how to watch, and a doctor within 24 hours', () => {
    const r = practiceResult('yellow', 'English', adult);
    expect(r.watchFor[0]).toMatch(/^See a doctor within 24 hours if /);
    expect(r.howToWatch.join(' ')).toMatch(/temperature every 4 hours/);
    expect(r.howToWatch.join(' ')).toMatch(/drink.*urine|urine.*drink/);
    expect(r.doctor).toBe('Doctor');
    for (const lang of LANGS) {
      const t = practiceResult('yellow', lang, adult);
      expect(t.howToWatch.length).toBeGreaterThanOrEqual(2);
      expect(t.watchFor.join(' ')).toMatch(/24/);
    }
  });

  it('names a children\'s doctor for a child, in each language', () => {
    expect(practiceResult('yellow', 'English', child).doctor).toBe("Children's doctor");
    expect(practiceResult('yellow', 'Hindi', child).doctor).toBe('बच्चों के डॉक्टर');
    expect(practiceResult('yellow', 'Hinglish', child).doctor).toBe('Bachchon ke doctor');
    expect(practiceResult('green', 'English', child).doctor).toBe("Children's doctor");
  });

  it('red is the emergency result', () => {
    for (const lang of LANGS) {
      expect(practiceResult('red', lang, adult)).toEqual(emergencyResult(lang));
      expect(practiceResult('red', lang, child)).toEqual(emergencyResult(lang));
    }
  });
});

describe('emergencyResult', () => {
  it('says to call 112, bring someone along and take the medicine list', () => {
    const r = emergencyResult('English');
    expect(r.light).toBe('red');
    expect(r.practice).toBe(true);
    expect(r.heading).toBe('Get urgent medical help');
    expect(r.doNow).toHaveLength(3);
    expect(r.doNow[0]).toMatch(/112/);
    expect(r.doNow[1]).toMatch(/someone/);
    expect(r.doNow[2]).toMatch(/medication list/);
    expect(r.doctor).toBe('Emergency department');
    expect(r.howToWatch).toEqual([]);
  });

  it('has the same three steps in Hindi and Hinglish', () => {
    for (const lang of ['Hindi', 'Hinglish'] as const) {
      const r = emergencyResult(lang);
      expect(r.doNow).toHaveLength(3);
      expect(r.doNow[0]).toMatch(/112/);
    }
    expect(emergencyResult('Hinglish').heading).toBe('Abhi doctor ki madad lein');
    expect(emergencyResult('Hindi').heading).toBe('अभी डॉक्टर की मदद लें');
  });
});

describe('safety wording', () => {
  // Results must never name an illness, hint at a diagnosis, quote a probability or a dose.
  const BANNED = ['diagnos', '%', 'mg', 'dose', 'probability', 'infection', 'fever is caused'];

  it('keeps every result and closing line free of banned wording, in every language and light', () => {
    const lines: string[] = [];
    for (const lang of LANGS) {
      for (const light of LIGHTS) {
        for (const who of [adult, child]) lines.push(...allText(practiceResult(light, lang, who)));
        lines.push(closingMessage(light, lang));
      }
      lines.push(...allText(emergencyResult(lang)));
      lines.push(...allText(emergencyResult(lang, true)));
      lines.push(pleaseTapLine(lang), pleaseTapBestLine(lang), ownWordsLine(lang));
    }
    expect(lines.length).toBeGreaterThan(50);
    for (const line of lines) {
      for (const word of BANNED) {
        expect({ line, word, found: line.toLowerCase().includes(word) }).toEqual({ line, word, found: false });
      }
    }
  });

  it('has no possibilities / disease-shortlist field', () => {
    for (const light of LIGHTS) {
      expect(practiceResult(light, 'English', adult)).not.toHaveProperty('possibilities');
    }
  });
});

describe('emergencyResult after self-harm wording', () => {
  it('puts the Tele-MANAS line first, then the usual red steps, in English', () => {
    const r = emergencyResult('English', true);
    expect(r.doNow[0]).toBe('If you are thinking of ending your life, call Tele-MANAS 14416 (free, 24\u00D77) or 112.');
    expect(r.doNow.slice(1)).toEqual(emergencyResult('English').doNow);
    expect({ ...r, doNow: [] }).toEqual({ ...emergencyResult('English'), doNow: [] });
  });

  it('says the same in Hindi and Hinglish', () => {
    for (const lang of ['Hindi', 'Hinglish'] as const) {
      const r = emergencyResult(lang, true);
      expect(r.doNow[0]).toBe(selfHarmLine(lang));
      expect(r.doNow[0]).toMatch(/14416/);
      expect(r.doNow[0]).toMatch(/112/);
      expect(r.doNow[0]).toMatch(/24\u00D77/);
      expect(r.doNow.slice(1)).toEqual(emergencyResult(lang).doNow);
      expect(r.light).toBe('red');
    }
    expect(selfHarmLine('Hinglish')).toBe(
      'Agar aap apni jaan lene ki soch rahe hain, toh Tele-MANAS 14416 (muft, 24\u00D77) ya 112 par call karein.',
    );
    expect(selfHarmLine('Hindi')).toBe(
      'अगर आप अपनी जान लेने की सोच रहे हैं, तो टेली-मानस 14416 (मुफ\u093C्त, 24\u00D77) या 112 पर कॉल करें।',
    );
  });

  it('has no Tele-MANAS line on an ordinary red result', () => {
    for (const lang of LANGS) {
      expect(emergencyResult(lang).doNow.join(' ')).not.toMatch(/14416/);
      expect(emergencyResult(lang, false)).toEqual(emergencyResult(lang));
    }
  });
});

describe('follow-up lines', () => {
  it('asks for a tap on the emergency question, in each language', () => {
    expect(pleaseTapLine('English')).toBe('Please tap the answer that fits.');
    expect(pleaseTapLine('Hindi')).toBe('कृपया जो जवाब सही हो, उस पर टैप करें।');
    expect(pleaseTapLine('Hinglish')).toBe('Kripya jo jawab sahi ho, us par tap karein.');
  });

  it('asks for the best-fitting tap on a scored question, in each language', () => {
    expect(pleaseTapBestLine('English')).toBe('Please tap the answer that fits best.');
    expect(pleaseTapBestLine('Hindi')).toBe('कृपया जो जवाब सबसे सही हो, उस पर टैप करें।');
    expect(pleaseTapBestLine('Hinglish')).toBe('Kripya jo jawab sabse sahi ho, us par tap karein.');
  });

  it('asks for a description in the person\'s own words, in each language', () => {
    expect(ownWordsLine('English')).toBe('Please tell me in your own words.');
    expect(ownWordsLine('Hindi')).toBe('कृपया अपने शब्दों में बताइए।');
    expect(ownWordsLine('Hinglish')).toBe('Kripya apne shabdon mein bataiye.');
  });
});
