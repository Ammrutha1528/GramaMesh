export type AppLang = "en" | "te" | "hi" | "ta" | "kn" | "ml" | "mr" | "bn" | "gu" | "pa";

export const LANGUAGE_OPTIONS: Array<{ code: AppLang; label: string }> = [
  { code: "en", label: "English" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { code: "ml", label: "മലയാളം (Malayalam)" },
  { code: "mr", label: "मराठी (Marathi)" },
  { code: "bn", label: "বাংলা (Bengali)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)" },
];

export interface AppStrings {
  nav: {
    why: string;
    how: string;
    services: string;
    match: string;
    panels: string;
    signIn: string;
    getStarted: string;
    signOut: string;
  };
  hero: {
    line1: string;
    line2: string;
    line3: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    status: string;
  };
  sections: {
    problemsTitle: string;
    visionTitle: string;
    howTitle: string;
    servicesTitle: string;
    servicesSub: string;
    panelsTitle: string;
    impactTitle: string;
    ctaTitle: string;
    ctaSub: string;
    ctaBtn: string;
  };
  auth: {
    loginTitle: string;
    loginSub: string;
    registerTitle: string;
    registerSub: string;
    emailTab: string;
    otpTab: string;
    villageLabel: string;
    detecting: string;
    recheckGps: string;
    fullName: string;
    phoneOptional: string;
    phoneRequired: string;
    emailLabel: string;
    passwordLabel: string;
    signInBtn: string;
    sendOtpBtn: string;
    verifyOtpBtn: string;
    regResidentBtn: string;
    regWorkerBtn: string;
    resident: string;
    worker: string;
    skillsLabel: string;
    otpDisabledHint: string;
  };
}

const EN: AppStrings = {
  nav: {
    why: "Why GramaMesh",
    how: "How It Works",
    services: "Services",
    match: "Nearby Match",
    panels: "Panels",
    signIn: "Sign in",
    getStarted: "Get started",
    signOut: "Sign out",
  },
  hero: {
    line1: "Every need.",
    line2: "One connected",
    line3: "village.",
    subtitle: "Find trusted local workers for home repairs or report village issues in minutes.",
    primaryCta: "Explore services",
    secondaryCta: "Join as a worker",
    status: "Connecting your village",
  },
  sections: {
    problemsTitle: "Why finding help in the village is hard today",
    visionTitle: "Simple, safe, and honest help for every home",
    howTitle: "Get help in 3 easy steps",
    servicesTitle: "Available Village Services",
    servicesSub: "Book home repairs from verified workers or report public village issues.",
    panelsTitle: "Easy dashboards for residents, workers, and village leaders",
    impactTitle: "Fair work for local technicians, better care for your village",
    ctaTitle: "Ready to connect your village?",
    ctaSub: "Sign up with your Mobile OTP or Email to book trusted help or join as a verified worker.",
    ctaBtn: "Get Started",
  },
  auth: {
    loginTitle: "Sign in to your account",
    loginSub: "Sign in with Email & Password or Mobile OTP.",
    registerTitle: "Create your account",
    registerSub: "Join your village as a Resident or Service Worker.",
    emailTab: "Email",
    otpTab: "Mobile OTP",
    villageLabel: "Your Village",
    detecting: "Detecting your location...",
    recheckGps: "Re-check GPS",
    fullName: "Full name",
    phoneOptional: "Mobile number (for job contact & alerts)",
    phoneRequired: "Mobile number",
    emailLabel: "Email address",
    passwordLabel: "Password (min 8 characters)",
    signInBtn: "Sign in",
    sendOtpBtn: "Send OTP",
    verifyOtpBtn: "Verify OTP",
    regResidentBtn: "Register as Resident",
    regWorkerBtn: "Register as Service Worker",
    resident: "Resident",
    worker: "Service Worker",
    skillsLabel: "Service skills (select your trades)",
    otpDisabledHint:
      "Mobile OTP SMS is not enabled in Supabase yet (Authentication → Providers → Phone). Please use the Email tab or enable Phone Auth in Supabase.",
  },
};

const TRANSLATIONS: Record<AppLang, AppStrings> = {
  en: EN,
  te: {
    nav: {
      why: "సమస్యలు",
      how: "ఎలా పనిచేస్తుంది",
      services: "సేవలు",
      match: "దగ్గరి వర్కర్",
      panels: "విభాగాలు",
      signIn: "లాగిన్",
      getStarted: "నమోదు",
      signOut: "లాగ్ అవుట్",
    },
    hero: {
      line1: "ప్రతి అవసరం.",
      line2: "ఒకే గ్రామ",
      line3: "వేదిక.",
      subtitle: "మీ ఇంటి పనులకు నమ్మకమైన వర్కర్లను పిలవండి లేదా గ్రామ సమస్యలను సులభంగా తెలియజేయండి.",
      primaryCta: "సేవలు చూడండి",
      secondaryCta: "వర్కర్‌గా చేరండి",
      status: "గ్రామ సేవలను అనుసంధానిస్తున్నాము",
    },
    sections: {
      problemsTitle: "గ్రామంలో సహాయం పొందడం ఎందుకు కష్టంగా ఉంది",
      visionTitle: "ప్రతి ఇంటికి సులభమైన, నమ్మకమైన సేవ",
      howTitle: "3 సులభమైన దశల్లో సహాయం పొందండి",
      servicesTitle: "గ్రామ సేవల జాబితా",
      servicesSub: "ఇంటి పనులు మరియు గ్రామ సమస్యల కోసం ఈ సేవలను ఉపయోగించవచ్చు.",
      panelsTitle: "గ్రామ ప్రజలు, వర్కర్లు మరియు అధికారుల కోసం వేర్వేరు విభాగాలు",
      impactTitle: "స్థానిక వర్కర్లకు ఉపాధి, గ్రామానికి మెరుగైన సేవలు",
      ctaTitle: "మీ గ్రామాన్ని కనెక్ట్ చేయడానికి సిద్ధమా?",
      ctaSub: "మీ మొబైల్ OTP లేదా ఇమెయిల్‌తో ఖాతా తెరిచి వెంటనే సేవలు పొందండి.",
      ctaBtn: "ఇప్పుడే ప్రారంభించండి",
    },
    auth: {
      loginTitle: "మీ ఖాతాలో లాగిన్ అవ్వండి",
      loginSub: "ఇమెయిల్ లేదా మొబైల్ OTP ద్వారా లాగిన్ అవ్వండి.",
      registerTitle: "కొత్త ఖాతా తెరవండి",
      registerSub: "మీ గ్రామంలో నివాసిగా లేదా వర్కర్‌గా చేరండి.",
      emailTab: "ఇమెయిల్",
      otpTab: "మొబైల్ OTP",
      villageLabel: "మీ గ్రామం",
      detecting: "మీ లొకేషన్ గుర్తిస్తున్నాము...",
      recheckGps: "మళ్ళీ GPS చెక్ చేయండి",
      fullName: "పూర్తి పేరు",
      phoneOptional: "మొబైల్ నంబర్",
      phoneRequired: "మొబైల్ నంబర్",
      emailLabel: "ఇమెయిల్ చిరునామా",
      passwordLabel: "పాస్‌వర్డ్ (కనీసం 8 అక్షరాలు)",
      signInBtn: "లాగిన్ అవ్వండి",
      sendOtpBtn: "OTP పంపండి",
      verifyOtpBtn: "OTP నిర్ధారించండి",
      regResidentBtn: "నివాసిగా నమోదు అవ్వండి",
      regWorkerBtn: "వర్కర్‌గా నమోదు అవ్వండి",
      resident: "గ్రామ నివాసి",
      worker: "సర్వీస్ వర్కర్",
      skillsLabel: "మీకు తెలిసిన పనులు",
      otpDisabledHint:
        "Supabase లో మొబైల్ OTP SMS ఇంకా ఆన్ చేయలేదు. దయచేసి ఇమెయిల్ ట్యాబ్ వాడండి లేదా Supabase Dashboard లో Phone Provider ఆన్ చేయండి.",
    },
  },
  hi: {
    nav: {
      why: "समस्याएं",
      how: "कैसे काम करता है",
      services: "सेवाएं",
      match: "नज़दीकी वर्कर",
      panels: "पैनल",
      signIn: "लॉगिन",
      getStarted: "शुरू करें",
      signOut: "लॉगआउट",
    },
    hero: {
      line1: "हर ज़रूरत.",
      line2: "एक जुड़ा हुआ",
      line3: "गाँव.",
      subtitle: "घर की मरम्मत के लिए भरोसेमंद कारीगर बुलाएं या गाँव की समस्याएं आसानी से दर्ज करें।",
      primaryCta: "सेवाएं देखें",
      secondaryCta: "वर्कर बनें",
      status: "आपके गाँव को जोड़ रहे हैं",
    },
    sections: {
      problemsTitle: "गाँव में मदद मिलना आज क्यों कठिन है",
      visionTitle: "हर घर के लिए सरल और भरोसेमंद सेवा",
      howTitle: "3 आसान चरणों में मदद पाएं",
      servicesTitle: "उपलब्ध ग्राम सेवाएं",
      servicesSub: "घर की मरम्मत बुक करें या सार्वजनिक समस्याओं की रिपोर्ट करें।",
      panelsTitle: "निवासियों, वर्करों और ग्राम प्रशासन के लिए अलग डैशबोर्ड",
      impactTitle: "स्थानीय कारीगरों को काम, गाँव की बेहतर देखभाल",
      ctaTitle: "अपने गाँव को जोड़ने के लिए तैयार हैं?",
      ctaSub: "तुरंत शुरू करने के लिए मोबाइल OTP या ईमेल से जुड़ें।",
      ctaBtn: "शुरू करें",
    },
    auth: {
      loginTitle: "अपने खाते में लॉगिन करें",
      loginSub: "ईमेल या मोबाइल OTP से लॉगिन करें।",
      registerTitle: "नया खाता बनाएं",
      registerSub: "निवासी या सर्विस वर्कर के रूप में जुड़ें।",
      emailTab: "ईमेल",
      otpTab: "मोबाइल OTP",
      villageLabel: "आपका गाँव",
      detecting: "लोकेशन खोजी जा रही है...",
      recheckGps: "GPS फिर से जांचें",
      fullName: "पूरा नाम",
      phoneOptional: "मोबाइल नंबर",
      phoneRequired: "मोबाइल नंबर",
      emailLabel: "ईमेल पता",
      passwordLabel: "पासवर्ड (न्यूनतम 8 अक्षर)",
      signInBtn: "लॉगिन करें",
      sendOtpBtn: "OTP भेजें",
      verifyOtpBtn: "OTP सत्यापित करें",
      regResidentBtn: "निवासी के रूप में पंजीकरण करें",
      regWorkerBtn: "वर्कर के रूप में पंजीकरण करें",
      resident: "निवासी",
      worker: "सर्विस वर्कर",
      skillsLabel: "आपकी सेवाएं चुनें",
      otpDisabledHint:
        "Supabase में Mobile OTP SMS अभी चालू नहीं है। कृपया ईमेल टैब का उपयोग करें या Supabase में Phone Provider चालू करें।",
    },
  },
  ta: {
    nav: {
      why: "ஏன் GramaMesh",
      how: "செயல்முறை",
      services: "சேவைகள்",
      match: "அருகிலுள்ளவர்",
      panels: "பகுதிகள்",
      signIn: "உள்நுழை",
      getStarted: "தொடங்கு",
      signOut: "வெளியேறு",
    },
    hero: {
      line1: "ஒவ்வொரு தேவை.",
      line2: "ஒரே இணைந்த",
      line3: "கிராமம்.",
      subtitle: "வீட்டுப் பழுதுபார்ப்புக்கு நம்பகமான பணியாளர்களை அழையுங்கள் அல்லது கிராமப் புகார்களைப் பதியுங்கள்.",
      primaryCta: "சேவைகளைப் பார்",
      secondaryCta: "பணியாளராக சேர்",
      status: "கிராமத்தை இணைக்கிறது",
    },
    sections: {
      problemsTitle: "கிராமத்தில் உதவி பெறுவது ஏன் கடினமாக உள்ளது",
      visionTitle: "ஒவ்வொரு வீட்டிற்கும் எளிய, நேர்மையான உதவி",
      howTitle: "3 எளிய படிகளில் உதவி பெறுங்கள்",
      servicesTitle: "கிடைக்கும் கிராம சேவைகள்",
      servicesSub: "சரிபார்க்கப்பட்ட பணியாளர்களை முன்பதிவு செய்யுங்கள்.",
      panelsTitle: "மக்கள், பணியாளர்கள் மற்றும் நிர்வாகத்திற்கான எளிய தளங்கள்",
      impactTitle: "உள்ளூர் தொழிலாளர்களுக்கு வேலை, கிராமத்திற்கு சிறந்த பராமரிப்பு",
      ctaTitle: "உங்கள் கிராமத்தை இணைக்கத் தயாரா?",
      ctaSub: "மொபைல் OTP அல்லது மின்னஞ்சல் மூலம் இணையுங்கள்.",
      ctaBtn: "தொடங்குங்கள்",
    },
    auth: {
      ...EN.auth,
      loginTitle: "உங்கள் கணக்கில் உள்நுழையவும்",
      registerTitle: "புதிய கணக்கை உருவாக்கவும்",
      emailTab: "மின்னஞ்சல்",
      otpTab: "மொபைல் OTP",
      villageLabel: "உங்கள் கிராமம்",
      signInBtn: "உள்நுழையவும்",
      sendOtpBtn: "OTP அனுப்பு",
      resident: "குடியிருப்பாளர்",
      worker: "பணியாளர்",
    },
  },
  kn: {
    ...EN,
    nav: {
      ...EN.nav,
      services: "ಸೇವೆಗಳು",
      signIn: "ಲಾಗಿನ್",
      getStarted: "ಪ್ರಾರಂಭಿಸಿ",
      signOut: "ಲಾಗ್ ಔಟ್",
    },
    hero: {
      line1: "ಪ್ರತಿ ಅಗತ್ಯ.",
      line2: "ಒಂದೇ ಸಂಪರ್ಕಿತ",
      line3: "ಗ್ರಾಮ.",
      subtitle: "ಮನೆ ರಿಪೇರಿಗಾಗಿ ನಂಬಿಕಸ್ಥ ಕೆಲಸಗಾರರನ್ನು ಕರೆಯಿರಿ ಅಥವಾ ಗ್ರಾಮದ ಸಮಸ್ಯೆಗಳನ್ನು ತಿಳಿಸಿ.",
      primaryCta: "ಸೇವೆಗಳನ್ನು ನೋಡಿ",
      secondaryCta: "ಕೆಲಸಗಾರರಾಗಿ ಸೇರಿ",
      status: "ಗ್ರಾಮವನ್ನು ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ",
    },
    auth: {
      ...EN.auth,
      loginTitle: "ನಿಮ್ಮ ಖಾತೆಗೆ ಲಾಗಿನ್ ಮಾಡಿ",
      registerTitle: "ಹೊಸ ಖಾತೆ ತೆರೆಯಿರಿ",
      villageLabel: "ನಿಮ್ಮ ಗ್ರಾಮ",
      resident: "ನಿವಾಸಿ",
      worker: "ಕೆಲಸಗಾರ",
    },
  },
  ml: {
    ...EN,
    nav: {
      ...EN.nav,
      services: "സേവനങ്ങൾ",
      signIn: "ലോഗിൻ",
      getStarted: "തുടങ്ങുക",
      signOut: "ലോഗൗട്ട്",
    },
    hero: {
      line1: "എല്ലാ ആവശ്യവും.",
      line2: "ഒരുമിപ്പിച്ച ഒരു",
      line3: "ഗ്രാമം.",
      subtitle: "വീട്ടിലെ അറ്റകുറ്റപ്പണികൾക്കായി വിശ്വസ്തരായ തൊഴിലാളികളെ വിളിക്കുക.",
      primaryCta: "സേവനങ്ങൾ കാണുക",
      secondaryCta: "തൊഴിലാളിയായി ചേരുക",
      status: "ഗ്രാമത്തെ ബന്ധിപ്പിക്കുന്നു",
    },
  },
  mr: {
    ...EN,
    nav: {
      ...EN.nav,
      services: "सेवा",
      signIn: "लॉगिन",
      getStarted: "सुरू करा",
      signOut: "बाहेर पडा",
    },
    hero: {
      line1: "प्रत्येक गरज.",
      line2: "एक जोडलेले",
      line3: "गाव.",
      subtitle: "घरगुती दुरुस्तीसाठी विश्वासू कारागीर बोलवा किंवा गावातील समस्या कळवा.",
      primaryCta: "सेवा पहा",
      secondaryCta: "कामगार म्हणून सामील व्हा",
      status: "तुमचे गाव जोडत आहे",
    },
  },
  bn: {
    ...EN,
    nav: {
      ...EN.nav,
      services: "পরিষেবা",
      signIn: "লগইন",
      getStarted: "শুরু করুন",
      signOut: "লগআউট",
    },
    hero: {
      line1: "প্রতিটি প্রয়োজন.",
      line2: "একটি সংযুক্ত",
      line3: "গ্রাম.",
      subtitle: "বাড়ির কাজের জন্য বিশ্বস্ত কর্মী ডাকুন বা গ্রামের সমস্যার কথা জানান।",
      primaryCta: "পরিষেবা দেখুন",
      secondaryCta: "কর্মী হিসেবে যোগ দিন",
      status: "গ্রামকে সংযুক্ত করা হচ্ছে",
    },
  },
  gu: {
    ...EN,
    nav: {
      ...EN.nav,
      services: "સેવાઓ",
      signIn: "લોગિન",
      getStarted: "શરૂ કરો",
      signOut: "લોગઆઉટ",
    },
    hero: {
      line1: "દરેક જરૂરિયાત.",
      line2: "એક જોડાયેલું",
      line3: "ગામ.",
      subtitle: "ઘરના સમારકામ માટે વિશ્વાસુ કારીગરને બોલાવો અથવા ગામની સમસ્યા જણાવો.",
      primaryCta: "સેવાઓ જુઓ",
      secondaryCta: "કામદાર તરીકે જોડાઓ",
      status: "ગામને જોડી રહ્યા છીએ",
    },
  },
  pa: {
    ...EN,
    nav: {
      ...EN.nav,
      services: "ਸੇਵਾਵਾਂ",
      signIn: "ਲੌਗਇਨ",
      getStarted: "ਸ਼ੁਰੂ ਕਰੋ",
      signOut: "ਲੌਗਆਉਟ",
    },
    hero: {
      line1: "ਹਰ ਲੋੜ.",
      line2: "ਇੱਕ ਜੁੜਿਆ",
      line3: "ਪਿੰਡ.",
      subtitle: "ਘਰ ਦੀ ਮੁਰੰਮਤ ਲਈ ਭਰੋਸੇਮੰਦ ਕਾਰੀਗਰ ਬੁਲਾਓ ਜਾਂ ਪਿੰਡ ਦੀ ਸਮੱਸਿਆ ਦੱਸੋ।",
      primaryCta: "ਸੇਵਾਵਾਂ ਦੇਖੋ",
      secondaryCta: "ਵਰਕਰ ਵਜੋਂ ਜੁੜੋ",
      status: "ਪਿੰਡ ਨੂੰ ਜੋੜਿਆ ਜਾ ਰਿਹਾ ਹੈ",
    },
  },
};

export function getAppStrings(lang: AppLang): AppStrings {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
