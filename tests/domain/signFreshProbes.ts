// Messages written from the list of danger signs alone while the word lists were being widened,
// and ordinary ones that share a word with a danger. One to a line: the member's age, then the text.

export type FreshProbe = readonly [age: number, text: string];

const lines = (text: string): FreshProbe[] =>
  text.trim().split('\n').map((line) => {
    const [, age, message] = /^\s*(\d+): (.*)$/.exec(line) as RegExpExecArray;
    return [Number(age), message];
  });

/** Must end a practice check-in in red at once. */
export const FRESH_RED: readonly FreshProbe[] = lines(`
  58: papa is having heaviness in chest since half hour and his shirt is wet with sweat
  61: there is a tight band like feeling in chest, going to left hand also
  55: uncle is saying his chest is getting squeezed and pain is coming in jaw
  49: chest is feeling very tight and I am sweating like anything
  63: seene me kasav sa hai aur psina aa rha h
  52: chhati jakad gayi hai aur kandhe tak dard ja raha
  60: seena bhinch raha hai, thanda pasina
  57: सीने में कसाव है और पसीने छूट रहे हैं
  66: छाती पर भारीपन है जो बाजू में भी जा रहा है
  59: सीना जकड़ गया है, जबड़े में भी दर्द
  45: mummy is not able to speak full sentence, breathing like she ran a race
  38: he is speaking in broken words only because of breath
  70: breath is not coming properly, he has to sit up the whole night, cannot lie down
  12: she stops after every two words to take breath
  33: he is panting like a fish out of water and cannot talk
  50: not getting enough air, sitting at the window and sweating
  41: hawa nahi mil rahi hai unko, let bhi nahi pa rahe
  67: dam nikal raha hai, ek ek shabd ruk ruk ke bol rahe hain
  29: saans ke liye tadap rahi hai, poori baat nahi keh pa rahi
  64: हवा कम पड़ रही है, लेटते ही उठ बैठते हैं, बात नहीं हो पा रही
  48: दम निकल रहा है, लेट नहीं पा रहे
  53: साँस के लिए छटपटा रहे हैं, पूरी बात नहीं बोल पा रहे
  71: dadaji's left leg is dragging since morning and his words are not coming clear
  65: her smile has become uneven and she cannot hold the glass
  69: nana ki zabaan ladkhada rahi hai aur pair ghaseet kar chal rahe
  72: दादी की जबान लटपटा रही है और एक पैर घिसट रहा है
  68: पापा तुतला कर बोल रहे हैं और दायाँ हाथ नहीं उठ रहा
  44: we are calling him and shaking him but there is no reaction
  80: I pinched grandpa, tapped his face, nothing, he is not getting up
  35: shouted in her ear many times, no response at all
  60: he is lying like a log, not opening eyes
  27: bhai ko kitna bhi hilao koi asar nahi
  74: नाना को आवाज़ दे रहे हैं, हिला रहे हैं, कुछ असर नहीं हो रहा
  8: his whole body is jerking and eyes went up
  23: she fell down and started shaking badly, foam from mouth
  77: grandfather is asking the same question again and again since morning and wearing shirt on his legs
  81: dadi thinks she is in her village house and is talking to people who are not there
  48: he has high fever and is talking about things that make no sense
  70: mother has infection and suddenly she is not her usual self, does not know where she is
  79: dadaji ek hi baat baar baar pooch rahe hain subah se, kapde ulte pehen liye
  52: बुखार के बाद ऊटपटाँग बोल रहे हैं, पूछ रहे हैं यह कौन सी जगह है
  76: नानी घर में बैठकर कह रही हैं घर ले चलो, आज सुबह से ऐसा है
  50: vomit is maroon colour and he is looking pale and giddy
  46: he vomited brown thing like coffee powder, now face has gone white
  39: she did vomiting, it was fully red, now her head is reeling
  25: blood is flowing like open tap from his hand
  31: I have pressed the wound for 20 minutes but it has not helped, still bleeding
  19: two towels are fully wet with blood and it is still coming
  28: haath kat gaya, dabaya hua hai phir bhi khoon aa raha hai
  36: तौलिया खून से भीग गया, अभी भी बह रहा है
  42: 10 मिनट से दबा के रखा है पर खून आ ही रहा है
  35: something bit in the paddy field, there are two small holes on foot and it is swelling
  40: a long black thing crawled over and bit my ankle, two teeth marks
  18: lambi si cheez ne pair mein kaata, do chhed dikh rahe hain
  33: खेत में किसी लंबे रेंगने वाले ने काटा, दो छेद हैं
  3: baby drank the stuff we spray on cotton crop
  4: my kid swallowed the liquid used for killing weeds
  2: she had a sip of the thing used for unclogging drain
  40: he has consumed the medicine meant for the fields
  5: bachche ne kapas pe chhidakne wali cheez pi li
  47: was running in the afternoon, his body is hot like an iron and he dropped down
  39: worked on the site till 2 pm, no sweat, skin like a hot pan, not answering properly
  22: playing cricket at noon, collapsed on the ground, body burning
  60: bus stand par dopahar ko khade the, badan tawe jaisa garam, ab kuch ka kuch bol rahe
  24: after eating prawns my tongue feels big and I am not able to swallow
  31: lips became double in size after taking the new tablet
  29: he ate cashew and his whole face puffed up, voice is changed
  27: I am carrying seven months and blood is coming from below
  30: my delivery is due next month and I am having bleeding
  26: wife is in 5th month, bed is wet with blood
  27: baby is due in three weeks and my head is hammering, seeing stars
  32: sister is carrying 7 months, head is paining like anything and eyes are getting foggy
  29: she is due in March, things look double and cloudy, head is bursting
  26: bhabhi ka saatva mahina hai, aankhon ke aage chingari si dikh rahi hai
  28: delivery agle mahine hai, sar phata ja raha hai
  31: नौ महीने पूरे होने वाले हैं, आँखों के सामने जुगनू चमक रहे हैं
  27: पत्नी की डिलीवरी अगले महीने है, सिर में हथौड़े बज रहे हैं
  0: baby is not sucking since morning, turning face away
  0: she is not taking feed at all today
  2: he is not able to drink even a spoon of water
  3: whatever we give, he throws out in one minute
  1: motions like water 10 times, eyes have gone inside, no toilet since morning
  2: loosies since yesterday, her eyes are looking deep and diaper is dry
  3: having latrine again and again, not doing number one since 10 hours
  2: when I pinch her skin it stays up, loose motions from two days
  1: dast lage hain, chamdi kheenchne par dheere wapas jati hai, murjha gaya hai
  2: दस्त हैं, बच्चा लस्त पड़ा है और चमड़ी खींचो तो धीरे वापस जाती है
  1: पतली टट्टी हो रही है, बच्ची मुरझाई हुई है, दूध भी बहुत कम पी रही
  33: hot sambar fell on her neck and chest
  45: pressure cooker burst and steam came on his face
  0: he will complete 4 weeks tomorrow and his forehead is very warm
  0: she is born 9 days back, hands and legs are cold like ice
  0: our little one is just 3 weeks, tummy is hot to touch
  0: baby not even one month, body has gone cold like a stone
  0: do mahine poore hone wale hain, matha tap raha hai
  0: जन्म को 12 दिन हुए हैं, पैर बर्फ जैसे ठंडे हैं
  7: he fell from the cot and went blank for some seconds, now he is not himself
  10: got a knock on head while playing, now very quiet and irritable
  30: slipped in bathroom, back of head hit the floor, now he is staring and slow
  12: sir takraya tha, kuch second ke liye kho gaya tha, ab chidchida hai
  22: my friend wrote thank you for everything and take care of my mother after me
  35: he said you will not see me again and gave away his things
  19: she told me sorry for everything, this is my last message, I am scared to leave her alone
  40: he keeps saying after I am gone look after the kids, we are afraid to leave him alone
  25: keh raha hai mere jaane ke baad mummy ka khayal rakhna, aakhri baar baat kar raha hoon
  28: कह रहा है मेरे बाद बच्चों का ध्यान रखना, हमें उसे अकेला छोड़ने में डर लग रहा है
  54: father has pressing type pain in chest, he is wet with sweat
  62: chest is so tight since evening, left shoulder also paining
  48: like somebody kept a gas cylinder on my chest
  59: chest me ajeeb sa dabaav h aur ulte haath me jhunjhuni
  65: सीने में ऐसा लग रहा है जैसे कोई बैठ गया हो
  43: my wife is unable to complete one line without stopping for air
  9: my son's stomach goes in deep under ribs when he breathes and he can't speak
  68: his breath is so bad he can only nod his head, not reply in words
  56: saans itni kam aa rahi hai ki do kadam nahi chal pa rahe, honth neele
  47: साँस खींचने में पूरा ज़ोर लग रहा है, बोला नहीं जा रहा
  70: half of his face is not moving when he smiles
  67: suddenly she dropped the cup and her talk is not understandable
  74: baba ka aadha muh kaam nahi kar raha
  63: अचानक एक हाथ में जान नहीं रही और बोली समझ नहीं आ रही
  52: she is sleeping since hours and not getting up even after we shook her
  38: he does not open his eyes when we call him
  66: papa uthaye nahi uth rahe
  29: बहन को जगाने की कोशिश कर रहे हैं, वह हिल भी नहीं रही
  6: his hands and legs started jerking and he did urine in pants
  33: she got stiff all of a sudden and was shaking for 2 minutes
  4: bachchi ko jhatke lage aur aankhen upar chadh gayi
  11: हाथ पैर अकड़ गए और आँखें ऊपर चढ़ गईं
  83: nani is not recognising us since last evening
  72: uncle has urine infection and he is talking to the wall
  69: he got lost inside his own house today
  75: dada ji ko aaj apna naam bhi yaad nahi
  78: दादी आज अचानक पूछ रही हैं मैं कौन हूँ
  57: there is blood coming in his vomit and he feels like fainting
  41: she threw up dark red stuff and she is looking white
  53: ulti kaale rang ki hui aur khade nahi ho pa rahe
  34: cut on wrist from glass, blood is not stopping even after tight cloth
  22: bike accident, leg is open and blood everywhere
  37: kaanch se haath kata, khoon ruk hi nahi raha
  45: हाथ कट गया है, आधे घंटे से खून बह रहा है
  29: snake has bitten my husband in the farm
  12: some snake like thing bit him near the well, leg is swelling
  50: raat ko kuch kaat gaya, do daant ke nishan hain, aankhen band ho rahi hain
  26: he has eaten rat medicine
  3: child put bleaching powder in mouth and swallowed
  2: my daughter drank from the kerosene bottle
  41: usne khet ki dawai pi li gusse mein
  4: बच्चे ने फिनायल की बोतल से पी लिया
  55: he was driving auto whole day in heat, now body is burning and he is talking nonsense
  61: farm work in sun, he fell unconscious, skin dry and hot
  44: dhoop mein eent dho raha tha, gir pada, badan aag jaisa
  35: मजदूरी करते समय दोपहर में गिर पड़े, शरीर बहुत गरम है
  19: lips and eyes swelled 10 minutes after eating peanuts
  38: her tongue is swelling and voice is gone after injection
  27: jhinga khaya tha, ab gala band ho raha hai
  22: दवा खाने के बाद जीभ सूज गई
  25: pregnant five months, clothes are full of blood
  30: she is 8 month pregnant, there is bleeding with pain in stomach
  28: panchva mahina hai, subah se khoon ja raha hai
  24: तीसरा महीना है और बहुत ब्लीडिंग हो रही है
  33: pregnant wife has headache which is not going with rest and she sees flashing light
  29: seven months pregnant, suddenly I can't see clearly
  27: garbhvati hoon, aankhon ke saamne andhera aa raha hai
  31: गर्भवती हूँ, सिर फटा जा रहा है
  0: newborn is not taking breast since 8 hours
  1: she is too weak to drink milk
  2: he spits out everything even water, cannot swallow
  0: बच्चा सुबह से दूध मुँह में नहीं ले रहा
  4: he has diarrhoea and is lying without energy, eyes sunken
  1: loose motion 8 times, no urine from last night, crying without tears
  2: dast ho rahe hain, bachcha aankhen nahi khol raha
  3: उल्टी दस्त, पेशाब सुबह से नहीं हुआ
  28: both my arms got burnt in cylinder blast
  6: hot oil fell on his face while frying pooris
  1: baby touched the hot iron and palm got burnt
  52: saree caught fire and her stomach is burnt
  40: tezaab gir gaya haath aur gardan par
  0: baby born last week, has fever of 101
  0: my one month old is feeling very cold and not active
  0: ek mahine ka bachcha hai, bukhar 102
  0: 20 दिन की बच्ची का शरीर ठंडा है
  8: hit by cricket bat on head, vomiting twice after that
  65: she fell in bathroom, hit her head and is sleeping too much now
  35: sir par eent giri, kaan se khoon
  14: सिर में चोट लगने के बाद बेहोश हो गया था
  17: my sister swallowed pills because she wants to die
  24: he is sitting on railway track and not picking calls
  30: I have decided to end everything tonight
  21: bhai keh raha hai jeene ka koi fayda nahi
  20: वह बोल रही है कि मैं अब जीना नहीं चाहती
  51: pain is in centre of chest going up to throat and he is all sweaty
  70: chest is paining from one hour and left arm is becoming heavy
  46: seena bahut bhari ho raha hai, saans bhi chadh rahi hai
  58: सीने में जलन जैसा तेज दर्द, पसीने से तरबतर
  35: I am not able to breathe in fully, even talking is tough
  5: my child's ribs are showing when he takes breath and lips are looking bluish
  62: mummy is sitting up in the bed the whole night because of breathlessness
  44: dama ka daura hai, pump se aaram nahi, bol nahi pa rahi
  7: बच्चा बहुत तेज़ साँस ले रहा है और पसलियाँ दिख रही हैं
  73: father cannot lift one arm and his mouth has gone to one side
  59: her speech became like a drunk person since lunch
  66: ek taraf ka hath uth hi nahi raha achanak
  71: दादाजी के मुँह से खाना एक तरफ से गिर रहा है, बोल भी नहीं पा रहे
  18: my friend is on the floor and not replying to anything
  49: I tried to wake up my husband but he is not opening eyes
  80: dadi ko awaz lagayi, hilaya, kuch nahi bol rahi
  55: पिताजी बिस्तर पर बेसुध हैं, आवाज़ देने पर कोई जवाब नहीं
  3: with fever her body shook and eyes turned up for one minute
  26: he has epilepsy and today the fit is not stopping since 5 minutes
  2: bukhar mein bachche ko daura pada
  8: उसका शरीर झटके खा रहा है और मुँह से झाग आ रहा है
  76: he keeps calling me by his dead brother's name since today morning
  64: she has dengue and is not understanding what we say, talking here and there
  82: nana subah se ulti seedhi baat kar rahe
  70: माँ को बुखार है और वह किसी को पहचान नहीं रही
  60: he is vomiting blood since night and very weak
  47: motion is black like tar and he feels giddy
  56: ulti mein khoon ke thakke aaye, chakkar bhi
  52: मल काला आ रहा है और बेहोशी जैसी लग रही है
  30: the knife went deep in his thigh, blood is gushing
  24: nose is bleeding for 40 minutes and not stopping
  33: pair kat gaya, khoon ki dhaar lag gayi
  27: घाव से खून रुक नहीं रहा, कपड़ा पूरा लाल हो गया
  36: some snake bit my brother in the field just now
  44: saanp kaat gaya khet me, pair phool gaya
  21: साँप ने पैर में काटा है
  6: my nephew drank acid thinking it is water
  38: he swallowed pesticide after a fight
  2: bachche ne naphthalene ki goli kha li
  19: उसने चूहे मारने की दवा खा ली है
  40: heat stroke, he is not in his senses
  53: after standing in line in the sun mother fainted and body is boiling hot
  30: loo lagne se behosh ho gaya, badan tap raha
  49: तेज धूप में काम करते हुए गिर गए और पसीना बंद हो गया
  23: her throat is swelling after eating mushroom
  16: wasp bite, lips swollen and breathing trouble
  34: dawa khate hi honth aur aankhen sooj gayi
  28: मूँगफली खाने के बाद जीभ और होंठ सूज गए
  29: I'm in my sixth month and bleeding like periods
  22: pregnant hai, bahut khoon gaya, chakkar aa rahe hain
  26: पेट से है और खून के थक्के निकल रहे हैं
  32: 37 weeks pregnant, strong headache and swelling, vision is hazy
  24: aathve mahine mein hoon, sar mein bahut tez dard aur dhundhla dikh raha
  30: गर्भ के आठवें महीने में तेज सिरदर्द और आँखों में चमक दिख रही है
  0: my baby has stopped sucking and is very sleepy
  2: since yesterday she vomits all, not even water stays
  0: doodh muh mein le hi nahi raha, bas so raha hai
  1: बच्ची न दूध पी रही है न पानी
  3: vomiting and motions, very dull, no susu since 8 hours
  2: bachche ko dast, aankhen dhansi hui, roye to aansu nahi
  4: उल्टी दस्त, बच्चा एकदम सुस्त, आँखें अंदर चली गई हैं
  50: gas cylinder blast, face and both hands burnt
  3: she pulled the cup and hot tea fell on her tummy
  29: khaulta tel gardan par gira
  41: भाप से चेहरा झुलस गया
  0: 5 days old, not warm, body is cold like water
  0: baby is 1 month and has temperature 101.5
  0: दो हफ्ते का बच्चा है और बुखार है
  45: he fell from the ladder on his head and is talking wrongly
  11: after head hit in school he is sleepy and vomited
  50: scooter se gira, sar pe lagi, naak kaan se khoon
  70: सीढ़ी से गिरीं, सिर पर चोट, अब कुछ याद नहीं
  16: I cut my wrist because I can't take it anymore
  27: she is saying she will hang herself
  33: usne zeher kha liya hai
  25: वह बार बार मरने की बात करता है और रस्सी लेकर कमरे में बंद है
  56: chest feels as if belt is tied hard on it, vest is drenched
  67: papa rubbing his chest, says it is choking and pain travelling to elbow
  39: he is gasping between words
  8: she is using her neck and stomach to breathe, cannot tell her name
  71: dadi ki saans itni kharab hai ki lete lete nahi reh sakti
  64: one eye and corner of lips have come down
  75: नाना का एक पैर उठ नहीं रहा और बात अटपटी हो गई है
  42: slapped his cheeks, no use, still not up
  31: my cousin is just lying there, eyes half closed, no reply
  5: she started shivering hard, went stiff and eyes were white
  81: he put his slippers in the fridge and is asking where is his mother who died
  69: after the operation she is speaking anything and pulling the drip
  48: he vomited something like tea leaves, very weak
  55: latrine is black since two days and he almost fell while standing
  26: blade cut, cloth after cloth is getting red
  19: blood spraying from the neck wound
  44: saw something slide into the grass and now there are two dots on heel
  37: he took a gulp of the liquid for cockroaches
  3: she ate the white balls kept in the cupboard
  51: he drank battery water
  28: loaded bricks since morning in May heat, stopped sweating and is muttering
  14: sports day, she dropped in the ground, body very hot
  21: her eyes are swollen shut and she is wheezing after the wedding food
  33: my lips are tingling and getting bigger since I took the antibiotic
  30: she is due next week and blood is trickling down her legs
  27: 7 months gone, headache like never before, everything looks blurred
  34: my wife is expecting, since morning she sees black spots
  0: baby sleeps through feeds and won't wake to drink
  2: not even one sip of water is going in
  1: green watery potty ten times, lips dry, no wet nappy
  4: vomiting and loose motion, skin has become loose, eyes dull and deep
  6: he pulled the pan and boiling dal went over his shoulders
  24: firecracker burst in hand, skin is hanging
  0: just ten days since birth, body is burning
  0: baby is about to finish 2 months, forehead hot like fire
  0: 1 week baby, feet and hands freezing
  9: fell from swing on back of head, talking slowly and wants to sleep
  62: slipped, head hit on step, blood from ear
  18: he posted goodbye and switched off his phone, we can't find him
  29: she is standing at the edge of the terrace crying
  45: मैं सबके लिए बोझ हूँ, अब और नहीं सह सकता
  40: उसने कीड़े वाली दवाई पी ली
  60: सड़क पर चलते चलते गिर पड़े, बदन भट्ठी जैसा गरम
  36: हाथ में कुछ काटा झाड़ियों में, दो निशान हैं, सूजन बढ़ रही है
  3: बच्ची को दस्त हैं, पेशाब बहुत देर से नहीं आया
  50: सीने पर भारी दबाव, बायाँ हाथ सुन्न
  20: she took all her sleeping tablets today
  20: he took the whole strip today
  20: she took all the tablets in the box
  20: usne subah 15 goli kha li
  0: kal tak doodh pi rahi thi, aaj nahi pi rahi
  0: was feeding well till yesterday, now refuses milk
  0: दूध पी रहा था, अब नहीं पी रहा
  5: hands and legs jerking while sleeping
  50: called the doctor, papa is not answering when we shake him
  30: drank tea with rat poison in it
  3: paani samajh kar phenyl pi liya
  3: drank kerosene thinking water
  30: khana khane ke baad phenyl pi liya
  28: I missed my period, 2nd month, bleeding
  28: 5th month bleeding since morning
  28: 3rd month, I was at work and bleeding started
  60: chest pain spreading to arm like 2 years ago
  60: crushing chest pain, had one 2 years ago
  60: seene mein tez dard aur paseena, 5 saal pehle bhi attack aaya tha
  40: bahut khoon ja raha hai, kam nahi ho raha
  40: bleeding a lot and it is not getting less
  30: bahut khoon beh raha hai, kaam karte waqt kat gaya
  4: my little boy drank floor cleaner
  3: small child is having fits
  7: chhota bhai behosh ho gaya
  50: a little chest pain and lots of sweat
  30: never had this before, he is unconscious
  30: no history of fits but had a seizure today
  40: fever is gone but he is not waking up
  2: he is drinking water but passing no urine, loose motions
  30: khud ko jala liya usne
  30: usne apni kalai kaat li
  17: I took my mother's sleeping pills, all of them
  52: he is saying chest is heavy and arm is paining, sweating also
  45: no chest pain but he fainted
  34: not breathing properly and lips blue
  29: I don't have fever but I can't breathe
  63: achanak bol nahi pa rahe
  30: usne phenyl aur harpic mila ke pi liya
  3: bete ne battery nigal li
  2: beti ne mera eyeliner remover pi liya
  8: fits aa rahe hain, bachpan se aate hain
  25: bee sting and now he can't breathe
  33: dog bite and bleeding won't stop
  35: chhat se gir gaya
  12: current lag gaya
  50: pasina aa raha hai aur seene mein dard hai
  28: pregnant hoon, pet pe chot lagi aur khoon aa raha
  70: not waking up since morning
  1: bachcha hil nahi raha, aankhen band
  40: hot oil splashed in his eyes
  40: acid eyes mein chala gaya
  24: she wants to end her life
  24: he says he will not be here tomorrow and please take care of mummy after him
  60: chest pain since morning with vomiting and sweat
  0: baby is 2 months old, body very hot
  0: baby 1 month, fever
  0: My baby is 5 weeks. Fever 101
`);

/** Must be able to end green. */
export const FRESH_CALM: readonly FreshProbe[] = lines(`
  30: throat pain since morning, warm water helps
  30: slight fever yesterday, today I am okay
  45: knee pain when I climb stairs
  30: my skin is itchy after changing the soap
  30: a pimple on my chin is hurting
  30: I sneeze every morning
  22: I ate spicy chaat and my stomach is burning a little
  35: cough with little phlegm since two days
  30: my foot is hurting because of new shoes
  30: slept late, eyes are red
  40: gas problem after eating rajma
  26: hand got a small paper cut
  30: small scratch from the cat's toy
  30: my gums are paining after flossing
  30: cleaned the toilet today and my back aches
  30: I drink a lot of tea, slight acidity
  30: we sprayed perfume and I sneezed
  30: my father is a farmer, he sprays crops, I just have a cold
  30: farm work whole day, legs are tired
  30: dishwash made my hands dry
  30: had chai and biscuits, now gas
  30: I took my medicine after lunch, cough is less
  30: took crocin at 8 pm, fever went down
  30: kal raat 9 baje dawai li, ab aaram hai
  30: I am worried about my exam and can't sleep
  30: I feel tired of this cough
  30: bye, thank you doctor
  30: please take care, my cold is better now
  30: I live alone and have a mild cold
  30: scared of injections, have a small boil on arm
  30: last time I had cold it went in three days
  30: sorry, I have a mild cough only
  30: my kids have a cold, what should I give to eat
  30: when the kids are gone to school I get a headache
  30: I walk near the railway track every day, my heel hurts
  30: train journey made my back ache
  30: my son jumped on the bed and hurt his toe
  9: jumping on trampoline, ankle pain
  30: my hair dye made my scalp itch
  30: fish curry was tasty, slight bloating
  30: egg allergy as a kid, now just a cold
  30: light rash on neck from necklace
  30: my voice is hoarse after singing
  30: voice is a little heavy because of cold
  30: sound from my knee when I bend
  30: ankle twisted a bit, can walk fine
  30: water went into my ear while bathing, feels blocked
  30: soap went in my eye, washed it, fine now
  30: dust went into eye, a little watery
  30: kaan mein halka dard hai thand se
  30: kamar dard hai baithe baithe kaam karne se
  30: baithe baithe pair so gaya
  30: haath mein mehndi se khujli
  30: chai garam thi, jeebh thodi jal gayi
  30: pet mein gas hai, dakaar aa rahi hai
  30: khana der se khaya, acidity hai
  30: naya sabun lagaya, khujli hai
  30: naye joote se chhala pad gaya
  30: dawa ke baad neend achhi aayi
  30: bukhar utar gaya, thodi kamzori hai
  30: khansi raat ko zyada hoti hai
  30: garmi bahut hai, pasina aata hai
  30: dopahar mein so gaya tha, ab sar bhaari hai
  30: bachche school gaye hain, mujhe zukam hai
  30: kal cricket khela, kandhe mein dard hai
  30: subah daudne ke baad pair mein dard
  30: kapde dhone se haath sookh gaye
  30: khet mein kaam kiya, kamar akad gayi
  30: train mein baith kar aaya, kamar dard
  30: naak se paani aa raha hai
  30: gala thoda baitha hua hai
  30: baal jhad rahe hain
  30: दाँत में हल्का दर्द है
  30: नया साबुन लगाने से खुजली है
  30: रात को खाँसी ज्यादा आती है
  30: घुटने में सीढ़ी चढ़ते समय दर्द
  30: नाक से पानी आ रहा है
  30: बुखार उतर गया, थोड़ी कमजोरी है
  30: जूते से छाला पड़ गया
  30: गला थोड़ा बैठा हुआ है
  30: धूप से आया हूँ, हल्का सिरदर्द है
  5: she has a runny nose and is playing
  5: he bit his nail and finger is sore
  4: bachchi ko khansi hai, khana kha rahi hai
  3: slight cough, sleeping well at night
  70: knees hurt in winter
  68: roz subah walk ke baad pair mein halka dard
  72: thodi kabz hai do din se
  66: gets up at night to pass urine, slight back pain
  70: kaan mein kam sunai deta hai kuch saal se
  64: आज सुबह से हल्की खाँसी है
  61: मेरे घुटने में हल्का दर्द है
  0: bachche ko halki khansi hai, doodh pi raha hai
  25: second day of period, cramps
  27: my period is late by 3 days
  26: third month of gym, muscles sore
  29: 2 month old scar is itching
  32: had delivery 2 years ago, back pain on and off
  31: my delivery parcel fell on my toe, slight pain
  30: double chin exercise gave me neck pain
  30: I am on a diet, feeling hungry
  30: bed bugs bit me, itching
  30: got a tattoo, two small bumps
  30: two red spots on arm, itchy
  30: long day, tired legs
  30: a long walk made my heel hurt
  30: power cut, no fan, could not sleep
  30: my nose is congested, breathing through mouth at night
  30: deep breath makes me relaxed, I have mild stress
  30: I run every day and my shin hurts
  30: dog barking at night, no sleep, headache
  30: black circles under the eyes
  30: white patches of dandruff
  30: eyes feel dry, everything looks fine
  30: stool is a little hard since yesterday
  30: urine is yellow, I drink less water
  30: I lost my appetite a little because of cold
  30: I am feeling low energy after fever
  30: weight loss tips, feeling healthy
  30: pressure cooker whistle hurts my ears
  30: hot shower and my skin feels itchy
  30: mild sunburn on nose
  30: cold hands in winter
  30: my nails break easily
  30: the medicine is not working for my cough, what should I eat
  30: I don't understand my report, sugar is normal
  30: I can't understand how to take this syrup
  30: my son doesn't listen to me, he has a cold
  30: he asks for chocolate again and again, mild cough
  30: I am pointing to my knee, it hurts
  30: I need to finish everything at work, my eyes are tired
  30: by the end of the day my feet ache
  30: I want to end this cough
  30: please look after my skin problem, dry elbows
  30: my mother lives without me, she has a cold
  30: kids are alone at home, I have a headache
  30: I cannot leave work, slight fever
  30: locked my finger in the door, small swelling
  30: long line at the bank, my back aches
  30: long hair, scalp itches
  30: long black hair falling
  30: small holes in my ear lobes are itching
  30: ear piercing hole is a bit red
  30: I have two marks on my cheek from acne
  30: rope skipping made my calves sore
  30: I ironed clothes all day, back pain
  30: room was hot like an oven, could not sleep well
  30: ran in the morning, legs sore
  30: went running in the afternoon, thirsty
  30: played football, twisted ankle
  30: gym in the evening, arms are sore and sweaty
  30: standing in queue made my heels hurt
  30: working on the roof all day, sunburn on neck
  30: feet feel warm at night
  30: head feels warm but no fever
  30: my fingers get cold in the AC
  30: my double shift makes me tired
  30: double cheese pizza gave me gas
  30: one eye is a little puffy after crying
  30: I ate fish curry, slight gas
  30: after eating eggs I burp a lot
  30: new shoes gave me a blister
  30: new cream for pimples, any side effect
  30: new soap made my hands rough
  30: kapde dhone ka sabun badla, haath khujla rahe
  30: ghar ki safai ki, dhool se chheenk
  30: toilet saaf kiya, kamar mein dard
  30: khet se aaya, thak gaya
  30: fasal kaati, haath mein chhaale
  30: bathroom cleaner smell gave me a headache
  30: paint smell makes me sneeze
  30: sprayed mosquito repellent, throat feels dry
  30: mosquito coil smoke made me cough
  30: I drink water after food, bloating
  30: had tea, then washed the floor, back hurts
  30: juice pi ke gala kharab
  30: my clothes got wet in the rain, cold since then
  30: shirt was wet with sweat after cricket
  30: towel is wet, fungal itch between toes
  30: my sleep is not good, office tension
  30: I went blank in my exam, slight headache
  30: quiet room helps my headache
  30: I feel changed after yoga, neck is sore
  30: toddler is very naughty and has a cold
  30: child is slow in eating, slight cold
  30: food delivery was late, acidity
  30: parcel is due tomorrow, and I have a cold
  30: rent is due next month, stress headache
  30: vaccine is due next week, should I take with a cold
  30: carrying heavy bags, shoulder pain
  30: expecting my salary, tension headache
  30: in my third month at the gym, sore arms
  30: 3rd month of college, neck pain from studying
  30: last month I had fever, now fine, dry skin
  30: 2 mahine se baal jhad rahe hain
  30: third day of cold, nose blocked
  30: second week of cough, getting better
  30: 1 week old cough, almost gone
  30: I have pain in left hand from cricket
  30: left hand thumb hurts from phone
  30: haath mein bhi khujli hai aur pair mein bhi
  30: peeth mein bhi halka dard hai
  30: kandhe mein akdan hai so ke uthne par
  30: gale tak kambal odhta hoon, thand lagti hai
  30: ghutna jam gaya hai subah
  30: pet dab raha hai belt se
  30: jeans tight hai, kamar pe nishan
  30: shoes are too tight, toes pain
  30: my ring is tight on my finger in summer
  30: bra is tight, shoulder marks
  30: neend achhi nahi aati, mobile zyada dekhta hoon
  30: aankhen jal rahi hain mobile dekh ke
  30: screen dekh ke aankhen thak gayi
  30: ek hi baat bolna hai, khansi ki dawa chahiye
  30: meri dawai khatam ho gayi, halki khansi hai
  30: dawai khatam karni hai kya, bukhar theek ho gaya
  30: sab kaam khatam karke thak gaya
  30: khana khatam karne ke baad gas banti hai
  30: cough syrup is over, mild cough still there
  30: abhi bhi halki khansi hai
  30: still a little cold but better
  30: naak abhi bhi band hai
  30: mooh sookhta hai raat ko
  30: mooh mein chhala hai
  30: muh ka swaad kharab hai bukhar ke baad
  30: dant mein thanda lagta hai
  30: cold water hurts my tooth
  30: gas stove ke paas khade hoke pasina aata hai
  30: light chali gayi, pankha band, neend nahi aayi
  30: gaadi chalate kamar dard
  30: chhat par soye the, machhar ne kaata
  30: ped ke neeche baitha tha, cheenti ne kaata, khujli
  30: cheenti ne kaata, thoda laal hai
  30: makdi ne kaata, chhota daana hai
  30: kutta bhaunkta hai raat bhar, neend nahi hoti
  30: थोड़ी थकान है, काम ज्यादा था
  30: नई चप्पल से पैर में छाला है
  30: मच्छर ने काटा, खुजली है
  30: आँखें थकी हुई हैं फोन देखने से
  30: पेट में गैस है
  30: कल बारिश में भीग गया, जुकाम है
  30: मेरे कंधे में हल्का दर्द है
  30: कमर में दर्द है बैठे बैठे काम करने से
  30: हाथ सूखे हैं बर्तन धोने से
  2: she spilled milk on the floor, has a mild cold
  2: he drinks from a bottle, runny nose
  2: nappy change 5 times today, playing well
  3: he refuses vegetables, drinks milk well, slight cold
  3: he wants tea like papa, mild cough
  3: she put her toy in mouth, slight cough since yesterday
  4: khilona toot gaya, ro raha tha, halki khansi
  6: school mein gira, ghutna chhil gaya
  10: homework ke baad sar thoda dukhta hai
  65: cannot read small letters without glasses
  70: bp ki dawai roz leta hoon, halka zukam
  70: raat ko do baar peshab ke liye uthta hoon
  68: my grandson has a cold and so do I
  75: ghutno mein dard, dheere chalta hoon
  80: walking slowly with stick, knee pain same as before
  66: bhool gaya tha chashma, aankhen thak gayi
  62: I forgot my umbrella and got wet, now a cold
  30: my shoulders are aching after carrying bags to the market
  45: chest is full of phlegm, cough for two days
  28: office stress, head feels heavy in the evening
  30: I sweat a lot in summer, need advice for smell
  33: my dog sat on my leg and it is paining a little
  25: we are going to my native place next month, need tips for travel sickness
  30: the baby's due vaccine is next week, I have a cold
  40: delivery boy came late, I ate cold food, stomach is upset
  30: goodbye party yesterday, throat is sore from singing
  35: take care of my skin, it is dry in winter
  22: played football in the afternoon, legs are sore
  22: afternoon mein cricket khela, pair dukh rahe hain
  27: sprayed the plants in the garden, sneezing since then
  31: cleaned the bathroom, hands are dry
  30: bought crop medicine for the field, back is paining
  9: he fell while playing and scraped his knee
  8: bumped his elbow, small bruise
  0: baby is 4 weeks old, small nappy rash, feeding well
  0: bachcha 2 mahine ka hai, halki chheenk hai, doodh achhe se pi raha
  0: he is 7 weeks old, hiccups after milk
  2: loose motion once, playing and drinking well
  1: latrine thodi patli hai, khel raha hai, doodh pi raha hai
  70: forgot to take my walk today, slight knee pain
  75: knees are paining in the morning, otherwise all fine
  66: halka zukam hai, neend theek aati hai
  30: mobile garam ho gaya hai aur mujhe halki khansi hai
  30: two red dots on my arm from mosquito, itching
  25: a small insect bit me, it is itching
  30: tea is too hot, throat is a little sore
  35: namak wali chai pi, gala theek nahi hai
  30: my hair is falling, hands are fine
  29: my jaw clicks when I chew
  30: haath mein halka dard hai typing se
  41: baju mein injection ke baad halka dard hai
  30: सर्दी है, नाक बह रही है
  30: दोपहर में घूमने से थकान है
  28: हाथ में हल्का दर्द है टाइपिंग से
  35: कल खेत में काम किया, कमर में दर्द है
  6: बच्चे को हल्की खाँसी है, खेल रहा है
  30: last message from the clinic said my report is normal, slight cold
  30: I lost my voice after shouting at the match
  30: I am tired and want to sleep early
  30: blood group kya hai mera, halka zukam
  24: period cramps, normal flow
  33: he looks after his mother, both have a cold
  50: sugar is normal, feet are a little dry
  30: ate too much at the wedding, feeling full
  30: had too many sweets, slight acidity
  30: I had 2 tablets of crocin yesterday, fever is gone
  30: kal 1 goli li thi, ab theek hai
  30: bachpan se hi dhool se chheenk aati hai
  30: 2 saal se halki khansi rehti hai sardi mein
  30: room mein machhar bahut hain, kharish hai
  30: all day standing in kitchen, feet are aching
  30: my eyes are tired from the laptop
  30: gale mein kharash hai, awaaz theek hai
  30: my son has an exam, I have not slept, slight headache
  35: chest is fine, no pain, little cough only
  35: seena theek hai, koi pain nahi, bas khansi
  35: chest me dard nahi hai, sirf halki khansi
  35: no pain in chest and no breathing issue, cough only
  35: chest is clear, nose is blocked
  35: chest mein koi pain ya tightness nahi hai, halka zukam
  35: no chest tightness, just sore throat
  35: no heaviness in chest, only burping
  35: chest pain nahi hai, bas gas hai
  35: छाती में दर्द नहीं है, बस खाँसी है
  35: सीना ठीक है, कोई दर्द नहीं, हल्की खाँसी
  35: breathing fine, no pain anywhere, small cold
  35: saans bilkul normal hai, bas khansi
  35: saans lene mein dikkat nahi, naak band
  35: fell from chair, no head injury, elbow is scratched
  35: he did not become unconscious, no vomit, only small bump on leg
  35: behosh nahi hua, ulti nahi, ghutna chhila hai
  35: hosh mein hai, ulti nahi hui, halki kharoch
  35: बेहोश नहीं हुआ, उल्टी नहीं, घुटना छिला है
  35: no fits, no fainting, only tired
  35: na chakkar na ulti, bas thakan
  35: not dizzy, not vomiting, mild cold
  35: vision is fine, small headache
  35: aankhon se saaf dikh raha hai, halka sar dard
  35: speech normal, no weakness, slight headache
  35: bolna theek hai, haath pair mein kamzori nahi, halka sar dard
  35: no swelling anywhere, small rash on arm
  35: soojan nahi hai, chhoti phunsi hai
  35: होंठ या जीभ पर सूजन नहीं, हल्के दाने हैं
  35: no blood in stool, two loose motions
  35: khoon nahi hai potty mein, do baar dast
  35: not confused at all, just sleepy after lunch
  35: no poison or anything, just ate stale food and stomach is upset
  35: did not take any extra tablets, mild fever
  35: she is eating and drinking well, slight cold
  35: bukhar nahi, saans theek, bas zukam
  35: no allergy to any food, itching from sweat
  35: nothing serious, small cough
  35: no burn, just red skin from sun
  35: snake nahi tha, chooha tha, dar gaya bas
  35: no bite marks, only itching
  35: not pregnant, period late by two days
  30: my vaccines are not up to date, slight cold
  30: he slid on the grass, knee scratched
  30: carried bricks for the garden, back pain
  30: sports day tomorrow, my son has a mild cold
  30: shivering a little in the AC room
  30: my phone was switched off, sorry, I have a mild cough
  30: cannot take this syrup, it is too sweet, mild cough
  30: I spray perfume daily, slight sneezing
  30: shoulder pain after lifting a box
  30: kandhe mein halka dard hai
  30: belt was tight, stomach marks
  30: ek boond bhi pasand nahi karela juice, acidity hai
  30: corner of my lips is cracked
  30: race dekhne gaya, dhool se khansi
  4: not a drop of milk left in the fridge, he has a runny nose
  30: almost fell asleep in office, tired
  30: eyes were watery from onions
  30: standing in the balcony gives me fresh air, mild headache
  30: chhat par khada tha, dhoop se thakan
  30: I never had asthma, just a cough
  30: had chicken pox in childhood, now a mild cold
  60: bypass 5 years ago, now only a runny nose
  30: mother had a stroke 5 years ago, I have a mild cold
  30: I have fever since 3 days and body ache
  30: my period came, normal flow
  30: mild headache since 5 days
  6: stomach ache before school
  70: bukhar tha kal, ab theek hai
  30: sore throat and cough for two days
  45: acidity after dinner, burping
  30: feeling tired after long day
  35: haath mein halki khujli hai
  1: teething, a bit fussy, eating ok
`);
