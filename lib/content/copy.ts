/**
 * Fallback copy used when Gemini is unavailable. Kannada and Hindi are to be reviewed by a native speaker.
 * Every string is filled only from our engine's findings and the extracted facts. No new facts.
 */
import { inr } from "@/lib/format";
import type { Explanation, Extracted, Finding, Lang, ReasonType, Verdict } from "@/lib/types";

type T = { title: string; body: string };
type Copy = Record<string, Record<Lang, T>>;

const FINDING_COPY: Copy = {
  five_year: {
    en: {
      title: "Your policy has run for over 5 years",
      body: "Your cover has run for {years} years without a break. After 5 years, they can't reject for non-disclosure unless they prove fraud.",
    },
    kn: {
      title: "ನಿಮ್ಮ ಪಾಲಿಸಿ 5 ವರ್ಷಕ್ಕಿಂತ ಹೆಚ್ಚು ನಡೆದಿದೆ",
      body: "ನಿಮ್ಮ ವಿಮೆ {years} ವರ್ಷಗಳಿಂದ ತಡೆಯಿಲ್ಲದೆ ನಡೆದಿದೆ. 5 ವರ್ಷಗಳ ನಂತರ, ವಂಚನೆ ಸಾಬೀತಾಗದೆ ‘ಮಾಹಿತಿ ಮುಚ್ಚಿಟ್ಟಿದ್ದೀರಿ’ ಎಂದು ತಿರಸ್ಕರಿಸುವಂತಿಲ್ಲ.",
    },
    hi: {
      title: "आपकी पॉलिसी 5 साल से ज़्यादा चली है",
      body: "आपका बीमा {years} साल से बिना रुके चल रहा है। 5 साल बाद, धोखाधड़ी साबित किए बिना ‘जानकारी छिपाई’ कहकर क्लेम रिजेक्ट नहीं किया जा सकता।",
    },
  },
  no_fraud: {
    en: { title: "They name no fraud", body: "The letter gives no proof that you hid anything on purpose." },
    kn: {
      title: "ಅವರು ಯಾವುದೇ ವಂಚನೆಯನ್ನು ಹೇಳಿಲ್ಲ",
      body: "ನೀವು ಉದ್ದೇಶಪೂರ್ವಕವಾಗಿ ಏನನ್ನಾದರೂ ಮುಚ್ಚಿಟ್ಟಿದ್ದೀರಿ ಎಂಬುದಕ್ಕೆ ಪತ್ರದಲ್ಲಿ ಯಾವುದೇ ಪುರಾವೆ ಇಲ್ಲ.",
    },
    hi: { title: "उन्होंने कोई धोखाधड़ी नहीं बताई", body: "पत्र में कोई सबूत नहीं है कि आपने जानबूझकर कुछ छिपाया।" },
  },
  five_year_fraud: {
    en: {
      title: "They claim fraud. Ask for the proof.",
      body: "Your cover has run for {years} years. After 5 years, only proven fraud allows this. Ask them to show the proof in writing.",
    },
    kn: {
      title: "ಅವರು ವಂಚನೆ ಎನ್ನುತ್ತಾರೆ. ಪುರಾವೆ ಕೇಳಿ.",
      body: "ನಿಮ್ಮ ವಿಮೆ {years} ವರ್ಷಗಳಿಂದ ನಡೆದಿದೆ. 5 ವರ್ಷಗಳ ನಂತರ, ಸಾಬೀತಾದ ವಂಚನೆ ಮಾತ್ರ ಇದಕ್ಕೆ ಅವಕಾಶ ನೀಡುತ್ತದೆ. ಪುರಾವೆಯನ್ನು ಲಿಖಿತವಾಗಿ ಕೇಳಿ.",
    },
    hi: {
      title: "वे धोखाधड़ी कहते हैं। सबूत माँगें।",
      body: "आपका बीमा {years} साल से चल रहा है। 5 साल बाद सिर्फ़ साबित धोखाधड़ी पर ही ऐसा हो सकता है। लिखित में सबूत माँगें।",
    },
  },
  ped_cap: {
    en: {
      title: "Your waiting period is already over",
      body: "You have {months} months of cover. The waiting period for old illnesses is {period} months at most.",
    },
    kn: {
      title: "ನಿಮ್ಮ ಕಾಯುವ ಅವಧಿ ಈಗಾಗಲೇ ಮುಗಿದಿದೆ",
      body: "ನಿಮಗೆ {months} ತಿಂಗಳ ವಿಮೆ ಇದೆ. ಹಳೆಯ ಕಾಯಿಲೆಗಳ ಕಾಯುವ ಅವಧಿ ಗರಿಷ್ಠ {period} ತಿಂಗಳು.",
    },
    hi: {
      title: "आपकी वेटिंग अवधि पहले ही पूरी हो चुकी है",
      body: "आपके पास {months} महीने का बीमा है। पुरानी बीमारी की वेटिंग अवधि ज़्यादा से ज़्यादा {period} महीने है।",
    },
  },
  accident_waiting: {
    en: {
      title: "Accidents don't have a waiting period",
      body: "The hospital says this was an accident. Most policies cover accidents from day one. Ask them to check.",
    },
    kn: {
      title: "ಅಪಘಾತಗಳಿಗೆ ಕಾಯುವ ಅವಧಿ ಇಲ್ಲ",
      body: "ಇದು ಅಪಘಾತ ಎಂದು ಆಸ್ಪತ್ರೆ ಹೇಳುತ್ತದೆ. ಹೆಚ್ಚಿನ ಪಾಲಿಸಿಗಳು ಮೊದಲ ದಿನದಿಂದಲೇ ಅಪಘಾತಗಳನ್ನು ಒಳಗೊಳ್ಳುತ್ತವೆ.",
    },
    hi: {
      title: "दुर्घटना पर वेटिंग अवधि लागू नहीं होती",
      body: "अस्पताल कहता है कि यह दुर्घटना थी। ज़्यादातर पॉलिसी पहले दिन से दुर्घटना कवर करती हैं।",
    },
  },
  unrelated_illness: {
    en: {
      title: "{diagnosis} has nothing to do with {illness}",
      body: "Your treatment was for {diagnosis}. The letter doesn't say how {illness} caused it.",
    },
    kn: {
      title: "{diagnosis}ಗೂ {illness}ಗೂ ಸಂಬಂಧವಿಲ್ಲ",
      body: "ನಿಮ್ಮ ಚಿಕಿತ್ಸೆ {diagnosis}ಗಾಗಿ. {illness} ಇದಕ್ಕೆ ಹೇಗೆ ಕಾರಣ ಎಂದು ಪತ್ರ ಹೇಳುವುದಿಲ್ಲ.",
    },
    hi: {
      title: "{diagnosis} का {illness} से कोई संबंध नहीं",
      body: "आपका इलाज {diagnosis} के लिए था। पत्र यह नहीं बताता कि {illness} से यह कैसे हुआ।",
    },
  },
  relation_unclear: {
    en: {
      title: "Ask how {illness} caused this",
      body: "It is not clear that your treatment is linked to {illness}. Ask them to explain the link in writing.",
    },
    kn: { title: "{illness} ಇದಕ್ಕೆ ಹೇಗೆ ಕಾರಣ ಎಂದು ಕೇಳಿ", body: "ನಿಮ್ಮ ಚಿಕಿತ್ಸೆಗೂ {illness}ಗೂ ಸಂಬಂಧ ಸ್ಪಷ್ಟವಿಲ್ಲ. ಲಿಖಿತವಾಗಿ ವಿವರಿಸಲು ಕೇಳಿ." },
    hi: {
      title: "पूछें कि {illness} से यह कैसे हुआ",
      body: "यह साफ़ नहीं है कि आपका इलाज {illness} से जुड़ा है। लिखित में समझाने को कहें।",
    },
  },
  room_rent_whole_bill: {
    en: {
      title: "Medicines and implants can't be cut this way",
      body: "A room-rent cut should only touch room-linked charges. Ask for an item-wise breakup of the cut.",
    },
    kn: {
      title: "ಔಷಧಿ ಮತ್ತು ಇಂಪ್ಲಾಂಟ್‌ಗಳನ್ನು ಹೀಗೆ ಕಡಿತ ಮಾಡುವಂತಿಲ್ಲ",
      body: "ಕೊಠಡಿ ಬಾಡಿಗೆ ಕಡಿತವು ಕೊಠಡಿಗೆ ಸಂಬಂಧಿಸಿದ ಶುಲ್ಕಗಳಿಗೆ ಮಾತ್ರ. ಕಡಿತದ ವಿವರವಾದ ಪಟ್ಟಿ ಕೇಳಿ.",
    },
    hi: {
      title: "दवाइयों और इम्प्लांट पर ऐसे कटौती नहीं हो सकती",
      body: "रूम-रेंट की कटौती सिर्फ़ कमरे से जुड़े खर्चों पर होनी चाहिए। कटौती का आइटम-वार ब्योरा माँगें।",
    },
  },
  room_cap_higher: {
    en: { title: "Your room limit may be higher", body: "Your schedule allows {allowed} a day. They used {used}." },
    kn: { title: "ನಿಮ್ಮ ಕೊಠಡಿ ಮಿತಿ ಹೆಚ್ಚಿರಬಹುದು", body: "ನಿಮ್ಮ ಶೆಡ್ಯೂಲ್ ದಿನಕ್ಕೆ {allowed} ಅನುಮತಿಸುತ್ತದೆ. ಅವರು {used} ಬಳಸಿದ್ದಾರೆ." },
    hi: {
      title: "आपकी कमरे की सीमा ज़्यादा हो सकती है",
      body: "आपका शेड्यूल रोज़ {allowed} की अनुमति देता है। उन्होंने {used} लगाया।",
    },
  },
  missing_docs: {
    en: {
      title: "Missing papers can be sent later",
      body: "Ask them to list exactly which papers they need. Then ask them to reopen the claim.",
    },
    kn: {
      title: "ಕಾಣೆಯಾದ ದಾಖಲೆಗಳನ್ನು ನಂತರ ಕಳುಹಿಸಬಹುದು",
      body: "ಯಾವ ದಾಖಲೆಗಳು ಬೇಕು ಎಂದು ಪಟ್ಟಿ ಮಾಡಲು ಕೇಳಿ. ನಂತರ ಕ್ಲೇಮ್ ಮತ್ತೆ ತೆರೆಯಲು ಕೇಳಿ.",
    },
    hi: { title: "छूटे काग़ज़ बाद में भेजे जा सकते हैं", body: "उनसे पूछें कि ठीक-ठीक कौन से काग़ज़ चाहिए। फिर क्लेम दोबारा खोलने को कहें।" },
  },
  non_payable: {
    en: {
      title: "Ask for the list of items they cut",
      body: "They say some items are not payable. Ask for an item-wise list, with the policy line for each.",
    },
    kn: {
      title: "ಕಡಿತ ಮಾಡಿದ ವಸ್ತುಗಳ ಪಟ್ಟಿ ಕೇಳಿ",
      body: "ಕೆಲವು ವಸ್ತುಗಳಿಗೆ ಪಾವತಿ ಇಲ್ಲ ಎನ್ನುತ್ತಾರೆ. ಪ್ರತಿಯೊಂದಕ್ಕೂ ಪಾಲಿಸಿಯ ಸಾಲಿನೊಂದಿಗೆ ಪಟ್ಟಿ ಕೇಳಿ.",
    },
    hi: {
      title: "काटी गई चीज़ों की सूची माँगें",
      body: "वे कहते हैं कुछ चीज़ें देय नहीं हैं। हर चीज़ के लिए पॉलिसी की लाइन के साथ सूची माँगें।",
    },
  },
  medical_necessity: {
    en: {
      title: "Your doctor decided you needed this",
      body: "They say the stay was not needed. A note from your doctor can answer this.",
    },
    kn: {
      title: "ನಿಮಗೆ ಇದು ಬೇಕು ಎಂದು ವೈದ್ಯರು ನಿರ್ಧರಿಸಿದರು",
      body: "ಆಸ್ಪತ್ರೆ ವಾಸ ಬೇಕಿರಲಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ. ನಿಮ್ಮ ವೈದ್ಯರ ಪತ್ರ ಇದಕ್ಕೆ ಉತ್ತರ ನೀಡಬಹುದು.",
    },
    hi: {
      title: "आपके डॉक्टर ने तय किया कि यह ज़रूरी था",
      body: "वे कहते हैं भर्ती ज़रूरी नहीं थी। आपके डॉक्टर का नोट इसका जवाब दे सकता है।",
    },
  },
  vague_reason: {
    en: {
      title: "They don't name the exact rule",
      body: "The letter does not quote a clause from your policy. You can ask for the exact clause in writing.",
    },
    kn: {
      title: "ಅವರು ನಿಖರ ನಿಯಮವನ್ನು ಹೇಳಿಲ್ಲ",
      body: "ಪತ್ರವು ನಿಮ್ಮ ಪಾಲಿಸಿಯ ಯಾವುದೇ ಷರತ್ತನ್ನು ಉಲ್ಲೇಖಿಸಿಲ್ಲ. ನಿಖರ ಷರತ್ತನ್ನು ಲಿಖಿತವಾಗಿ ಕೇಳಬಹುದು.",
    },
    hi: {
      title: "उन्होंने सही नियम नहीं बताया",
      body: "पत्र में आपकी पॉलिसी का कोई क्लॉज़ नहीं लिखा है। आप लिखित में सही क्लॉज़ माँग सकते हैं।",
    },
  },
  unclear_reason: {
    en: {
      title: "The reason is not clear",
      body: "Their letter can be read in more than one way. Ask them to explain the reason in plain words.",
    },
    kn: { title: "ಕಾರಣ ಸ್ಪಷ್ಟವಿಲ್ಲ", body: "ಅವರ ಪತ್ರವನ್ನು ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ರೀತಿಯಲ್ಲಿ ಓದಬಹುದು. ಸರಳ ಪದಗಳಲ್ಲಿ ವಿವರಿಸಲು ಕೇಳಿ." },
    hi: { title: "कारण साफ़ नहीं है", body: "उनके पत्र को एक से ज़्यादा तरह से पढ़ा जा सकता है। आसान शब्दों में कारण समझाने को कहें।" },
  },
  clear_exclusion: {
    en: {
      title: "This treatment is excluded in plain words",
      body: "Your policy lists it under things it will not pay for.",
    },
    kn: { title: "ಈ ಚಿಕಿತ್ಸೆಯನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಹೊರಗಿಡಲಾಗಿದೆ", body: "ನಿಮ್ಮ ಪಾಲಿಸಿ ಇದನ್ನು ಪಾವತಿಸದ ವಿಷಯಗಳ ಪಟ್ಟಿಯಲ್ಲಿ ಇರಿಸಿದೆ." },
    hi: { title: "यह इलाज साफ़ शब्दों में बाहर रखा गया है", body: "आपकी पॉलिसी इसे उन चीज़ों में गिनती है जिनका भुगतान नहीं होता।" },
  },
  exclusion_mismatch: {
    en: {
      title: "The exclusion may not fit your treatment",
      body: "The rule they quote is about something else. Ask them to explain how it applies.",
    },
    kn: {
      title: "ಈ ಹೊರಗಿಡುವಿಕೆ ನಿಮ್ಮ ಚಿಕಿತ್ಸೆಗೆ ಹೊಂದದಿರಬಹುದು",
      body: "ಅವರು ಉಲ್ಲೇಖಿಸಿದ ನಿಯಮ ಬೇರೆ ವಿಷಯದ ಬಗ್ಗೆ. ಅದು ಹೇಗೆ ಅನ್ವಯಿಸುತ್ತದೆ ಎಂದು ಕೇಳಿ.",
    },
    hi: {
      title: "यह एक्सक्लूज़न आपके इलाज पर शायद लागू नहीं होता",
      body: "जिस नियम का वे हवाला देते हैं वह किसी और चीज़ के बारे में है। पूछें कि यह कैसे लागू होता है।",
    },
  },
  policy_supports: {
    en: {
      title: "Your policy seems to support their decision",
      body: "We found no rule that goes against it. You can still ask them to review it.",
    },
    kn: {
      title: "ನಿಮ್ಮ ಪಾಲಿಸಿ ಅವರ ನಿರ್ಧಾರವನ್ನು ಬೆಂಬಲಿಸುವಂತಿದೆ",
      body: "ಇದಕ್ಕೆ ವಿರುದ್ಧವಾದ ಯಾವುದೇ ನಿಯಮ ನಮಗೆ ಸಿಗಲಿಲ್ಲ. ಆದರೂ ಮರುಪರಿಶೀಲನೆ ಕೇಳಬಹುದು.",
    },
    hi: {
      title: "आपकी पॉलिसी उनके फ़ैसले का समर्थन करती लगती है",
      body: "हमें इसके ख़िलाफ़ कोई नियम नहीं मिला। फिर भी आप दोबारा जाँच माँग सकते हैं।",
    },
  },
};

export function fill(s: string, params?: Record<string, string | number>): string {
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (_m, k: string) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
}

export function findingText(fd: Finding, lang: Lang): T {
  const c = FINDING_COPY[fd.key]?.[lang];
  if (!c) return { title: fd.title, body: fd.explanation };
  const t = fill(c.title, fd.params);
  return { title: t.charAt(0).toUpperCase() + t.slice(1), body: fill(c.body, fd.params) };
}

/** Two-line meaning per reason type, used when Gemini can't write one. */
const MEANING: Record<ReasonType, Record<Lang, string>> = {
  non_disclosure: {
    en: "They say you did not tell them about an old illness when you bought the policy. So they will not pay this claim.",
    kn: "ಪಾಲಿಸಿ ಖರೀದಿಸುವಾಗ ಹಳೆಯ ಕಾಯಿಲೆಯ ಬಗ್ಗೆ ನೀವು ಹೇಳಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ. ಅದಕ್ಕಾಗಿ ಈ ಕ್ಲೇಮ್ ಪಾವತಿಸುವುದಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ.",
    hi: "वे कहते हैं कि पॉलिसी लेते समय आपने पुरानी बीमारी के बारे में नहीं बताया। इसलिए वे यह क्लेम नहीं देंगे।",
  },
  ped_waiting: {
    en: "They say this illness started before you bought the policy. They say its waiting period is not over yet.",
    kn: "ಈ ಕಾಯಿಲೆ ಪಾಲಿಸಿ ಖರೀದಿಸುವ ಮೊದಲೇ ಇತ್ತು ಎನ್ನುತ್ತಾರೆ. ಅದರ ಕಾಯುವ ಅವಧಿ ಇನ್ನೂ ಮುಗಿದಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ.",
    hi: "वे कहते हैं कि यह बीमारी पॉलिसी लेने से पहले की है। वे कहते हैं इसकी वेटिंग अवधि अभी पूरी नहीं हुई।",
  },
  initial_waiting: {
    en: "They say you claimed too soon after buying the policy. New policies have a short waiting period.",
    kn: "ಪಾಲಿಸಿ ಖರೀದಿಸಿದ ಸ್ವಲ್ಪ ಸಮಯದಲ್ಲೇ ಕ್ಲೇಮ್ ಮಾಡಿದ್ದೀರಿ ಎನ್ನುತ್ತಾರೆ. ಹೊಸ ಪಾಲಿಸಿಗಳಿಗೆ ಸಣ್ಣ ಕಾಯುವ ಅವಧಿ ಇರುತ್ತದೆ.",
    hi: "वे कहते हैं कि आपने पॉलिसी लेने के तुरंत बाद क्लेम किया। नई पॉलिसी में थोड़ी वेटिंग अवधि होती है।",
  },
  exclusion: {
    en: "They say your policy never pays for this kind of treatment. They call it an exclusion.",
    kn: "ನಿಮ್ಮ ಪಾಲಿಸಿ ಈ ರೀತಿಯ ಚಿಕಿತ್ಸೆಗೆ ಎಂದಿಗೂ ಪಾವತಿಸುವುದಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ. ಅದನ್ನು ಹೊರಗಿಡುವಿಕೆ ಎನ್ನುತ್ತಾರೆ.",
    hi: "वे कहते हैं कि आपकी पॉलिसी इस तरह के इलाज का कभी भुगतान नहीं करती। वे इसे एक्सक्लूज़न कहते हैं।",
  },
  room_rent_proportionate: {
    en: "Your room cost more than your plan allows. So they cut a share of every charge on the bill, not just the room.",
    kn: "ನಿಮ್ಮ ಕೊಠಡಿ ಬಾಡಿಗೆ ಯೋಜನೆಯ ಮಿತಿಗಿಂತ ಹೆಚ್ಚಿತ್ತು. ಅದಕ್ಕಾಗಿ ಕೊಠಡಿ ಮಾತ್ರವಲ್ಲ, ಬಿಲ್‌ನ ಪ್ರತಿಯೊಂದು ಶುಲ್ಕದಲ್ಲೂ ಕಡಿತ ಮಾಡಿದ್ದಾರೆ.",
    hi: "आपके कमरे का किराया प्लान की सीमा से ज़्यादा था। इसलिए उन्होंने सिर्फ़ कमरे पर नहीं, बिल के हर खर्च पर कटौती की।",
  },
  non_payable_items: {
    en: "They paid most of the bill. They say some items on it are not covered.",
    kn: "ಅವರು ಬಿಲ್‌ನ ಹೆಚ್ಚಿನ ಭಾಗ ಪಾವತಿಸಿದ್ದಾರೆ. ಕೆಲವು ವಸ್ತುಗಳಿಗೆ ವಿಮೆ ಇಲ್ಲ ಎನ್ನುತ್ತಾರೆ.",
    hi: "उन्होंने बिल का ज़्यादातर हिस्सा दिया। वे कहते हैं कुछ चीज़ें कवर नहीं हैं।",
  },
  missing_documents: {
    en: "They say some papers were not sent. So they closed or held the claim.",
    kn: "ಕೆಲವು ದಾಖಲೆಗಳನ್ನು ಕಳುಹಿಸಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ. ಅದಕ್ಕಾಗಿ ಕ್ಲೇಮ್ ಮುಚ್ಚಿದ್ದಾರೆ ಅಥವಾ ತಡೆಹಿಡಿದಿದ್ದಾರೆ.",
    hi: "वे कहते हैं कुछ काग़ज़ नहीं भेजे गए। इसलिए उन्होंने क्लेम बंद या रोक दिया।",
  },
  not_medically_necessary: {
    en: "They say you did not need to stay in hospital. So they will not pay for it.",
    kn: "ನೀವು ಆಸ್ಪತ್ರೆಯಲ್ಲಿ ಇರಬೇಕಾಗಿರಲಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ. ಅದಕ್ಕಾಗಿ ಪಾವತಿಸುವುದಿಲ್ಲ ಎನ್ನುತ್ತಾರೆ.",
    hi: "वे कहते हैं कि आपको अस्पताल में भर्ती होने की ज़रूरत नहीं थी। इसलिए वे भुगतान नहीं करेंगे।",
  },
  other: {
    en: "They did not pay all of your claim. Their reason is not clear from the letter.",
    kn: "ಅವರು ನಿಮ್ಮ ಸಂಪೂರ್ಣ ಕ್ಲೇಮ್ ಪಾವತಿಸಿಲ್ಲ. ಪತ್ರದಿಂದ ಅವರ ಕಾರಣ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ.",
    hi: "उन्होंने आपका पूरा क्लेम नहीं दिया। पत्र से उनका कारण साफ़ नहीं है।",
  },
};

const TERMS: Partial<Record<ReasonType, Record<Lang, { word: string; meaning: string }[]>>> = {
  non_disclosure: {
    en: [
      { word: "Repudiated", meaning: "rejected in full." },
      { word: "Non-disclosure", meaning: "not telling them something when you bought the policy." },
      { word: "PED", meaning: "an illness you had before buying the policy." },
    ],
    kn: [
      { word: "Repudiated", meaning: "ಸಂಪೂರ್ಣವಾಗಿ ತಿರಸ್ಕರಿಸಲಾಗಿದೆ." },
      { word: "Non-disclosure", meaning: "ಪಾಲಿಸಿ ಖರೀದಿಸುವಾಗ ಏನನ್ನಾದರೂ ಹೇಳದಿರುವುದು." },
      { word: "PED", meaning: "ಪಾಲಿಸಿ ಖರೀದಿಸುವ ಮೊದಲೇ ಇದ್ದ ಕಾಯಿಲೆ." },
    ],
    hi: [
      { word: "Repudiated", meaning: "पूरी तरह रिजेक्ट किया गया।" },
      { word: "Non-disclosure", meaning: "पॉलिसी लेते समय कोई बात न बताना।" },
      { word: "PED", meaning: "पॉलिसी लेने से पहले से मौजूद बीमारी।" },
    ],
  },
  ped_waiting: {
    en: [
      { word: "PED", meaning: "an illness you had before buying the policy." },
      { word: "Waiting period", meaning: "time you must hold the policy before it pays for something." },
    ],
    kn: [
      { word: "PED", meaning: "ಪಾಲಿಸಿ ಖರೀದಿಸುವ ಮೊದಲೇ ಇದ್ದ ಕಾಯಿಲೆ." },
      { word: "Waiting period", meaning: "ಪಾಲಿಸಿ ಪಾವತಿಸಲು ಮೊದಲು ಕಾಯಬೇಕಾದ ಸಮಯ." },
    ],
    hi: [
      { word: "PED", meaning: "पॉलिसी लेने से पहले से मौजूद बीमारी।" },
      { word: "Waiting period", meaning: "वह समय जब तक पॉलिसी किसी चीज़ का भुगतान नहीं करती।" },
    ],
  },
  room_rent_proportionate: {
    en: [
      { word: "Proportionate deduction", meaning: "cutting every charge on the bill by the same share." },
      { word: "Room-rent cap", meaning: "the most they pay for your room each day." },
      { word: "Sum insured", meaning: "the most your policy pays in a year." },
    ],
    kn: [
      { word: "Proportionate deduction", meaning: "ಬಿಲ್‌ನ ಪ್ರತಿ ಶುಲ್ಕವನ್ನು ಒಂದೇ ಪ್ರಮಾಣದಲ್ಲಿ ಕಡಿತ ಮಾಡುವುದು." },
      { word: "Room-rent cap", meaning: "ದಿನಕ್ಕೆ ಕೊಠಡಿಗೆ ಅವರು ಪಾವತಿಸುವ ಗರಿಷ್ಠ ಮೊತ್ತ." },
      { word: "Sum insured", meaning: "ವರ್ಷಕ್ಕೆ ನಿಮ್ಮ ಪಾಲಿಸಿ ಪಾವತಿಸುವ ಗರಿಷ್ಠ ಮೊತ್ತ." },
    ],
    hi: [
      { word: "Proportionate deduction", meaning: "बिल के हर खर्च में एक ही अनुपात से कटौती।" },
      { word: "Room-rent cap", meaning: "कमरे के लिए रोज़ की ज़्यादा से ज़्यादा रकम।" },
      { word: "Sum insured", meaning: "आपकी पॉलिसी साल में ज़्यादा से ज़्यादा कितना देगी।" },
    ],
  },
  exclusion: {
    en: [
      { word: "Exclusion", meaning: "something the policy never pays for." },
      { word: "Cosmetic", meaning: "done to change how you look." },
    ],
    kn: [
      { word: "Exclusion", meaning: "ಪಾಲಿಸಿ ಎಂದಿಗೂ ಪಾವತಿಸದ ವಿಷಯ." },
      { word: "Cosmetic", meaning: "ನೋಟ ಬದಲಿಸಲು ಮಾಡುವುದು." },
    ],
    hi: [
      { word: "Exclusion", meaning: "वह चीज़ जिसका पॉलिसी कभी भुगतान नहीं करती।" },
      { word: "Cosmetic", meaning: "दिखावट बदलने के लिए किया गया।" },
    ],
  },
};

function verdictSentenceL(
  v: Verdict,
  lang: Lang,
  x: Pick<Extracted, "claimed_amount" | "approved_amount" | "decision">,
): string {
  const claimed = x.claimed_amount;
  const approved = x.approved_amount ?? 0;
  const disputed = claimed !== null ? Math.max(0, claimed - approved) : null;
  const full = x.decision === "full_rejection" || approved === 0;
  const S = {
    en: {
      full: `They rejected your full claim of ${inr(claimed)}.`,
      cut: `They cut ${inr(disputed)}.`,
      none: "They did not pay all of your claim.",
      strong: "Your policy does not support this.",
      worth: "Part of this may not be allowed.",
      valid: "This rejection looks valid. Your policy seems to support it.",
    },
    kn: {
      full: `ನಿಮ್ಮ ${inr(claimed)} ಸಂಪೂರ್ಣ ಕ್ಲೇಮ್ ತಿರಸ್ಕರಿಸಿದ್ದಾರೆ.`,
      cut: `ಅವರು ${inr(disputed)} ಕಡಿತ ಮಾಡಿದ್ದಾರೆ.`,
      none: "ಅವರು ನಿಮ್ಮ ಸಂಪೂರ್ಣ ಕ್ಲೇಮ್ ಪಾವತಿಸಿಲ್ಲ.",
      strong: "ನಿಮ್ಮ ಪಾಲಿಸಿ ಇದನ್ನು ಬೆಂಬಲಿಸುವುದಿಲ್ಲ.",
      worth: "ಇದರ ಒಂದು ಭಾಗಕ್ಕೆ ಅವಕಾಶ ಇಲ್ಲದಿರಬಹುದು.",
      valid: "ಈ ತಿರಸ್ಕಾರ ಸರಿಯಾಗಿರುವಂತಿದೆ. ನಿಮ್ಮ ಪಾಲಿಸಿ ಇದನ್ನು ಬೆಂಬಲಿಸುತ್ತದೆ.",
    },
    hi: {
      full: `उन्होंने आपका ${inr(claimed)} का पूरा क्लेम रिजेक्ट किया।`,
      cut: `उन्होंने ${inr(disputed)} काटे।`,
      none: "उन्होंने आपका पूरा क्लेम नहीं दिया।",
      strong: "आपकी पॉलिसी इसका समर्थन नहीं करती।",
      worth: "इसका कुछ हिस्सा शायद सही नहीं है।",
      valid: "यह रिजेक्शन सही लगता है। आपकी पॉलिसी इसका समर्थन करती है।",
    },
  }[lang];
  if (v === "valid") return S.valid;
  const money = claimed === null ? S.none : full ? S.full : S.cut;
  return `${money} ${v === "strong" ? S.strong : S.worth}`;
}

/** The explanation built from our findings alone (used when Gemini is unavailable). */
export function templateExplanation(
  verdict: Verdict,
  findings: Finding[],
  x: Pick<Extracted, "claimed_amount" | "approved_amount" | "decision">,
  reasonType: ReasonType,
  lang: Lang,
): Explanation {
  return {
    sentence: verdictSentenceL(verdict, lang, x),
    meaning: MEANING[reasonType][lang],
    reasons: findings.slice(0, 3).map((f) => ({ key: f.key, ...findingText(f, lang) })),
    terms: TERMS[reasonType]?.[lang] ?? [],
  };
}
