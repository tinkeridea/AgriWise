import type {
  FarmerProfile,
  FieldObservation,
  PreferredLanguage,
} from "@/lib/api";

export type NavTab =
  | "home"
  | "fields"
  | "health"
  | "assistant"
  | "history"
  | "profile";

export interface LocalizedNavItem {
  id: NavTab;
  label: string;
  mobileLabel: string;
}

const NAV_LABELS: Record<PreferredLanguage, Record<NavTab, string>> = {
  Hindi: {
    home: "होम",
    fields: "मेरे खेत",
    health: "खेत का हाल",
    assistant: "पूछें",
    history: "इतिहास",
    profile: "प्रोफ़ाइल",
  },
  Hinglish: {
    home: "Home",
    fields: "Mere Khet",
    health: "Khet Ka Haal",
    assistant: "Poochhein",
    history: "Itihaas",
    profile: "Profile",
  },
  English: {
    home: "Home",
    fields: "My Fields",
    health: "Field Health",
    assistant: "Ask AgriWise",
    history: "History",
    profile: "Profile",
  },
};

const MOBILE_NAV_LABELS: Record<PreferredLanguage, Record<NavTab, string>> = {
  Hindi: {
    home: "होम",
    fields: "खेत",
    health: "हाल",
    assistant: "पूछें",
    history: "इतिहास",
    profile: "प्रोफ़ाइल",
  },
  Hinglish: {
    home: "Home",
    fields: "Khet",
    health: "Haal",
    assistant: "Poochhein",
    history: "Itihaas",
    profile: "Profile",
  },
  English: {
    home: "Home",
    fields: "Fields",
    health: "Health",
    assistant: "Ask",
    history: "History",
    profile: "Profile",
  },
};

const NAV_ORDER: NavTab[] = [
  "home",
  "fields",
  "health",
  "assistant",
  "history",
  "profile",
];

export function getLocalizedNavItems(
  language?: PreferredLanguage
): LocalizedNavItem[] {
  const lang: PreferredLanguage = language ?? "Hinglish";
  const labels = NAV_LABELS[lang] ?? NAV_LABELS.Hinglish;
  const mobileLabels = MOBILE_NAV_LABELS[lang] ?? MOBILE_NAV_LABELS.Hinglish;
  return NAV_ORDER.map((id) => ({
    id,
    label: labels[id],
    mobileLabel: mobileLabels[id],
  }));
}

export interface HomeCopy {
  greeting: string;
  welcomeSubtitle: string;
  voiceButtonLabel: string;
  voiceSupportingText: string;
  sampleQuestionsHeading: string;
  sampleQuestions: string[];
  fieldUpdateHeading: string;
  noFieldMessage: string;
  noObservationMessage: string;
  viewDetailsLabel: string;
  noteLabel: string;
  noteText: string;

  // Hero badges & loading
  languageModeBadge: string;
  demoAccountBadge: string;
  loadingLabel: string;

  // Farm Snapshot strip
  registeredFieldsLabel: string;
  fieldSingular: string;
  fieldPlural: string;
  totalAreaLabel: string;
  noFieldsYet: string;
  activeCropLabel: string;
  notSelectedLabel: string;

  // My Farm Summary
  farmSummaryTitle: string;
  farmSummarySubtitle: string;
  selectFieldAriaLabel: string;
  manageFieldsButton: string;
  loadingFields: string;
  noFieldsTitle: string;
  noFieldsBody: string;
  registerFirstFieldButton: string;
  selectedFieldLabel: string;
  cropAndSowingLabel: string;
  sownPrefix: string;
  irrigationSourceLabel: string;
  boundaryConfirmedLabel: string;

  // Latest Field Observation (simplified)
  recordedPassEyebrow: string;
  latestObservationTitle: string;
  noFieldSelectedYet: string;
  checkingObservation: string;
  observationDateNotLiveLabel: string;
  greennessLevelLabel: string;
  noObservationsYet: string;
  periodicSnapshotCaption: (date: string | null, providerConnected: boolean) => string;
  viewFieldHealthLink: string;

  // Field Boundary Preview
  geospatialPlotEyebrow: string;
  boundaryPreviewTitle: string;
  boundaryPreviewEmpty: string;
  editBoundaryButton: string;
  noBoundaryMapText: string;

  // Recent Farm Updates
  activityFeedEyebrow: string;
  recentUpdatesTitle: string;
  allHistoryLink: string;
  observationPrefix: string;
  sowingDateLabel: string;
  irrigationLabel: string;
  liveServicesNoticeTitle: string;
  liveServicesNoticeBody: string;
}

export function getHomeCopy(farmer: FarmerProfile | null): HomeCopy {
  const lang: PreferredLanguage = farmer?.preferred_language ?? "Hinglish";
  const rawName = farmer?.name?.trim() || "Farmer";
  const shortName = rawName.replace(/\s*\(Demo Farmer\)\s*/i, "").trim() || rawName;

  if (lang === "Hindi") {
    return {
      greeting: `नमस्ते, ${shortName} जी!`,
      welcomeSubtitle:
        "AgriWise में आपका स्वागत है। अपने खेत के बारे में बोलकर पूछें।",
      voiceButtonLabel: "बोलकर पूछें",
      voiceSupportingText:
        "आप अपनी फसल और खेत के बारे में आसान हिंदी में सवाल पूछ सकते हैं।",
      sampleQuestionsHeading: "आप यह पूछ सकते हैं:",
      sampleQuestions: [
        "मेरे खेत का हाल बताओ।",
        "गेहूं के पत्ते पीले क्यों हो रहे हैं?",
        "मुझे फसल के बारे में जानकारी चाहिए।",
      ],
      fieldUpdateHeading: "आपके खेत का हाल",
      noFieldMessage:
        "अपने खेत की जानकारी देखने के लिए कृपया कोई खेत चुनें या जोड़ें।",
      noObservationMessage:
        "इस खेत के लिए अभी कोई सैटेलाइट तस्वीर उपलब्ध नहीं है।",
      viewDetailsLabel: "पूरी जानकारी देखें →",
      noteLabel: "ज़रूरी बात:",
      noteText:
        "सैटेलाइट से केवल खेत की हरियाली दिखती है। यह बीमारी, मिट्टी की नमी या पानी की ज़रूरत की पक्की जांच नहीं है।",
      languageModeBadge: "हिंदी मोड",
      demoAccountBadge: "डेमो खाता",
      loadingLabel: "लोड हो रहा है...",
      registeredFieldsLabel: "दर्ज खेत",
      fieldSingular: "खेत",
      fieldPlural: "खेत",
      totalAreaLabel: "कुल रकबा",
      noFieldsYet: "अभी कोई खेत नहीं",
      activeCropLabel: "चुनी हुई फसल",
      notSelectedLabel: "नहीं चुना गया",
      farmSummaryTitle: "मेरे खेत का सारांश",
      farmSummarySubtitle: "हाल और नक्शा देखने के लिए अपना खेत चुनें।",
      selectFieldAriaLabel: "होम पर खेत चुनें",
      manageFieldsButton: "खेत संभालें",
      loadingFields: "आपके खेत लोड हो रहे हैं...",
      noFieldsTitle: "अभी कोई खेत दर्ज नहीं है",
      noFieldsBody:
        "हरियाली की जानकारी और बोलकर सवाल पूछने के लिए पहले अपना खेत जोड़ें।",
      registerFirstFieldButton: "+ पहला खेत जोड़ें",
      selectedFieldLabel: "चुना गया खेत",
      cropAndSowingLabel: "फसल और बुवाई",
      sownPrefix: "बुवाई:",
      irrigationSourceLabel: "सिंचाई का साधन",
      boundaryConfirmedLabel: "सीमा पक्की है",
      recordedPassEyebrow: "सैटेलाइट तस्वीर",
      latestObservationTitle: "ताज़ा खेत जानकारी",
      noFieldSelectedYet: "अभी कोई खेत नहीं चुना गया है।",
      checkingObservation: "ताज़ा जानकारी देखी जा रही है...",
      observationDateNotLiveLabel: "तस्वीर की तारीख (लाइव नहीं)",
      greennessLevelLabel: "हरियाली स्तर",
      noObservationsYet: "अभी कोई जानकारी उपलब्ध नहीं है।",
      periodicSnapshotCaption: (date, providerConnected) =>
        date
          ? `सैटेलाइट जानकारी उपलब्ध है — ताज़ा तारीख: ${date}`
          : providerConnected
            ? "सैटेलाइट सेवा जुड़ी है (समय-समय पर तस्वीर)"
            : "लाइव सैटेलाइट सेवा अभी जुड़ी नहीं है",
      viewFieldHealthLink: "खेत का हाल देखें →",
      geospatialPlotEyebrow: "खेत का नक्शा",
      boundaryPreviewTitle: "खेत की सीमा",
      boundaryPreviewEmpty: "सीमा देखने के लिए कोई खेत चुनें",
      editBoundaryButton: "सीमा सुधारें",
      noBoundaryMapText:
        "अभी कोई नक्शा नहीं है। सीमा बनाने के लिए 'मेरे खेत' में खेत जोड़ें।",
      activityFeedEyebrow: "गतिविधि",
      recentUpdatesTitle: "हाल की जानकारी",
      allHistoryLink: "पूरा इतिहास",
      observationPrefix: "तस्वीर",
      sowingDateLabel: "बुवाई:",
      irrigationLabel: "सिंचाई:",
      liveServicesNoticeTitle: "लाइव सेवा सूचना",
      liveServicesNoticeBody:
        "लाइव सैटेलाइट और मौसम सेवा अभी जुड़ी नहीं है। उदाहरण डेटा को DEMO DATA के रूप में दिखाया गया है।",
    };
  }

  if (lang === "English") {
    return {
      greeting: `Welcome, ${shortName}!`,
      welcomeSubtitle:
        "Welcome to AgriWise. Ask questions about your farm using your voice.",
      voiceButtonLabel: "Ask by Voice",
      voiceSupportingText:
        "Tap to ask questions about your crops and fields.",
      sampleQuestionsHeading: "Try asking:",
      sampleQuestions: [
        "Tell me about my field.",
        "Why are my wheat leaves turning yellow?",
        "Give me an update about my crop.",
      ],
      fieldUpdateHeading: "Your Field Update",
      noFieldMessage: "Select or register a field to view its latest update.",
      noObservationMessage:
        "No satellite observations are available for this field yet.",
      viewDetailsLabel: "View Full Details →",
      noteLabel: "Note:",
      noteText:
        "Satellite greenness reflects leaf cover only—it does not diagnose disease, soil moisture, or irrigation needs.",
      languageModeBadge: "English Mode",
      demoAccountBadge: "DEMO ACCOUNT",
      loadingLabel: "Loading...",
      registeredFieldsLabel: "Registered Fields",
      fieldSingular: "Field",
      fieldPlural: "Fields",
      totalAreaLabel: "Total Farm Area",
      noFieldsYet: "No fields yet",
      activeCropLabel: "Active Crop",
      notSelectedLabel: "Not selected",
      farmSummaryTitle: "My Farm Summary",
      farmSummarySubtitle:
        "Select a registered field to view its latest update and map.",
      selectFieldAriaLabel: "Select active field on home",
      manageFieldsButton: "Manage Fields",
      loadingFields: "Loading your fields...",
      noFieldsTitle: "No fields registered yet",
      noFieldsBody:
        "Register your first field and mark its boundary on the map to unlock field updates and voice questions.",
      registerFirstFieldButton: "+ Register Your First Field",
      selectedFieldLabel: "Selected Field",
      cropAndSowingLabel: "Crop & Sowing",
      sownPrefix: "Sown:",
      irrigationSourceLabel: "Irrigation Source",
      boundaryConfirmedLabel: "Boundary confirmed",
      recordedPassEyebrow: "Recorded Pass",
      latestObservationTitle: "Latest Field Observation",
      noFieldSelectedYet: "No field selected yet.",
      checkingObservation: "Checking latest observation...",
      observationDateNotLiveLabel: "Observation Date (Not Live)",
      greennessLevelLabel: "Greenness Level",
      noObservationsYet: "No observations available yet.",
      periodicSnapshotCaption: (date, providerConnected) =>
        date
          ? `Satellite imagery available — latest date: ${date}`
          : providerConnected
            ? "Satellite feed connected (periodic passes)"
            : "Live satellite feed not connected",
      viewFieldHealthLink: "View Field Health →",
      geospatialPlotEyebrow: "Field Map",
      boundaryPreviewTitle: "Field Boundary Preview",
      boundaryPreviewEmpty: "Select a registered field to preview its boundary",
      editBoundaryButton: "Edit Boundary",
      noBoundaryMapText:
        "No field map to display yet. Register a field in My Fields to draw its boundary.",
      activityFeedEyebrow: "Activity Feed",
      recentUpdatesTitle: "Recent Farm Updates",
      allHistoryLink: "All History",
      observationPrefix: "Observation",
      sowingDateLabel: "Sowing date:",
      irrigationLabel: "Irrigation:",
      liveServicesNoticeTitle: "Live Services Notice",
      liveServicesNoticeBody:
        "Live satellite imagery and weather forecasts are not connected yet. Sample greenness readings are clearly labelled as DEMO DATA.",
    };
  }

  return {
    greeting: `Namaste, ${shortName} ji!`,
    welcomeSubtitle:
      "AgriWise mein swagat hai. Apne khet ke baare mein bolkar poochhein.",
    voiceButtonLabel: "Bolkar Poochhein",
    voiceSupportingText:
      "Aap apni fasal aur khet ke baare mein seedhe bolkar sawaal poochh sakte hain.",
    sampleQuestionsHeading: "Aap yeh poochh sakte hain:",
    sampleQuestions: [
      "Mere khet ka haal batao.",
      "Gehun ke patte peele kyun ho rahe hain?",
      "Mujhe fasal ke baare mein jaankari chahiye.",
    ],
    fieldUpdateHeading: "Aapke Khet Ka Haal",
    noFieldMessage:
      "Apne khet ki jaankari dekhne ke liye kripya koi khet chunein ya jodein.",
    noObservationMessage:
      "Is khet ke liye abhi koi satellite tasveer uplabdh nahi hai.",
    viewDetailsLabel: "Poori Jaankari Dekhein →",
    noteLabel: "Zaroori baat:",
    noteText:
      "Satellite se sirf khet ki hariyali dikhti hai. Yeh bimari, mitti ki nami ya paani ki zaroorat ki pakki jaanch nahi hai.",
    languageModeBadge: "Hinglish Mode",
    demoAccountBadge: "DEMO ACCOUNT",
    loadingLabel: "Load ho raha hai...",
    registeredFieldsLabel: "Darj Khet",
    fieldSingular: "Khet",
    fieldPlural: "Khet",
    totalAreaLabel: "Kul Rakba",
    noFieldsYet: "Abhi koi khet nahi",
    activeCropLabel: "Chuni Hui Fasal",
    notSelectedLabel: "Chuna nahi gaya",
    farmSummaryTitle: "Mere Khet ka Saaraansh",
    farmSummarySubtitle: "Haal aur naksha dekhne ke liye apna khet chunein.",
    selectFieldAriaLabel: "Home par khet chunein",
    manageFieldsButton: "Khet Sambhalein",
    loadingFields: "Aapke khet load ho rahe hain...",
    noFieldsTitle: "Abhi koi khet darj nahi hai",
    noFieldsBody:
      "Hariyali ki jaankari aur bolkar sawaal poochhne ke liye pehle apna khet jodein.",
    registerFirstFieldButton: "+ Pehla Khet Jodein",
    selectedFieldLabel: "Chuna Gaya Khet",
    cropAndSowingLabel: "Fasal aur Buwai",
    sownPrefix: "Buwai:",
    irrigationSourceLabel: "Sinchai ka Saadhan",
    boundaryConfirmedLabel: "Seema pakki hai",
    recordedPassEyebrow: "Satellite Tasveer",
    latestObservationTitle: "Taaza Khet Jaankari",
    noFieldSelectedYet: "Abhi koi khet nahi chuna gaya hai.",
    checkingObservation: "Taaza jaankari dekhi ja rahi hai...",
    observationDateNotLiveLabel: "Tasveer ki Taareekh (Live nahi)",
    greennessLevelLabel: "Hariyali Star",
    noObservationsYet: "Abhi koi jaankari uplabdh nahi hai.",
    periodicSnapshotCaption: (date, providerConnected) =>
      date
        ? `Satellite jaankari uplabdh hai — taaza taareekh: ${date}`
        : providerConnected
          ? "Satellite seva judi hai (samay-samay par tasveer)"
          : "Live satellite seva abhi judi nahi hai",
    viewFieldHealthLink: "Khet ka Haal Dekhein →",
    geospatialPlotEyebrow: "Khet ka Naksha",
    boundaryPreviewTitle: "Khet ki Seema",
    boundaryPreviewEmpty: "Seema dekhne ke liye koi khet chunein",
    editBoundaryButton: "Seema Sudharein",
    noBoundaryMapText:
      "Abhi koi naksha nahi hai. Seema banane ke liye 'Mere Khet' mein khet jodein.",
    activityFeedEyebrow: "Gatividhi",
    recentUpdatesTitle: "Haal ki Jaankari",
    allHistoryLink: "Poora Itihaas",
    observationPrefix: "Tasveer",
    sowingDateLabel: "Buwai:",
    irrigationLabel: "Sinchai:",
    liveServicesNoticeTitle: "Live Seva Soochna",
    liveServicesNoticeBody:
      "Live satellite aur mausam seva abhi judi nahi hai. Udaaharan data ko DEMO DATA ke roop mein dikhaya gaya hai.",
  };
}

export function getHomeFieldTrendSummary(
  language: PreferredLanguage,
  latest: FieldObservation,
  previousValid: FieldObservation | null,
  delta: number | null
): string {
  const demoNotice = latest.is_demo
    ? language === "Hindi"
      ? " (यह केवल उदाहरण / DEMO DATA है)"
      : language === "English"
        ? " (Sample DEMO DATA only)"
        : " (Yeh sirf DEMO DATA hai)"
    : "";

  if (previousValid && delta !== null) {
    if (delta > 0.02) {
      if (language === "Hindi") {
        return `${previousValid.observation_date} की तुलना में ${latest.observation_date} को हरियाली के संकेत बढ़े हैं।${demoNotice}`;
      }
      if (language === "English") {
        return `Observed vegetation greenness on ${latest.observation_date} increased compared to ${previousValid.observation_date}.${demoNotice}`;
      }
      return `${previousValid.observation_date} ke mukable ${latest.observation_date} ko hariyali ke sanket badhe hain.${demoNotice}`;
    }
    if (delta < -0.02) {
      if (language === "Hindi") {
        return `${previousValid.observation_date} की तुलना में ${latest.observation_date} को हरियाली के संकेत थोड़े कम दिखे हैं।${demoNotice}`;
      }
      if (language === "English") {
        return `Observed vegetation greenness on ${latest.observation_date} decreased slightly compared to ${previousValid.observation_date}.${demoNotice}`;
      }
      return `${previousValid.observation_date} ke mukable ${latest.observation_date} ko hariyali ke sanket thode kam dikhe hain.${demoNotice}`;
    }
    if (language === "Hindi") {
      return `${previousValid.observation_date} और ${latest.observation_date} के बीच हरियाली लगभग एक जैसी रही है।${demoNotice}`;
    }
    if (language === "English") {
      return `Observed vegetation greenness remained steady between ${previousValid.observation_date} and ${latest.observation_date}.${demoNotice}`;
    }
    return `${previousValid.observation_date} aur ${latest.observation_date} ke beech hariyali lagbhag ek jaisi rahi hai.${demoNotice}`;
  }

  if (language === "Hindi") {
    return `${latest.observation_date} की सैटेलाइट तस्वीर उपलब्ध है।${demoNotice}`;
  }
  if (language === "English") {
    return `Satellite observation recorded on ${latest.observation_date}.${demoNotice}`;
  }
  return `${latest.observation_date} ki satellite tasveer uplabdh hai.${demoNotice}`;
}

export interface DashboardChromeCopy {
  headerSubtitle: string;
  loadingFieldMapText: string;
  farmersErrorTitle: string;
  farmersErrorBody: string;
  fieldsErrorTitle: string;
  fieldsErrorBody: string;
  retryButton: string;
  retryingButton: string;
}

const DASHBOARD_CHROME_COPY: Record<PreferredLanguage, DashboardChromeCopy> = {
  Hindi: {
    headerSubtitle: "स्मार्ट खेती और फसल सहायक",
    loadingFieldMapText: "खेत का नक्शा लोड हो रहा है...",
    farmersErrorTitle: "किसान जानकारी लोड नहीं हो सकी",
    farmersErrorBody:
      "सर्वर से जुड़ने में दिक्कत आई। कृपया इंटरनेट जांचें और फिर कोशिश करें।",
    fieldsErrorTitle: "खेतों की जानकारी लोड नहीं हो सकी",
    fieldsErrorBody:
      "आपके दर्ज खेत अभी नहीं दिख पा रहे हैं। कृपया फिर कोशिश करें।",
    retryButton: "फिर कोशिश करें",
    retryingButton: "लोड हो रहा है...",
  },
  Hinglish: {
    headerSubtitle: "Smart Kheti aur Fasal Sahayak",
    loadingFieldMapText: "Khet ka naksha load ho raha hai...",
    farmersErrorTitle: "Kisan jaankari load nahi ho saki",
    farmersErrorBody:
      "Server se judne mein dikkat aayi. Kripya internet check karein aur phir koshish karein.",
    fieldsErrorTitle: "Kheton ki jaankari load nahi ho saki",
    fieldsErrorBody:
      "Aapke darj khet abhi nahi dikh pa rahe hain. Kripya phir koshish karein.",
    retryButton: "Phir Koshish Karein",
    retryingButton: "Load ho raha hai...",
  },
  English: {
    headerSubtitle: "Smart Farm & Crop Assistant",
    loadingFieldMapText: "Loading field map...",
    farmersErrorTitle: "Could Not Load Farmer Profile",
    farmersErrorBody:
      "Could not reach the server. Please check your connection and try again.",
    fieldsErrorTitle: "Could Not Load Fields",
    fieldsErrorBody:
      "Your registered fields could not be loaded right now. Please try again.",
    retryButton: "Retry",
    retryingButton: "Retrying...",
  },
};

export function getDashboardChromeCopy(
  language?: PreferredLanguage
): DashboardChromeCopy {
  return (
    DASHBOARD_CHROME_COPY[language ?? "Hinglish"] ??
    DASHBOARD_CHROME_COPY.Hinglish
  );
}
