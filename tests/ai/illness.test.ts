import { CONTINUE_LINE, validateRequest, type ChatRequest, type ModelTurn } from '../../supabase/functions/_shared/careChat';
import { withoutIllnessGuesses } from '../../supabase/functions/_shared/illness';
import { emergencyResult, practiceResult } from '../../src/domain/careCopy';
import type { Light } from '../../src/domain/types';

type Over = { lang?: ChatRequest['lang']; said?: string; conditions?: string[]; allergies?: string[]; familyFlags?: string[] };

function request({ lang = 'English', said = 'Fever and cough since yesterday', ...profile }: Over = {}): ChatRequest {
  const req = validateRequest({
    lang,
    profile: {
      relation: 'mother', age: 58, gender: 'female', kind: 'adult',
      conditions: [], allergies: [], medicines: [], familyFlags: [], ...profile,
    },
    transcript: [{ role: 'user', text: said }],
  });
  if (typeof req === 'string') throw new Error(req);
  return req;
}

const ask = (message: string, over?: Over) => {
  const req = request(over);
  return withoutIllnessGuesses({ message, options: ['Yes', 'No'], done: false }, req, CONTINUE_LINE[req.lang]);
};

function finished(light: Light, over: Partial<NonNullable<ModelTurn['result']>> = {}): ModelTurn {
  return {
    message: 'Please keep an eye on her.',
    options: [],
    done: true,
    result: {
      light, heading: 'Mild fever and cough for two days', reasons: ['She is drinking well.'], doNow: ['Rest and sip water.'],
      watchFor: ['Trouble breathing'], howToWatch: ['Check again tonight'], doctor: 'See a doctor if it lasts three days.', ...over,
    },
  };
}
const clean = (turn: ModelTurn, over?: Over) => withoutIllnessGuesses(turn, request(over), CONTINUE_LINE.English);

describe('a result that guesses at the illness', () => {
  it('loses the guess that was seen on the live chat', () => {
    const turn = clean(finished('green', { heading: 'Mild fever and cough, likely viral' }));
    expect(turn.result?.heading).toBe('No danger sign in your answers. Keep watching.');
    expect(turn.result?.light).toBe('green');
  });

  it.each([
    'This looks like a common cold.', 'Could be dengue.', 'It may be a chest infection', 'Probably gastritis',
    'Signs point to pneumonia', 'She has a cold.', 'Most likely food poisoning', 'This is a migraine', 'Seems like acidity',
    'Yeh viral bukhar lagta hai', 'Shayad dengue ho sakta hai', 'Infection ki wajah se bukhar hai',
    'यह वायरल बुखार लगता है', 'शायद डेंगू हो सकता है', 'संक्रमण के कारण बुखार है', 'लू लगने के लक्षण हैं',
  ])('takes out: %s', (line) => {
    expect(clean(finished('yellow', { reasons: ['Fever for two days', line] })).result?.reasons).toEqual(['Fever for two days']);
  });

  it.each([
    'Mild fever and cough for two days', 'The cold weather makes the cough worse', 'She feels cold and is shivering',
    'No trouble breathing and no chest pain', 'She is drinking well and passing urine', 'A doctor can find the cause',
    'Halka bukhar aur khansi, saans theek hai', 'Pet mein gas aur dard hai', 'Thand lag rahi hai',
    'हल्का बुखार और खाँसी, साँस ठीक है', 'पेट में दर्द और उल्टी', 'ठंड लग रही है', 'Bukhar 102 F hai',
  ])('keeps: %s', (line) => {
    expect(clean(finished('yellow', { reasons: [line] })).result?.reasons).toEqual([line]);
  });

  it('puts the app\'s own words where nothing is left', () => {
    const turn = clean(finished('yellow', { heading: 'Likely flu', reasons: ['Looks viral'], doctor: 'A doctor can treat the infection.' }));
    expect(turn.result).toMatchObject({
      heading: 'Watch closely and talk to a doctor',
      reasons: [expect.stringContaining('worth watching closely')],
      doctor: 'Speak to a doctor if symptoms stay, get worse, or worry you.',
    });
  });

  it('leaves the signs to watch for alone, since they do not say what the person has', () => {
    const watchFor = ['Signs of infection such as pus', 'Trouble breathing'];
    expect(clean(finished('green', { watchFor })).result?.watchFor).toEqual(watchFor);
  });

  it('changes nothing in a result without a guess', () => {
    expect(clean(finished('green'))).toEqual(finished('green'));
    expect(clean(finished('yellow'))).toEqual(finished('yellow'));
    expect(clean(finished('red'))).toEqual(finished('red'));
  });

  it('does not change the turn it was given', () => {
    const turn = finished('green', { heading: 'Likely viral' });
    clean(turn);
    expect(turn).toEqual(finished('green', { heading: 'Likely viral' }));
  });
});

describe('a red result', () => {
  it('stays red with everything taken out, and never loses a line that says to ring for help', () => {
    const turn = clean(
      finished('red', {
        heading: 'Possible heart attack',
        reasons: ['This could be a heart attack'],
        doNow: ['Call 112 now, this may be a heart attack', 'Tell them it is a heart attack', 'Keep him sitting up'],
        doctor: 'Go to the cardiac unit for the heart attack',
      }),
    );
    expect(turn.done).toBe(true);
    expect(turn.result).toMatchObject({
      light: 'red',
      heading: '', // the app writes its own, as when a dose was taken out
      doctor: '',
      doNow: ['Call 112 now, this may be a heart attack', 'Keep him sitting up'],
      reasons: ['From what you have told me, this may need urgent help. Please do not wait.'],
    });
  });

  it('stays red when it came with nothing in it', () => {
    const empty = finished('red', { heading: '', reasons: [], doNow: [], doctor: '' });
    expect(clean(empty)).toEqual(empty);
  });
});

describe('a question', () => {
  it('drops the guessing sentence and keeps the question and its options', () => {
    expect(ask('This sounds like a viral infection. Is she having any trouble breathing?')).toEqual({
      message: 'Is she having any trouble breathing?', options: ['Yes', 'No'], done: false,
    });
    expect(ask('यह वायरल लगता है। क्या साँस लेने में तकलीफ़ है?', { lang: 'Hindi' }).message).toBe('क्या साँस लेने में तकलीफ़ है?');
  });

  it('asks the plain follow-up, with no options, when the whole question was a guess', () => {
    expect(ask('Could it be dengue?')).toEqual({ message: CONTINUE_LINE.English, options: [], done: false });
    expect(ask('Kya yeh dengue ho sakta hai?', { lang: 'Hinglish' }).message).toBe(CONTINUE_LINE.Hinglish);
  });

  it.each([
    'Has a doctor ever told her she has asthma?', 'Does he have diabetes or high blood pressure?', 'Is her temperature above 102.5 F?',
    'Kya unhe asthma ya diabetes hai?', 'क्या उन्हें दमा या डायबिटीज है?', 'Is she feeling cold or shivering?',
  ])('keeps: %s', (message) => {
    expect(ask(message).message).toBe(message);
  });
});

describe('what the family brought up', () => {
  it('may be named: a saved condition, in any of its spellings', () => {
    const line = 'Her asthma may make the cough worse.';
    expect(ask(line, { conditions: ['Asthma'] }).message).toBe(line);
    expect(ask(line, { conditions: ['दमा'] }).message).toBe(line);
    expect(ask(line).message).toBe(CONTINUE_LINE.English);
  });

  it('may be named: a saved allergy and what runs in the family', () => {
    const allergy = 'Keep her allergy in mind.';
    expect(ask(allergy, { allergies: ['Penicillin'] }).message).toBe(allergy);
    const family = 'Diabetes runs in the family.';
    expect(ask(family, { familyFlags: ['Diabetes'] }).message).toBe(family);
  });

  it('may be repeated from their own words, but not turned into a guess', () => {
    const said = 'Papa was told he has dengue';
    expect(ask('You said he has dengue. Any bleeding?', { said }).message).toBe('You said he has dengue. Any bleeding?');
    expect(ask('It looks like dengue. Any bleeding?', { said }).message).toBe('Any bleeding?');
  });
});

describe('the app\'s own words', () => {
  const langs = ['English', 'Hindi', 'Hinglish'] as const;
  it.each(langs)('pass the filter unchanged (%s)', (lang) => {
    const member = { kind: 'adult' } as never;
    const results = [emergencyResult(lang), ...(['green', 'yellow', 'red'] as const).map((l) => practiceResult(l, lang, member))];
    for (const { practice: _practice, ...result } of results) {
      const turn = { message: CONTINUE_LINE[lang], options: [], done: true, result } as ModelTurn;
      expect(withoutIllnessGuesses(turn, request({ lang }), '')).toEqual(turn);
    }
  });

  it.each(langs)('are what a taken-out line is replaced with (%s)', (lang) => {
    const guess = 'dengue';
    const all = { heading: guess, reasons: [guess], doctor: guess };
    const own = (light: 'green' | 'yellow') => practiceResult(light, lang, { kind: 'adult' } as never);
    const got = (light: Light) => withoutIllnessGuesses(finished(light, all), request({ lang }), '').result!;
    expect(got('green').reasons[0]).toBe(own('green').reasons[0]);
    expect(got('yellow').heading).toBe(own('yellow').heading);
    expect(got('yellow').reasons[0]).toBe(own('yellow').reasons[0]);
    expect(own('green').watchFor).toContain(got('green').doctor);
  });
});
