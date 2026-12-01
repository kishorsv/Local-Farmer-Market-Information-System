import React, { createContext, useContext, useState } from 'react';

export type SupportedLanguage = 'en' | 'kn' | 'hi' | 'ta' | 'te';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  region: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', region: 'India' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', region: 'Mysuru · Karnataka' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', region: 'Pan-India' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', region: 'South Corridor' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', region: 'Deccan Corridor' },
];

interface TranslationBundle {
  brandTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  ctaOptimizer: string;
  ctaIntelligence: string;
  navIntelligence: string;
  navOptimizer: string;
  navTwin: string;
  navMarketplace: string;
  navCopilot: string;
  signIn: string;
  farmerPortal: string;
  adminConsole: string;
  myDashboard: string;
  sampleAsk: string;
}

const TRANSLATIONS: Record<SupportedLanguage, TranslationBundle> = {
  en: {
    brandTagline: 'Intelligence That Grows With Every Farmer.',
    heroTitle: 'From Market Uncertainty to Intelligent Decisions.',
    heroSubtitle:
      'Compare Karnataka mandis by real net return after transport, inspect transparent price forecasts with uncertainty bands, monitor live Mysuru weather risks, and consult KRISHI AI in your language.',
    ctaOptimizer: 'Open Mandi Optimizer',
    ctaIntelligence: 'Explore Market Brain',
    navIntelligence: 'Intelligence',
    navOptimizer: 'Mandi Optimizer',
    navTwin: 'Digital Twin',
    navMarketplace: 'Marketplace',
    navCopilot: 'KRISHI AI',
    signIn: 'Sign In',
    farmerPortal: 'Command Center',
    adminConsole: 'Admin Console',
    myDashboard: 'My Dashboard',
    sampleAsk: 'Where should I sell 15 quintals of Tomato from Mysuru today for highest net return?',
  },
  kn: {
    brandTagline: 'ಪ್ರತಿ ರೈತನೊಂದಿಗೆ ಬೆಳೆಯುವ ಬುದ್ಧಿವಂತಿಕೆ.',
    heroTitle: 'ಮಾರುಕಟ್ಟೆ ಅನಿಶ್ಚಿತತೆಯಿಂದ ಬುದ್ಧಿವಂತ ನಿರ್ಧಾರಗಳತ್ತ.',
    heroSubtitle:
      'ಸಾರಿಗೆ ವೆಚ್ಚದ ನಂತರ ನಿಜವಾದ ನಿವ್ವಳ ಆದಾಯದ ಆಧಾರದ ಮೇಲೆ ಕರ್ನಾಟಕದ ಮಂಡಿಗಳನ್ನು ಹೋಲಿಸಿ, ಬೆಲೆ ಮುನ್ಸೂಚನೆ ಮತ್ತು ಮೈಸೂರು ಹವಾಮಾನ ಅಪಾಯಗಳನ್ನು ಪರಿಶೀಲಿಸಿ, ಹಾಗೂ ಕನ್ನಡದಲ್ಲಿ ಕೃಷಿ AI ಸಲಹೆ ಪಡೆಯಿರಿ.',
    ctaOptimizer: 'ಮಂಡಿ ಲಾಭ ಲೆಕ್ಕಾಚಾರ',
    ctaIntelligence: 'ಮಾರುಕಟ್ಟೆ ಬುದ್ಧಿವಂತಿಕೆ',
    navIntelligence: 'ಮಾರುಕಟ್ಟೆ',
    navOptimizer: 'ಮಂಡಿ ಲಾಭ',
    navTwin: 'ಡಿಜಿಟಲ್ ಟ್ವಿನ್',
    navMarketplace: 'ಮಾರಾಟ ಕೇಂದ್ರ',
    navCopilot: 'ಕೃಷಿ AI',
    signIn: 'ಲಾಗಿನ್',
    farmerPortal: 'ರೈತ ಕೇಂದ್ರ',
    adminConsole: 'ಆಡಳಿತ',
    myDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    sampleAsk: 'ಮೈಸೂರಿನಿಂದ 15 ಕ್ವಿಂಟಾಲ್ ಟೊಮೆಟೊ ಇಂದು ಯಾವ ಮಂಡಿಯಲ್ಲಿ ಮಾರಾಟ ಮಾಡಿದರೆ ಹೆಚ್ಚು ನಿವ್ವಳ ಲಾಭ?',
  },
  hi: {
    brandTagline: 'हर किसान के साथ बढ़ने वाली कृषि बुद्धिमत्ता।',
    heroTitle: 'बाजार की अनिश्चितता से सटीक निर्णयों की ओर।',
    heroSubtitle:
      'परिवहन और मंडी शुल्क के बाद शुद्ध लाभ के आधार पर मंडियों की तुलना करें, पारदर्शी मूल्य पूर्वानुमान देखें, मौसम जोखिम समझें और अपनी भाषा में कृषि AI से सलाह लें।',
    ctaOptimizer: 'मंडी लाभ ऑप्टिमाइज़र',
    ctaIntelligence: 'बाजार बुद्धिमत्ता',
    navIntelligence: 'बाजार डेटा',
    navOptimizer: 'मंडी लाभ',
    navTwin: 'डिजिटल ट्विन',
    navMarketplace: 'मार्केटप्लेस',
    navCopilot: 'कृषि AI',
    signIn: 'साइन इन',
    farmerPortal: 'कमांड सेंटर',
    adminConsole: 'एडमिन',
    myDashboard: 'डैशबोर्ड',
    sampleAsk: 'मैसूरु से 15 क्विंटल टमाटर आज किस मंडी में बेचने पर सबसे अधिक शुद्ध लाभ मिलेगा?',
  },
  ta: {
    brandTagline: 'ஒவ்வொரு விவசாயியுடனும் வளரும் நுண்ணறிவு.',
    heroTitle: 'சந்தை நிச்சயமற்ற தன்மையிலிருந்து தெளிவான முடிவுகளுக்கு.',
    heroSubtitle:
      'போக்குவரத்து செலவுக்குப் பிறகு நிகர லாபத்தின் அடிப்படையில் மண்டிகளை ஒப்பிடுங்கள், விலை முன்னறிவிப்பு மற்றும் வானிலை அபாயங்களை அறிந்து, தமிழில் கிருஷி AI ஆலோசனை பெறுங்கள்.',
    ctaOptimizer: 'மண்டி லாபக் கணிப்பி',
    ctaIntelligence: 'சந்தை நுண்ணறிவு',
    navIntelligence: 'சந்தை தரவு',
    navOptimizer: 'மண்டி லாபம்',
    navTwin: 'டிஜிட்டல் ட்வின்',
    navMarketplace: 'சந்தை',
    navCopilot: 'கிருஷி AI',
    signIn: 'உள்நுழைக',
    farmerPortal: 'விவசாயி மையம்',
    adminConsole: 'நிர்வாகம்',
    myDashboard: 'டாஷ்போர்டு',
    sampleAsk: 'மைசூருவிலிருந்து 15 குவிண்டால் தக்காளியை இன்று எந்த மண்டியில் விற்றால் அதிக நிகர லாபம்?',
  },
  te: {
    brandTagline: 'ప్రతి రైతుతో ఎదిగే వ్యవసాయ మేధస్సు.',
    heroTitle: 'మార్కెట్ అనిశ్చితి నుండి తెలివైన నిర్ణయాల వైపు.',
    heroSubtitle:
      'రవాణా ఖర్చు తర్వాత నికర ఆదాయం ఆధారంగా మండీలను పోల్చండి, ధరల అంచనాలు మరియు వాతావరణ ప్రమాదాలను తెలుసుకోండి, తెలుగులో కృషి AI సలహా పొందండి.',
    ctaOptimizer: 'మండీ లాభ గణన',
    ctaIntelligence: 'మార్కెట్ మేధస్సు',
    navIntelligence: 'మార్కెట్',
    navOptimizer: 'మండీ లాభం',
    navTwin: 'డిజిటల్ ట్విన్',
    navMarketplace: 'మార్కెట్‌ప్లేస్',
    navCopilot: 'కృషి AI',
    signIn: 'సైన్ ఇన్',
    farmerPortal: 'రైతు కేంద్రం',
    adminConsole: 'అడ్మిన్',
    myDashboard: 'డ్యాష్‌బోర్డ్',
    sampleAsk: 'మైసూరు నుండి 15 క్వింటాళ్ల టమోటా ఈరోజు ఏ మండీలో అమ్మితే ఎక్కువ నికర లాభం వస్తుంది?',
  },
};

interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: TranslationBundle;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: TRANSLATIONS[language] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
