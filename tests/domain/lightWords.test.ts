// The words for each traffic light, shared by Home, the member dashboard and the care chat.

import { lightHeadline, lightLabel } from '../../src/domain/lightWords';
import type { Lang, Light } from '../../src/domain/types';

const LIGHTS: Light[] = ['green', 'yellow', 'red'];
const LANGS: Lang[] = ['English', 'Hindi', 'Hinglish'];
const DEVANAGARI = /[ऀ-ॿ]/;

describe('lightLabel', () => {
  it('names each light with one describing word', () => {
    expect(lightLabel('green', 'English')).toBe('Care at home');
    expect(lightLabel('yellow', 'English')).toBe('Watch closely');
    expect(lightLabel('red', 'English')).toBe('Urgent');
    expect(lightLabel(null, 'English')).toBe('Not finished');
  });

  it.each(LANGS)('gives a different word to every light, and one for none, in %s', (lang) => {
    const words = [...LIGHTS.map((light) => lightLabel(light, lang)), lightLabel(null, lang)];
    expect(new Set(words).size).toBe(4);
    for (const word of words) expect(word.trim()).not.toBe('');
  });

  it('writes Hindi in Devanagari and Hinglish in Roman letters', () => {
    for (const light of [...LIGHTS, null]) {
      expect(lightLabel(light, 'Hindi')).toMatch(DEVANAGARI);
      expect(lightLabel(light, 'Hinglish')).not.toMatch(DEVANAGARI);
    }
  });
});

describe('the red label', () => {
  // It stands beside check-ins from weeks ago, so it says how things were and tells nobody to act.
  it.each(LANGS)('gives no order in %s', (lang) => {
    expect(lightLabel('red', lang)).not.toMatch(/\bnow\b|get help|जाएँ|लें$|jaayein|lein$/i);
  });
});

describe('lightHeadline', () => {
  it('says what to do, in plain English', () => {
    expect(lightHeadline('green', 'English')).toBe('No danger sign in your answers. Keep watching.');
    expect(lightHeadline('yellow', 'English')).toBe('Watch closely');
    expect(lightHeadline('red', 'English')).toBe('Go to hospital now');
  });

  it.each(LANGS)('calls yellow by the same name as everywhere else in %s', (lang) => {
    expect(lightHeadline('yellow', lang)).toBe(lightLabel('yellow', lang));
  });

  it.each(LANGS)('gives a different headline to every light in %s', (lang) => {
    const headlines = LIGHTS.map((light) => lightHeadline(light, lang));
    expect(new Set(headlines).size).toBe(3);
  });

  it('writes Hindi in Devanagari and Hinglish in Roman letters', () => {
    for (const light of LIGHTS) {
      expect(lightHeadline(light, 'Hindi')).toMatch(DEVANAGARI);
      expect(lightHeadline(light, 'Hinglish')).not.toMatch(DEVANAGARI);
    }
  });
});
