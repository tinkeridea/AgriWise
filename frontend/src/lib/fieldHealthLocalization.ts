import type { PreferredLanguage } from "@/lib/api";

export interface FieldHealthCopy {
  // Section A: Field Summary
  summaryTitle: string;
  summarySubtitle: (fieldLabel: string | null) => string;
  realBadge: string;
  demoBadge: string;
  unavailableBadge: string;
  refreshButton: string;
  refreshingButton: string;
  selectFieldPrompt: string;
  loadingReport: string;
  reportErrorTitle: string;
  latestObservationPrefix: string;
  nextStepHeading: string;
  listenButton: string;
  preparingAudioButton: string;
  stopAudioButton: string;
  showTechnicalDetails: string;
  hideTechnicalDetails: string;
  importantNoteLabel: string;
  simpleSafetyNote: string;

  // Section B: Field Map
  mapTitle: string;
  mapSubtitle: (fieldLabel: string | null) => string;
  selectDateLabel: string;
  selectFieldForMap: string;
  missingBoundaryText: string;
  boundaryLimitationNote: string;
  observationDetailsHeading: string;
  loadingObservations: string;
  noObservationsText: string;
  dateLabel: string;
  greennessLabel: string;
  dataTypeLabel: string;
  cloudLabel: string;
  sourceLabel: string;
  unavailableLabel: string;
  ndviLimitationNote: string;

  // Section C: Field History
  historyTitle: string;
  historySubtitle: string;
  reloadButton: string;
  loadingButton: string;
  fetchSatelliteButton: string;
  fetchingSatelliteButton: string;
  noImageryFound: string;
  fetchedImagerySuccess: (count: number, dates: string[]) => string;
  fetchImageryError: string;
  selectFieldForHistory: string;
  loadingHistory: (fieldName: string) => string;
  historyUnavailableTitle: string;
  sortedNewestLabel: string;
  showChartAndMetrics: string;
  hideChartAndMetrics: string;
  chartTitle: string;
  chartRealLegend: string;
  chartDemoLegend: string;
  whatIsNdviHeading: string;
  whatIsNdviBody: string;
  greennessLevels: {
    unavailable: string;
    veryLow: string;
    low: string;
    moderate: string;
    high: string;
  };
}

const FIELD_HEALTH_COPY: Record<PreferredLanguage, FieldHealthCopy> = {
  Hindi: {
    summaryTitle: "खेत का हाल",
    summarySubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} — सैटेलाइट जानकारी का आसान सारांश`
        : "अपने खेत की जानकारी देखने के लिए खेत चुनें।",
    realBadge: "असली सैटेलाइट डेटा",
    demoBadge: "डेमो डेटा",
    unavailableBadge: "उपलब्ध नहीं",
    refreshButton: "जानकारी ताज़ा करें",
    refreshingButton: "ताज़ा हो रहा है...",
    selectFieldPrompt: "रिपोर्ट देखने के लिए कृपया अपना खेत चुनें या जोड़ें।",
    loadingReport: "आपके खेत की जानकारी लोड हो रही है...",
    reportErrorTitle: "जानकारी लोड नहीं हो सकी",
    latestObservationPrefix: "ताज़ा तस्वीर:",
    nextStepHeading: "किसान के लिए अगला कदम",
    listenButton: "आसान भाषा में सुनें",
    preparingAudioButton: "आवाज़ तैयार हो रही है...",
    stopAudioButton: "आवाज़ बंद करें",
    showTechnicalDetails: "तकनीकी जानकारी देखें",
    hideTechnicalDetails: "तकनीकी जानकारी छुपाएं",
    importantNoteLabel: "ज़रूरी जानकारी:",
    simpleSafetyNote:
      "सैटेलाइट से केवल खेत की हरियाली दिखती है। यह फसल की बीमारी, पानी की ज़रूरत या खाद की कमी की पक्की जांच नहीं है।",

    mapTitle: "खेत का नक्शा",
    mapSubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} · आपके खेत की सीमा`
        : "नक्शा देखने के लिए कृपया कोई खेत चुनें।",
    selectDateLabel: "तारीख चुनें:",
    selectFieldForMap: "खेत का नक्शा देखने के लिए कृपया अपना खेत चुनें।",
    missingBoundaryText: "इस खेत की सीमा का नक्शा अभी उपलब्ध नहीं है।",
    boundaryLimitationNote:
      "नोट: नक्शे पर दिखाया गया रंग केवल खेत की सीमा दिखाता है, खेत के अंदर हरियाली के बंटवारे का नक्शा नहीं है।",
    observationDetailsHeading: "चुनी गई तारीख की जानकारी",
    loadingObservations: "सैटेलाइट जानकारी लोड हो रही है...",
    noObservationsText: "इस खेत के लिए अभी कोई सैटेलाइट जानकारी उपलब्ध नहीं है।",
    dateLabel: "तारीख:",
    greennessLabel: "हरियाली स्तर:",
    dataTypeLabel: "डेटा प्रकार:",
    cloudLabel: "बादल:",
    sourceLabel: "स्रोत:",
    unavailableLabel: "उपलब्ध नहीं",
    ndviLimitationNote:
      "हरियाली का स्तर केवल पत्तियों के हरेपन का संकेत है। खेत में जाकर फसल को खुद देखना ज़रूरी है।",

    historyTitle: "पिछली जानकारी",
    historySubtitle: "पिछली सैटेलाइट तारीखों की हरियाली का रिकॉर्ड (यह लाइव डेटा नहीं है)",
    reloadButton: "सूची ताज़ा करें",
    loadingButton: "लोड हो रहा है...",
    fetchSatelliteButton: "नया सैटेलाइट डेटा लाएं",
    fetchingSatelliteButton: "डेटा ला रहे हैं...",
    noImageryFound: "पिछले 30 दिनों में बिना बादल वाली कोई नई तस्वीर नहीं मिली।",
    fetchedImagerySuccess: (count, dates) =>
      `${count} नई सैटेलाइट जानकारी मिली (${dates.join(", ")})।`,
    fetchImageryError: "नया सैटेलाइट डेटा लाने में दिक्कत आई।",
    selectFieldForHistory: "पिछली जानकारी देखने के लिए कृपया ऊपर से खेत चुनें।",
    loadingHistory: (fieldName) => `${fieldName} की पिछली जानकारी लोड हो रही है...`,
    historyUnavailableTitle: "पिछली जानकारी उपलब्ध नहीं है",
    sortedNewestLabel: "नयी से पुरानी तारीख",
    showChartAndMetrics: "विस्तृत चार्ट और तकनीकी जानकारी देखें",
    hideChartAndMetrics: "विस्तृत चार्ट और तकनीकी जानकारी छुपाएं",
    chartTitle: "हरियाली ग्राफ़ (0.0 – 1.0)",
    chartRealLegend: "असली सैटेलाइट",
    chartDemoLegend: "डेमो डेटा",
    whatIsNdviHeading: "NDVI क्या है? (आसान जानकारी)",
    whatIsNdviBody:
      "NDVI सैटेलाइट से दिखने वाली खेत की हरियाली का एक नंबर है (0 से 1 के बीच)। ज्यादा नंबर का मतलब हरियाली ज्यादा है, और कम नंबर का मतलब हरियाली कम है। यह बीमारी या फसल की पक्की जांच नहीं है।",
    greennessLevels: {
      unavailable: "उपलब्ध नहीं",
      veryLow: "बहुत कम हरियाली",
      low: "कम हरियाली",
      moderate: "मध्यम हरियाली",
      high: "अच्छी हरियाली",
    },
  },
  Hinglish: {
    summaryTitle: "Khet ka Haal",
    summarySubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} — Satellite jaankari ka aasaan saaraansh`
        : "Apne khet ki jaankari dekhne ke liye khet chunein.",
    realBadge: "REAL SATELLITE DATA",
    demoBadge: "DEMO DATA",
    unavailableBadge: "Uplabdh nahi",
    refreshButton: "Jaankari Taaza Karein",
    refreshingButton: "Taaza ho raha hai...",
    selectFieldPrompt: "Report dekhne ke liye kripya apna khet chunein ya jodein.",
    loadingReport: "Aapke khet ki jaankari load ho rahi hai...",
    reportErrorTitle: "Jaankari load nahi ho saki",
    latestObservationPrefix: "Taaza tasveer:",
    nextStepHeading: "Kisan ke liye Agla Kadam",
    listenButton: "Aasaan Bhasha mein Sunein",
    preparingAudioButton: "Awaaz taiyaar ho rahi hai...",
    stopAudioButton: "Awaaz Band Karein",
    showTechnicalDetails: "Takneeki jaankari dekhein / Technical Details",
    hideTechnicalDetails: "Takneeki jaankari chhupayein / Hide Details",
    importantNoteLabel: "Zaroori jaankari:",
    simpleSafetyNote:
      "Satellite se sirf khet ki hariyali dikhti hai. Yeh fasal ki bimari, paani ki zaroorat ya khaad ki kami ki pakki jaanch nahi hai.",

    mapTitle: "Khet ka Naksha",
    mapSubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} · Aapke khet ki seema`
        : "Naksha dekhne ke liye kripya koi khet chunein.",
    selectDateLabel: "Taareekh chunein:",
    selectFieldForMap: "Khet ka naksha dekhne ke liye kripya apna khet chunein.",
    missingBoundaryText: "Is khet ki seema ka naksha abhi uplabdh nahi hai.",
    boundaryLimitationNote:
      "Note: Nakshe par dikhaya gaya rang sirf khet ki seema dikhata hai, khet ke andar hariyali ke bantware ka naksha nahi hai.",
    observationDetailsHeading: "Chuni gayi taareekh ki jaankari",
    loadingObservations: "Satellite jaankari load ho rahi hai...",
    noObservationsText: "Is khet ke liye abhi koi satellite jaankari uplabdh nahi hai.",
    dateLabel: "Taareekh:",
    greennessLabel: "Hariyali star:",
    dataTypeLabel: "Data prakaar:",
    cloudLabel: "Baadal:",
    sourceLabel: "Srot:",
    unavailableLabel: "Uplabdh nahi",
    ndviLimitationNote:
      "Hariyali ka star sirf pattiyon ke harepan ka sanket hai. Khet mein jaakar fasal ko khud dekhna zaroori hai.",

    historyTitle: "Pichhli Jaankari",
    historySubtitle: "Pichhli satellite taareekhon ki hariyali ka record (yeh live data nahi hai)",
    reloadButton: "List Taaza Karein",
    loadingButton: "Load ho raha hai...",
    fetchSatelliteButton: "Naya Satellite Data Laayein",
    fetchingSatelliteButton: "Data laa rahe hain...",
    noImageryFound: "Pichhle 30 dinon mein bina baadal wali koi nayi tasveer nahi mili.",
    fetchedImagerySuccess: (count, dates) =>
      `${count} nayi satellite jaankari mili (${dates.join(", ")}).`,
    fetchImageryError: "Naya satellite data laane mein dikkat aayi.",
    selectFieldForHistory: "Pichhli jaankari dekhne ke liye kripya upar se khet chunein.",
    loadingHistory: (fieldName) => `${fieldName} ki pichhli jaankari load ho rahi hai...`,
    historyUnavailableTitle: "Pichhli jaankari uplabdh nahi hai",
    sortedNewestLabel: "Nayi se purani taareekh",
    showChartAndMetrics: "Vistrit chart aur takneeki jaankari dekhein",
    hideChartAndMetrics: "Vistrit chart aur takneeki jaankari chhupayein",
    chartTitle: "Hariyali Graph (0.0 – 1.0)",
    chartRealLegend: "Asli Satellite",
    chartDemoLegend: "Demo Data",
    whatIsNdviHeading: "NDVI kya hai? (Saral Jaankari)",
    whatIsNdviBody:
      "NDVI satellite se dikhne wali khet ki hariyali ka ek number hai (0 se 1 ke beech). Zyada number ka matlab hariyali zyada hai, aur kam number ka matlab hariyali kam hai. Yeh bimari ya fasal ki pakki jaanch nahi hai.",
    greennessLevels: {
      unavailable: "Uplabdh nahi",
      veryLow: "Bahut Kam Hariyali",
      low: "Kam Hariyali",
      moderate: "Madhyam Hariyali",
      high: "Achhi Hariyali",
    },
  },
  English: {
    summaryTitle: "Field Summary",
    summarySubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} — Simple summary of satellite observations`
        : "Select a field to view its satellite summary.",
    realBadge: "REAL SATELLITE DATA",
    demoBadge: "DEMO DATA",
    unavailableBadge: "Unavailable",
    refreshButton: "Refresh Summary",
    refreshingButton: "Refreshing...",
    selectFieldPrompt: "Please select or add a field to view its report.",
    loadingReport: "Loading your field summary...",
    reportErrorTitle: "Could Not Load Summary",
    latestObservationPrefix: "Latest observation:",
    nextStepHeading: "Suggested Next Step",
    listenButton: "Listen to Summary",
    preparingAudioButton: "Preparing voice...",
    stopAudioButton: "Stop Voice",
    showTechnicalDetails: "Technical Details",
    hideTechnicalDetails: "Hide Technical Details",
    importantNoteLabel: "Important Note:",
    simpleSafetyNote:
      "Satellite data shows surface greenness only. It cannot diagnose crop disease, irrigation needs, or fertilizer deficiency.",

    mapTitle: "Field Map",
    mapSubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} · Your registered field boundary`
        : "Select a field to view its boundary map.",
    selectDateLabel: "Select date:",
    selectFieldForMap: "Please select a field to view the map.",
    missingBoundaryText: "Boundary map is not available for this field yet.",
    boundaryLimitationNote:
      "Note: The shaded area only shows your field boundary, not a greenness map inside the field.",
    observationDetailsHeading: "Selected Observation Details",
    loadingObservations: "Loading satellite observations...",
    noObservationsText: "No satellite observations are available for this field yet.",
    dateLabel: "Date:",
    greennessLabel: "Greenness level:",
    dataTypeLabel: "Data type:",
    cloudLabel: "Cloud cover:",
    sourceLabel: "Source:",
    unavailableLabel: "Unavailable",
    ndviLimitationNote:
      "Greenness indicates leaf cover only. Please inspect your crop directly in the field.",

    historyTitle: "Field History",
    historySubtitle: "Past satellite observation dates (periodic snapshots, not live)",
    reloadButton: "Reload",
    loadingButton: "Loading...",
    fetchSatelliteButton: "Refresh Satellite Data",
    fetchingSatelliteButton: "Fetching...",
    noImageryFound: "No cloud-free satellite scenes were found in the last 30 days.",
    fetchedImagerySuccess: (count, dates) =>
      `Fetched ${count} real satellite observation(s) (${dates.join(", ")}).`,
    fetchImageryError: "Failed to fetch satellite observations.",
    selectFieldForHistory: "Select a field above to view past observations.",
    loadingHistory: (fieldName) => `Loading past observations for ${fieldName}...`,
    historyUnavailableTitle: "Observations Unavailable",
    sortedNewestLabel: "Newest to oldest",
    showChartAndMetrics: "Detailed Chart & Technical Metrics",
    hideChartAndMetrics: "Hide Detailed Chart & Technical Metrics",
    chartTitle: "NDVI Time-Series (0.0 – 1.0)",
    chartRealLegend: "Real Satellite",
    chartDemoLegend: "Demo Data",
    whatIsNdviHeading: "What is NDVI? (Simple Guide)",
    whatIsNdviBody:
      "NDVI is a number from 0 to 1 showing field greenness seen by satellite. Higher numbers mean more greenness, and lower numbers mean less greenness. It does not diagnose disease or final crop health.",
    greennessLevels: {
      unavailable: "Unavailable",
      veryLow: "Very Low Greenness",
      low: "Low Greenness",
      moderate: "Moderate Greenness",
      high: "High Greenness",
    },
  },
};

export function getFieldHealthCopy(language?: PreferredLanguage): FieldHealthCopy {
  return FIELD_HEALTH_COPY[language ?? "Hinglish"] ?? FIELD_HEALTH_COPY.Hinglish;
}

export function getLocalizedGreennessLabel(
  ndvi: number | null,
  language?: PreferredLanguage
): string {
  const levels = getFieldHealthCopy(language).greennessLevels;
  if (ndvi === null) return levels.unavailable;
  if (ndvi < 0.15) return levels.veryLow;
  if (ndvi < 0.35) return levels.low;
  if (ndvi < 0.6) return levels.moderate;
  return levels.high;
}
