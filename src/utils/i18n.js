// Hindi / English for the field app (the admin panel stays in English).
// The English text is the key: t('Visits') gives 'विज़िट' in Hindi, and any text without a
// translation simply stays as it is, so a missing entry never breaks a screen.
import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import api from './api';

const HI = {
  // navigation and header
  Home: 'होम', 'Check-in': 'चेक-इन', 'Checked in': 'चेक-इन है', Visits: 'विज़िट', Orders: 'ऑर्डर', Menu: 'मेन्यू',
  'GPS on': 'GPS चालू', Manager: 'मैनेजर', 'Field Worker': 'फ़ील्ड वर्कर', Logout: 'लॉग आउट',
  Offline: 'ऑफ़लाइन', 'waiting to send': 'भेजना बाकी', 'Sending…': 'भेज रहे हैं…', 'Could not send': 'नहीं भेजा जा सका',
  Discard: 'हटाएँ', 'Retry now': 'अभी भेजें', Close: 'बंद करें',
  // menu
  Customers: 'ग्राहक', 'Doctor, chemist, distributor, farmer': 'डॉक्टर, केमिस्ट, डिस्ट्रीब्यूटर, किसान',
  'Follow-ups': 'फ़ॉलो-अप', 'Overdue, today, upcoming': 'बाकी, आज, आगे के',
  'Product catalogue': 'प्रोडक्ट कैटलॉग', 'Photo, composition, rate, brochure': 'फ़ोटो, कंपोज़िशन, रेट, ब्रोशर',
  'Expenses (TA/DA)': 'ख़र्च (TA/DA)', 'Claim and attach the receipt': 'क्लेम करें, रसीद लगाएँ',
  Collections: 'वसूली', 'Payments and outstanding': 'पेमेंट और बकाया',
  'Stock statements': 'स्टॉक स्टेटमेंट', "Stockist's monthly stock and sale": 'स्टॉकिस्ट का महीने का स्टॉक / बिक्री',
  'Attendance & Leave': 'हाज़िरी और छुट्टी', 'Your attendance, leave requests': 'अपनी हाज़िरी, छुट्टी की अर्ज़ी',
  'My team': 'मेरी टीम', 'Live map, attendance, approvals': 'लाइव मैप, हाज़िरी, मंज़ूरी',
  Language: 'भाषा',
  // dashboard
  Namaste: 'नमस्ते', 'Not checked in': 'चेक-इन नहीं हुआ', 'GPS tracking is on (duty time)': 'GPS ट्रैकिंग चालू है (ड्यूटी टाइम)',
  'Check in with a selfie before starting work': 'काम शुरू करने से पहले सेल्फ़ी के साथ चेक-इन करें', View: 'देखें',
  "Today's plan": 'आज का प्लान', "Today's visits": 'आज की विज़िट',
  // check-in page
  'Check-in / Check-out': 'चेक-इन / चेक-आउट', 'Check out': 'चेक-आउट', 'Take selfie': 'सेल्फ़ी लें', Retake: 'दोबारा लें',
  'Duty time': 'ड्यूटी टाइम', 'Getting location…': 'लोकेशन ले रहे हैं…',
  // background GPS / battery
  'Keep tracking on when the phone is locked': 'फ़ोन लॉक होने पर भी ट्रैकिंग चालू रखें',
  'Allow the app to run in the background, otherwise the phone may stop GPS during duty.':
    'ऐप को बैकग्राउंड में चलने की अनुमति दें, नहीं तो फ़ोन ड्यूटी के दौरान GPS बंद कर सकता है।',
  Allow: 'अनुमति दें', Later: 'बाद में',
  'Location permission is off. Allow "Location" for Brio Vet Manager, then check in again.':
    'लोकेशन की अनुमति बंद है। Brio Vet Manager के लिए "Location" चालू करें, फिर दोबारा चेक-इन करें।',
  'Open settings': 'सेटिंग खोलें',
  'Update the app to v1.2 so GPS keeps working when the phone is locked.': 'ऐप को v1.2 में अपडेट करें, ताकि फ़ोन लॉक होने पर भी GPS चलता रहे।',
  'Download update': 'अपडेट डाउनलोड करें',
  // page titles
  'Doctor visits': 'डॉक्टर विज़िट', 'Sales orders': 'सेल्स ऑर्डर', 'Expense claims': 'ख़र्च के क्लेम', Catalogue: 'कैटलॉग',
  'Leave & attendance': 'छुट्टी और हाज़िरी', 'Meri leave requests': 'मेरी छुट्टी की अर्ज़ियाँ', 'Meri Team': 'मेरी टीम',
  'Visits (DCR)': 'विज़िट (DCR)', 'Aaj ke Plans': 'आज के प्लान', 'Aaj ke Visits': 'आज की विज़िट',
  'Attendance — Check-in': 'हाज़िरी — चेक-इन',
};

const LangContext = createContext({ lang: 'en', setLang: () => {}, t: (s) => s });

const initialLang = () => {
  try {
    const u = JSON.parse(localStorage.getItem('user') || 'null');
    return (u?.language || localStorage.getItem('lang') || 'en') === 'hi' ? 'hi' : 'en';
  } catch { return 'en'; }
};

export function LangProvider({ children, onSaved }) {
  const [lang, setLangState] = useState(initialLang);
  const setLang = useCallback((next) => {
    const l = next === 'hi' ? 'hi' : 'en';
    setLangState(l);
    localStorage.setItem('lang', l);
    onSaved?.(l);
    api.put('/auth/language', { language: l }).catch(() => { /* kept on this phone */ });
  }, [onSaved]);
  const value = useMemo(() => ({ lang, setLang, t: (s) => (lang === 'hi' && HI[s]) || s }), [lang, setLang]);
  return React.createElement(LangContext.Provider, { value }, children);
}

export const useT = () => useContext(LangContext);
