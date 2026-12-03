export type LanguageMode = 'hinglish' | 'hindi' | 'english';

export type NumberMode = 'spoken' | 'digits' | 'original';

export type PrebuiltVoiceName = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export interface VoiceTimbreOption {
  id: PrebuiltVoiceName;
  label: string;
  character: string;
  gender: 'Male' | 'Female';
}

export interface VoiceStylePreset {
  id: string;
  name: string;
  description: string;
  recommendedVoice: PrebuiltVoiceName;
  defaultLanguage: LanguageMode;
  stylePrompt: string;
  previewSample: string;
}

export interface SampleScript {
  id: string;
  title: string;
  language: LanguageMode;
  presetId: string;
  isDualSpeaker?: boolean;
  text: string;
}

export interface NumberMapping {
  original: string;
  spoken: string;
}

export interface NormalizationResult {
  normalizedText: string;
  mappings: NumberMapping[];
}

export interface GenerateSpeechRequest {
  text: string;
  language: LanguageMode;
  numberMode: NumberMode;
  voiceName: PrebuiltVoiceName;
  stylePrompt: string;
  paceHint?: 'slower' | 'normal' | 'faster';
  customNormalizedText?: string;
  isDualSpeaker?: boolean;
  secondVoiceName?: PrebuiltVoiceName;
  secondStylePrompt?: string;
}

export interface GenerateSpeechResponse {
  audioBase64: string;
  mimeType: string;
  preparedScript: string;
  mappings: NumberMapping[];
  durationSeconds: number;
}

export const VOICE_TIMBRES: VoiceTimbreOption[] = [
  {
    id: 'Charon',
    label: 'Charon',
    character: 'Deep baritone, warm & authoritative (closest to reference video)',
    gender: 'Male',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir',
    character: 'Bold, resonant, dramatic documentary weight',
    gender: 'Male',
  },
  {
    id: 'Puck',
    label: 'Puck',
    character: 'Crisp, energetic, upbeat creator delivery',
    gender: 'Male',
  },
  {
    id: 'Kore',
    label: 'Kore',
    character: 'Clear, poised, studio newsroom clarity',
    gender: 'Female',
  },
  {
    id: 'Zephyr',
    label: 'Zephyr',
    character: 'Smooth, expressive, warm conversational tone',
    gender: 'Female',
  },
];

export function getVoiceTimbrePreviewText(
  voice: VoiceTimbreOption,
  language: LanguageMode,
): string {
  const isFemale = voice.gender === 'Female';
  if (language === 'hindi') {
    return isFemale
      ? `नमस्कार, मैं ${voice.label} हूँ। मैं आपकी कहानी को साफ़ और नैचुरल आवाज़ में सुनाऊँगी।`
      : `नमस्कार, मैं ${voice.label} हूँ। मैं आपकी कहानी को साफ़ और नैचुरल आवाज़ में सुनाऊँगा।`;
  }
  if (language === 'english') {
    return `Hello, I am ${voice.label}. Every word and number in your script will sound crisp, warm, and natural.`;
  }
  return isFemale
    ? `Namaste, main ${voice.label} hoon. Aapki kahani aur 45 minute jaise numbers bilkul saaf aur natural sunai denge.`
    : `Namaste, main ${voice.label} hoon. Aapki kahani aur 45 minute jaise numbers bilkul saaf aur natural sunai denge.`;
}

export const VOICE_STYLE_PRESETS: VoiceStylePreset[] = [
  {
    id: 'horror-voice',
    name: 'Horror Voice',
    description:
      'Warm, natural, conversational medium-light voice — lively, clear, close-mic Hindi & English storytelling with no deep, dramatic, or breathy tone.',
    recommendedVoice: 'Puck',
    defaultLanguage: 'hindi',
    stylePrompt: `Read the following text in a warm, natural, conversational voice, like a real person talking to a friend, not like a narrator or a robot.

Voice: medium-light pitch, clear and friendly, slightly bright tone. Do NOT use a deep, heavy or dramatic voice.

Delivery: lively and expressive, with natural rises and falls in pitch. Emphasise important words gently. Never speak in a flat or monotone way.

Pacing: steady, comfortable speed. Take a short natural pause (about half a second) after every sentence and a tiny pause at commas. Speak slightly faster inside a phrase and slow down at the end of sentences.

Energy: confident, clear and fairly loud, like a professional voice-over recorded close to the mic. No whispering, no breathy tone.

Pronounce everything clearly with a smooth, polished finish.`,
    previewSample:
      'उस रात हवेली के तहख़ाने में हवा अचानक रुक गई। फिर काका ने मेरी तरफ़ देखा और बोले, "चलो, तुम्हें कुछ दिखाता हूँ।"',
  },
  {
    id: 'video-narrator',
    name: 'Video Storyteller (Reference Match)',
    description:
      'Deep, engaging Indian male narrator with rhythmic suspense pauses and crisp Hindi, Hinglish, and English number delivery.',
    recommendedVoice: 'Charon',
    defaultLanguage: 'hinglish',
    stylePrompt:
      'Deep, resonant, warm Indian male storyteller and riddle narrator. Crisp articulation across Hindi, Hinglish, and English, rhythmic dramatic pauses before key reveals, conversational confidence, and crystal-clear pronunciation of every number.',
    previewSample:
      'Raju ke paas na ghadi hai, na phone. Bas do rassiyan hain, aur use theek paintaalis minute naapne hain.',
  },
  {
    id: 'mystery-reel',
    name: 'Suspense & Thriller Narrator',
    description:
      'Low-pitched, deliberate cinematic tension ideal for mystery shorts, history hooks, and puzzle reels.',
    recommendedVoice: 'Fenrir',
    defaultLanguage: 'hinglish',
    stylePrompt:
      'Intense, cinematic, low-pitched Indian male documentary narrator with measured suspenseful pacing, subtle emphasis on numerical clues, and dramatic pauses.',
    previewSample:
      'Unnees sau sataasi mein is darwaze ke peeche kuch aisa hua, jiska sach aaj tak kisi ko nahi pata.',
  },
  {
    id: 'hindi-samachar',
    name: 'Clear Hindi Broadcast',
    description:
      'Clean, authoritative Hindi studio delivery for news briefs, finance explainers, and educational scripts.',
    recommendedVoice: 'Charon',
    defaultLanguage: 'hindi',
    stylePrompt:
      'Clear, authoritative, studio-grade Indian Hindi broadcast anchor. Natural Devanagari pronunciation, steady cadence, and crisp accuracy on figures, percentages, and dates.',
    previewSample:
      'नमस्कार दोस्तों, दो हज़ार छब्बीस में हर महीने पाँच हज़ार रुपये की बचत से बड़ा फंड तैयार किया जा सकता है।',
  },
  {
    id: 'english-explainer',
    name: 'English Tech & Case Study',
    description:
      'Polished, articulate narrator for English product demos, founder stories, and analytical videos.',
    recommendedVoice: 'Charon',
    defaultLanguage: 'english',
    stylePrompt:
      'Articulate, warm, studio-quality narrator with natural conversational inflection, clear pacing on metrics and timestamps, and confident executive presence.',
    previewSample:
      'The vault opens at ten forty-five AM for just one minute. Can you measure forty-five minutes with one hundred percent accuracy?',
  },
  {
    id: 'creator-upbeat',
    name: 'Fast Creator Reel Host',
    description:
      'Punchy, high-retention delivery tailored for 30–60 second informational reels and tutorials.',
    recommendedVoice: 'Puck',
    defaultLanguage: 'hinglish',
    stylePrompt:
      'Energetic, crisp, modern short-form video creator. Upbeat rhythmic flow, clear vocal punch on numbers and hooks, and friendly conversational warmth.',
    previewSample:
      'Aaj ki teen smart tricks aapke das minute ka kaam sirf tees second mein poora kar dengi!',
  },
  {
    id: 'female-anchor',
    name: 'Studio Anchor (Female)',
    description:
      'Balanced, articulate female voiceover for bilingual Hindi and English explainers.',
    recommendedVoice: 'Kore',
    defaultLanguage: 'hindi',
    stylePrompt:
      'Warm, poised, broadcast-quality Indian female narrator with effortless clarity in both Hindi and English and accurate number articulation.',
    previewSample:
      'नमस्कार, इस स्टोरी में हम हिंदी और इंग्लिश के हर शब्द और संख्या को बिल्कुल साफ़ आवाज़ में सुनेंगे।',
  },
];

export const HORROR_REFERENCE_AUDIO_URL =
  '/assets/aistudio/ElevenLabs_2026-11-28T17_51_53_Kunal_Agarwal_pvc_s50_sim75_v4_1685dd60.mp3';

export const REFERENCE_VIDEO_TRANSCRIPT = `Raju ke paas, na ghadi hai, na phone. Bas 2 rassiyan, aur ek maachis. Har rassi, poora 1 ghanta jalti hai. Par barabar nahi jalti, kahin tez, kahin dheere. Aadhi rassi jalne ka matlab, aadha ghanta nahi. Aur Raju ko, theek 45 minute naapne hain. Kyunki khazane ka darwaza, theek 45 minute baad, sirf 1 minute ke liye khulega. Ek minute bhi aage-peeche hua, to darwaza hamesha ke liye band. To batao, Raju in 2 rassiyon se, theek 45 minute kaise naapega? Jawab aur tareeka, comment karo. Sahi tareeke walon ka naam, part 2 mein. Follow karo!`;

export const HORROR_TAGGED_SAMPLE_SCRIPT = `[breathless] मैं ज़मीन पर गिर पड़ा। [shakily] रूही ने मेरा कंधा थामा। [somber] काका बहुत देर तक कुछ नहीं बोले। [sighs] फिर उन्होंने कहा, "चलो, तुम्हें कुछ दिखाता हूँ।" वो मुझे हवेली के पुस्तकालय में ले गए। [softly] धूल से भरी अलमारियाँ। उन्होंने एक पुराना अख़बार निकाला। पीला पड़ा हुआ, किनारे फटे हुए। [slowly] हेडलाइन थी: "हवेली में पाँच मेहमानों की संदिग्ध मौत। एक बच्चा लापता।" नीचे एक धुँधली तस्वीर थी। [gasps] एक बच्चा, जिसके कंधे पर बैग था। [voice trembling] वो मैं ही था। आरव। मेरे गले में शब्द अटक गए। [whispers] "तो... तो मैं..." [firmly] "तुम वो लापता बच्चा हो," काका ने कहा। "तुम तब आठ साल के थे। अपने माँ-बाप के साथ यहाँ ठहरे थे।" [confused] मुझे कुछ याद नहीं आ रहा था। बस सिर में तेज़ दर्द उठा। तभी मेरी नज़र अख़बार के आख़िरी कोने पर पड़ी। [hesitantly] छोटे अक्षरों में लिखा था: "रिपोर्ट: रघुनाथ सिंह राठौड़।"

काका ने पुस्तकालय की एक अलमारी खिसकाई। पीछे एक गुप्त सीढ़ी थी, नीचे तहख़ाने की तरफ़।

हम तीनों उतरे। [hushed] हवा में सीलन थी, और एक अजीब सी मीठी महक। जैसे बरसों पुराना इत्र।

तहख़ाने के बीचोंबीच पाँच गड्ढे थे। कुओं जैसे गहरे। और हर गड्ढे के किनारे पर कुछ रखा था। एक डायरी। एक कलाई घड़ी। एक पुरानी तस्वीर। एक चश्मा। एक छोटा सा खिलौना।

पाँच मेहमानों की निशानियाँ।

मैंने काका की तरफ़ देखा। [accusingly] "आपने उन्हें मार दिया।"

"नहीं," काका ने काँपती आवाज़ में कहा। [sadly] "मारा नहीं। कैद किया। उनकी रूहों को।"

फिर वो फूट-फूटकर रो पड़े।

[somber] "इस हवेली पर एक श्राप है, आरव। हर सैंतीस साल में पाँच इंसानों की बलि नहीं दी गई, तो पूरे गाँव की मौत होगी। हर घर, हर बच्चा। मैंने किसी को मरने नहीं दिया। मैंने उनकी रूहों को यहाँ रोककर रखा, ताकि श्राप शांत रहे।"

उनके हाथ काँप रहे थे। [desperately] "मैं बुरा आदमी नहीं हूँ बेटा। मैं मजबूर हूँ। तीस साल से मैं ये बोझ उठा रहा हूँ।"

उस पल मैंने उन्हें नफ़रत से नहीं, तरस से देखा। [quietly] एक बूढ़ा बाप, जिसने पूरे गाँव के लिए ख़ुद को शैतान बना लिया।

और मैं तुम सबको बताऊँ... [intense] उस पल मुझे यक़ीन हो गया कि सच यही है।

पर जब मैंने रूही की तरफ़ देखा, [chills] वो मुस्कुरा रही थी। एक ऐसी मुस्कान, जो आठ साल की बच्ची के चेहरे पर नहीं होनी चाहिए।

मैंने काका का हाथ थामा। [determinedly] "हम ये बलि रोकेंगे। कोई दूसरा रास्ता होगा। श्राप तोड़ने का कोई तरीक़ा तो होगा।"

हमने रात भर हवेली के पुराने काग़ज़ खँगाले। और सुबह होते-होते हमें एक तरीक़ा मिल गया। [excitedly] पाँचों निशानियों को पूरब के कुएँ में एक साथ डालना, सूरज की पहली किरण के साथ।

हमने वही किया। पाँचों चीज़ें उठाईं। कुएँ तक पहुँचे। और जैसे ही सूरज की किरण आँगन में गिरी, हमने सब कुछ अंदर फेंक दिया।

एक पल को सब शांत हो गया। हवा रुक गई। [breathless] फिर कुएँ से एक रोशनी उठी, सफ़ेद, तेज़।

काका ने आँखें मूँद लीं। [relieved] "ख़त्म हो गया... श्राप ख़त्म।"

पर तभी पीछे से एक छोटी सी हँसी गूँजी।

रूही।

"काका," उसने कहा, [eerie] "आपने कभी सोचा नहीं कि श्राप के बारे में आपको किसने बताया था?"

काका का चेहरा सफ़ेद पड़ गया।

"मैंने," रूही ने कहा। "मैंने आपको बताया था। उन्नीस सौ सत्तासी में। जब मैं मर चुकी थी।"

हवेली की सारी खिड़कियाँ एक साथ खुल गईं।

[menacingly] "श्राप कभी था ही नहीं। मुझे सिर्फ़ ज़िंदा रहना था। और हवेली को भी। आप सबने मेरे लिए पाँच-पाँच रूहें जमा कीं।"

अब वो कुआँ... उसकी रोशनी रूही की तरफ़ मुड़ रही थी।

हवेली काँप रही थी। दीवारों से धुआँ उठ रहा था, और रूही हवा में ऊपर उठती जा रही थी।

काका ज़मीन पर घुटनों के बल बैठे थे। [broken] "मैंने एक राक्षस पाला... मैंने तीस साल एक राक्षस के लिए..."

मैं उनके पास भागा। [panicked] पर मेरे पैर ज़मीन पर नहीं टिक रहे थे। मैंने अपने हाथ देखे। वो धुँधले हो रहे थे।

रूही मेरे सामने आई। उसकी आवाज़ अब किसी बच्ची की नहीं थी। [chilling] "तुम्हें अब तक समझ नहीं आया, आरव? तुम कल नहीं आए थे। तुम हर बार आते हो। हर सैंतीस साल में।"

उसने मेरी ओर झुककर फुसफुसाया, [sinister] "और हर बार... कोई देख रहा होता है।"

फिर मैंने सीधे कैमरे की तरफ़ देखा।

हाँ, आपकी तरफ़।

[serious] यह वीडियो आप तीसरी बार देख रहे हैं।

पहली बार आपने काका पर भरोसा किया। दूसरी बार, रूही पर। और आज रात... आप मुझ पर भरोसा कर रहे हैं।

आपको क्या लगता है, मैं कौन हूँ?

रजिस्टर में अब एक नया नाम लिखा जा चुका है। पाँचवाँ नाम।

[ominous] और वो नाम... आपका है।

स्क्रीन पर देखिए। आपके फ़ोन की स्क्रीन में आपका अपना चेहरा दिखाई दे रहा है।

[coldly] अब आप भी इस हवेली के मेहमान हैं।

[long pause]

तो अगली बार जब रात के तीन बजे आपको कोई आवाज़ सुनाई दे... [whispers] तो दरवाज़ा मत खोलना।`;

export const SAMPLE_SCRIPTS: SampleScript[] = [
  {
    id: 'horror-haveli',
    title: 'Horror Story: Haveli Ka Raaz (Tagged)',
    language: 'hindi',
    presetId: 'horror-voice',
    text: HORROR_TAGGED_SAMPLE_SCRIPT,
  },
  {
    id: 'raju-riddle',
    title: 'Raju 45-Min Rope Riddle (Video Script)',
    language: 'hinglish',
    presetId: 'video-narrator',
    text: REFERENCE_VIDEO_TRANSCRIPT,
  },
  {
    id: 'hindi-finance',
    title: 'Hindi Finance & Numbers (Devanagari)',
    language: 'hindi',
    presetId: 'hindi-samachar',
    text: `नमस्कार दोस्तों। अगर आप 2026 में हर महीने ₹5,000 की बचत करते हैं और आपको 12.5% का सालाना रिटर्न मिलता है, तो 15 साल बाद आपकी कुल रकम ₹25,68,000 से ज़्यादा हो सकती है। सिर्फ़ 1 सही फ़ैसला आपके भविष्य को बदल सकता है।`,
  },
  {
    id: 'english-puzzle',
    title: 'English Vault Puzzle with Numbers',
    language: 'english',
    presetId: 'english-explainer',
    text: `Raju has no watch and no phone. He only has 2 ropes and 1 matchbox. Each rope burns for exactly 60 minutes, but unevenly. The vault opens at 10:45 AM for just 1 minute. How can he measure 45 minutes with 100% accuracy?`,
  },
  {
    id: 'dual-podcast',
    title: 'Dual-Speaker Hindi-English Dialogue',
    language: 'hinglish',
    presetId: 'video-narrator',
    isDualSpeaker: true,
    text: `Rohan: Kya tumhe pata hai Raju ke paas sirf 2 rassiyan thin aur use theek 45 minute naapne the?\nMeera: Haan! Pehli rassi ko dono taraf se jala kar 30 minute aur doosri rassi se baaki ke 15 minute naap sakte hain. Total 45 minute bilkul exact!`,
  },
];
