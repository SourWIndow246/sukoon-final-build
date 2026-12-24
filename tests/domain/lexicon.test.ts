import { saysUnderThreeMonths } from '../../src/domain/signs/age';
import { pastSpans, withoutNeverBefore } from '../../src/domain/signs/history';
import { createLexicon } from '../../src/domain/signs/lexicon';
import { LISTS, readSigns, type SignName } from '../../src/domain/signs/words';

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

describe('lexicon marks', () => {
  const marked = createLexicon({ TIRED: 'tired of life $', SMALL: 'small', BOY: 'boy', POISON: 'phenyl', FOOD: 'khana', ATE: 'khaya, pi liya' }, 'small +boy');
  it('"$" is where the clause ends', () => {
    expect(marked('I am tired of life').has('TIRED')).toBe(true);
    expect(marked('tired of life, he said').has('TIRED')).toBe(true);
    expect(marked('tired of life in this dusty city').has('TIRED')).toBe(false);
  });
  it('"+" words must follow, and stay readable', () => {
    expect(marked('a small boy').has('SMALL')).toBe(false);
    expect(marked('a small boy').has('BOY')).toBe(true);
    expect(marked('a small cut').has('SMALL')).toBe(true);
  });
  it('nearest: the rival word that stands closer wins', () => {
    expect(marked('phenyl pi liya').nearest('POISON', 'ATE', 'FOOD')).toBe(true);
    expect(marked('phenyl lagaya phir khana khaya').nearest('POISON', 'ATE', 'FOOD')).toBe(false);
  });
  it('mentions a word even when it is denied', () => {
    expect(marked('no phenyl').has('POISON')).toBe(false);
    expect(marked('no phenyl').mentions('POISON')).toBe(true);
  });
});

describe('history', () => {
  const past = (text: string) => pastSpans(text).map(({ from, to }) => text.slice(from, to).trim());
  it.each([
    ['heart attack 2 years ago', ['heart attack 2 years ago']],
    ['history of asthma and short of breath', ['history of asthma']],
    ['bypass 5 saal pehle hua tha aur saans phool rahi hai', ['bypass 5 saal pehle hua tha']],
    ["she can't speak had a stroke 3 years ago", ['had a stroke 3 years ago']],
    ['2 saal pehle se saans phool rahi hai', []],
    ['epilepsy since childhood', []],
    ['now it is like 2 years ago', []],
  ])('%j', (text, spans) => expect(past(text)).toEqual(spans));

  it('takes "never" out of a first time, and leaves a real denial alone', () => {
    expect(withoutNeverBefore('she never had a fit like this before', true)).toContain('had a fit like this before');
    expect(withoutNeverBefore('my son never had a seizure, light fever', true)).toBeUndefined();
    expect(withoutNeverBefore('never had fits before, just a cold', true)).toBeUndefined();
    expect(withoutNeverBefore('never had fits before, just a cold', false)).toBeDefined();
  });
});

describe("a baby's age", () => {
  it.each(['10 day old baby', 'baby is 6 weeks', 'he will complete 4 weeks tomorrow', 'born 9 days back', '20 din ka baccha', 'baby not even a month old', 'जन्म को 12 दिन हुए हैं'])(
    '%j is under three months',
    (text) => expect(saysUnderThreeMonths(text, 0)).toBe(true),
  );
  it.each(['baby is 6 months old', 'bukhar 3 din ka hai', 'cold for 10 days', 'fever since 3 days', 'baby is 20 weeks old'])('%j is not', (text) =>
    expect(saysUnderThreeMonths(text, 0)).toBe(false),
  );
});

/** Folding the spelling must not turn an everyday word into a sign: "his" into "hiss", "das" (ten) into "dass" (bite). */
it('no everyday word is read as one', () => {
  const everyday = `
    a about after again all also am an and any are as at be because been before being below but by came can come
    could day did do does doing done down each early even ever every fall far feel feels few find fine first for
    from get gets go goes going good had has have having he hello help her here hers him himself his home hot
    house how i if in is it its just keep kid last late let like long look lot made make man many may me more
    morning much must my name near need never next night no normal not now of off old on once only or other our
    out over own part past pat play put rest said same sat saw say see seen sent set she should since sit slept
    so some soon stop take tell than thank that the their them then there these they thing think this time to
    too two under until up us use want was way we well were what when where which while who will with would year
    yes yet you your nail tail mail rail fan pan sun son sing song soap ball bell bill wall call hall tall pool
    wood book cook mood wool sea free tree three street sleep deep week meet sweet green hai ho hua ka ki ke ko
    se mein par pe aur ya na toh bhi hi ab kal raat din subah shaam teen char paanch saat aath das kuch koi
    accha theek ghar beta beti maa papa mummy bhai behen dada dadi nana nani dost log kaam mobile gaadi bus
    train sadak khansi zukam doctor wala wali wale raha rahi gaya gayi tha thi kiya kar karna karta hota hoti
    dekha bola suna gana sona rona jana aana lena dena uthna baithna chalna khel phal ped mausam sardi barish
    hawa chaand suraj phir dobara dubara jaldi der pehle baad bahar neeche saal mahina hafta samay tak bas sirf
    dubla patla mota lamba naya purana sasur bahu gaay dubai feet hiss another around month kabhi hamesha pehla
    dusra least`;
  const names = Object.keys(LISTS) as SignName[];
  const read = everyday.trim().split(/\s+/).map((word) => [word, names.filter((name) => readSigns(word).has(name))] as const);
  expect(read.filter(([, signs]) => signs.length > 0)).toEqual([]);
});
