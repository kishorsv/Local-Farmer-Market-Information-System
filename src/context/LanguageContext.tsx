import React, { createContext, useContext, useState } from 'react';

export type SupportedLanguage = 'en' | 'kn' | 'hi' | 'ta' | 'te';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  shortCode: string;
  region: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', shortCode: 'EN', region: 'India' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', shortCode: 'ಕನ್ನಡ', region: 'Mysuru · Karnataka' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', shortCode: 'हिन्दी', region: 'Pan-India' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', shortCode: 'தமிழ்', region: 'South Corridor' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', shortCode: 'తెలుగు', region: 'Deccan Corridor' },
];

interface TranslationBundle {
  brandTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  ctaOptimizer: string;
  ctaIntelligence: string;
  ctaMeetAi: string;
  navHome: string;
  navIntelligence: string;
  navMarketInsights: string;
  navOptimizer: string;
  navWeather: string;
  navAbout: string;
  navTwin: string;
  navMarketplace: string;
  navCopilot: string;
  explorePlatform: string;
  signIn: string;
  farmerPortal: string;
  adminConsole: string;
  myDashboard: string;
  sampleAsk: string;
}

const TRANSLATIONS: Record<SupportedLanguage, TranslationBundle> = {
  en: {
    brandTagline: 'Grow Smarter. Harvest Better.',
    heroTitle: 'Grow Smarter. Harvest Better.',
    heroSubtitle:
      'Transform agricultural uncertainty into intelligent decisions. Discover better markets, understand price movements and unlock smarter farming opportunities with AI.',
    ctaOptimizer: 'Open Smart Mandi',
    ctaIntelligence: 'Explore Intelligence',
    ctaMeetAi: 'Meet KRISHI AI',
    navHome: 'Home',
    navIntelligence: 'Intelligence',
    navMarketInsights: 'Market Insights',
    navOptimizer: 'Smart Mandi',
    navWeather: 'Weather',
    navAbout: 'About',
    navTwin: 'Digital Twin',
    navMarketplace: 'Marketplace',
    navCopilot: 'KRISHI AI',
    explorePlatform: 'Explore Platform',
    signIn: 'Sign In',
    farmerPortal: 'Farmer Portal',
    adminConsole: 'Admin',
    myDashboard: 'Dashboard',
    sampleAsk: 'Where should I sell 15 quintals of Tomato from Mysuru today for highest net return?',
  },
  kn: {
    brandTagline: 'ಬುದ್ಧಿವಂತಿಕೆಯಿಂದ ಬೆಳೆಯಿರಿ. ಉತ್ತಮ ಫಸಲು ಪಡೆಯಿರಿ.',
    heroTitle: 'ಬುದ್ಧಿವಂತಿಕೆಯಿಂದ ಬೆಳೆಯಿರಿ. ಉತ್ತಮ ಫಸಲು ಪಡೆಯಿರಿ.',
    heroSubtitle:
      'ಕೃಷಿ ಮಾರುಕಟ್ಟೆಯ ಅನಿಶ್ಚಿತತೆಯನ್ನು ಸ್ಪಷ್ಟ ನಿರ್ಧಾರಗಳಾಗಿ ಪರಿವರ್ತಿಸಿ. ಉತ್ತಮ ಮಂಡಿಗಳನ್ನು ಹುಡುಕಿ, ಬೆಲೆ ಬದಲಾವಣೆಗಳನ್ನು ತಿಳಿಯಿರಿ ಮತ್ತು AI ನೆರವಿನೊಂದಿಗೆ ಹೆಚ್ಚಿನ ನಿವ್ವಳ ಆದಾಯ ಪಡೆಯಿರಿ.',
    ctaOptimizer: 'ಸ್ಮಾರ್ಟ್ ಮಂಡಿ ತೆರೆಯಿರಿ',
    ctaIntelligence: 'ಬುದ್ಧಿವಂತಿಕೆ ನೋಡಿ',
    ctaMeetAi: 'ಕೃಷಿ AI ಭೇಟಿ ಮಾಡಿ',
    navHome: 'ಮುಖಪುಟ',
    navIntelligence: 'ಬುದ್ಧಿವಂತಿಕೆ',
    navMarketInsights: 'ಮಾರುಕಟ್ಟೆ',
    navOptimizer: 'ಸ್ಮಾರ್ಟ್ ಮಂಡಿ',
    navWeather: 'ಹವಾಮಾನ',
    navAbout: 'ನಮ್ಮ ಬಗ್ಗೆ',
    navTwin: 'ಡಿಜಿಟಲ್ ಟ್ವಿನ್',
    navMarketplace: 'ಮಾರಾಟ ಕೇಂದ್ರ',
    navCopilot: 'ಕೃಷಿ AI',
    explorePlatform: 'ಪ್ಲಾಟ್‌ಫಾರ್ಮ್',
    signIn: 'ಲಾಗಿನ್',
    farmerPortal: 'ರೈತ ಕೇಂದ್ರ',
    adminConsole: 'ಆಡಳಿತ',
    myDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    sampleAsk: 'ಮೈಸೂರಿನಿಂದ 15 ಕ್ವಿಂಟಾಲ್ ಟೊಮೆಟೊ ಇಂದು ಯಾವ ಮಂಡಿಯಲ್ಲಿ ಮಾರಾಟ ಮಾಡಿದರೆ ಹೆಚ್ಚು ನಿವ್ವಳ ಲಾಭ?',
  },
  hi: {
    brandTagline: 'समझदारी से उगाएं। बेहतर फसल पाएं।',
    heroTitle: 'समझदारी से उगाएं। बेहतर फसल पाएं।',
    heroSubtitle:
      'कृषि बाजार की अनिश्चितता को सटीक निर्णयों में बदलें। बेहतर मंडियां खोजें, कीमतों के रुझान समझें और AI के साथ शुद्ध लाभ बढ़ाएं।',
    ctaOptimizer: 'स्मार्ट मंडी खोलें',
    ctaIntelligence: 'इंटेलिजेंस देखें',
    ctaMeetAi: 'कृषि AI से मिलें',
    navHome: 'होम',
    navIntelligence: 'इंटेलिजेंस',
    navMarketInsights: 'बाजार डेटा',
    navOptimizer: 'स्मार्ट मंडी',
    navWeather: 'मौसम',
    navAbout: 'हमारे बारे में',
    navTwin: 'डिजिटल ट्विन',
    navMarketplace: 'मार्केटप्लेस',
    navCopilot: 'कृषि AI',
    explorePlatform: 'प्लेटफ़ॉर्म',
    signIn: 'साइन इन',
    farmerPortal: 'किसान पोर्टल',
    adminConsole: 'एडमिन',
    myDashboard: 'डैशबोर्ड',
    sampleAsk: 'मैसूरु से 15 क्विंटल टमाटर आज किस मंडी में बेचने पर सबसे अधिक शुद्ध लाभ मिलेगा?',
  },
  ta: {
    brandTagline: 'அறிவுடன் பயிரிடுங்கள். சிறப்பாக அறுவடை செய்யுங்கள்.',
    heroTitle: 'அறிவுடன் பயிரிடுங்கள். சிறப்பாக அறுவடை செய்யுங்கள்.',
    heroSubtitle:
      'விவசாய சந்தை நிச்சயமற்ற தன்மையை தெளிவான முடிவுகளாக மாற்றுங்கள். சிறந்த மண்டிகளைக் கண்டறிந்து, விலை மாற்றங்களைப் புரிந்துகொண்டு AI உதவியுடன் முன்னேறுங்கள்.',
    ctaOptimizer: 'ஸ்மார்ட் மண்டி',
    ctaIntelligence: 'நுண்ணறிவு காண்க',
    ctaMeetAi: 'கிருஷி AI',
    navHome: 'முகப்பு',
    navIntelligence: 'நுண்ணறிவு',
    navMarketInsights: 'சந்தை தரவு',
    navOptimizer: 'ஸ்மார்ட் மண்டி',
    navWeather: 'வானிலை',
    navAbout: 'எங்களைப் பற்றி',
    navTwin: 'டிஜிட்டல் ட்வின்',
    navMarketplace: 'சந்தை',
    navCopilot: 'கிருஷி AI',
    explorePlatform: 'தளம் காண்க',
    signIn: 'உள்நுழைக',
    farmerPortal: 'விவசாயி மையம்',
    adminConsole: 'நிர்வாகம்',
    myDashboard: 'டாஷ்போர்டு',
    sampleAsk: 'மைசூருவிலிருந்து 15 குவிண்டால் தக்காளியை இன்று எந்த மண்டியில் விற்றால் அதிக நிகர லாபம்?',
  },
  te: {
    brandTagline: 'తెలివిగా పండించండి. మెరుగైన దిగుబడి పొందండి.',
    heroTitle: 'తెలివిగా పండించండి. మెరుగైన దిగుబడి పొందండి.',
    heroSubtitle:
      'వ్యవసాయ మార్కెట్ అనిశ్చితిని స్పష్టమైన నిర్ణయాలుగా మార్చండి. ఉత్తమ మండీలను కనుగొనండి, ధరల కదలికలను అర్థం చేసుకోండి మరియు AI తో ముందుకు సాగండి.',
    ctaOptimizer: 'స్మార్ట్ మండీ',
    ctaIntelligence: 'మేధస్సు చూడండి',
    ctaMeetAi: 'కృషి AI',
    navHome: 'హోమ్',
    navIntelligence: 'మేధస్సు',
    navMarketInsights: 'మార్కెట్',
    navOptimizer: 'స్మార్ట్ మండీ',
    navWeather: 'వాతావరణం',
    navAbout: 'మా గురించి',
    navTwin: 'డిజిటల్ ట్విన్',
    navMarketplace: 'మార్కెట్‌ప్లేస్',
    navCopilot: 'కృషి AI',
    explorePlatform: 'ప్లాట్‌ఫారమ్',
    signIn: 'సైన్ ఇన్',
    farmerPortal: 'రైతు కేంద్రం',
    adminConsole: 'అడ్మిన్',
    myDashboard: 'డ్యాష్‌బోರ್ಡ್',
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
