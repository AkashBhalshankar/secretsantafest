// Reveal-page and share-message strings in English, Hindi and Telugu.
// Please have a native speaker review wording before wide launch.
import { MORE_LANGS, MORE_MESSAGES } from './i18n-more.js';
import { EMAIL_MESSAGES } from './i18n-email.js';

export const LANGS = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు', ...MORE_LANGS };

const BASE_MESSAGES = {
  en: {
    greet: 'Ho ho ho, {name}! Someone special is waiting for you.',
    greetEvent: 'Ho ho ho, {name}! Your {event} surprise is here.',
    tap: 'Shhh... a name is hiding in the gift. Tap to find out!',
    drum: 'Shaking the gift...',
    shh: 'Shhh. Keep it a secret and make their day.',
    youAre: 'Your person is',
    budget: 'Budget',
    date: 'Reveal date',
    notes: 'Notes',
    wishlist: "{name}'s wishlist",
    share: 'Share a card (hides the name)',
    secret: "This link is your secret. Don't share it.",
    brokenTitle: 'This link looks broken',
    brokenText: 'It may have been cut off when copied. Ask your organizer to send it again.',
    aiBtn: 'Need gift ideas? Get suggestions',
    waMsg: "Hi {name}! \u{1F385} Your Secret Santa is ready. Open your private link (don't share it): {link}",
    waMsgEvent: "Hi {name}! \u{1F385} Your Secret Santa for {event} is ready. Open your private link (don't share it): {link}",
    waBudget: 'Budget: ₹{budget}.',
    cardTitle: "I'm a Secret Santa!",
    cardSub: 'Guess who my giftee is?',
    mailSubject: 'Your Secret Santa is ready',
    mailSubjectEvent: '{event}: your Secret Santa is ready',
  },
  hi: {
    greet: 'नमस्ते {name}, आपका सीक्रेट सैंटा तैयार है।',
    greetEvent: 'नमस्ते {name}, {event} के लिए आपका सीक्रेट सैंटा तैयार है।',
    tap: 'यह जानने के लिए गिफ्ट पर टैप करें कि आप किसे गिफ्ट देंगे।',
    drum: "थैला हिलाया जा रहा है...",
    shh: "श्श्श... इसे राज़ रखें और उनका दिन बना दें।",
    youAre: 'आप इनके सीक्रेट सैंटा हैं',
    budget: 'बजट',
    date: 'खुलासे की तारीख',
    notes: 'नोट्स',
    wishlist: '{name} की विशलिस्ट',
    share: 'कार्ड शेयर करें (नाम छिपा रहेगा)',
    secret: 'यह लिंक आपका राज़ है। इसे किसी से शेयर न करें।',
    brokenTitle: 'यह लिंक सही नहीं लग रहा',
    brokenText: 'कॉपी करते समय लिंक कट गया होगा। अपने ऑर्गनाइज़र से दोबारा भेजने को कहें।',
    aiBtn: 'गिफ्ट आइडिया चाहिए? AI सैंटा से पूछें',
    waMsg: 'नमस्ते {name}! \u{1F385} आपका सीक्रेट सैंटा तैयार है। अपना निजी लिंक खोलें (किसी से शेयर न करें): {link}',
    waMsgEvent: 'नमस्ते {name}! \u{1F385} {event} के लिए आपका सीक्रेट सैंटा तैयार है। अपना निजी लिंक खोलें (किसी से शेयर न करें): {link}',
    waBudget: 'बजट: ₹{budget}।',
    cardTitle: 'मैं एक सीक्रेट सैंटा हूँ!',
    cardSub: 'अंदाज़ा लगाओ, मेरा गिफ्टी कौन है?',
    mailSubject: 'आपका सीक्रेट सैंटा तैयार है',
    mailSubjectEvent: '{event}: आपका सीक्रेट सैंटा तैयार है',
  },
  te: {
    greet: 'నమస్కారం {name}, మీ సీక్రెట్ శాంటా సిద్ధంగా ఉంది.',
    greetEvent: 'నమస్కారం {name}, {event} కోసం మీ సీక్రెట్ శాంటా సిద్ధంగా ఉంది.',
    tap: 'మీరు ఎవరికి గిఫ్ట్ ఇస్తున్నారో చూడటానికి గిఫ్ట్‌పై నొక్కండి.',
    drum: "సంచిని ఊపుతున్నాం...",
    shh: "ష్... రహస్యంగా ఉంచండి, వారి రోజును ఆనందమయం చేయండి.",
    youAre: 'మీరు వీరికి సీక్రెట్ శాంటా',
    budget: 'బడ్జెట్',
    date: 'వెల్లడి తేదీ',
    notes: 'గమనికలు',
    wishlist: '{name} విష్‌లిస్ట్',
    share: 'కార్డ్ షేర్ చేయండి (పేరు దాచబడుతుంది)',
    secret: 'ఈ లింక్ మీ రహస్యం. దీన్ని ఎవరితోనూ పంచుకోకండి.',
    brokenTitle: 'ఈ లింక్ సరిగా లేదు',
    brokenText: 'కాపీ చేసేటప్పుడు లింక్ తెగిపోయి ఉండవచ్చు. మీ ఆర్గనైజర్‌ను మళ్లీ పంపమని అడగండి.',
    aiBtn: 'గిఫ్ట్ ఐడియాలు కావాలా? AI శాంటాను అడగండి',
    waMsg: 'నమస్కారం {name}! \u{1F385} మీ సీక్రెట్ శాంటా సిద్ధంగా ఉంది. మీ ప్రైవేట్ లింక్ తెరవండి (ఎవరితోనూ పంచుకోకండి): {link}',
    waMsgEvent: 'నమస్కారం {name}! \u{1F385} {event} కోసం మీ సీక్రెట్ శాంటా సిద్ధంగా ఉంది. మీ ప్రైవేట్ లింక్ తెరవండి (ఎవరితోనూ పంచుకోకండి): {link}',
    waBudget: 'బడ్జెట్: ₹{budget}.',
    cardTitle: 'నేను ఒక సీక్రెట్ శాంటా!',
    cardSub: 'నా గిఫ్టీ ఎవరో ఊహించండి?',
    mailSubject: 'మీ సీక్రెట్ శాంటా సిద్ధంగా ఉంది',
    mailSubjectEvent: '{event}: మీ సీక్రెట్ శాంటా సిద్ధంగా ఉంది',
  },
};

const ALL = { ...BASE_MESSAGES, ...MORE_MESSAGES };
export const MESSAGES = Object.fromEntries(Object.keys(ALL).map((l) => [l, { ...ALL[l], ...EMAIL_MESSAGES[l] }]));

/** Translate with {placeholders}. Falls back to English for an unknown language or missing key. */
export function t(lang, key, vars = {}) {
  const s = MESSAGES[lang]?.[key] ?? MESSAGES.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

export const isLang = (l) => Object.prototype.hasOwnProperty.call(LANGS, l);
