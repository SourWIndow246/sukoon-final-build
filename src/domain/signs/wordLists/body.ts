// Word lists: the body, how much, chest pain, breathing and stroke. words.ts says what a list is, lexicon.ts how one is written.

export const BODY_WORDS = {
  // ---- How much, how sudden -------------------------------------------------------------------------
  SEVERE: `
    severe*, pounding, throbbing, splitting, very, bad, badly, worst, terribl*, unbearabl*, extreme*, intense*,
    excruciat*, crushing, violent, awful, massive, great, serious*, so much|bad|badly, too much, a lot,
    really bad, bahut, tez, tej, tezz, zor, zoron, bhayank*, bhayankar, itna, itni, asah*, behad,
    kaafi|kafi zyada, zyada, had se, horribl*, like anything,
    बहुत, तेज, ज़ोर, जोरों, भयंकर, भयानक, इतना, इतनी, असह*, बेहद, ज्यादा, जादा`,
  UNBEARABLE: `
    unbearabl*, cant bear|tolerate|stand it, worst pain, excruciat*, bardasht|bardaasht|sahan|sehan|jhel ~ nahi,
    nahi ~ sahan|sehan|bardasht|jhel, asah*, dard se ~ tadap*|chilla*|ro rah, screaming ~ pain, crying ~ pain,
    बर्दाश्त|सहन ~ नहीं, सहा नहीं, असह*, दर्द से ~ तड़प*|चिल्ला*`,
  SUDDEN: `
    sudden*, all at once, out of nowhere, just now, right now, few minutes, # min|mins|minute|minutes,
    was fine|ok|okay|alright|normal ~ yesterday|morning|before|earlier|now, fine|ok till|until, achanak*,
    abhi abhi, ekdam se, ek dam, kal tak ~ theek|thik, theek|thik the|tha|thi,
    अचानक, अभी अभी, एकदम से, कल तक ~ ठीक, ठीक थे|था|थी, # मिनट`,
  /** New since today or last night. */
  RECENT: `
    since ~ morning|yesterday|night|evening|afternoon|today, this morning, today, last night, yesterday, new,
    newly, after ~ fever|infection, aaj, subah|kal|raat|shaam|do_din|parso se, kal raat, bukhar|fever ke baad,
    abhi, since ~ lunch|breakfast|dinner|hour|hours|noon,
    आज, सुबह|कल|रात|शाम से, कल रात, अभी, बुखार के बाद`,
  SMALL: `
    small, little, tiny, minor, slight*, mild*, light*, halka, halki, halke, thoda, thodi, thode, chhota, chhoti,
    chhote, zara, zaraa, mamuli, maamuli, a|little|tiny bit, bit of, lightly,
    हल्का, हल्की, हल्के, थोड़ा, थोड़ी, थोड़े, छोटा, छोटी, छोटे, ज़रा, मामूली`,
  LARGE: `
    whole, entire*, full, both, large, big, huge, half, most, all over, everywhere, completely, badly, severe*,
    bahut, poora, poori, pure, dono, saara, saari, sab, kaafi, bada, badi, upar se niche, buri tarah,
    पूरा, पूरी, पूरे, दोनों, सारा, सारी, सब, काफी, बहुत, बड़ा, बड़ी, बुरी तरह`,

  // ---- Parts of the body ----------------------------------------------------------------------------
  CHEST: `
    chest, breastbone, seena, seene, sina, sene, chhati, chhaati, chaati, chhathi, chati, chhaty, seeney, sinay,
    सीने, सीना, छाती`,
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
    corner ~ lips|lip,
    चेहरा, चेहरे, मुँह, मुह, गाल`,
  EYES: `
    eye, eyes, eyelid*, aankh, aankhe, aankhen, aankhein, ankh, ankhe, ankhen, ankhein, aankho, aankhon, aakh,
    aakhe, palak*, palke,
    आँख, आँखें, आँखों, आंखे, आखे, पलक*`,
  LIPS_TONGUE: `
    lip, lips, tongue*, hoth, honth, hont, hoonth, hotho, hontho, honthon, jeebh, jibh, jeeb, jib, zubaan, zaban,
    zabaan, juban, inside ~ mouth,
    होंठ, होठ, होंठों, होठों, ओंठ, जीभ, जुबान, ज़बान`,
  THROAT: `throat, windpipe, gala, gale, galaa, galla, halak, गला, गले, हलक`,
  NECK: `neck, gardan, gala, gale, गर्दन, गला, गले`,
  TRUNK: `
    chest, stomach, belly, tummy, abdomen, back, waist, hip, hips, thigh*, groin, genital*, private part*,
    buttock*, body, seena, seene, chhati, chaati, pet, peeth, pith, kamar, jaangh, jangh, janghe, janghon, badan,
    sharir, shareer, sarir, shoulder*, kandha, kandhe,
    सीना, सीने, छाती, पेट, पीठ, कमर, जाँघ, जांघों, बदन, शरीर, कूल्हे, कंधे`,
  LIMB: `
    arm, arms, hand, hands, leg, legs, limb, limbs, foot, haath, hath, haatho, hatho, haathon, hathon, pair,
    paer, pairo, pairon, per me|mein|ka|ki|ke|par, baazu, baju, bazu, baanh, baah, taang, tang, taange, tange,
    paon, paav, kalai,
    हाथ, हाथों, पैर, पैरों, बाजू, टाँग, टाँगें, टाँगों, पाँव, बाँह`,
  /** Where pain can travel to from the chest. */
  ARM_JAW: `
    arm, arms, jaw, shoulder*, left|right hand, baju, baazu, bazu, baanh, baah, haath, hath, jabda, jabde,
    kandha, kandhe,
    हाथ, बाजू, बाँह, जबड़ा, जबड़े, कंधा, कंधे`,
  EAR_NOSE: `ear, ears, nose, kaan, kan, naak, nak, कान, नाक`,
  BODY: `
    body, skin, badan, sharir, shareer, sarir, shareir, jism, chamdi, twacha, hands and feet, haath pair,
    hath pair, tummy, feet and hands,
    शरीर, बदन, जिस्म, हाथ पैर, त्वचा`,

  // ---- Chest pain -----------------------------------------------------------------------------------
  PAIN: `
    pain*, ache*, aching, hurt*, dard, dukh*, tight*, heav*, press*, squeez*, discomfort, bhari, bhaari,
    bharipan, bhaaripan, jakad*, jakd*, jakdan, dabav, dabaav, daba*, kasav, khinchav, congested, kasa, kas rah,
    kasavat, bhinch*, bheench*, bhich*, dab rah, daab, dabaw, tait, tite,
    दर्द, दुख*, भारी*, जकड़*, दबाव, दबा*, कसाव, खिंचाव, कसा, कस रहा, भिंच*, भींच*, दब रहा, टाइट`,
  HEARTBURN: `burning, jalan, acidity, जलन, एसिडिटी`,
  CRUSHING: `
    crush*, squeez*, pressing, like ~ stone|rock|weight|brick|bojh,
    someone|something|elephant ~ sitting|standing|pressing, sitting on, vice, clutching ~ chest, patthar, pathar,
    bojh, bojha, vajan, wajan, kisi|koi ~ daba*|baith*, kisi|koi ne ~ daba*, heavy weight, holding ~ chest,
    band ~ around, vise, like ~ tight band, tight band, nichod*, bhinch*, bheench*, bhich*, kas rah,
    somebody|someone|something|cylinder|rock|stone|brick|elephant|weight ~ kept|put|placed|sat|sits|lying|sitting|on ~ my|his|her|the,
    koi|kisi|kuch ~ rakh*|baith*|chadh*, belt|strap ~ tied|tight|around,
    पत्थर, बोझ, वजन, कस के, किसी|कोई ~ दबा*|बैठ*, निचोड़*, भिंच*, भींच*, कस रहा, कोई|किसी|कुछ ~ रख*|बैठ*|चढ़*`,
  SPREADS: `
    spread*, radiat*, jaw, shoulder*, left|right arm|hand, down ~ arm, to ~ arm|arms|back, to|into ~ neck,
    gardan ~ tak|ja, jabda, jabde, jabdo, kandha, kandhe, kandho,
    baaye|baye|baayi|baen|bayen|ulte|ulta haath|hath|baanh|baah|baju, haath|hath ~ tak|ja, peeth tak, phail*,
    fail rah, to|in|into ~ hand|elbow|shoulder*|jaw|neck|back|arm|arms,
    baaju|baju|baazu|baanh|haath|hath|jabde|peeth|gale me ~ bhi|ja|jaa|utar*, baaju|baju|baazu|baanh|gale tak,
    kohni,
    गर्दन ~ तक|जा, जबड़ा, जबड़े, कंधा, कंधे, कंधों, बाएँ|बायें|बाये|बाई|बायीं हाथ|बाजू|बाँह, हाथ ~ तक|जा, पीठ तक,
    फैल*, बाजू|बाँह|हाथ|पीठ|गले|जबड़े में ~ भी|जा|उतर*, बाजू|बाँह|गले तक, कोहनी`,
  SWEAT: `
    sweat*, clammy, paseena, pasina, paseene, pasine, paseeno, psina, pseena, pasena, shirt ~ wet,
    kapde ~ bheeg*, shirt|vest|clothes|bedsheet ~ drenched|soaked ~ sweat, vest|shirt|clothes is|are drenched,
    पसीना, पसीने, पसीनों`,

  // ---- Breathing ------------------------------------------------------------------------------------
  BREATH: `breath*, saans, saanse, sans, saas, saanson, sanse, dam, dum, साँस, साँसें, सांसे, दम`,
  BREATHLESS: `
    breathless*, out of breath, short* of breath, pant*, cant catch ~ breath,
    saans|sans|saas|dam|dum ~ phool*|phul*|chadh*|chad*|charh*|ukhad*, haanf*, hanf*, haaf rah, haamf*, winded,
    gasping, breath* like ~ ran|run|running|race|dog|fish, saans ~ ulti|bhaag*, saans foolna,
    साँस|दम ~ फूल*|चढ़*|उखड़*, हाँफ*, हाफ*, साँस ~ उल्टी`,
  BREATH_TROUBLE: `
    asthma*, dama, dame, ghutan, trouble|difficult*|hard|problem|struggl* ~ breath*,
    breath* ~ difficult*|trouble|problem|hard|heavy|heavily, wheez*, whistl* ~ sound|breath*, breath* ~ whistl*,
    saans|sans|saas ~ dikkat|takleef|taklif|pareshani|mushkil|atak*,
    mushkil|dikkat|takleef|taklif|pareshani se saans|sans|saas, suffocat*, stifl*,
    breath* ~ not|isnt|wont|doesnt|cant ~ ok|okay|normal|fine|good|proper*|right|well|coming|come|easily,
    not ~ breath* ~ properly|well|normally|easily|ok|okay, laboured breath*, labored breath*,
    saans|sans|saas ~ theek|thik|sahi|achhe|puri|poori|pura|poora se|tarah|tarike nahi,
    saans|sans|saas ~ theek|thik|sahi nahi, saans|sans|saas nahi ~ theek|thik|sahi, na saans|sans le|aa,
    saans ~ kam, saans ki dikkat|takleef|problem, saans|sans|saas ~ nahi pa, breath* ~ worse|worsening|bad|heavy,
    saans ~ zor|mehnat,
    दमा, घुटन, साँस ~ दिक्कत|तकलीफ|परेशानी|मुश्किल|अटक*, मुश्किल|दिक्कत|तकलीफ|परेशानी से साँस,
    साँस ~ ठीक|सही|अच्छे|पूरी से|तरह नहीं, साँस ~ ठीक|सही|पूरी नहीं, साँस नहीं ~ ठीक|सही, न साँस ले|आ, साँस ~ कम,
    साँस ~ नहीं पा, साँस ~ ज़ोर|मेहनत|भारी`,
  NO_AIR: `
    too breathless, saans|sans|saas|dam ukhad*, grunt* ~ breath*, nostril* ~ flar*, cant get ~ air|breath,
    not getting ~ air|breath, gasp*, fight* for breath, struggl* ~ breath*, hardly|barely breath*,
    dam|dum|saans ~ ghut*, saans|sans|saas atak*, saans|sans|saas ruk ruk, dam|dum nahi aa|mil,
    no longer breathing, using|uses ~ neck|stomach|shoulders|tummy ~ breath*,
    साँस|दम उखड़*, साँस ~ अटक रहा, साँस रुक रुक, दम|साँस ~ घुट*, साँस नहीं ले, दम नहीं आ`,
  /** Ways of saying there is not enough air, often without the word breath. */
  AIR_HUNGER: `
    not|cant|isnt ~ get|getting ~ enough|any|much air, not enough air, no air, need* air, hungry for air,
    air ~ not ~ enough|coming|reaching, for ~ breath, fish out of water, like a fish,
    hawa ~ nahi mil*|aa|pahunch*, hawa kam, dam|dum ~ nikal*|toot*|tut*|phus*, jaan nikal*,
    saans|hawa ke liye ~ tadap*|chhatpat*|tarap*|taras*, saans|sans ~ nahi samaa*,
    saans|sans ~ toot*|tut*|ukhad*, hawa ke liye, stop*|pause* ~ for air|breath, gulping air, catch* ~ breath,
    without ~ stop*|paus*|gasp*|tak* ~ air|breath|breaths,
    हवा ~ नहीं मिल*|आ|पहुँच*, हवा कम, दम ~ निकल*|टूट*, जान निकल*, साँस|हवा के लिए ~ तड़प*|छटपट*|तरस*, हवा के लिए,
    साँस ~ टूट*`,
  FAST_BREATH: `
    breath* ~ fast|quick*|rapid*, fast|rapid|quick breath*, saans|sans|saas|saansein ~ tez|tej, tez ~ saans|sans,
    साँस|साँसें ~ तेज, तेज ~ साँस`,
  RIBS: `rib, ribs, ribcage, pasli, pasliya, pasliyan, paslian, pasaliyan, पसली, पसलियाँ, पसलिया`,
  PULLED_IN: `
    going in|inside, go in|inside, goes in|inside, pull* in|inside, suck* in|inside, sinking, sink* in, drawn in,
    in with every, dhas*, dhans*, andar, khich*, rib|ribs|pasli|pasliya|pasliyan ~ showing|visible|seen|dikh*,
    धँस*, धस*, अंदर, अन्दर, खिंच*, पसली|पसलियाँ ~ दिख*`,
  CANT_TALK: `
    one word|words at, only ~ say|speak ~ word|words, cant ~ talk|speak|finish|complete|say,
    not ~ speaking|talking|talk|speak, takes a breath after, after every # words|word, # words at a time,
    bol|baat ~ nahi pa|paa|kar, bol nahi, baat nahi, nahi bol, do shabd,
    cant ~ talk|speak|make|complete|finish|say ~ full|whole|complete|proper sentence*|line*,
    not ~ able ~ speak|talk|make|complete|finish ~ sentence*|line*,
    not ~ speak*|talk*|complet*|finish* ~ sentence*|line*, broken words|sentences|speech, in bits,
    between words|every_word|each_word, after|between ~ two|three|few|every|each|# ~ words|word,
    two|three|few|couple words, one|two word|words ~ time, pauses|stops|stopping ~ breath*,
    barely ~ talk*|speak*, half sentence*, talk* ~ in ~ gasps|pieces|parts|bits, ek ek|do shabd|lafz|word,
    do do shabd|lafz|word, ruk ruk ~ bol*, atak atak ~ bol*, tukdo|tukde|tukdon me ~ bol*,
    poori|puri|pura|poora ~ baat|vakya|sentence|line ~ nahi, baat ~ nahi ho, bolte bolte ~ ruk*|saans,
    shabd ~ nahi nikal*, muh se ~ awaz ~ nahi, cant ~ complete|finish|say|make ~ line*|sentence*,
    only|just ~ nod*|gestur*|signs|point*, not ~ reply|answer|talk|speak ~ in words, bola|bol ~ nahi ja,
    ishaare|ishare se ~ baat|bata*|bol*, bolna ~ mushkil, cant ~ complete|finish ~ #|a|the|full ~ line|sentence,
    बोल|बात ~ नहीं पा|कर, बोल नहीं, बात नहीं, दो शब्द, एक एक शब्द, दो दो शब्द, रुक रुक ~ बोल*, अटक अटक ~ बोल*,
    टुकड़ों में ~ बोल*, पूरी|पूरा ~ बात|वाक्य ~ नहीं, बात ~ नहीं हो, शब्द ~ नहीं निकल*, बोला|बोल ~ नहीं जा,
    इशारे|इशारों से ~ बात|बता*, बोलना ~ मुश्किल`,
  CANT_LIE: `
    cant ~ lie|lay|lying, cant ~ sleep flat, let ~ nahi pa|paa|sak*, baithe baithe, at rest, while resting,
    sitting still, lie|lying|lay ~ down|flat ~ not|cant, has|have|had to sit ~ up|whole|all|to,
    sit* up ~ whole|all|to_breathe|night, sit* ~ window, only ~ sitting, sit* ~ upright, prop* up,
    letne|lette|let ~ nahi|dikkat|takleef|ghut*|badh*, lette hi, baith* baith*, baithe hi,
    baith kar ~ saans|raat, sidha|seedha nahi ~ let*,
    लेट ~ नहीं पा|सक*, बैठे बैठे, लेट* ~ नहीं|दिक्कत|तकलीफ|घुट*|बढ़*, लेटते ही, बैठ कर ~ साँस|रात`,
  BLUE: `
    blue, bluish, blueish, purple, purplish, grey, gray, neela, neele, neeli, nila, nile, nili, jamuni, baingani,
    neelapan, neela pad*,
    नीला, नीले, नीली, जामुनी, बैंगनी, नीलापन`,
  /** The person, not a hand or a bruise, has gone blue. */
  GONE_BLUE: `
    he|she|baby|skin|colour|color|child|son|daughter ~ is|has|was|have turning|turned|gone|going|went|become|becoming ~ blue|bluish|purple,
    he|she|skin|colour|color turned|went ~ blue|bluish, he|she is ~ blue|bluish, whole|entire body ~ blue|bluish,
    rang|rangat ~ neela|neeli|nila|nili ~ pad*|ho|sa, sharir|shareer|badan|jism ~ neela|nila|neele,
    रंग|रंगत ~ नीला|नीली, शरीर|बदन|जिस्म ~ नीला|नीले`,
  INHALER_FAILS: `
    inhaler|pump|nebuli* ~ not|isnt|doesnt|nahi ~ help*|work*|kaam|asar, inhaler|pump se ~ nahi, asthma attack,
    dame ka daura|attack,
    इनहेलर|पंप ~ नहीं, दमे का दौरा`,

  // ---- Stroke ---------------------------------------------------------------------------------------
  CROOKED: `
    droop*, dropp* ~ side, sagg*, lopsided, crooked, twisted, uneven, hang* down|on one,
    gone|went|going|pulled|moved|shifted|turned|bent|fallen|falling ~ one side,
    one side ~ hanging|droop*|fallen|numb|down, tedha, tedhi, tedhe, terha, terhi, tircha, tirchi, latak*,
    ek taraf|side ho|khich*|khinch*|jhuk*|mud*|gir*, ek taraf|side|or ko|se ho|khich*|khinch*|jhuk*|gir*,
    drop* ~ one|left|right|side, smile ~ one|half|uneven|different,
    face ~ pulled|shifted|turned|gone|not_same|not_equal, muh|munh|chehra ~ ek taraf|side,
    ek taraf ~ jhuk*|latak*|khich*,
    half|one_side|left_side|right_side ~ face|mouth|smile ~ not|isnt|doesnt|frozen|numb|dead|still,
    face|mouth ~ not|isnt|doesnt ~ mov*|even|equal ~ one|left|right|side,
    aadha|aadhe|adha|ek_taraf_ka ~ muh|munh|chehra ~ nahi|sunn|latak*|band,
    corner ~ mouth|lips|lip ~ down|low|lower|fallen, eye ~ lips|mouth ~ come|coming|gone down,
    टेढ़ा, टेढ़ी, टेढ़े, तिरछा, लटक*, एक तरफ|ओर हो|गया|खिंच*|झुक*|मुड़*|गिर*, एक तरफ|ओर को|से हो|खिंच*|झुक*|गिर*,
    एक तरफ ~ झुक*|लटक*|खिंच*|टेढ़*, आधा|आधे|एक_तरफ_का ~ मुँह|चेहरा ~ नहीं|सुन्न|लटक*`,
  DROOLING: `
    falling|dripping|leaking|spilling|coming ~ side|corner ~ mouth, drool*, laar ~ gir*|tapak*|beh*|bah*,
    muh se ~ gir*,
    लार ~ गिर*|टपक*|बह*, मुँह से ~ गिर*`,
  SPEECH: `
    zubaan|jeebh|jubaan ~ bhari, slur*, talk*|speak* like ~ drunk*,
    speech|voice|words ~ not|isnt ~ clear|coming|right,
    speech ~ unclear|garbled|gone|strange|funny|thick|affected, unclear speech, mumbl*, cant ~ speak|talk,
    not ~ speaking ~ properly|clearly,
    zubaan|zaban|jeebh|awaz|awaaz|boli|bol ~ ladkh*|ladk*|larkh*|latpat*|atak*|lad_khad*|saaf_nahi|samajh_nahi,
    bolne me ~ dikkat|takleef|pareshani, bol nahi, bol ~ nahi pa|paa|sak*, saaf nahi bol, awaz|awaaz nahi nikal,
    tutla*, totla*, haklane, tongue ~ heavy|slipping|twist*|rolling|thick,
    words ~ mix*|jumbl*|slip*|stuck|unclear|broken|not_coming, slurr*, garbl*, lisp*, stammer*, stutter*,
    talking ~ unclear|unclearly, not ~ talk*|speak*|pronounc* ~ clear*|properly|words,
    cant ~ pronounce|understand ~ what ~ saying|says,
    zubaan|zaban|juban|jeebh|awaz|awaaz|boli|bol ~ latpat*|lathpath|ladkhad*|lapat*|phisal*|lag|moti|mudh*,
    ladkhad* ~ awaz|awaaz|zubaan|bol*, latpat* ~ awaz|awaaz|zubaan|bol*, haklaa*, haklaane,
    hakla|haklakar ~ bol*, shabd ~ saaf nahi, bol* ~ saaf|samajh ~ nahi,
    talk|talking|speech|words|voice|speaking ~ not ~ understand*|clear|making,
    cant|not ~ understand ~ talk|speech|words|speaking|saying|says,
    boli|bol|bolna|awaz|awaaz|baat ~ samajh ~ nahi aa, speech|talk*|voice|words|speak* ~ like ~ drunk*,
    sharabi ~ jaisa|jaise|tarah|jaisi, only sounds|noises, sounds ~ not words,
    जुबान|जीभ ~ भारी, जुबान|जीभ|आवाज|बोली|बोल ~ लड़ख*|अटक*|साफ_नहीं|समझ_नहीं, बोलने में ~ दिक्कत|तकलीफ|परेशानी,
    बोल नहीं, बोल ~ नहीं पा|सक*, साफ नहीं बोल, आवाज नहीं निकल, तुतला*, जबान|ज़बान ~ भारी|लड़ख*|अटक*|लटपट*|फिसल*,
    जुबान|जीभ|आवाज|बोली|बोल ~ लटपट*|फिसल*|लड़खड़ा*, लड़खड़ा* ~ आवाज|जुबान|बोल*, लटपटा*, तोतल*, हकला*,
    शब्द ~ साफ नहीं, बोल* ~ साफ ~ नहीं, बोली|बोल|बोलना|आवाज|बात ~ समझ ~ नहीं आ, शराबी ~ जैसा|जैसे|तरह`,
  LIMP_LIMB: `
    dropping ~ things|everything, cheeze|cheezein|cheezen|saman ~ gir*|chhoot*, numb*, paraly*, lifeless, dead,
    no strength|power|feeling, weak*, cant ~ lift|move|raise|hold|grip|feel|use, not ~ moving|working|lifting,
    doesnt move|work, stopped working|moving, lost ~ strength|power|feeling|use, sunn ho|pad*|hai|lag*|rah|sa,
    bejaan, bejan, kaam ~ nahi|band, uth|utha|uthaa ~ nahi, hil|hila ~ nahi, pakad ~ nahi,
    taakat|takat|jaan ~ nahi, kamzor*, kamjor*, dheela pad*, drag*, not ~ holding|gripping|lifting|raising,
    cant ~ hold|grip|lift ~ glass|cup|spoon|pen, hang* loose, slipp* from ~ hand, falling from ~ hand, ghaseet*,
    ghasit*, ghisat*, ghisad*, ghisal*, latak*, jhool*, taakat ~ khatam|chali, pakad kamzor, saath nahi de,
    murjha*,
    चीजें ~ गिर*|छूट*, सुन्न, बेजान, काम ~ नहीं|बंद, उठ|उठा ~ नहीं, हिल|हिला ~ नहीं, पकड़ ~ नहीं,
    ताकत|जान ~ नहीं, ढीला|ढीली पड़*, कमज़ोर*, कमजोर*, घसीट*, घिसट*, घिसल*, लटक*, झूल*, साथ नहीं दे,
    ताकत ~ खत्म|चली`,
  HALF_BODY: `
    arm|hand ~ leg|foot, leg ~ arm|hand, one|left|right|half side ~ body, one|left|right side, half ~ body,
    haath|hath ~ pair|per|paer, pair ~ haath|hath, aadha|aadhe|adha sharir|badan|body, ek taraf|side ka|ke|ki,
    हाथ ~ पैर, पैर ~ हाथ, आधा|आधे शरीर|बदन, एक तरफ का|के|की`,
  ONE_SIDED: `
    one, left, right, one side, ek, ek taraf, ek side, aadha, aadhe, baya, baaya, baye, baaye, baen, bayan, daya,
    daaya, daye, daaye, dayan, daahina, dahina, dahine,
    एक, आधा, आधे, बायाँ, बाया, बाएँ, बायें, बायीं, बाईं, दायाँ, दाया, दाएँ, दायें, दायीं, दाईं, दाहिना, दाहिने`,
};
