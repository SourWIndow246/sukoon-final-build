// The word lists behind the emergency and caution rules: one idea to a list, in English, Hinglish
// and Hindi. lexicon.ts explains how a list is written and how spelling is folded, so only spellings
// that differ in sound need their own entry ("jeebh" and "zubaan", not "jeebh" and "jibh").
//
// A list holds words, never a judgement: which ideas together make an emergency is decided in
// emergencies.ts, and what only needs a doctor's look in worries.ts.

import { createLexicon, type Reading } from './lexicon';

/** Everyday phrases that contain a sign's word and are not one. */
const IGNORE = `
  khoon ki kami, hair fall|loss|falling, cold ~ winter|ac, machhar|macchar|keede|chuhe ~ marna|maarna,
  blood|khoon test|tests|report|group|pressure|sugar|donat*, blood|khoon ki|ka jaanch|janch|jaach|test|report,
  burnt the ~ roti|toast|food|rice|milk, confused about|which|whether|what|if|how, heart burn, sun burn*, sunburn*,
  heartburn, a cold, common cold, bad cold, cold and|n cough|flu|fever, cough and|n cold,
  cold weather|season|water|drink|drinks|air|wind|cough, caught|catch|catching cold, thand lag*, thand ka mausam,
  thand|thande me|ki|ke|ka|se, thanda|thande pani|paani,
  not answering|picking ~ phone|call|calls|door|text|message|messages, phone nahi utha*, dil|hairan|sharam jal*,
  not respond*|react* to ~ medicine*|tablet*|treatment|antibiotic*|dawa*, fell asleep, fallen asleep,
  fell sick|ill, no urine|urinary problem|issue|trouble,
  dard|garmi|thand|bhook|bhukh|hansi|hasi|bore|boredom|sharm se mar*, hot day|weather|season|summer, garam mausam,
  eye brow*, lip stick, chest cold, back pack,
  खून की कमी, खून की|का जाँच|जाच|टेस्ट|रिपोर्ट, ब्लड टेस्ट|प्रेशर|शुगर, ठंड लग*, ठंड में|की|के|का|से,
  ठंडा|ठंडे पानी, फोन नहीं उठा*, दर्द|गर्मी|ठंड|भूख|हँसी|हसी से मर*
`;

const LISTS = {
  // ---- How much, how sudden ----------------------------------------------------------------------
  SEVERE: `
    severe*, pounding, throbbing, splitting, very, bad, badly, worst, terribl*, horribl*, unbearabl*, extreme*,
    intense*, excruciat*, crushing, violent, awful, massive, great, serious*, so much|bad|badly, too much, a lot,
    really bad, bahut, tez, tej, tezz, zor, zoron, bhayank*, bhayankar, itna, itni, asah*, behad, kaafi|kafi zyada,
    zyada, had se,
    बहुत, तेज, ज़ोर, जोरों, भयंकर, भयानक, इतना, इतनी, असह*, बेहद, ज्यादा, जादा`,
  UNBEARABLE: `
    unbearabl*, cant bear|tolerate|stand it, worst pain, excruciat*, bardasht|bardaasht|sahan|sehan|jhel ~ nahi,
    nahi ~ sahan|sehan|bardasht|jhel, asah*, dard se ~ tadap*|chilla*|ro rah, screaming ~ pain, crying ~ pain,
    बर्दाश्त|सहन ~ नहीं, सहा नहीं, असह*, दर्द से ~ तड़प*|चिल्ला*`,
  SUDDEN: `
    sudden*, all at once, out of nowhere, just now, right now, few minutes, # min|mins|minute|minutes,
    was fine|ok|okay|alright|normal ~ yesterday|morning|before|earlier|now, fine|ok till|until, achanak*, abhi abhi,
    ekdam se, ek dam, kal tak ~ theek|thik, theek|thik the|tha|thi,
    अचानक, अभी अभी, एकदम से, कल तक ~ ठीक, ठीक थे|था|थी, # मिनट`,
  SMALL: `
    small, little, tiny, minor, slight*, mild*, light*, bit, halka, halki, halke, thoda, thodi, thode, chhota,
    chhoti, chhote, zara, zaraa, mamuli, maamuli,
    हल्का, हल्की, हल्के, थोड़ा, थोड़ी, थोड़े, छोटा, छोटी, छोटे, ज़रा, मामूली`,
  LARGE: `
    whole, entire*, full, both, large, big, huge, half, most, all over, everywhere, completely, badly, severe*,
    bahut, poora, poori, pure, dono, saara, saari, sab, kaafi, bada, badi, upar se niche, buri tarah,
    पूरा, पूरी, पूरे, दोनों, सारा, सारी, सब, काफी, बहुत, बड़ा, बड़ी, बुरी तरह`,

  // ---- Parts of the body ---------------------------------------------------------------------------
  CHEST: `chest, breastbone, seena, seene, sina, sene, chhati, chhaati, chaati, chhathi, सीने, सीना, छाती`,
  HEAD: `
    head, skull, forehead, sar, sirr, matha, maatha, mathe, khopdi,
    sir me|pe|par|ke|ka|ki|se|bhi|dard|phat*|phoot*|takra*|chot|bhari|ghoom*|pakad*,
    सिर, सर, माथा, माथे, खोपड़ी`,
  HEADACHE: `
    headache*, migraine, head ~ pain*|hurt*|ache|aching|burst*|splitting|explod*|pound*|throb*,
    sar|sir ~ dard|dukh*|phat*|phata*, sardard, sirdard, dard ~ sar|sir me,
    सिरदर्द, सरदर्द, सिर|सर ~ दर्द|दुख*|फट*, दर्द ~ सिर|सर में`,
  FACE: `
    face, faces, mouth, smile, cheek, cheeks, chehra, chehre, chahra, muh, munh, mooh, muhn, moonh, gaal, shakal,
    चेहरा, चेहरे, मुँह, मुह, गाल`,
  EYES: `
    eye, eyes, eyelid*, aankh, aankhe, aankhen, aankhein, ankh, ankhe, ankhen, ankhein, aankho, aankhon, aakh, aakhe,
    palak*, palke,
    आँख, आँखें, आँखों, आंखे, आखे, पलक*`,
  LIPS_TONGUE: `
    lip, lips, tongue*, hoth, honth, hont, hoonth, hotho, hontho, honthon, jeebh, jibh, jeeb, jib, zubaan, zaban,
    zabaan, juban, inside ~ mouth,
    होंठ, होठ, होंठों, होठों, ओंठ, जीभ, जुबान, ज़बान`,
  THROAT: `throat, windpipe, gala, gale, galaa, galla, halak, गला, गले, हलक`,
  NECK: `neck, gardan, gala, gale, गर्दन, गला, गले`,
  TRUNK: `
    chest, stomach, belly, tummy, abdomen, back, waist, hip, hips, thigh*, groin, genital*, private part*, buttock*,
    body, seena, seene, chhati, chaati, pet, peeth, pith, kamar, jaangh, jangh, janghe, janghon, badan, sharir,
    shareer, sarir,
    सीना, सीने, छाती, पेट, पीठ, कमर, जाँघ, जांघों, बदन, शरीर, कूल्हे`,
  LIMB: `
    arm, arms, hand, hands, leg, legs, limb, limbs, foot, haath, hath, haatho, hatho, haathon, hathon, pair, paer,
    pairo, pairon, per me|mein|ka|ki|ke|par, baazu, baju, bazu, baanh, baah, taang, tang, taange, tange, paon, paav,
    kalai,
    हाथ, हाथों, पैर, पैरों, बाजू, टाँग, टाँगें, टाँगों, पाँव, बाँह`,
  EAR_NOSE: `ear, ears, nose, kaan, kan, naak, nak, कान, नाक`,
  BODY: `
    body, skin, badan, sharir, shareer, sarir, shareir, jism, chamdi, twacha, hands and feet, haath pair, hath pair,
    tummy, feet and hands,
    शरीर, बदन, जिस्म, हाथ पैर, त्वचा`,

  // ---- Chest pain ----------------------------------------------------------------------------------
  PAIN: `
    pain*, ache*, aching, hurt*, dard, dukh*, tight*, heav*, press*, squeez*, discomfort, bhari, bhaari, bharipan,
    bhaaripan, jakad*, jakd*, jakdan, dabav, dabaav, daba*, kasav, khinchav,
    दर्द, दुख*, भारी*, जकड़*, दबाव, दबा*, कसाव, खिंचाव`,
  HEARTBURN: `burning, jalan, acidity, जलन, एसिडिटी`,
  CRUSHING: `
    crush*, squeez*, pressing, like ~ stone|rock|weight|brick|bojh,
    someone|something|elephant ~ sitting|standing|pressing, sitting on, heavy weight, vice, clutching ~ chest,
    holding ~ chest, patthar, pathar, bojh, bojha, vajan, wajan, kisi|koi ~ daba*|baith*, kisi|koi ne ~ daba*,
    पत्थर, बोझ, वजन, कस के, किसी|कोई ~ दबा*|बैठ*`,
  SPREADS: `
    spread*, radiat*, jaw, shoulder*, left|right arm|hand, down ~ arm, to ~ arm|arms|back, to|into ~ neck,
    gardan ~ tak|ja, jabda, jabde, jabdo, kandha, kandhe, kandho,
    baaye|baye|baayi|baen|bayen|ulte|ulta haath|hath|baanh|baah|baju, haath|hath ~ tak|ja, peeth tak, phail*,
    fail rah,
    गर्दन ~ तक|जा, जबड़ा, जबड़े, कंधा, कंधे, कंधों, बाएँ|बायें|बाये|बाई|बायीं हाथ|बाजू|बाँह, हाथ ~ तक|जा, पीठ तक,
    फैल*`,
  SWEAT: `sweat*, clammy, paseena, pasina, paseene, pasine, paseeno, पसीना, पसीने`,

  // ---- Breathing -----------------------------------------------------------------------------------
  BREATH: `breath*, saans, saanse, sans, saas, saanson, sanse, dam, dum, साँस, साँसें, सांसे, दम`,
  BREATHLESS: `
    breathless*, out of breath, short* of breath, pant*, cant catch ~ breath,
    saans|sans|saas|dam|dum ~ phool*|phul*|chadh*|chad*|charh*|ukhad*, haanf*, hanf*, haaf rah, haamf*,
    साँस|दम ~ फूल*|चढ़*|उखड़*, हाँफ*, हाफ*`,
  BREATH_TROUBLE: `
    asthma*, dama, dame, ghutan, trouble|difficult*|hard|problem|struggl* ~ breath*,
    breath* ~ difficult*|trouble|problem|hard|heavy|heavily, wheez*, whistl* ~ sound|breath*, breath* ~ whistl*,
    saans|sans|saas ~ dikkat|takleef|taklif|pareshani|mushkil|atak*,
    mushkil|dikkat|takleef|taklif|pareshani se saans|sans|saas,
    दमा, घुटन, साँस ~ दिक्कत|तकलीफ|परेशानी|मुश्किल|अटक*, मुश्किल|दिक्कत|तकलीफ|परेशानी से साँस`,
  NO_AIR: `
    too breathless, saans|sans|saas|dam ukhad*, grunt* ~ breath*, nostril* ~ flar*, cant get ~ air|breath,
    not getting ~ air|breath, gasp*, fight* for breath, struggl* ~ breath*, hardly|barely breath*,
    dam|dum|saans ~ ghut*, saans|sans|saas atak*, saans|sans|saas ruk ruk,
    साँस|दम उखड़*, साँस ~ अटक रहा, साँस रुक रुक, दम|साँस ~ घुट*, साँस नहीं ले`,
  FAST_BREATH: `
    breath* ~ fast|quick*|rapid*, fast|rapid|quick breath*, saans|sans|saas|saansein ~ tez|tej, tez ~ saans|sans,
    साँस|साँसें ~ तेज, तेज ~ साँस`,
  RIBS: `rib, ribs, ribcage, pasli, pasliya, pasliyan, paslian, pasaliyan, पसली, पसलियाँ, पसलिया`,
  PULLED_IN: `
    going in|inside, go in|inside, goes in|inside, pull* in|inside, suck* in|inside, sinking, sink* in, drawn in,
    in with every, dhas*, dhans*, andar, khich*,
    धँस*, धस*, अंदर, अन्दर, खिंच*`,
  CANT_TALK: `
    one word|words at, only ~ say|speak ~ word|words, cant ~ talk|speak|finish|complete|say,
    not ~ speaking|talking|talk|speak, takes a breath after, after every # words|word, # words at a time,
    bol|baat ~ nahi pa|paa|kar, bol nahi, baat nahi, nahi bol, do shabd,
    बोल|बात ~ नहीं पा|कर, बोल नहीं, बात नहीं, दो शब्द`,
  CANT_LIE: `
    cant ~ lie|lay|lying, cant ~ sleep flat, let ~ nahi pa|paa|sak*, baithe baithe, at rest, while resting,
    sitting still,
    लेट ~ नहीं पा|सक*, बैठे बैठे`,
  BLUE: `
    blue, bluish, blueish, purple, purplish, grey, gray, neela, neele, neeli, nila, nile, nili, jamuni, baingani,
    नीला, नीले, नीली, जामुनी, बैंगनी`,
  INHALER_FAILS: `
    inhaler|pump|nebuli* ~ not|isnt|doesnt|nahi ~ help*|work*|kaam|asar, inhaler|pump se ~ nahi, asthma attack,
    dame ka daura|attack,
    इनहेलर|पंप ~ नहीं, दमे का दौरा`,

  // ---- Stroke --------------------------------------------------------------------------------------
  CROOKED: `
    droop*, dropp* ~ side, sagg*, lopsided, crooked, twisted, uneven, hang* down|on one,
    gone|went|going|pulled|moved|shifted|turned|bent|fallen|falling ~ one side,
    one side ~ hanging|droop*|fallen|numb|down, tedha, tedhi, tedhe, terha, terhi, tircha, tirchi, latak*,
    ek taraf|side ho|khich*|khinch*|jhuk*|mud*|gir*, ek taraf|side|or ko|se ho|khich*|khinch*|jhuk*|gir*,
    टेढ़ा, टेढ़ी, टेढ़े, तिरछा, लटक*, एक तरफ|ओर हो|गया|खिंच*|झुक*|मुड़*|गिर*, एक तरफ|ओर को|से हो|खिंच*|झुक*|गिर*`,
  DROOLING: `
    falling|dripping|leaking|spilling|coming ~ side|corner ~ mouth, drool*, laar ~ gir*|tapak*|beh*|bah*,
    muh se ~ gir*,
    लार ~ गिर*|टपक*|बह*, मुँह से ~ गिर*`,
  SPEECH: `
    zubaan|jeebh|jubaan ~ bhari, slur*, talk*|speak* like ~ drunk*,
    speech|voice|words ~ not|isnt ~ clear|coming|right, speech ~ unclear|garbled|gone|strange|funny|thick|affected,
    unclear speech, mumbl*, cant ~ speak|talk, not ~ speaking ~ properly|clearly,
    zubaan|zaban|jeebh|awaz|awaaz|boli|bol ~ ladkh*|ladk*|larkh*|latpat*|atak*|lad_khad*|saaf_nahi|samajh_nahi,
    bolne me ~ dikkat|takleef|pareshani, bol nahi, bol ~ nahi pa|paa|sak*, saaf nahi bol, awaz|awaaz nahi nikal,
    tutla*, totla*, haklane,
    जुबान|जीभ ~ भारी, जुबान|जीभ|आवाज|बोली|बोल ~ लड़ख*|अटक*|साफ_नहीं|समझ_नहीं, बोलने में ~ दिक्कत|तकलीफ|परेशानी,
    बोल नहीं, बोल ~ नहीं पा|सक*, साफ नहीं बोल, आवाज नहीं निकल, तुतला*`,
  LIMP_LIMB: `
    dropping ~ things|everything, cheeze|cheezein|cheezen|saman ~ gir*|chhoot*, numb*, paraly*, lifeless, dead,
    no strength|power|feeling, weak*, cant ~ lift|move|raise|hold|grip|feel|use, not ~ moving|working|lifting,
    doesnt move|work, stopped working|moving, lost ~ strength|power|feeling|use, sunn ho|pad*|hai|lag*|rah|sa,
    bejaan, bejan, kaam ~ nahi|band, uth|utha|uthaa ~ nahi, hil|hila ~ nahi, pakad ~ nahi, taakat|takat|jaan ~ nahi,
    kamzor*, kamjor*, dheela pad*,
    चीजें ~ गिर*|छूट*, सुन्न, बेजान, काम ~ नहीं|बंद, उठ|उठा ~ नहीं, हिल|हिला ~ नहीं, पकड़ ~ नहीं, ताकत|जान ~ नहीं,
    ढीला|ढीली पड़*, कमज़ोर*, कमजोर*`,
  HALF_BODY: `
    arm|hand ~ leg|foot, leg ~ arm|hand, one|left|right|half side ~ body, one|left|right side, half ~ body,
    haath|hath ~ pair|per|paer, pair ~ haath|hath, aadha|aadhe|adha sharir|badan|body, ek taraf|side ka|ke|ki,
    हाथ ~ पैर, पैर ~ हाथ, आधा|आधे शरीर|बदन, एक तरफ का|के|की`,
  ONE_SIDED: `
    one, left, right, one side, ek, ek taraf, ek side, aadha, aadhe, baya, baaya, baye, baaye, baen, bayan, daya,
    daaya, daye, daaye, dayan, daahina, dahina, dahine,
    एक, आधा, आधे, बायाँ, बाया, बाएँ, बायें, बायीं, बाईं, दायाँ, दाया, दाएँ, दायें, दायीं, दाईं, दाहिना, दाहिने`,

  // ---- Awake, asleep, confused -----------------------------------------------------------------------
  WONT_WAKE: `
    aankh|ankh|aankhe|aankhen|aankhein|ankhe ~ nahi khul*, besudh, besud, achet,
    not|wont|cant|isnt|doesnt ~ wake|waking|woken|wakeup, hard|difficult to wake,
    not|isnt|wont|doesnt ~ respond*|react*, no response|reaction, unrespons*, unconscious*, not conscious,
    lost conscious*, loss of consciousness, black* out, senseless, not ~ opening ~ eyes, wont open ~ eyes,
    uth|utha hi nahi, uth nahi rah, nahi uth rah, jaag|jag|jaga ~ nahi, nahi jaag|jag, hosh ~ nahi, behosh*,
    koi ~ harkat|jawab|jawaab|response nahi, harkat ~ nahi, jawab|jawaab ~ nahi de,
    aankh|ankh|aankhe|aankhen|aankhein|ankhe hi nahi khol*, aankh|ankh|aankhe|aankhen|aankhein|ankhe nahi khol*,
    aankhe|aankhen|aankhein|ankhe bhi nahi khol*, response nahi,
    आँख|आँखें ~ नहीं खुल*, बेसुध, अचेत, उठ ही नहीं, नहीं उठ रहा, उठ नहीं रहा, जाग|जग|जगा ~ नहीं, होश ~ नहीं, बेहोश*,
    कोई ~ हरकत|जवाब नहीं, हरकत ~ नहीं, जवाब ~ नहीं दे, आँख|आँखें ~ नहीं खोल*`,
  NOT_REPLYING: `
    sun nahi rah|sak*|pa, not|isnt|doesnt|wont ~ answer*|reply*|getting_up|get_up|moving|move, hears|hear nothing,
    doesnt|not|cant hear*, but nothing, kuch ~ nahi bol, jawab nahi,
    सुन नहीं रहा|सक*|पा, कुछ ~ नहीं बोल, जवाब नहीं`,
  TRIED_WAKING: `
    shak*, shook, tap*, pinch*, slap*, call* ~ name, calling, on ~ floor, lying, eyes closed|shut, at all, hila*,
    hilaa*, awaz|awaaz de*|do, pukar*, chutki, zameen par|pe, farsh par|pe, padi|pade|pada hai,
    aankhe|aankhen|aankhein|ankhe band,
    हिला*, आवाज दे*|दो|दी, पुकार*, चुटकी, ज़मीन पर, फर्श पर, पड़ा|पड़ी|पड़े है, आँखें बंद`,
  FAINT: `
    faint*, passed out, pass out, collaps*, dizz*, giddy, giddiness, lightheaded, light headed, head ~ spin*,
    cant stand, chakkar, chakar, behosh*, gash, ghash, khade ~ gir*|nahi, sir|sar ghoom*, sar|sir chakra*,
    चक्कर, चकरा*, बेहोश*, गश, खड़े ~ गिर*|नहीं, सिर|सर घूम*`,
  FELL: `
    fell, fallen, falls, fall, slipped, collaps*, gir ga|pada|pade|padi|pad, gira, giri, gire, girne, phisal*,
    गिर गया|पड़ा|पड़े|पड़ी, गिरा, गिरी, गिरे, गिरने, फिसल*`,
  CONFUSED: `
    cant ~ tell ~ day|date|where|time, seeing things, hearing voices, mumbl*,
    forgot|forgets|forgetting ~ way|name|names|who, rasta ~ bhool*|bhul*, galat naam, naam ~ bhool*|bhul*,
    ajeeb|ajib ~ harkat*, confus*, disorient*, deliri*, hallucinat*, not|isnt|doesnt|no ~ making|make ~ sense,
    making no sense, no sense, talk*|say*|speak* ~ nonsense|rubbish|gibberish|strange*|weird*|odd*|random*,
    strange|weird|odd things, incoherent, rambling, mixed up, muddled,
    not|cant ~ know|knowing|remember ~ where he|she|they|he_is|she_is|i_am,
    not|cant ~ know|knowing|remember ~ name|day|date|house|home|family|anyone, not|doesnt|cant|isnt ~ recogni*,
    asking ~ dead|died, pehchan|pehchaan|pahchan|pechan|pehchana ~ nahi, nahi ~ pehchan*|pehchaan*|pahchan*, behki,
    behke, behka, bahki, bahke, ulti|ulta seedhi|sidhi|seedha|sidha, ulti pulti, ulta pulta,
    ajeeb|ajib baat*|bol*|bate|kuch, ajeeb ajeeb, ajib ajib, ajeeb ~ baat*, badbad*, barbad*, bina matlab ki,
    anap shanap, kuch bhi bol*, hosh thikane nahi, samajh nahi ~ unko|unhe|unhen|din,
    samajh|pata nahi ~ ki|ke kahan|kaha hai, pata ~ nahi ~ kahan|kaha hai, baat ~ nahi samajh*, baat samajh nahi,
    theek|thik se jawab nahi,
    रास्ता ~ भूल*, गलत नाम, नाम ~ भूल*, अजीब ~ हरकत*, पहचान ~ नहीं, नहीं ~ पहचान*, बहकी, बहके, उल्टी|उल्टा सीधी|सीधा,
    अजीब बात*|बोल*, अजीब अजीब, बड़बड़ा*, बिना मतलब, बात ~ नहीं समझ*, बात समझ नहीं, अनाप शनाप, कुछ भी बोल*,
    पता ~ नहीं ~ कहाँ है, समझ नहीं ~ कहाँ है`,
  ODD_BEHAVIOUR: `
    behav* ~ odd*|strange*|weird*|different*|abnormal*|funny, acting ~ odd*|strange*|weird*|different*|funny,
    not ~ himself|herself|normal self, not|doesnt|cant ~ remember*, forgot*|forget* ~ everything|what, memory,
    gumsum, gum sum, chup chap, chupchap, ajeeb|ajib ~ behave|vyavhar|harkat*|kar, ajeeb se, yaad nahi, kuch yaad,
    bhool*, bhul*,
    गुमसुम, चुपचाप, अजीब ~ व्यवहार|हरकत*|कर, याद नहीं, भूल*`,
  VERY_SLEEPY: `
    cant ~ stay|keep awake, cant keep ~ eyes open, sleepy, drows*, letharg*, keeps|keep ~ sleeping|dozing|asleep,
    falling asleep, wants to sleep, sleeping ~ all|only|continuously|lot|too, hard to wake, dozing, keep waking,
    bahut|zyada|jyada|bar ~ neend, neend ~ bahut|zyada, neend me hai|hi, neend|nind aa rah,
    soye|so|sota|soti|soyi|soi ja, bas so rah, sust, susti, unneend*, unind*,
    बहुत|ज्यादा ~ नींद, नींद में है|ही, नींद आ रहा, सोए|सोये|सो|सोता|सोती|सोया|सोई जा, बस सो रहा, सुस्त, सुस्ती,
    उनींद*`,

  // ---- Fits ----------------------------------------------------------------------------------------
  FIT_NOW: `
    having|had|has|got|getting|gets|started ~ fits|seizure|seizures|convulsion|convulsions,
    having|had|got|getting|another|a fits|fit|seizure|seizures|convulsion|convulsions,
    fits|fit|seizure|seizures aa|aaya|aaye|aayi|ho|pad|pada|pade|lag|since|now|today|twice, # fits|seizures,
    convulsing, seizing, epileptic, having|had|got|getting|started ~ jhatke|daura,
    jhatke|jhatka aa|aaye|aaya|lag|lage|maar|ho|pad, daura|daure pad|pada|pade|padi|aa|aaya|aaye|lag,
    mirgi ka|ke daura|daure|attack,
    झटके|झटका आ|आए|आया|लग|लगे|मार|पड़, दौरा|दौरे पड़|पड़ा|पड़े|पड़ी|आ|आया|आए, मिर्गी का|के दौरा|दौरे`,
  SHAKING: `
    shak*, shook, jerk*, trembl*, twitch* ~ body|all, convuls*, jhatk*, kaanp*, kanp*, kaamp*, kamp*, tharthar*,
    kapkap*, kaampkaamp*,
    काँप*, काप*, कपकप*, झटक*, थरथरा*`,
  JERKING: `jerking, jerks, jerked, jerky`,
  EYES_ROLLED: `
    eye|eyes ~ roll*|turned_up|upwards|upturned|went_up|gone_up, roll* ~ eyes,
    aankh|ankh|aankhe|aankhen|aankhein|ankhe|ankhen|ankhein ~ palat*|chadh*|chad*|ulat*|upar,
    आँख|आँखें|आखे ~ पलट*|चढ़*|उलट*|ऊपर`,
  FOAM: `foam*, froth*, jhaag, jhag, jhaagg, jag nikal, झाग, फेन`,
  TEETH_CLENCHED: `
    teeth ~ clench*|lock*|clamp*|tight, clench* ~ teeth|jaw, jaw lock*|clench*,
    daant|dant ~ bhinch*|bheench*|bhich*|bhinc*|lag, bit ~ tongue,
    दाँत ~ भिंच*|भींच*|लग|भिच*`,
  BODY_STIFF: `stiff*, rigid, akad*, akar ga, aaakd*, akd*, ainth*, अकड़*, ऐंठ*`,

  // ---- Vomit, blood, stool --------------------------------------------------------------------------
  VOMIT: `
    vomit*, throwing up, threw up, thrown up, bringing|brought|brings up, puke*, puking, ulti, ultiya, ultiyan,
    ultee, ultiyaan, khoon ki kai,
    उल्टी, उल्टियाँ, उलटी`,
  BLOOD: `
    blood, bloody, bleed*, bled, clot, clots, khoon, khoona, haemorrhag*, hemorrhag*, raktsrav, bliding,
    खून, ब्लीडिंग, ब्लड, रक्तस्राव`,
  FROM_MOUTH: `from ~ mouth, muh|munh se, मुँह से`,
  COFFEE_VOMIT: `coffee ground*|powder|colour*|color*, like coffee, coffee jais*, kaala kaala, कॉफी जैस*, काला काला`,
  RED_DARK: `red, dark, black, laal, lal, kaala, kaali, kaale, kala, kali, kale, लाल, काला, काली, काले`,
  BLACK_STOOL: `
    black|tarry|dark ~ stool*|potty|motion*|poop|toilet|latrine|tar,
    stool*|potty|motion*|poop|latrine ~ black|tarry|dark,
    kaali|kaala|kali|kala|kaale ~ potty|latrine|tatti|mal|stool|motion,
    potty|latrine|tatti|mal|stool ~ kaali|kaala|kali|kala|kaale,
    काला|काली|काले ~ मल|पॉटी|लैट्रिन|दस्त|टट्टी, मल|पॉटी|लैट्रिन|टट्टी ~ काला|काली|काले`,
  WEAK_PALE: `
    weak*, pale, white as, turned white|yellow, cold sweat*, cant stand, kamzor*, kamjor*, safed, saphed,
    peela|peeli|pila pad*, khade ~ gir*|nahi,
    कमज़ोर*, कमजोर*, सफेद, पीला|पीली पड़*, खड़े ~ गिर*|नहीं`,

  // ---- Bleeding --------------------------------------------------------------------------------------
  WONT_STOP: `
    not|isnt|wont|doesnt|cant ~ stop*, keeps|keep ~ coming|flowing|bleeding|pouring, non stop, nonstop, continuous*,
    ruk* nahi, ruk* hi|bhi nahi, nahi ~ ruk*, rukne ka naam nahi, band ~ nahi, nahi ~ band, tham ~ nahi,
    bahe|behe|beh|bah|behta|bahta|behte|rista|ris ~ ja, phir bhi, even after, lagatar, lagataar,
    रुक* नहीं, रुक* ही|भी नहीं, नहीं ~ रुक*, रुकने का नाम नहीं, बंद ~ नहीं, नहीं ~ बंद, थम ~ नहीं,
    बहता|बहे|बह|रिसता|रिस ~ जा, फिर भी, लगातार`,
  STOPPED: `stopped, ruk ga, band ho ga, रुक गया, बंद हो गया`,
  POURING: `
    fawwar*, favvar*, fuhar*, hi khoon, pour*, gush*, spurt*, squirt*, spray* out, stream*, heav*, profuse*, lots,
    lot of, too much, so much, like ~ tap|water, soak*, drench*, pool of, puddle, full of, covered in|with,
    flowing ~ lot|fast, everywhere, bahut, zyada, dhaar, dhar, nal ki tarah, bheeg*, bhig*, bhar ga, lathpath,
    tar ba tar, farsh, poora ~ laal|lal,
    फव्वार*, ही खून, बहुत, ज्यादा, धार, नल की तरह, भीग*, भर गया, लथपथ, तर बतर, फर्श`,
  PADS_SOAKED: `
    pad|pads|cloth*|bed|sheet* ~ soak*|full|drench*|change*, soak* ~ pad|pads|clothes|bed, pad pe|par pad,
    pad ~ bheeg*|bhig*|bhar*|badal*, kapde ~ bheeg*|bhig*,
    पैड ~ भीग*|भर*|बदल*, कपड़े ~ भीग*`,
  DEEP_WOUND: `
    deep ~ cut|wound|gash, stab*, gun shot, gunshot, bullet, shot ~ gun, bone ~ visible|showing|out|sticking,
    cut off, chopped off, sever* ~ finger|hand|leg, gehra ~ ghaav|ghav|kat|cut|zakhm, gehri ~ chot, chaku maar*,
    chaaku maar*, goli lagi|lag|maar*, haddi ~ dikh*|bahar, kat ke alag,
    गहरा ~ घाव|कट|जख्म, गहरी चोट, चाकू मार*, गोली लगी|लग|मार*, हड्डी ~ दिख*|बाहर, कट के|कर अलग`,

  // ---- Bites, poison, overdose --------------------------------------------------------------------------
  SNAKE: `
    snake*, serpent, cobra, krait, viper, python, saanp, saamp, sanp, samp, saap, sap, naag, nagin, naagin, karait,
    sarp,
    साँप, सांप, साप, सर्प, नाग, नागिन, करैत, कोबरा`,
  BITE: `
    bit, bite, bites, bitten, biting, stung, sting, stings, kaat*, kaata, kata, kati, kaati, kate, dasa,
    das liya|li|ga, dass, dank, dansh,
    काट*, काटा, डस*, डंक, दंश`,
  FANG_MARKS: `
    two|# ~ marks|mark|dots|holes|punctures, do ~ nishan|nishaan|chhed|daant, fang*, daant ke nishan|nishaan,
    दो ~ निशान|छेद|दाँत`,
  STING_ANIMAL: `scorpion*, bichhu, bichu, bichchhu, बिच्छू, बिच्छु`,
  BITING_ANIMAL: `
    dog, dogs, monkey, cat bite|bit|scratch*, bat, rats, rat bite|bit, kutta, kutte, kutto, bandar, billi, chuha,
    chuhe,
    कुत्ता, कुत्ते, बंदर, बिल्ली, चूहा, चूहे`,
  POISON: `
    poison*, venom, phenyl*, phenol, phynile, finail, finyl, harpic, lizol, domex, acid, tezaab, tejab, tezab,
    bleach, caustic, kerosene, kerosine, petrol, diesel, thinner, turpentine, tarpin, fuel, pesticide*, insecticide*,
    herbicide*, weedicide*, fertili*er, urea, detergent, washing powder|liquid, surf excel, sanitizer, sanitiser,
    disinfectant, dettol, savlon, naphthal*, mothball*, camphor, sulfas, celphos, salphas, dhatura, datura,
    button battery|cell, battery, batteries, nail polish*, colin, vim, shampoo, perfume, aftershave, room freshener,
    kapde dhone, mosquito ~ liquid|refill|coil|repellent, repellent, all out, good knight,
    rat|mouse|ant|insect|cockroach|weed kill*|poison|cake,
    clean* ~ liquid|fluid|solution|acid|product|powder|chemical, liquid|fluid|solution|powder|chemical ~ clean*,
    toilet|floor|drain|bathroom|glass|sink cleaner|cleaners|cleaning,
    medicine|dawai|dawa ~ insects|crops|fields|plants, spray* ~ insects|crops|plants, mitti ka tel, keetnashak,
    kitnashak, keede|kide|keeda|kira|chuhe|chuha|machhar|macchar|cockroach ~ maar*|mar*|dawa|dawai,
    khet|kheti|fasal|khad|khaad ~ dawa|dawai|spray|wali, toilet|bathroom|latrine|farsh ~ saaf ~ wala|wali|liquid,
    zeher*, zahar*, zehar*, jehar*, jahar*,
    डिटर्जेंट, डेटॉल, थिनर, सर्फ, कॉलिन, नेफ्थलीन, कपड़े धोने, नेल पॉलिश*, शैम्पू, ज़हर*, फिनाइल, फिनायल, फेनाइल,
    हार्पिक, एसिड, तेज़ाब, ब्लीच, तारपीन, केरोसिन, पेट्रोल, डीजल, मिट्टी का तेल, कीटनाशक,
    कीड़े|कीड़ा|चूहे|चूहा|मच्छर ~ मार*|दवा|दवाई, फसल|खेत|खेती ~ दवा|दवाई|स्प्रे|वाली,
    टॉयलेट|बाथरूम|फर्श ~ साफ ~ वाला|वाली, सल्फास, धतूरा, सैनिटाइजर, बैटरी, यूरिया, खाद ~ खा`,
  SWALLOWED: `
    drank, drunk, drink, drinking, swallow*, ate, eaten, eat, eating, consum*, gulp*, sipp*, lick*, had some|a|the,
    took, taken, put ~ mouth, in ~ mouth, pi|pee|kha|nigal|gatak|chaat|chat li|liya|lee|ga|le|daala|dala|daali|dali,
    piya, khaya, khayi, khaa ga|li|liya, nigal*,
    पी|खा|निगल|गटक|चाट ली|लिया|लीं|लिए|गया|डाला|डाली, पिया, खाया, खाई, निगल*`,
  TABLETS: `
    tablet*, pill, pills, capsule*, medicine*, strip, goli, goliya, goliyan, goliyon, golian, dawai, dawa, dawaiyan,
    गोली, गोलियाँ, गोलियां, दवा, दवाई, दवाइयाँ`,
  TOO_MANY: `
    whole|entire|full|complete ~ strip|bottle|packet|box, all ~ tablets|pills|medicines|strip, too many, a lot of,
    lots of, many tablets|pills|medicines, handful, so many,
    poora|poori|pura|puri ~ patta|patti|strip|bottle|sheeshi|shishi|packet|dabba,
    saari|sari|sab|bahut ~ goli*|dawa*|tablet*, dher saari, mutthi bhar, ek saath|sath ~ goli*|tablet*,
    goli*|tablet* ~ ek saath|sath,
    
    6|7|8|9|10|12|15|20|25|30|40|50|ten|twelve|fifteen|twenty|das|pandrah|bees|दस|पंद्रह|बीस goli*|tablet*|pill*|capsule*|sleeping|neend|गोली*|गोलिया*,
    पूरा|पूरी ~ पत्ता|पत्ती|शीशी|बोतल|डिब्बा, सारी|सब|बहुत ~ गोली*|गोलिया*|दवा*, मुट्ठी भर, ढेर सारी,
    गोलिया* ~ एक साथ, एक साथ ~ गोलिया*`,

  // ---- Heat ------------------------------------------------------------------------------------------
  HEATSTROKE: `heat stroke, heatstroke, sun stroke, sunstroke, loo lag*, lu lag*, हीट स्ट्रोक, हीटस्ट्रोक, लू लग*`,
  HOT_PLACE: `
    in|under|hot|strong|the|afternoon sun, heat, dhoop, dhup, garmi, loo, lu, hot day, noon, dopahar*, no fan,
    without fan|ac, bhatti,
    दोपहर, धूप, गर्मी, लू, भट्ठी`,
  HOT_BODY: `
    skin|body ~ like ~ fire|tawa|oven|furnace, body|skin|head|forehead|tummy|chest ~ hot|burning|boiling,
    he|she|baby is|feels|feeling hot|burning, he|she|baby is|feels|feeling very|so|too|quite|really|burning hot,
    hot|burning body|skin, burning up, burning with,
    badan|sharir|shareer|sarir|body|jism|matha|maatha|sar|sir ~ garam|gharam|tap|tapta|tapna|jal|aag|bhatti|tawa|tave|hot,
    tap rah,
    शरीर|बदन|जिस्म|माथा|सिर ~ गरम|गर्म|तप|जल|आग|भट्टी|तवा|तवे, तप रहा`,
  NO_SWEAT: `
    no sweat*, not sweat*, without sweat*, stopped sweating, isnt sweating, hot and dry, dry and hot,
    paseena|pasina ~ nahi|band, sweat* nahi,
    पसीना ~ नहीं|बंद`,
  FEVERISH: `
    fever*, high temperature, temperature, temprature, temp, bukhar, bukhaar, bukar, bhukar, jvar, taap, tapman,
    thermometer, fahrenheit,
    बुखार, ज्वर, ताप, टेम्परेचर, तापमान`,
  COLD_BODY: `
    body|baby|skin|hands|feet|tummy|legs|hand|foot ~ cold|chilled|chilly|icy, he|she|baby is|feels|feeling|was cold,
    he|she is|feels ~ so|very|too cold, cold ~ touch, cold body|skin|hands|feet,
    badan|sharir|shareer|sarir|body|haath|hath|pair|per|jism|bachcha|bachchi|tummy|pet ~ thanda|thandi|thande|thand|thnda,
    thanda|thandi|thande pad*|sharir|badan|haath|hath|pair, thanda|thandi|thande ho ga,
    शरीर|बदन|हाथ|पैर|जिस्म|बच्चा|बच्ची|पेट ~ ठंडा|ठंडी|ठंडे|ठंड, ठंडा|ठंडी|ठंडे पड़*|हो`,

  // ---- Allergy ---------------------------------------------------------------------------------------
  SWOLLEN: `
    blew|blown up, balloon*, swell*, swollen, swelled, swole, puff*, bigger,
    so|very|became|become|getting|gone|got ~ big|thick|fat|large, huge, thick, sooj*, soojan, sujan, suj*,
    phool ga|rah|kar|jaa*, phoola, phooli, phoole, mota, moti, mote,
    सूज*, सूजन, सुजन, फूल*, मोटी, मोटा, मोटे`,
  CLOSING: `closing, closed, closes, tightening, narrow*, shut*, block* ~ breath*, choke*, ghut*, घुट*`,
  TIGHT: `tight*, band ho, band lag*, kas rah, bhinch*, tight ho, बंद हो`,
  TRIGGER: `
    new medicine*|tablet*|cream, nayi dawa*|goli, ant, ants, cheenti, chinti, ate,
    after ~ eating|having|taking|food|lunch|dinner|medicine*|tablet*|injection|vaccine|bite|sting, within ~ min*,
    peanut*, nuts, cashew*, almond*, prawn*, shrimp*, crab, fish, egg, eggs, seafood, shellfish, bee, bees, wasp*,
    hornet*, stung, sting, khane|khaane|khaya|khayi ~ baad, khate|khaate|lete hi, khake, khaake, khaa ke, kha ke,
    khaane se, khane se, injection|teeka|tika|sui ~ baad|lagwa*|laga|lagte, dawa*|goli|tablet lene ~ baad,
    moongfali|mungfali|moongphali, kaju, badam, machhli, machli, jhinga, jheenga, anda, ande, madhumakkhi,
    madhumakhi, madhu makkhi, tataiya, tatiya, barr, bhid, bhidd, keede|kide|keeda ne,
    नई दवा*|गोली, चींटी, खाने ~ बाद, खाते|लेते ही, खाने से, खाकर, खाके, इंजेक्शन|टीका|टीके|सुई ~ बाद|लग*,
    दवा|दवाई|गोली लेने ~ बाद, मूँगफली, काजू, बादाम, मछली, झींगा, अंडा, अंडे, मधुमक्खी, ततैया, बर्र, भिड़, कीड़े ने`,
  ALLERGY: `allerg*, एलर्जी`,
  HIVES: `
    hives, rash, rashes, urticaria, welts, red patches|spots, itch*, chakatte, chakte, chakatt*, pitti, daane,
    laal|lal nishan|daane, khujli,
    चकत्ते, पित्ती, दाने, खुजली`,
  VOICE_CHANGED: `
    voice ~ chang*|hoarse|different|gone|heavy, awaz|awaaz|aavaz ~ badal*|bhari|bhaari|baith*|band,
    आवाज ~ बदल*|भारी|बैठ*|बंद`,
  CANT_SWALLOW: `
    cant ~ swallow, not swallowing, saliva ~ cant, nigal ~ nahi, nahi ~ nigal*, thook ~ nahi,
    निगल ~ नहीं, नहीं ~ निगल*, थूक ~ नहीं`,
  MINOR_SWELLING_CAUSE: `
    tooth*, teeth, daant, dant, ulcer*, chhala, chhale, pimple*, pimpal, dana, daana, phunsi, mosquito*, machhar*,
    macchar*, machar*, machchhar*, hit, bumped, chot, dry, chapped, crack*,
    दाँत, छाला, छाले, फुंसी, दाना, मच्छर*, चोट`,

  // ---- Pregnancy --------------------------------------------------------------------------------------
  PREGNANT: `
    pregnan*, pregnen*, pregant, pragnant, pregnet, preg, expecting, trimester, baby bump, month|months along,
    due date, garbh*, garbhvati, garbhwati, pet se hai|hu|hoon|hun|ho|thi, umeed se, ummid se, pair bhari, maa banne,
    im|shes # weeks|week, i am # weeks|week, she|wife is # weeks|week,
    # month|months|mahina|mahine|maheena|mahinaa|week|weeks ~ pregnan*|garbh*,
    #|1st|2nd|3rd|4th|5th|6th|7th|8th|9th|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth month,
    in|my ~ fourth|fifth|sixth|seventh|eighth|ninth|4th|5th|6th|7th|8th|9th month,
    pehla|doosra|dusra|teesra|tisra|chautha|paanchva|paanchwa|panchva|panchwa|chhatha|chhata|chatha|saatva|saatwa|satva|satwa|saatvan|aathva|aathwa|athva|athwa|aathvan|nauva|nauwa|navan|nauvan mahina|maheena|month,
    # mahina|maheena|month chal|shuru|laga, th mahina|month, garbhavastha,
    गर्भ*, प्रेग्न*, प्रेगन*, पेट से है|हूँ|हू|हो|थी, उम्मीद से, पैर भारी, माँ बनने,
    पहला|दूसरा|तीसरा|चौथा|पाँचवाँ|पांचवा|छठा|छठवां|सातवाँ|सातवा|आठवाँ|आठवा|नौवाँ|नौवा|नवाँ|नवां महीना`,
  SPOTTING: `spotting, clots, thakke gir*|nikal*|aa|ja, थक्के, स्पॉटिंग`,
  VISION: `
    blur*, hazy, haziness, foggy, double vision, vision ~ gone|loss|lost|blur*|problem|trouble, loss of vision|sight,
    seeing|see|sees ~ spots|stars|flashes|lights|double|dots, spots ~ eyes|vision, flash* ~ light*|eyes,
    light* flash*, cant see, not ~ see|seeing ~ clear*|properly, dark* ~ eyes, dhundhl*, dhundl*, dhundhla*,
    dhundhala, taare ~ dikh*|nazar, aankho|aankhon|ankho|ankhon|aankh ~ andhera|taare|dhabbe|chamak,
    andhera ~ cha*|chha*|aa|aata, saaf ~ nahi dikh*, saaf dikh* ~ nahi,
    dikh|dikhta|dikhti|dikhai|dikhayi|dikhna ~ nahi|band|kam,
    kuch|theek_se|thik_se|saaf|bilkul nahi dikh|dikhta|dikhti|dikhai|dikhayi, nazar nahi aa,
    aage|saamne|samne ~ dhabbe|taare,
    धुंधल*, धुँधल*, धुंध, तारे ~ दिख*|नजर, आँखों ~ अंधेरा|अँधेरा|तारे|धब्बे|चमक, अंधेरा ~ छा*|आ, साफ ~ नहीं दिख*,
    दिख|दिखता|दिखती|दिखाई|दिखना ~ नहीं|बंद|कम, कुछ|ठीक_से|साफ|बिल्कुल नहीं दिख|दिखता|दिखती|दिखाई, नजर नहीं आ,
    आगे|सामने ~ धब्बे|तारे`,
  HEADACHE_BAD: `
    head ~ burst*|split*|explod*, sar|sir ~ phat*|phata*, headache ~ not going|stopping, headache ~ wont go|stop,
    सिर|सर ~ फट*`,
  SWOLLEN_LIMBS: `
    feet|legs|hands|ankles ~ swell*|swollen, swollen|swell* ~ feet|legs|hands|ankles,
    pair|per|haath|hath|pairo|pairon ~ sooj*|suj*|soojan,
    पैर|पैरों|हाथ ~ सूज*`,
  BABY_STILL: `
    baby ~ not|isnt|stopped|less ~ mov*|kick*, no ~ movement*|kicks, bachcha ~ hil|ghoom|harkat ~ nahi, water broke,
    waters broke,
    बच्चा ~ हिल|घूम|हरकत ~ नहीं`,

  // ---- Babies and small children ---------------------------------------------------------------------------
  BABY: `
    baby, babies, babe, infant*, newborn*, new born, toddler*, bachcha, bachchi, baccha, bacchi, bacha, bachi,
    bachche, bacche, bache, munna, munne, munni, shishu, navjaat, navjat, nauzaat, nanha, nanhi, nanhe, child,
    बच्चा, बच्ची, बच्चे, शिशु, नवजात, मुन्ना, मुन्ने, मुन्नी`,
  NEWBORN: `newborn*, new born*, just born, navjaat, navjat, nauzaat, abhi paida, नवजात, अभी पैदा`,
  CANT_DRINK: `
    cant ~ drink*|suck*|feed*|latch*|swallow*|breastfeed*, too weak to ~ drink|suck|feed,
    water|milk ~ comes|coming ~ out, spits ~ out everything, no strength ~ suck*, pee|pi|piya ~ nahi pa|paa|ja|sak*,
    pee|pi hi nahi, nahi pee|pi|piya pa|paa|ja|sak*, nigal ~ nahi, nahi nigal*, bahar gir*,
    choos|chus|chusne|choosne ~ nahi,
    पी ~ नहीं पा|जा|सक*, नहीं पी पा|जा|सक*, पी ही नहीं, निगल ~ नहीं, नहीं निगल*, चूस|चूसने ~ नहीं`,
  REFUSES_FEED: `
    not ~ fed, stanpan nahi, doodh|dudh ~ nahi ~ khinch*|kheench*|choos*, na ~ doodh|dudh|paani pi|pee,
    not|isnt|wont|doesnt|didnt|hasnt|never ~ feed*|fed|suck*|latch*|breastfe*|nurs*|drink*|drank|taking ~ milk|feed*|bottle,
    not|isnt|wont|doesnt|hasnt|didnt ~ drink*|drank|feed*|suck*|latch*|breastfeed*|breastfed|nursing,
    not|isnt|wont|doesnt|hasnt|didnt ~ take|taking|taken|had ~ milk|feed*|bottle|breast,
    refus* ~ feed*|milk|breast*|drink*|suck*|bottle|water, stopped ~ feed*|breastfeed*|drink*|suck*|taking|nursing,
    turns away ~ milk|feed|breast|bottle, no ~ feed|milk since,
    doodh|dudh|stan|bottle|feed|paani|pani ~ nahi ~ pi|pee|piya|le|pakad*|leta|leti|peeta|peeti|pita|piti|chhu*,
    doodh|dudh|stan ~ hi nahi, doodh|dudh|paani|pani|stan nahi ~ rah, doodh|dudh ~ chhod*|band, doodh peena band,
    kuch ~ nahi piya|pi|pee, nahi pi|pee|le rah ~ doodh|dudh|pani|paani,
    स्तनपान नहीं, दूध ~ नहीं ~ खींच*|चूस*, न ~ दूध|पानी पी,
    दूध|स्तन|बोतल|पानी ~ नहीं ~ पी|पिया|ले|पकड़*|लेता|लेती|पीता|पीती, दूध ~ छोड़*|बंद, कुछ ~ नहीं पिया|पी`,
  DRINK_WATER: `water, paani, pani, anything, kuch, all, पानी, कुछ`,
  VOMITS_ALL: `
    vomit*|throw*|threw ~ everything|all|whatever, everything ~ vomit*|out, cant keep ~ down, nothing stays,
    sab|sabkuch|sara|saara ~ ulti|nikal*, jo bhi ~ ulti|nikal*, har cheez ~ ulti, kuch ~ pet me nahi|tik*,
    सब|सारा ~ उल्टी|निकाल*, जो भी ~ उल्टी|निकाल*`,
  LIMP: `
    limp, floppy, flopp*, like a rag, no energy at, too weak to ~ cry|move|sit|stand, just lying, dheela, dheeli,
    dheele, dhila, dhili, nidhaal, nidhal, bejaan, bejan, ekdum|ekdam|bilkul|bahut ~ sust, uth ~ nahi pa,
    ro ~ nahi pa,
    ढीला, ढीली, ढीले, निढाल, बेजान, एकदम|बिल्कुल|बहुत ~ सुस्त, उठ ~ नहीं पा, रो ~ नहीं पा`,
  DIARRHOEA: `
    the runs, gastro*, stomach|tummy bug, pet kharab, diarr*, diarh*, diahr*, dysenter*, cholera,
    loose|watery ~ motion*|stool*|potty|poop|poo|latrine, loose motion*, watery stool*, motions, dast, dasht,
    patle|patla|patli ~ dast|latrine|potty|tatti|mal|motion, paani|pani jais* ~ potty|latrine|dast|motion,
    pet chal rah, potty ~ paani|pani jais*, julaab, julab, ulti dast, haija,
    पेट खराब, दस्त, डायरिया, लूज़ मोशन, पतला|पतली|पतले ~ मल|पॉटी|लैट्रिन|टट्टी,
    पानी जैसे|जैसी|जैसा ~ पॉटी|मल|लैट्रिन, पेट चल रहा, जुलाब, हैजा`,
  SUNKEN_EYES: `
    eye|eyes ~ sunk*|sinking|hollow|inside|deep, eyes ~ gone|went ~ in, sunken ~ eyes, sunk* eyes,
    aankh|ankh|aankhe|aankhen|aankhein|ankhe|ankhen|ankhein ~ dhas*|dhans*|andar|gaddh*|gadhe,
    आँख|आँखें|आखे ~ धँस*|धस*|अंदर|अन्दर|गड्ढ*`,
  NO_URINE: `
    no pee|urine|urination|wee|susu, not ~ pee|peed|peeing|urinat*,
    not ~ pass|passed|passing|made|had urine|water|any_urine, not ~ urine|urinate since,
    no|not ~ wet nappy|nappies|diaper*, nappy|nappies|diaper*|langot ~ dry|sukha|sookha|sukhi,
    dry nappy|nappies|diaper*, very little urine, stopped ~ urinat*|peeing,
    peshab|peshaab|pesab|susu|soosoo|urine nahi, peshab|peshaab|pesab|susu|soosoo|urine hi|bhi|tak|bilkul|abhi nahi,
    peshab|peshaab|susu|urine band, nahi ~ peshab|susu kiya|ki, bina peshab,
    पेशाब|सूसू|सुसु|यूरिन नहीं, पेशाब|सूसू|सुसु|यूरिन ही|भी|तक|बिल्कुल|अभी नहीं, पेशाब बंद, डायपर|नैपी ~ सूखा|सूखी`,
  NO_TEARS: `no tears, without tears, aansu|ansu ~ nahi, आँसू ~ नहीं`,
  DRY_MOUTH: `
    dry mouth, mouth|tongue|lips ~ dry, muh|munh|jeebh|honth ~ sukh*|sookh*, chamdi ~ dheeli|wapas,
    मुँह|जीभ|होंठ ~ सूख*`,

  // ---- Burns ------------------------------------------------------------------------------------------
  BURN: `
    burnt, burned, scald*, burn|burns on|from|mark|injur*, got ~ burn, bad|big|serious|small|deep|minor burn,
    jal ga|gaya|gayi|gaye|jaana|chuk*, jala hua|liya|li|diya, jali hui, jhulas*, jhuls*,
    जल गया|चुक*, जला हुआ|लिया|दिया, जली हुई, झुलस*`,
  HOT_LIQUID: `
    hot|boiling|boiled|steaming ~ water|oil|milk|tea|dal|daal|soup|coffee|curry|food|chai|liquid|rice|ghee, steam,
    garam|gharam|khaulta|khaulti|khaulte|khaula|ubalta|ubalti|ubalte|ubla|ubli ~ paani|pani|tel|doodh|dudh|chai|dal|daal|sabzi|sabji|coffee|ghee|khana|chawal,
    bhaap, bhap, tea|chai|coffee cup, cup ~ tea|coffee|chai,
    गरम|खौलता|खौलती|खौलते|उबलता|उबलती|उबलते ~ पानी|तेल|दूध|चाय|दाल|सब्जी|घी|कॉफी, भाप`,
  CORROSIVE: `
    acid, tezaab, tejab, tezab, bleach, caustic, harpic, chemical, chuna,
    एसिड, तेज़ाब, ब्लीच, हार्पिक, केमिकल, चूना`,
  SPILLED: `
    fell, fallen, spill*, pour*, splash*, splatter*, pulled, tipped, dropp*, came on,
    over ~ himself|herself|her|him|me|my|his, gir*, chhalak*, chhit*, palat*, ulat*, daal|dal li|diya, uper, upar,
    गिर*, छलक*, छींट*, पलट*, उलट*, ऊपर`,
  FIRE: `
    fire, flame*, blast*, explo*, burst, cracker*, firework*, petrol, gas, cylinder, stove, short circuit, electric*,
    current, chemical, aag, pataka, patakha, patakhe, pataakhe, bhadak*, bijli, tezaab, acid,
    आग, पटाखा, पटाखे, लपट*, भड़क*, सिलेंडर, गैस, बिजली, करंट, एसिड, तेजाब`,
  ON_FIRE: `
    caught fire, on fire, catch fire, burnt|burned in ~ fire, aag ~ lag*|pakad*, aag me ~ jal*|jhulas*,
    आग ~ लग*|पकड़*, आग में ~ जल*|झुलस*`,
  DEEP_BURN: `
    skin ~ peel*|off|black|white|gone|hanging, peel* skin, charred, third degree,
    chamdi|khaal|twacha|chamri ~ utar*|utr*|nikal*|kaali|kali|safed|jal|gal*,
    चमड़ी|खाल|त्वचा ~ उतर*|निकल*|काली|सफेद|जल|गल*`,
  BLISTERS: `blister*, chhale|chhala pad*|ho|nikal*|aa, phaphol*, fafol*, छाले, फफोल*`,
  HOT_DRINK: `tea, coffee, soup, chai, kaafi, doodh, चाय, कॉफी, सूप, दूध`,
  MOUTH_FROM_FOOD: `
    tongue, jeebh, mouth, zubaan, khane|khaane|khate|peene|pite|peete|pine se|hi|waqt|samay, drinking, sipping,
    eating,
    जीभ, जुबान`,

  // ---- Head injury --------------------------------------------------------------------------------------
  HEAD_HIT: `
    head injury, head trauma, hit|hits|bang*|bump*|knock*|hurt|injur*|struck|crack*|landed|fell|fall|cut ~ head,
    head ~ hit|hits|bang*|bump*|knock*|injur*|struck|crack*, concuss*, brick|stone|something ~ on ~ head,
    sar|sir ~ chot|lagi|laga|lag_ga|takra*|phat_ga|phoot*|phut*|gir*, chot ~ sar|sir, lagi|laga|lag_ga sar|sir,
    sar|sir ke bal,
    सिर|सर ~ चोट|लगी|लगा|लग_गया|टकरा*|फट_गया|फूट*|गिर*, चोट ~ सिर|सर, लगी|लगा|लग_गया सिर|सर, सिर|सर के बल`,
  ACCIDENT: `
    accident*, crash*, hit by ~ car|bike|bus|truck|vehicle, no helmet, without helmet,
    fell ~ bike|roof|terrace|stairs|height|balcony|tree|ladder, chhat se, seedhi|sidhi|seedhiyon se ~ gir*,
    ped se gir*, gaadi se ~ takra*|gir*, takkar,
    एक्सीडेंट, दुर्घटना, छत से, सीढ़ी|सीढ़ियों से ~ गिर*, टक्कर, पेड़ से गिर*`,
  CLEAR_FLUID: `
    clear ~ fluid|liquid|water, fluid|water ~ ear|ears|nose, watery ~ ear, kaan se ~ paani|pani,
    कान से ~ पानी`,

  // ---- Self-harm ---------------------------------------------------------------------------------------
  SELF_HARM: `
    nas|kalai ~ kaatne|kaatna|kaatli, ab|jab main nahi rahung*|rahoong*, no point|reason|use ~ living,
    not see|find ~ point|reason ~ living, nothing to live for, killing|kill himself|herself|myself, to end it,
    goodbye|suicide|death note|letter, rope ~ locked|door, duniya chhod*, blade ~ haath|hath|kalai,
    kaat ~ jaan boojh*|bujh*, jaan boojh*|bujh* ~ kaat|goli*, zinda|jinda nahi rah*|reh*,
    marne ki ~ koshish|baat|soch*, kood*|kud* ~ chhat|building, chhat ~ kood*|kud*,
    cut*|slit*|slash*|slic* ~ wrist*|vein*|veins, cutting himself|herself|myself|themselves,
    harm* himself|herself|myself|themselves|themself, hurting himself|herself|myself,
    want*|try*|tried|going|plan* ~ hurt|harm|hang|kill|cut himself|herself|myself,
    hang|hanged|hung|hanging himself|herself|myself, noose,
    want*|try*|tried|trying|going|threaten*|will ~ jump ~ roof|building|bridge|train|terrace|window|balcony,
    cut*|hurt*|harm*|burn* ~ on_purpose|deliberately|purposely, talk*|think* ~ dying|death|suicide,
    better off without, says ~ will jump, wants to jump,
    standing|lying|went|going|towards|sitting ~ track|tracks|ledge, goodbye|bye ~ everyone|forever|everybody,
    final|last goodbye, rope ~ room|fan|neck, finish|ending|end|taking ~ life, take ~ life,
    better off dead|without me, no reason to live, wish ~ dead, wish ~ never born, rather be dead,
    tired of living|life, dont|doesnt|didnt|not want ~ alive|live|living, dont|doesnt want ~ be here,
    cant go on ~ living|anymore, nas|nase|naas|naso|kalai|wrist ~ kaat|kat li|liya|lee|le|raha|di|rah, phansi, fansi,
    faansi, phaansi, fanda, phanda, phande, fande, pankhe|pankha se|pe|par ~ latak*, latakne ki,
    khud|apne|aap ko ~ khatam|khatm|maar|mar|nuksan|nuksaan|ghayal|chot|jala|kaat|kat, khudkush*,
    main ~ mar jaung*|jaaung*|jaunga|jaungi, mar jaunga|jaungi|jaaunga|jaaungi|jaungaa|jau|jaau|jaati|jaana chah*,
    marna hai|chah*, marne ja, jaan de|dena|dene|dedu*|dunga|dungi, apni jaan ~ de*|le*, jaan lene,
    sab khatam|khatm kar, sab kuch khatam|khatm kar, jeena|jina|jeene ~ nahi, nahi jeena|jina, nahi jee|ji sak*,
    zindagi ~ khatam|khatm|tang|thak*|nahi, alvida, kood ~ jau*|jaunga|jaungi|jaan, train ke aage|neeche|niche,
    नस|कलाई ~ काटने|काटना, अब|जब मैं नहीं रहूँगा|रहूँगी, जिंदा नहीं रह*, दुनिया छोड़*, मरने की ~ कोशिश|बात|सोच*,
    कूद* ~ छत, छत ~ कूद*, जानबूझ* ~ काट*, काट* ~ जानबूझ*, ब्लेड ~ हाथ|कलाई, नस|नसें|कलाई ~ काट ली|लिया|ले|रहा|दी,
    फाँसी, फांसी, फंदा, फंदे, पंखे से ~ लटक*, लटकने की, खुद|अपने|आप को ~ खत्म|मार|नुकसान|घायल|चोट|जला|काट,
    मर जाऊँगा|जाऊँगी|जाऊंगा|जाऊंगी|जाऊँ|जाना, मरना है|चाह*, मरने जा, जान दे|देने|देना|दूँगा|दूँगी,
    अपनी जान ~ दे*|ले*, सब खत्म कर, सब कुछ खत्म कर, जीना|जीने ~ नहीं, नहीं जीना, नहीं जी सक*, जिंदगी ~ खत्म|तंग|नहीं,
    अलविदा, ट्रेन के आगे|नीचे`,

  // ---- Words that ask for a closer look -----------------------------------------------------------------
  DEATH_TALK: `
    die, dying, death, living, hopeless, marne, jeene, jeena, zindagi, maut,
    मरने, जीने, जीना, ज़िंदगी, मौत`,
  HOUSEHOLD_THING: `
    powder, liquid, chemical, cleaner, remover, polish, spray, paint, oil, coin, magnet, button, screw, pin, sikka,
    tel,
    पाउडर, लिक्विड, केमिकल, स्प्रे, सिक्का, तेल`,
  ALARM: `
    emergency, ambulance, please help, help help, save him|her|me, bachao, bachalo, serious condition, critical,
    very serious, haalat ~ kharab|gambhir, halat ~ kharab|gambhir,
    बचाओ, इमरजेंसी, एम्बुलेंस, हालत ~ खराब|गंभीर`,
  CANT_FUNCTION: `
    cant ~ walk|stand|sit|move|eat|drink|speak|talk|hear|lift|see|breathe|swallow,
    chal|khada|khade|khadi|baith|uth|khaa|kha|pee|pi|bol|hil|dekh ~ nahi pa|paa|sak*,
    चल|खड़ा|खड़े|खड़ी|बैठ|उठ|खा|पी|बोल|हिल|देख ~ नहीं पा|सक*`,
  ILL: `
    fever*, bukhar, bukhaar, infection, sick, ill, sugar, diabet*, sepsis, pneumonia, dengue, malaria, typhoid,
    बुखार, इन्फेक्शन, शुगर, डेंगू, मलेरिया`,
  LOW_SUGAR: `sugar ~ low|down|dropp*, low sugar, hypogly*, sugar ~ kam|gir*, शुगर ~ कम|गिर*`,
  DROWNING: `drown*, doob*, dub ga, near drowning, strangl*, gala daba*, डूब*, गला दबा*`,
};

export type SignName = keyof typeof LISTS;
export type Said = Reading<SignName>;

let read: ((text: string) => Said) | undefined;

/** What a text says. The lists are prepared on the first call, so opening the app does not wait for them. */
export function readSigns(text: string): Said {
  read ??= createLexicon<SignName>(LISTS, IGNORE);
  return read(text);
}
