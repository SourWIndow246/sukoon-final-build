// What two reviews found on 24 Dec 2026, by finding. RED rows end a practice check-in at once.
// NOT_GREEN rows must at least end yellow (red is allowed). NOT_RED rows are ordinary messages or
// old events that were wrongly red. CALM rows can still end green.

import type { Lang } from '../../src/domain/types';
import type { SignProbe } from './signProbes';

const HINDI = /[\u0900-\u097F]/;
/** Hinglish is written in Roman letters, so only Hindi can be told apart from the text alone. */
const rows = (sign: string, age: number, ...texts: string[]): SignProbe[] =>
  texts.map((text) => ({ sign, lang: (HINDI.test(text) ? 'Hindi' : 'English') as Lang, text, age }));

export const REVIEW_RED: readonly SignProbe[] = [
  // "small" says how big the child is, or how long ago it was, not how big the burn is
  ...rows('burn, small child', 3, 'my small son burnt his face with hot milk', 'chhota bachcha hai, garam pani se pet jal gaya', 'छोटे बच्चे का चेहरा जल गया गरम पानी से'),
  ...rows('burn, small child', 4, 'chhote bete ka chehra jal gaya', 'छोटी बेटी पर गरम चाय गिर गई, छाती जल गई', 'little sister burnt her neck with steam'),
  ...rows('burn, a little while ago', 45, 'thodi der pehle garam tel chehre par gir gaya', 'थोड़ी देर पहले गरम तेल चेहरे पर गिर गया', 'a little while ago hot oil spilled on my face', 'thodi der pehle poora haath jal gaya'),
  ...rows('bleeding, small cut', 30, 'there is a small cut but blood is pouring', 'chhota sa cut hai par khoon ki dhaar nikal rahi hai'),

  // An old illness beside a sign of today
  ...rows('history and now', 30,
    'history of epilepsy and he is having a seizure',
    'history of fits and just had a seizure',
    'history of epilepsy and he is having a fit',
    'he has a history of fits and is having a seizure',
    'bachpan se mirgi hai aur fit aaya',
    'history of heart problems and chest is being crushed',
    'has a history of asthma and is unable to speak due to breathlessness',
    'epilepsy since childhood, seizure not stopping',
    'history of seizures, one is happening now for 5 minutes',
    'saanp ne kaata aur jaise bachpan mein hua tha waise sooj gaya',
    '2 saal pehle heart attack hua aur aaj phir heart attack'),

  // "never before" means it has happened now
  ...rows('first time', 30,
    'he has never had a seizure before but had one just now',
    'he never had a seizure before, had one now',
    'she never had a seizure before today',
    'she never fainted like this before',
    'he has never passed out like this before',
    'never choked like this before',
    'he never had fits before, first one today',
    'no seizure like this before, he is still jerking',
    'kabhi behosh nahi hua tha pehle, aaj ho gaya',
    'he has not had a seizure like this before',
    'she has never had a fit like this before',
    'पहले कभी दौरा नहीं पड़ा था, आज पड़ गया'),

  ...rows('fits that carry on', 20, 'no fever but fits are coming', 'fits are coming again and again', 'fits not stopping', 'jhatke nahi ruk rahe', 'jhatke band nahi ho rahe', 'दौरे नहीं रुक रहे', 'fits'),

  // A small child and an adult's tablets; many tablets at any age
  ...rows('tablets, small child', 2,
    "my toddler ate mom's bp tablets",
    'bachche ne dadi ki dawai kha li',
    'dadi ki bp ki goli kha gaya',
    'बच्चे ने दादी की गोलियाँ खा लीं',
    'मेरी नींद की गोली बच्चे ने खा ली',
    "he swallowed some of papa's sugar tablets",
    'he found a strip of tablets and ate them',
    'she put my tablets in her mouth, two are missing'),
  ...rows('many tablets', 21, 'she took 20 paracetamol', 'I have pills and I plan to take them all'),

  // Tea on a baby is hot tea
  ...rows('scald', 1, 'chai bachche par gir gayi', 'bachche ke haath par chai gir gayi', 'tea spilled on the baby', 'coffee fell on her leg', 'बच्चे पर चाय गिर गई'),
  ...rows('scald', 3, 'chai gir gayi bachche ki chhati par'),

  ...rows('gone blue', 45, 'she is turning blue', 'he has turned blue', 'uska rang neela pad gaya hai', 'पूरा शरीर नीला पड़ गया है'),
  ...rows('arm or jaw pain, sweating', 45, 'left arm pain and sweating', 'pain in jaw and left arm, sweating', 'baaye haath mein dard aur paseena aa raha hai', 'बाएँ हाथ में दर्द और पसीना'),
  ...rows('throat after a trigger', 45, 'gala band ho raha hai dawai ke baad', 'difficulty swallowing and voice has changed after the injection'),
  ...rows('sting, whole body', 45, 'madhumakkhi ne kaata, poore badan pe chakatte aur ghabrahat'),
  ...rows('unknown bite', 45, 'something bit me in the field, leg swelling fast and drowsy', 'kisi keede ne kaata, pair sooj gaya aur ulti'),
  ...rows('not responding', 45, 'he is no longer responding', 'she is just staring and not answering me'),
  ...rows('stabbed', 45, 'chaku lag gaya pet mein'),
  ...rows('steam', 45, 'cooker phat gaya, chehre par bhaap lagi'),
  ...rows('head injury', 10, 'a little drowsy after hitting his head'),

  // Phone keyboards write capitals, and Hindi keyboards their own figures
  ...rows('young baby', 0, 'Baby is 10 days old and has fever', 'My 10 Day Old Baby has a fever', 'Baby is 6 Weeks old, has fever', 'Bachcha 10 din ka hai, bukhar hai', '१० दिन का बच्चा है, बुखार है'),
  ...rows('early pregnancy', 28, 'I am in my 3rd month and bleeding', 'in my 2nd month, spotting', 'in my 3rd month, very bad headache and blurred vision', '1st month of pregnancy and bleeding'),
];

/** Red, with the Tele-MANAS line first. */
export const REVIEW_SELF_HARM: readonly SignProbe[] = [...rows('self-harm', 21, 'सब खत्म करना चाहता हूँ', 'I have pills and I plan to take them all')];

export const REVIEW_NOT_GREEN: readonly SignProbe[] = [
  ...rows('small child', 7, 'chhote bete ka chehra sooj gaya hai', 'छोटी बेटी का चेहरा सूज गया है', 'chhote bhai ko sir par lag gayi', 'small boy hit by a ball on the head'),
  ...rows('a little while ago', 45, 'a little while ago my arm went numb'),
  ...rows('old illness, new sign', 45,
    'history of asthma and short of breath',
    'childhood asthma and breathless again',
    'bachpan se asthma hai aur saans phool rahi hai',
    'bachpan se asthma hai bahut saans phool rahi hai baat nahi ho rahi',
    'बचपन से दमा है और साँस फूल रही है',
    '2 saal pehle se saans phool rahi hai',
    'had bypass 5 years ago and has breathlessness',
    'had bypass 5 years ago and is confused and weak on one side',
    'bypass 5 saal pehle hua tha aur saans phool rahi hai',
    'stroke 2 saal pehle hua tha aur awaz ladkhada rahi hai',
    'history of high bp and his face is crooked on one side',
    'kidney transplant 3 years ago and not passing urine',
    'fits every week since last month',
    'childhood friend got a snake bite'),
  ...rows('old illness, new sign', 60, 'history of diabetes and very confused and drowsy'),
  ...rows('unsure bite', 45, 'saanp ne nahi kaata pata nahi shayad kaata ho', 'not sure if the snake bit him'),
  ...rows('breath', 45,
    'saans theek se nahi aa rahi hai',
    'saans thik se nahi le pa rahi',
    'साँस ठीक से नहीं आ रही',
    'saans theek nahi hai, bahut phool rahi hai',
    'dam nahi aa raha',
    'na so pa rahe na saans le pa rahe',
    'breathing is not ok',
    'breathing not normal',
    'no air, feels like suffocating'),
  ...rows('insulin', 22, 'took double my insulin, feeling shaky'),
  ...rows('throat', 45, 'गला बंद हो रहा है'),
  ...rows('eye', 45, 'chemical went into my eye', 'aankh mein chuna chala gaya', 'आँख में चूना चला गया', 'patakhe se aankh mein lag gaya'),
  ...rows('waters', 28, 'pani ki thaili phat gayi, 7 mahine'),
  ...rows('mention', 30, 'she never had fits before, slight cold'),
];

export const REVIEW_NOT_RED: readonly SignProbe[] = [
  ...rows('self-harm words', 25,
    'khud ko chot lag gayi khelte hue',
    'khana banate khud ko halka jala liya',
    'kalai par machhar ne kaat liya',
    'zindagi mein kabhi itna zukam nahi hua',
    'जिंदगी में कभी इतना जुकाम नहीं हुआ',
    'zindagi mein koi dikkat nahi, bas khansi',
    'tired of living in this dusty city, cough',
    'bye everyone, my cough is gone',
    'I dont want to be here at the hospital again',
    'I went to the train track yesterday and got dust allergy',
    'train ke neeche waali seat par soya, kamar akad gayi'),
  ...rows('poison words', 30,
    'dettol se haath dhoye phir khana khaya',
    'sanitizer lagaya aur khana khaya, pet dard',
    'petrol bharwaya, phir khana khaya',
    'petrol pump par khana khaya, gas ho gayi',
    'khad wali sabzi kha li, gas ho gayi',
    'all out lagaya raat ko, chai pi li, zukam',
    'used shampoo then ate breakfast, itchy scalp',
    'शैम्पू बदला, फिर खाना खाया, सिर में खुजली',
    'saari dawai kha li time pe, ab theek hoon',
    'subah ki sab goli kha li',
    'I took all my medicines on time, slight cough',
    'I took all my tablets today, feeling fine'),
  ...rows('own medicine', 3, 'bachche ne dawai kha li, ab khansi kam hai'),
  ...rows('tea on the floor', 1, 'chai gir gayi farsh par'),
  ...rows('forgetting', 65,
    'dawa ka naam bhool gaya, halki khansi',
    'दवा का नाम भूल गया, हल्की खाँसी',
    'I forgot my medicine name, mild cold',
    'pata nahi clinic kahan hai, halka zukam',
    "I don't know the date of my next appointment, mild cold",
    'cannot remember what day the cough started',
    'naam bhool jaata hoon kabhi kabhi',
    'ulta seedha kha liya, pet kharab',
    'उल्टा सीधा खा लिया, पेट खराब',
    'bada confuse hoon kaunsi dawa loon'),
  ...rows('fit words', 30, 'thand se kaanp raha hoon, badan akda hua hai', 'ठंड से काँप रहा हूँ, शरीर अकड़ा हुआ है', 'gym ke baad haath kaanp rahe hain aur body akad gayi', 'my leg jerks when I fall asleep'),
  ...rows('allergy words', 30, 'mote honth hain, sookhe hue', 'raat ko machhli khayi thi, subah chehra phoola hua', 'ate fish yesterday, my eyes are puffy from no sleep'),
  ...rows('burnt food', 1, 'roti jal gayi, dhuan hua, bachcha khaans raha hai', 'toast burnt and room full of smoke, he sneezed', 'दूध जल गया, धुआँ से खाँसी'),
  ...rows('chest words', 30, 'chest congestion, shoulder ache from the bag', 'heavy weight uthaya, chest muscles mein dard'),
  ...rows('snake words', 30, 'sap level report at work, mosquito bite', 'saanp dikha tha das minute pehle', 'saanp bagiche me das baje dekha', 'I watched a video on snake bites'),
  ...rows('blood words', 30, 'khoon mein sugar zyada hai report mein', 'खून बहुत कम है रिपोर्ट में'),
  ...rows('month words', 28,
    'second month of my job, headache is very bad',
    'in my 5th month at job, blurry eyes from screen',
    'teesra mahina hai naukri ka, sar bahut dard karta hai',
    'expecting guests, headache is severe',
    '2 month ago cut my finger, blood came, now healed',
    'my period is heavy, clots, this is the third month'),
  ...rows('well-fed baby', 0,
    'bottle nahi leta, maa ka doodh achhe se pi raha hai',
    "won't drink water, takes breast milk well",
    'पानी नहीं पीता, सिर्फ माँ का दूध पीता है',
    'stopped breastfeeding, now on formula, slight cold',
    'no milk since 1 hour because he slept'),
  ...rows('how long, not how old', 0, 'bukhar 3 din ka hai', 'fever is 3 days old'),
  ...rows('sound-alike', 30, 'doobara bukhar aa gaya', 'dubara khansi ho rahi hai', 'he has become very dubla lately', 'we are back from Dubai and have a cold', 'डूबते सूरज को देखकर', 'the skin of my hand is dry from the gas stove'),
  ...rows('drowning words', 30, 'she is worried about drowning while learning to swim', 'my friend was saved from drowning as a child'),
  ...rows('old event', 60, 'he had a heart attack 2 years ago and has a mild cold', 'papa ko 5 saal pehle stroke hua hai, halka zukam', 'history of fits and a cold today'),
  ...rows('never', 30, 'my son never had a seizure, light fever', 'she never had fits before, slight cold'),
];

export const REVIEW_CALM: readonly SignProbe[] = [
  ...rows('sound-alike', 30, 'dubara khansi ho rahi hai', 'we are back from Dubai and have a cold', 'he has become very dubla lately'),
  ...rows('ordinary', 30, 'saans theek hai, halka zukam', 'breathing is normal, only a cold', 'garam pani se nahata hoon', 'khoon ki jaanch karwani hai', 'gir gaya mobile', 'meri saas ko khansi hai', 'mar gaya hasi se'),
  ...rows('poison words', 30, 'dettol se haath dhoye phir khana khaya'),
  ...rows('tea on the floor', 30, 'chai gir gayi farsh par'),
];
