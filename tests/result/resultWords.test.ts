// The small decisions behind the result page: what it says about when, which picture goes beside a line, and
// whether the lantern plays.

import { emergencyResult, practiceResult } from '../../src/domain/careCopy';
import { engineHeading, weatherThen, whenLine } from '../../src/result/aboutCopy';
import { firstLook, JUST_NOW_MS } from '../../src/result/firstLook';
import { stepPicture } from '../../src/result/stepIcon';
import type { Lang } from '../../src/domain/types';
import { suggestion } from '../db/fixtures';

const LANGS: Lang[] = ['English', 'Hindi', 'Hinglish'];
const NOW = new Date(2026, 11, 24, 18);

describe('when it was', () => {
  it.each([
    ['English', '20 Dec 2026 · 4 days ago'],
    ['Hindi', '20 दिसंबर 2026 · 4 दिन पहले'],
    ['Hinglish', '20 Dec 2026 · 4 din pehle'],
  ] as [Lang, string][])('gives the day and how long ago in %s', (lang, line) => {
    expect(whenLine(new Date(2026, 11, 20, 9).toISOString(), NOW, lang)).toBe(line);
  });

  it('speaks of the weather in the past, with both temperatures, in every language', () => {
    const lines = LANGS.map((lang) => weatherThen({ tempC: 41, feelsLikeC: 44, humidity: 30, at: '' }, lang));
    expect(lines[0]).toBe('Weather at the time: 41°C, felt like 44°C.');
    for (const line of lines) {
      expect(line).toMatch(/41°C.*44°C/);
      expect(line).not.toMatch(/\bnow\b|अभी|abhi/);
    }
    expect(lines[1]).toMatch(/[ऀ-ॿ]/);
    expect(lines[2]).not.toMatch(/[ऀ-ॿ]/);
  });
});

describe("the engine's own heading", () => {
  it('is left out when it only repeats the light, whatever the full stop or capitals', () => {
    expect(engineHeading(suggestion('yellow', { heading: 'Watch Closely.' }), 'English')).toBeNull();
    expect(engineHeading(suggestion('red', { heading: 'Go to hospital now' }), 'English')).toBeNull();
    expect(engineHeading(suggestion('green', { heading: ' ' }), 'English')).toBeNull();
  });

  it('is given exactly as it came when it says something more', () => {
    expect(engineHeading(suggestion('yellow', { heading: 'Keep an eye on the cough' }), 'English')).toBe('Keep an eye on the cough');
  });
});

describe('the picture beside a thing to do', () => {
  it.each([
    ['Ask a doctor or pharmacist before starting any medicine.', 'medicine'],
    ['Drink your usual fluids, unless your doctor has asked you to limit them.', 'water'],
    ['पहले की तरह पानी पिएँ, जब तक डॉक्टर ने कम पानी पीने को न कहा हो।', 'water'],
    ['Pehle ki tarah paani piyein, jab tak doctor ne kam paani peene ko na kaha ho.', 'water'],
    ['Call 112 in India, or your local emergency number.', 'call'],
    ['भारत में 112 पर कॉल करें।', 'call'],
    ['Talk to a doctor today.', 'doctor'],
    ['अपनी परेशानी के बारे में डॉक्टर से बात करें।', 'doctor'],
    ['Go to the nearest hospital.', 'hospital'],
    ['Check the temperature twice a day.', 'temperature'],
    ['Rest at home.', 'plain'],
  ])('%s: %s', (line, picture) => {
    expect(stepPicture(line)).toBe(picture);
  });

  it.each([
    'Do not drink anything until a doctor says so.',
    "Don't give any medicine.",
    'Avoid cold water.',
    'पानी न पिएँ।',
    'कोई दवा न दें।',
    'Koi dawa na dein.',
    'Paani mat piyo.',
    'Give nothing to eat or drink.',
    'No food or water until a doctor has seen them.',
    'Behosh ho toh paani nahi dena hai.',
    'Paani mat pilana.',
    'बेहोश हों तो पानी नहीं देना है।',
    'पानी मत पिलाना।',
    'कोई दवा नहीं देनी है।',
    'Bina doctor se poochhe koi dawa nahi leni.',
    'They shouldn’t drink water.',
    'पानी देना बंद करें।',
    'Jab tak doctor ne paani peene ko na kaha ho, tab tak rukein.',
  ])('shows nothing that could be read as the opposite: %s', (line) => {
    expect(stepPicture(line)).toBe('plain');
  });

  it("finds the call to 112 in the app's own red result in every language", () => {
    for (const lang of LANGS) expect(emergencyResult(lang).doNow.map(stepPicture)[0]).toBe('call');
  });

  it('pictures the practice advice as in the approved drawing', () => {
    for (const lang of LANGS) {
      const pictures = practiceResult('yellow', lang, { kind: 'Adult' }).doNow.map(stepPicture);
      expect(pictures).toEqual(expect.arrayContaining(['doctor', 'water', 'medicine']));
    }
  });
});

describe('whether the lantern plays', () => {
  const ended = (ago: number) => new Date(NOW.getTime() - ago).toISOString();

  it('plays once for a result that has just come', () => {
    const checkin = { id: 'a', endedAt: ended(5_000) };
    expect(firstLook(checkin, false, NOW)).toBe(true);
    expect(firstLook(checkin, false, NOW)).toBe(false);
  });

  it('never plays from History, nor afterwards', () => {
    const checkin = { id: 'b', endedAt: ended(5_000) };
    expect(firstLook(checkin, true, NOW)).toBe(false);
    expect(firstLook(checkin, false, NOW)).toBe(false);
  });

  it('never plays for an old one, or one dated ahead of the clock', () => {
    expect(firstLook({ id: 'c', endedAt: ended(JUST_NOW_MS) }, false, NOW)).toBe(false);
    expect(firstLook({ id: 'd', endedAt: ended(-60_000) }, false, NOW)).toBe(false);
  });
});
