/** @jest-environment node */
// The pure part of read-prescription: what a request may hold, what Gemini is asked, and how its
// answer is cleaned before the app sees it. Names only: no strengths, doses or timings survive.

import {
  MAX_RX_BYTES,
  RX_MAX_MEDICINES,
  medicineName,
  parseRxReading,
  rxGeminiBody,
  validateRxRequest,
} from '../../supabase/functions/_shared/readPrescription';

const TODAY = '2026-11-03';
const reading = (over: Record<string, unknown>) =>
  JSON.stringify({ doctor: 'Dr. Mehta', visitDate: '2026-10-20', medicines: ['Dolo'], ...over });

describe('medicineName', () => {
  it.each([
    ['Dolo 650 1-0-1', 'Dolo'],
    ['Tab. Pan-D 40mg', 'Pan-D'],
    ['Cap. Omez 20', 'Omez'],
    ['Syp. Benadryl 5ml TDS', 'Benadryl'],
    ['Azithral 500 x 3 days', 'Azithral'],
    ['Telma-H', 'Telma-H'],
    ['  Glycomet  GP 1 ', 'Glycomet GP'],
    ['Thyronorm twice a day', 'Thyronorm'],
    ['Crocin BD', 'Crocin'],
    ['Dolo-650', 'Dolo'],
    ['Vitamin B12', 'Vitamin B'],
    ['Augmentin625 Duo', 'Augmentin'],
    ['650', ''],
    ['Tab.', ''],
  ])('reads %p as %p', (raw, name) => {
    expect(medicineName(raw)).toBe(name);
  });
});

describe('parseRxReading', () => {
  it('keeps the doctor, the date and the names', () => {
    expect(parseRxReading(reading({ medicines: ['Dolo 650', 'Tab. Pan-D 40mg'] }), TODAY)).toEqual({
      doctor: 'Dr. Mehta',
      visitDate: '2026-10-20',
      medicines: ['Dolo', 'Pan-D'],
    });
  });

  it('drops a date in the future, an impossible one and one in another shape', () => {
    for (const visitDate of ['2026-12-01', '2026-02-31', '20/10/2026', 'yesterday']) {
      expect(parseRxReading(reading({ visitDate }), TODAY)?.visitDate).toBe('');
    }
    expect(parseRxReading(reading({ visitDate: TODAY }), TODAY)?.visitDate).toBe(TODAY);
  });

  it('removes repeats without regard to capitals, empties and very long names, and keeps at most 15', () => {
    const many = Array.from({ length: 20 }, (_, i) => `Medicine${String.fromCharCode(65 + i)}`);
    expect(parseRxReading(reading({ medicines: ['Dolo', 'DOLO 650', '', 'x'.repeat(61)] }), TODAY)?.medicines).toEqual(['Dolo']);
    expect(parseRxReading(reading({ medicines: many }), TODAY)?.medicines).toHaveLength(RX_MAX_MEDICINES);
  });

  it('clips the doctor to 80 characters and drops a doctor line that reads like a dose', () => {
    expect(parseRxReading(reading({ doctor: 'D'.repeat(100) }), TODAY)?.doctor).toHaveLength(80);
    expect(parseRxReading(reading({ doctor: 'Take 2 tablets daily' }), TODAY)?.doctor).toBe('');
  });

  it('is null for an answer that is not the agreed shape', () => {
    expect(parseRxReading('not json', TODAY)).toBeNull();
    expect(parseRxReading('[]', TODAY)).toBeNull();
    expect(parseRxReading(reading({ medicines: 'Dolo' }), TODAY)).toBeNull();
  });

  it('treats a missing doctor or date as empty', () => {
    expect(parseRxReading(JSON.stringify({ medicines: [] }), TODAY)).toEqual({ doctor: '', visitDate: '', medicines: [] });
  });
});

describe('validateRxRequest', () => {
  const data = Buffer.from('a small jpeg').toString('base64');

  it('accepts one JPEG as base64', () => {
    expect(validateRxRequest({ mimeType: 'image/jpeg', data })).toEqual({ mimeType: 'image/jpeg', data });
  });

  it.each([
    ['not an object', 'photo'],
    ['another type', { mimeType: 'image/png', data }],
    ['no data', { mimeType: 'image/jpeg', data: '' }],
    ['data that is not base64', { mimeType: 'image/jpeg', data: 'not base64!' }],
    ['data over the limit', { mimeType: 'image/jpeg', data: 'A'.repeat(MAX_RX_BYTES + 4) }],
  ])('refuses %s', (_label, body) => {
    expect(typeof validateRxRequest(body)).toBe('string');
  });
});

describe('rxGeminiBody', () => {
  it('sends the image inline with an instruction that asks for names only and no patient name', () => {
    const body = rxGeminiBody({ mimeType: 'image/jpeg', data: 'QUJD' }) as {
      systemInstruction: { parts: { text: string }[] };
      contents: { parts: Record<string, unknown>[] }[];
      generationConfig: { responseMimeType: string };
    };
    const instruction = body.systemInstruction.parts[0].text;
    expect(instruction).toMatch(/names only/i);
    expect(instruction).toMatch(/patient's name/i);
    expect(body.contents[0].parts).toContainEqual({ inlineData: { mimeType: 'image/jpeg', data: 'QUJD' } });
    expect(body.generationConfig.responseMimeType).toBe('application/json');
  });
});
