import { createLexicon } from '../../src/domain/signs/lexicon';

const read = createLexicon(
  {
    LIPS: 'lip, lips, honth, होंठ',
    SWOLLEN: 'swell*, swollen, sooj*, soojan, सूज*',
    BLOOD: 'blood, khoon, खून',
    SKIN_OFF: 'skin ~ peeling|come_off',
    NOT_DRINKING: 'not ~ drink*, doodh nahi ~ pi',
    DAYS: '# days',
  },
  'blood test',
);

describe('lexicon spelling', () => {
  it.each(['khoon', 'khun', 'KHOON', 'खून', 'ख\u093Cून'])('reads %j as the same word', (text) => {
    expect(read(text).has('BLOOD')).toBe(true);
  });
  it('reads every way of writing nahi and "is not"', () => {
    for (const text of ['doodh nahi pi raha', 'dudh nhi pi rha', 'doodh nahin pee rahi', 'she is not drinking', "she isn't drinking", 'does not drink']) {
      expect({ text, found: read(text).has('NOT_DRINKING') }).toEqual({ text, found: true });
    }
  });
});

describe('lexicon phrases', () => {
  it('lets a few words stand in a gap, and joins the words of one choice', () => {
    expect(read('the skin on her arm is peeling').has('SKIN_OFF')).toBe(true);
    expect(read('the skin has come off').has('SKIN_OFF')).toBe(true);
    expect(read('my skin and a very long list of words then peeling').has('SKIN_OFF')).toBe(false);
  });
  it('never crosses a comma or a full stop', () => expect(read('dry skin, peeling an orange').has('SKIN_OFF')).toBe(false));
  it('takes numbers in figures and in words', () => {
    for (const text of ['3 days', 'three days', '३ days']) expect(read(text).has('DAYS')).toBe(true);
  });
  it('hides the everyday phrases it is told to ignore', () => expect(read('blood test tomorrow').has('BLOOD')).toBe(false));
});

describe('lexicon denials', () => {
  it.each(['no blood', 'without any blood', 'there is no sign of blood', 'khoon nahi hai', 'khoon bilkul nahi aa raha', 'खून नहीं है', 'no cuts or blood'])(
    '%j is denied',
    (text) => expect(read(text).has('BLOOD')).toBe(false),
  );
  it.each(['khoon nahi ruk raha', 'no fever but blood', 'no fever, blood in it', 'खून नहीं रुक रहा'])('%j is not', (text) =>
    expect(read(text).has('BLOOD')).toBe(true),
  );
  it('leaves out what is dated long ago, unless the clause speaks of now', () => {
    expect(read('5 years ago there was blood').has('BLOOD')).toBe(false);
    expect(read('5 years ago an operation and now blood').has('BLOOD')).toBe(true);
  });
});

describe('lexicon near', () => {
  it('needs both ideas close together, in either order', () => {
    expect(read('her lips are swollen').near('LIPS', 'SWOLLEN')).toBe(true);
    expect(read('soojan honth par').near('LIPS', 'SWOLLEN')).toBe(true);
    expect(read('dry lips. My foot is swollen').near('LIPS', 'SWOLLEN')).toBe(false);
  });
  it('believes the denial that goes with the word', () => {
    expect(read('pair mein soojan hai honth par soojan nahi hai').near('LIPS', 'SWOLLEN')).toBe(false);
  });
});
