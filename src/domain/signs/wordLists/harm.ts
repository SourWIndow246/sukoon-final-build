// Word lists: bleeding, bites, poison, burns and injuries. words.ts says what a list is, lexicon.ts how one is written.

export const HARM_WORDS = {
  // ---- Vomit, blood, stool --------------------------------------------------------------------------
  VOMIT: `
    vomit*, throwing up, threw up, thrown up, bringing|brought|brings up, puke*, puking, ulti, ultiya, ultiyan,
    ultee, ultiyaan, khoon ki kai, vomitting, vomittings, throw* up, kai kar*|ki,
    उल्टी, उल्टियाँ, उलटी, उल्टियां`,
  BLOOD: `
    blood, bloody, bleed*, bled, clot, clots, khoon, khoona, haemorrhag*, hemorrhag*, raktsrav, bliding,
    cloth after cloth ~ red,
    खून, ब्लीडिंग, ब्लड, रक्तस्राव`,
  FROM_MOUTH: `from ~ mouth, muh|munh se, मुँह से`,
  COFFEE_VOMIT: `
    coffee ground*|powder|colour*|color*, like coffee, coffee jais*, kaala kaala, coffee, coca cola, cola colour,
    कॉफी जैस*, काला काला, कॉफी`,
  RED_DARK: `
    red, dark, black, laal, lal, kaala, kaali, kaale, kala, kali, kale, maroon, brown, brownish, reddish,
    blackish, kathai, katthai, bhura, bhoora, bhuri, tea leaves,
    लाल, काला, काली, काले, कत्थई, भूरा, भूरी`,
  BLACK_STOOL: `
    black|tarry|dark ~ stool*|potty|motion*|poop|toilet|latrine|tar,
    stool*|potty|motion*|poop|latrine ~ black|tarry|dark,
    kaali|kaala|kali|kala|kaale ~ potty|latrine|tatti|mal|stool|motion,
    potty|latrine|tatti|mal|stool ~ kaali|kaala|kali|kala|kaale,
    stool*|potty|motion*|poop|latrine|poo ~ tar|coal,
    काला|काली|काले ~ मल|पॉटी|लैट्रिन|दस्त|टट्टी, मल|पॉटी|लैट्रिन|टट्टी ~ काला|काली|काले`,
  WEAK_PALE: `
    weak*, pale, white as, turned white|yellow, cold sweat*, cant stand, kamzor*, kamjor*, safed, saphed,
    peela|peeli|pila pad*, khade ~ gir*|nahi,
    looking|face|turned|gone|became|become ~ pale|white|whitish|yellow|dull, giddy, giddiness, dizz*,
    head ~ reeling|spinning|rotating|round|turning, chakkar, unsteady, swaying, cant ~ get up, no strength,
    blackout*, almost|nearly fell|fainted|fell_down|collapsed,
    कमज़ोर*, कमजोर*, सफेद, पीला|पीली पड़*, खड़े ~ गिर*|नहीं, चक्कर, फीका|फीकी`,

  // ---- Bleeding -------------------------------------------------------------------------------------
  WONT_STOP: `
    not|isnt|wont|doesnt|cant ~ stop*, keeps|keep ~ coming|flowing|bleeding|pouring, non stop, nonstop,
    continuous*, ruk* nahi, ruk* hi|bhi nahi, nahi ~ ruk*, rukne ka naam nahi, band ~ nahi, nahi ~ band,
    tham ~ nahi, bahe|behe|beh|bah|behta|bahta|behte|rista|ris ~ ja, phir bhi, even after, lagatar, lagataar,
    still|keeps|keep ~ dripping|bleeding|flowing|pouring|running|leaking|oozing, refus* ~ stop,
    pressing|pressure|pressed|tied|bandage ~ not|didnt|isnt|doesnt ~ help*|work*|stop*|any_use, no use,
    aa|beh|nikal hi rah|ja, ruk hi nahi, rukta|rukti nahi, dabane|daba*|patti ~ phir bhi|nahi_ruk*,
    रुक* नहीं, रुक* ही|भी नहीं, नहीं ~ रुक*, रुकने का नाम नहीं, बंद ~ नहीं, नहीं ~ बंद, थम ~ नहीं,
    बहता|बहे|बह|रिसता|रिस ~ जा, फिर भी, लगातार, थम* नहीं, आ|बह|निकल ही रहा|जा, दबा* ~ फिर भी,
    अभी भी ~ बह|निकल|टपक*`,
  PRESSED: `
    press*, pressure, daba*, tied, tight cloth|bandage, patti ~ baandh*|bandh*|ki, kas ke,
    दबा*, पट्टी ~ बाँध*|बांध*`,
  LONG_TIME: `
    half ~ hour, #|an|one|many|several ~ hour|hours|hr|hrs,
    10|15|20|25|30|40|45|60|ten|fifteen|twenty|thirty minutes|minute|min|mins,
    aadhe|aadha|adhe|ek|# ghante|ghanta, 10|15|20|25|30|40|45|60 minat,
    आधे|आधा|एक|# घंटे|घंटा, 10|15|20|25|30|40|45|60 मिनट`,
  STILL: `
    still, not ~ help*|work*|stopp*, even ~ after|now|then, continu*, abhi bhi|tak, phir bhi, aa hi, aa rah,
    aaye ja, beh rah, nikal rah, soak*|wet|bheeg*|bhig* ~ again,
    अभी भी|तक, फिर भी, आ ही, आ रहा, बह रहा, निकल रहा`,
  STOPPED: `stopped, ruk ga, band ho ga, रुक गया, बंद हो गया`,
  POURING: `
    fawwar*, favvar*, fuhar*, hi khoon, pour*, gush*, spurt*, squirt*, spray* out, stream*, profuse*,
    like ~ tap|water, soak*, drench*, pool of, puddle, full of, covered in|with, flowing ~ lot|fast, everywhere,
    dhaar, dhar, nal ki tarah, bheeg*, bhig*, bhar ga, lathpath, tar ba tar, farsh, poora ~ laal|lal, jet, jets,
    dripping ~ floor|everywhere, running ~ down|like|out, flow* ~ like|down|out|non_stop,
    like ~ tap|water|river|fountain|pipe|rain|hose, pani|paani|nadi|jharne|jharna|nalka ki|ke tarah|jaisa|jaise,
    tapak* ~ farsh, bucket|mug|bowl ~ full,
    towel*|cloth*|bandage*|shirt|sheet|bedsheet|dupatta ~ wet|full|soak*|drench*|red,
    kapda|kapde|gamcha|dupatta|tauliya|chadar|shirt ~ bheeg*|bhig*|laal|bhar*|geel*, cloth after cloth, spraying,
    bucket*,
    फव्वार*, ही खून, धार, नल की तरह, भीग*, भर गया, लथपथ, तर बतर, फर्श, पानी|नदी|झरने की तरह,
    कपड़ा|कपड़े|तौलिया|दुपट्टा|चादर|गमछा ~ भीग*|लाल|भर*|गीला`,
  /** Too weak alone: "too much sugar in the blood". */
  MUCH: `
    heav*, lots, lot of, a lot, too much, so much, bahut, zyada, kaafi, itna,
    बहुत, ज्यादा, इतना, काफी`,
  /** A blood report, not bleeding. */
  BLOOD_COUNT: `
    report*, sugar, kam, less, count, level, haemoglobin, hemoglobin, hb,
    रिपोर्ट, शुगर, कम, जाँच`,
  PADS_SOAKED: `
    pad|pads|cloth*|bed|sheet* ~ soak*|full|drench*|change*, soak* ~ pad|pads|clothes|bed, pad pe|par pad,
    pad ~ bheeg*|bhig*|bhar*|badal*, kapde ~ bheeg*|bhig*,
    bed|sheet*|bedsheet|clothes|cloth|saree|salwar|nighty ~ wet|soak*|full|red|stain*,
    bistar|chadar|saree|salwar ~ bheeg*|bhig*|geel*|laal,
    पैड ~ भीग*|भर*|बदल*, कपड़े ~ भीग*, बिस्तर|चादर|साड़ी|सलवार ~ भीग*|गीला|लाल`,
  DEEP_WOUND: `
    deep ~ cut|wound|gash, stab*, gun shot, gunshot, bullet, shot ~ gun, bone ~ visible|showing|out|sticking,
    cut off, chopped off, sever* ~ finger|hand|leg, gehra ~ ghaav|ghav|kat|cut|zakhm, gehri ~ chot, chaku maar*,
    chaaku maar*, goli lagi|lag|maar*, haddi ~ dikh*|bahar, kat ke alag,
    गहरा ~ घाव|कट|जख्म, गहरी चोट, चाकू मार*, गोली लगी|लग|मार*, हड्डी ~ दिख*|बाहर, कट के|कर अलग`,
  KNIFE: `
    chaku|chaaku|chhuri|knife|glass|kaanch ~ lag|laga|lagi|ghus*|went_in|stuck|cut,
    चाकू|छुरी|काँच ~ लग|लगा|घुस*`,

  // ---- Bites, poison, overdose ----------------------------------------------------------------------
  SNAKE: `
    snake*, serpent, cobra, krait, viper, python, saanp, saamp, sanp, samp, saap, sap, naag, nagin, naagin,
    karait, sarp,
    साँप, सांप, साप, सर्प, नाग, नागिन, करैत, कोबरा`,
  /** An animal that was seen but not named. */
  SNAKE_LIKE: `
    long ~ thing|creature|animal|insect|crawl*|slither*|black|brown|thin|rope, slither*,
    crawl* ~ away|into|over|under|past|through|off, crawled, crawling ~ thing|animal|creature, rope like,
    like ~ rope, reptile, scaly, hood, fangs, without|no legs,
    lamba|lambi|lambe ~ cheez|keeda|jaanwar|janwar|kaala|kaali|kala|kali|patla|patli|jeev, rengt*, reng*,
    rassi jaisa|jaisi|ki_tarah, fan phail*, phunkaar*, phunkar*, bin pair, hissing, hissed,
    slid|slide|sliding ~ into|away|under|grass|bush*,
    लंबा|लंबी|लंबे ~ चीज|कीड़ा|जानवर|काला|काली|पतला|जीव, लम्बा|लम्बी|लम्बे ~ चीज|कीड़ा|जानवर|काला|काली|पतला|जीव,
    रेंग*, रस्सी जैसा|जैसी|की_तरह, फन, फुफकार*, फुंकार*`,
  BITE: `
    bit, bite, bites, bitten, biting, stung, sting, stings, kaat*, kaata, kata, kati, kaati, kate, dasa,
    das liya|li|ga, dank, dansh, das diya|dia, bit*n, kaat ga, kaat khaya, dasna,
    काट*, काटा, डस*, डंक, दंश, डंस*, काट गया`,
  FANG_MARKS: `
    two|# ~ marks|mark|dots|holes|punctures, do ~ nishan|nishaan|chhed|daant, fang*, daant ke nishan|nishaan,
    puncture*, two|2|pair ~ small|tiny|red|little|teeth|tooth ~ holes|hole|marks|dots|points|spots,
    two ~ point*|punctures|wounds|pricks|teeth, holes ~ skin|leg|foot|hand|ankle, tooth|teeth|bite marks|mark,
    do ~ chhote|laal|gehre ~ nishan|nishaan|chhed|bindu|daag|gaddhe, do ~ bindu|daag|gaddhe|suraakh|surakh,
    chhed, daant ~ nishan|nishaan,
    दो ~ निशान|छेद|दाँत, दो ~ छोटे|लाल|गहरे ~ निशान|छेद|बिंदु|दाग|गड्ढे, दो ~ बिंदु|दाग|गड्ढे|सुराख,
    दाँत ~ निशान, छेद`,
  STING_ANIMAL: `scorpion*, bichhu, bichu, bichchhu, बिच्छू, बिच्छु`,
  BITING_ANIMAL: `
    dog, dogs, monkey, cat bite|bit|scratch*, bat, rats, rat bite|bit, kutta, kutte, kutto, bandar, billi, chuha,
    chuhe,
    कुत्ता, कुत्ते, बंदर, बिल्ली, चूहा, चूहे`,
  /** Harmless biters. */
  INSECT: `
    mosquito*, machhar*, macchar*, machar*, machchhar*, bed bug*, bedbug*, khatmal, flea*,
    मच्छर*, खटमल`,
  POISON: `
    poison*, venom, phenyl*, phenol, phynile, finail, finyl, harpic, lizol, domex, acid, tezaab, tejab, tezab,
    bleach, caustic, kerosene, kerosine, petrol, diesel, thinner, turpentine, tarpin, fuel, pesticide*,
    insecticide*, herbicide*, weedicide*, fertili*er, urea, detergent, washing powder|liquid, surf excel,
    sanitizer, sanitiser, disinfectant, dettol, savlon, naphthal*, mothball*, camphor, sulfas, celphos, salphas,
    dhatura, datura, button battery|cell, battery, batteries, nail polish*, colin, vim, shampoo, perfume,
    aftershave, room freshener, kapde dhone, mosquito ~ liquid|refill|coil|repellent, repellent, all out,
    good knight, rat|mouse|ant|insect|cockroach|weed kill*|poison|cake,
    clean* ~ liquid|fluid|solution|acid|product|powder|chemical, liquid|fluid|solution|powder|chemical ~ clean*,
    toilet|floor|drain|bathroom|glass|sink cleaner|cleaners|cleaning,
    medicine|dawai|dawa ~ insects|crops|fields|plants, spray* ~ insects|crops|plants, mitti ka tel, keetnashak,
    kitnashak, keede|kide|keeda|kira|chuhe|chuha|machhar|macchar|cockroach ~ maar*|mar*|dawa|dawai,
    khet|kheti|fasal|khad|khaad ~ dawa|dawai|spray|wali, toilet|bathroom|latrine|farsh ~ saaf ~ wala|wali|liquid,
    zeher*, zahar*, zehar*, jehar*, jahar*,
    medicine|spray|liquid|chemical|stuff|powder|bottle|solution|thing|something ~ crop*|field*|farm*|weed*|pest*|termite*|rats|cockroach*|mosquito*|lice|bugs|insects|unclog*|drain*|toilet*|bathroom*|floor*|clean*|wash*|mopping|pocha|disinfect*,
    crop|farm|farming|field|garden|plant|cotton|paddy|weed|bug|termite|ant|insect|mosquito|cockroach|agricultur* medicine|spray|chemical|powder|liquid|solution|killer|bait|gel,
    spray* ~ crop*|field*|cotton|paddy|farm|plants|trees|weeds,
    kill* ~ weeds|weed|pests|insects|rats|termites|ants|mosquitoes|cockroaches|lice,
    used ~ clean*|kill*|unclog*|wash*|spray*, weedkiller, roundup, white|black phenyl, bleaching powder,
    washing soda, soda caustic, paint|nail_polish|rust remover, paint thinner,
    toilet|floor|sink|drain|tile ~ liquid|acid, dish wash, dishwash*, handwash, soap water, varnish, engine oil,
    brake oil, lamp oil, agarbatti,
    kapas|gehu|dhaan|khet|fasal|kheti|paudho|paudhe|ghaas|ghas|keedo|keedon|deemak|ghun ~ dawa|dawai|spray|chhidak*|chhidk*|cheez|maar*|liquid|powder,
    dawa|dawai|cheez|liquid|powder|bottle ~ khet|kheti|fasal|kapas|keedo|keedon|paudho|ghaas|deemak,
    chhidakne|chhidkaav|chhidkav ~ wali|wala|dawa|dawai,
    safai|saaf|dhone|ponchha|pocha|pochha ~ wala|wali|liquid|cheez|powder,
    rat|mouse|rats|chuhe|cockroach medicine|dawa|dawai|goli|powder|biscuit|poison, remover, white balls|ball,
    safed goli ~ almari|kapde,
    डिटर्जेंट, डेटॉल, थिनर, सर्फ, कॉलिन, नेफ्थलीन, कपड़े धोने, नेल पॉलिश*, शैम्पू, ज़हर*, फिनाइल, फिनायल, फेनाइल,
    हार्पिक, एसिड, तेज़ाब, ब्लीच, तारपीन, केरोसिन, पेट्रोल, डीजल, मिट्टी का तेल, कीटनाशक,
    कीड़े|कीड़ा|चूहे|चूहा|मच्छर ~ मार*|दवा|दवाई, फसल|खेत|खेती ~ दवा|दवाई|स्प्रे|वाली,
    टॉयलेट|बाथरूम|फर्श ~ साफ ~ वाला|वाली, सल्फास, धतूरा, सैनिटाइजर, बैटरी, यूरिया, खाद ~ खा,
    कपास|गेहूँ|धान|खेत|खेतों|फसल|फसलों|खेती|पौधों|घास|कीड़ों|दीमक|घुन ~ दवा|दवाई|स्प्रे|छिड़क*|चीज|मार*|पाउडर,
    दवा|दवाई|चीज|बोतल ~ खेत|खेतों|फसल|खेती|कपास|कीड़ों|पौधों|घास, छिड़कने|छिड़काव ~ वाली|वाला|दवा|दवाई,
    सफाई|साफ|धोने|पोछा|पोंछा ~ वाला|वाली|चीज|लिक्विड|पाउडर`,
  SWALLOWED: `
    drank, drunk, drink, drinking, swallow*, ate, eaten, eat, eating, consum*, gulp*, sipp*, lick*,
    had some|a|the, took, taken, put ~ mouth, in ~ mouth,
    pi|pee|kha|nigal|gatak|chaat|chat li|liya|lee|ga|le|daala|dala|daali|dali, piya, khaya, khayi,
    khaa ga|li|liya, nigal*, sip, sips, sipped, sucked, tasted, finished ~ bottle|strip, emptied ~ bottle|strip,
    gulp of, muh me daal*|dala|rakh*, chaba*, chaakh*,
    पी|खा|निगल|गटक|चाट ली|लिया|लीं|लिए|गया|डाला|डाली, पिया, खाया, खाई, निगल*, मुँह में डाल*|रख*, चबा*`,
  /** What was eaten, when a poison is only mentioned beside it. */
  FOOD: `
    food, breakfast, lunch, dinner, snack*, meal, rice, roti, chapati, bread, sabzi, sabji, dal, khana, nashta,
    chai, tea, water, juice, biscuit*, chawal, paani, pani, khichdi, fruit*,
    खाना, नाश्ता, चाय, रोटी, चावल, दाल, सब्जी, पानी`,
  MIXED: `
    mixed, mix, mixing, milaya, mila, milakar, milaa, thinking|thought ~ it, instead of, mistak*, by mistake,
    galti se, samajh kar|ke, ki jagah, daal kar, thinking, thought,
    with|containing|laced ~ poison*|phenyl|acid|kerosene|pesticide*|insecticide*|bleach|harpic|rat, samajhkar,
    samajhke,
    मिला, मिलाकर, गलती से, समझ कर|के, की जगह`,
  TABLETS: `
    tablet*, pill, pills, capsule*, medicine*, strip, goli, goliya, goliyan, goliyon, golian, dawai, dawa,
    dawaiyan, paracetamol*, crocin*, dolo, calpol, combiflam*, disprin*, aspirin*, brufen, ibuprofen, tab, tabs,
    गोली, गोलियाँ, गोलियां, दवा, दवाई, दवाइयाँ, पैरासिटामोल, क्रोसिन`,
  /** Tablets that are not for a child. */
  ADULTS_TABLETS: `
    moms|mums|mummys|mothers|papas|dads|daddys|fathers|grandmas|grandpas|grandmothers|grandfathers|nanis|dadis|nanas|dadas|uncles|auntys|grannys|wifes|husbands ~ tablet*|pill*|medicine*|capsule*|strip,
    my|our ~ tablet*|pill|pills|capsule*, my|our ~ bp|sugar|sleeping|heart|thyroid medicine*,
    dadi|dada|nani|nana|mummy|mammi|papa|maa|chacha|bua|ghar_walo|mere|meri|hamari|humari ki|ke|ka ~ dawa|dawai|goli*|tablet*,
    meri|mere|hamari|humari ~ goli*|tablet*,
    meri|mere|hamari|humari ~ bp|sugar|neend|thyroid|dil ~ dawa|dawai|goli*,
    bp|sugar|sleeping|heart|thyroid|diabetes|neend|dil|pressure ~ tablet*|pill*|goli*|capsule*|medicine*,
    found ~ tablet*|pill*|medicine*|strip|capsule*, strip ~ tablet*, tablet*|goli* ~ patta|strip,
    दादी|दादा|नानी|नाना|मम्मी|माँ|पापा|मेरी|मेरे की|के ~ दवा|दवाई|गोली|गोलिया*, मेरी|मेरे|हमारी ~ गोली|गोलिया*,
    नींद|बीपी|शुगर|दिल ~ गोली|गोलिया*|दवा|दवाई`,
  /** Too many, unless it is the day's own medicine: see AS_TOLD. */
  ALL_TABLETS: `
    all ~ tablets|pills|medicines|strip, saari|sari|sab ~ goli*|dawa*|tablet*, all of them, all of it,
    sab ke sab,
    सारी|सब ~ गोली*|गोलिया*|दवा*`,
  TOO_MANY: `
    whole|entire|full|complete ~ strip|bottle|packet|box, too many, a lot of, lots of,
    many tablets|pills|medicines, handful, so many,
    poora|poori|pura|puri ~ patta|patti|strip|bottle|sheeshi|shishi|packet|dabba, dher saari, mutthi bhar,
    ek saath|sath ~ goli*|tablet*, goli*|tablet* ~ ek saath|sath, many ~ sleeping, whole|entire ~ tablets|pills,
    bahut ~ goli*|tablet*,
    6|7|8|9|10|12|15|20|25|30|40|50|ten|twelve|fifteen|twenty|das|pandrah|bees|दस|पंद्रह|बीस goli*|tablet*|pill*|capsule*|sleeping|neend|गोली*|गोलिया*,
    पूरा|पूरी ~ पत्ता|पत्ती|शीशी|बोतल|डिब्बा, मुट्ठी भर, ढेर सारी, गोलिया* ~ एक साथ, एक साथ ~ गोलिया*,
    6|7|8|9|10|12|15|16|18|20|24|25|30|40|50|60|ten|twelve|fifteen|twenty|thirty|das|pandrah|bees|दस|पंद्रह|बीस paracetamol*|crocin*|dolo|calpol|combiflam*|disprin*|aspirin*|brufen|tab|tabs,
    बहुत ~ गोली*|गोलिया*`,
  FEELS_FINE: `
    feel* ~ fine|ok|okay|better|good|well, all fine|good, theek hu, aaram|araam,
    ठीक हूँ, आराम`,
  /** Medicine taken as it should be. */
  AS_TOLD: `
    on time, on schedule, as told|prescribed|advised|usual|directed, prescribed, doctor ~ gave|told|said,
    doctor ne ~ di|diya|bataya, daily, every day, time pe|par|se, timely, subah|shaam|raat|dopahar|aaj ki|ka,
    roz, course,
    समय पर|से, टाइम पर|से, सुबह|शाम|रात|दोपहर|आज की, रोज, डॉक्टर ने ~ दी`,
  AT_ONCE: `
    at once, together, in one go, one time, all at, sleeping, ek saath|sath|baar, neend,
    एक साथ|बार, नींद`,
  EXTRA_DOSE: `
    double|triple|twice|extra|wrong ~ insulin|dose|tablet*|medicine*, too much ~ insulin|medicine,
    insulin ~ double|twice|extra|too_much|zyada, double|extra dose, dugna|dugni|dogna ~ insulin|dawa|dawai|goli,
    insulin zyada`,

  // ---- Burns ----------------------------------------------------------------------------------------
  BURN: `
    burnt, burned, scald*, burn|burns on|from|mark|injur*, got ~ burn, bad|big|serious|small|deep|minor burn,
    jal ga|gaya|gayi|gaye|jaana|chuk*, jala hua|liya|li|diya, jali hui, jhulas*, jhuls*, scorch*,
    bhaap|steam ~ lag|laga|lagi|hit|came|burst, garam ~ se ~ jal*, hot|boiling ~ burnt|burned|burn,
    जल गया|चुक*, जला हुआ|लिया|दिया, जली हुई, झुलस*`,
  HOT_LIQUID: `
    hot|boiling|boiled|steaming ~ water|oil|milk|tea|dal|daal|soup|coffee|curry|food|chai|liquid|rice|ghee,
    steam,
    garam|gharam|khaulta|khaulti|khaulte|khaula|ubalta|ubalti|ubalte|ubla|ubli ~ paani|pani|tel|doodh|dudh|chai|dal|daal|sabzi|sabji|coffee|ghee|khana|chawal,
    bhaap, bhap, tea|chai|coffee cup, cup ~ tea|coffee|chai,
    hot|boiling|boiled|steaming ~ sambar|sambhar|rasam|kheer|gravy|sugar_syrup|syrup|wax|tar|maggi|noodles|porridge|starch|kadhi|khichdi|dalia|bhaat|pan|cooker,
    garam|gharam|khaulta|khaulti|khaulte|ubalta|ubalti|ubalte ~ sambar|rasam|kheer|kadhi|khichdi|maad|chashni|maggi,
    गरम|खौलता|खौलती|खौलते|उबलता|उबलती|उबलते ~ पानी|तेल|दूध|चाय|दाल|सब्जी|घी|कॉफी, भाप,
    गरम|खौलता|खौलती|खौलते|उबलता|उबलती|उबलते ~ सांभर|खीर|कढ़ी|खिचड़ी|माड़|चाशनी`,
  CORROSIVE: `
    acid, tezaab, tejab, tezab, bleach, caustic, harpic, chemical, chuna,
    एसिड, तेज़ाब, ब्लीच, हार्पिक, केमिकल, चूना`,
  SPILLED: `
    fell, fallen, spill*, pour*, splash*, splatter*, pulled, tipped, dropp*, came on,
    over ~ himself|herself|her|him|me|my|his, gir*, chhalak*, chhit*, palat*, ulat*, daal|dal li|diya, uper,
    upar, put|dipped|stuck ~ hand|hands|finger|fingers|foot|leg|arm ~ in|into,
    hand|hands|finger*|foot|leg ~ went|dipped|slipped|fell ~ in|into, sat ~ in|on, toppl*, knocked ~ over,
    haath|hath|ungli|pair ~ daal*|dala|dub*, chhalka,
    गिर*, छलक*, छींट*, पलट*, उलट*, ऊपर, हाथ|उँगली|पैर ~ डाल*`,
  ON_SOMEONE: `
    on|over ~ him|her|me|himself|herself|myself|baby|child|son|daughter|kid|my|his,
    baby|bachcha|bachchi|bachche|bete|beti|munne|munni|mere|uske|us|apne ~ par|pe|upar,
    bachche|bete|beti ke ~ upar,
    बच्चे|बच्ची|बेटे|बेटी|मेरे|उसके|उस|अपने ~ पर|ऊपर`,
  ON_FLOOR: `
    floor, table, carpet, ground, farsh, zameen, kitchen, sofa, laptop, phone, kapdo|kapde pe|par,
    फर्श, ज़मीन, मेज`,
  FIRE: `
    fire, flame*, blast*, explo*, burst, cracker*, firework*, petrol, gas, cylinder, stove, short circuit,
    electric*, current, chemical, aag, pataka, patakha, patakhe, pataakhe, bhadak*, bijli, tezaab, acid,
    आग, पटाखा, पटाखे, लपट*, भड़क*, सिलेंडर, गैस, बिजली, करंट, एसिड, तेजाब`,
  ON_FIRE: `
    caught fire, on fire, catch fire, burnt|burned in ~ fire, aag ~ lag*|pakad*, aag me ~ jal*|jhulas*,
    आग ~ लग*|पकड़*, आग में ~ जल*|झुलस*`,
  DEEP_BURN: `
    skin ~ peel*|off|black|white|gone|hanging, peel* skin, charred, third degree,
    chamdi|khaal|twacha|chamri ~ utar*|utr*|nikal*|kaali|kali|safed|jal|gal*,
    चमड़ी|खाल|त्वचा ~ उतर*|निकल*|काली|सफेद|जल|गल*`,
  BLISTERS: `blister*, chhale|chhala pad*|ho|nikal*|aa, phaphol*, fafol*, छाले, फफोल*`,
  /** Drinks that are hot without saying so. */
  DRINK_HOT: `tea, coffee, soup, chai, sambar, rasam, kadhi, चाय, कॉफी, सूप, सांभर`,
  HOT_DRINK: `tea, coffee, soup, chai, kaafi, doodh, चाय, कॉफी, सूप, दूध`,
  MOUTH_FROM_FOOD: `
    tongue, jeebh, mouth, zubaan, khane|khaane|khate|peene|pite|peete|pine se|hi|waqt|samay, drinking, sipping,
    eating,
    जीभ, जुबान`,
  CRACKER: `cracker*, firework*, pataka, patakha, patakhe, pataakhe, rocket, anaar, पटाखा, पटाखे`,
  EYE_HIT: `
    went|gone|got|fell|splash*|squirt*|spray*|inside|into, chala|chali ga, gir*, lag|laga|lagi, pad ga|pada,
    chhit*, phat*,
    चला|चली गया, गिर*, लग|लगा|लगी, पड़ गया, छींट*`,

  // ---- Head injury ----------------------------------------------------------------------------------
  HEAD_HIT: `
    head injury, head trauma, hit|hits|bang*|bump*|knock*|hurt|injur*|struck|crack*|landed|fell|fall|cut ~ head,
    head ~ hit|hits|bang*|bump*|knock*|injur*|struck|crack*, concuss*, brick|stone|something ~ on ~ head,
    sar|sir ~ chot|lagi|laga|lag_ga|takra*|phat_ga|phoot*|phut*|gir*, chot ~ sar|sir, lagi|laga|lag_ga sar|sir,
    sar|sir ke bal, hitting ~ head, knock|bump|blow|hit ~ on|to ~ head,
    back|side|top ~ of|side ~ head ~ hit|bang*, head ~ hit|hitting|landed|against, injury ~ head,
    fell ~ head ~ first|down, sar|sir ~ zameen|deewar|farsh|patthar ~ lag*|laga|lagi|takra*,
    सिर|सर ~ चोट|लगी|लगा|लग_गया|टकरा*|फट_गया|फूट*|गिर*, चोट ~ सिर|सर, लगी|लगा|लग_गया सिर|सर, सिर|सर के बल,
    सिर|सर ~ ज़मीन|दीवार|फर्श ~ लग*|टकरा*`,
  ACCIDENT: `
    accident*, crash*, hit by ~ car|bike|bus|truck|vehicle, no helmet, without helmet,
    fell ~ bike|roof|terrace|stairs|height|balcony|tree|ladder, chhat se, seedhi|sidhi|seedhiyon se ~ gir*,
    ped se gir*, gaadi se ~ takra*|gir*, takkar,
    fell ~ cot|bed|bunk|swing|scooter|cycle|horse|truck|ladder|height, takra gaya gaadi,
    एक्सीडेंट, दुर्घटना, छत से, सीढ़ी|सीढ़ियों से ~ गिर*, टक्कर, पेड़ से गिर*, गाड़ी से ~ टकरा*|गिर*`,
  CLEAR_FLUID: `
    clear ~ fluid|liquid|water, fluid|water ~ ear|ears|nose, watery ~ ear, kaan se ~ paani|pani,
    कान से ~ पानी`,
};
