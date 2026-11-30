import type { AreaUnit, PreferredLanguage } from "@/lib/api";

export const IRRIGATION_ENUM_VALUES = [
  "Canal",
  "Tubewell / Borewell",
  "Drip Irrigation",
  "Sprinkler",
  "Rainfed",
  "Other",
] as const;

export const AREA_UNIT_ENUM_VALUES: AreaUnit[] = ["acres", "hectares"];

export interface MyFieldsCopy {
  title: string;
  subtitlePrefix: string;
  defaultFarmLabel: string;
  registerFieldButton: string;
  closeFormButton: string;
  createFormTitle: string;
  editFormTitle: (fieldName: string) => string;
  mapBoundaryBadge: string;
  fieldNameLabel: string;
  fieldNamePlaceholder: string;
  cropNameLabel: string;
  cropNamePlaceholder: string;
  sowingDateLabel: string;
  irrigationLabel: string;
  areaUnitLabel: string;
  cancelButton: string;
  savingButton: string;
  updateFieldButton: string;
  confirmSaveFieldButton: string;
  loadingFields: string;
  emptyTitle: string;
  emptyBody: string;
  colFieldName: string;
  colCrop: string;
  colSowingDate: string;
  colIrrigation: string;
  colArea: string;
  colBoundary: string;
  colActions: string;
  confirmedBadge: string;
  viewingHealthButton: string;
  viewHealthButton: string;
  hideMapButton: string;
  viewMapButton: string;
  editButton: string;
  deleteButton: string;
  deleteConfirmTitle: (fieldName: string) => string;
  deleteConfirmBody: string;
  confirmDeleteButton: string;
  deletingButton: string;
  deleteErrorFallback: string;
  saveErrorFallback: string;
  missingCornersError: string;
  missingConfirmationError: string;
  boundaryPreviewTitle: (fieldName: string) => string;
  closePreviewButton: string;
  loadingMapText: string;

  // FieldMapEditor
  mapPreviewLabel: string;
  mapDrawInstruction: string;
  undoPointButton: string;
  clearBoundaryButton: string;
  boundaryActiveBadge: string;
  cornersLabel: string;
  minCornersHint: string;
  approxAreaLabel: string;
  boundaryDisclaimerLabel: string;
  boundaryDisclaimerBody: string;
  confirmRequiredLabel: string;
  confirmRequiredBody: string;

  // Enum display labels (values remain unchanged)
  irrigationLabels: Record<string, string>;
  areaUnitLabels: Record<AreaUnit, string>;
  areaUnitShort: Record<AreaUnit, string>;
}

const MY_FIELDS_COPY: Record<PreferredLanguage, MyFieldsCopy> = {
  Hindi: {
    title: "मेरे खेत",
    subtitlePrefix: "नक्शे की सीमा के साथ अपने खेत जोड़ें और संभालें:",
    defaultFarmLabel: "आपका खेत",
    registerFieldButton: "+ नया खेत जोड़ें",
    closeFormButton: "फ़ॉर्म बंद करें",
    createFormTitle: "नया खेत जोड़ें",
    editFormTitle: (fieldName) => `खेत सुधारें: ${fieldName}`,
    mapBoundaryBadge: "खेत की सीमा",
    fieldNameLabel: "खेत का नाम *",
    fieldNamePlaceholder: "जैसे: उत्तरी नहर वाला खेत",
    cropNameLabel: "फसल का नाम *",
    cropNamePlaceholder: "जैसे: गेहूं",
    sowingDateLabel: "बुवाई की तारीख *",
    irrigationLabel: "सिंचाई का साधन *",
    areaUnitLabel: "रकबे की इकाई *",
    cancelButton: "रद्द करें",
    savingButton: "सेव हो रहा है...",
    updateFieldButton: "बदलाव सेव करें",
    confirmSaveFieldButton: "सीमा पक्की करके सेव करें",
    loadingFields: "आपके खेत लोड हो रहे हैं...",
    emptyTitle: "अभी कोई खेत नहीं जोड़ा गया है।",
    emptyBody:
      "नक्शे पर अपने खेत की सीमा बनाकर सेव करने के लिए ऊपर '+ नया खेत जोड़ें' दबाएं।",
    colFieldName: "खेत का नाम",
    colCrop: "फसल",
    colSowingDate: "बुवाई",
    colIrrigation: "सिंचाई",
    colArea: "रकबा",
    colBoundary: "सीमा",
    colActions: "कार्रवाई",
    confirmedBadge: "पक्का",
    viewingHealthButton: "खेत का हाल खुला है",
    viewHealthButton: "खेत का हाल देखें",
    hideMapButton: "नक्शा छुपाएं",
    viewMapButton: "नक्शा देखें",
    editButton: "सुधारें",
    deleteButton: "हटाएं",
    deleteConfirmTitle: (fieldName) => `क्या आप "${fieldName}" को हटाना चाहते हैं?`,
    deleteConfirmBody:
      "हटाने पर इस खेत की सीमा और जुड़ी हुई जानकारी मिट जाएगी।",
    confirmDeleteButton: "हाँ, हटाएं",
    deletingButton: "हट रहा है...",
    deleteErrorFallback: "खेत हटाने में दिक्कत आई। कृपया फिर से कोशिश करें।",
    saveErrorFallback: "खेत सेव करने में दिक्कत आई। कृपया फिर से कोशिश करें।",
    missingCornersError: "कृपया नक्शे पर कम से कम 3 कोने चुनें।",
    missingConfirmationError:
      "कृपया खेत की सीमा पक्की करने वाला बॉक्स चुनें।",
    boundaryPreviewTitle: (fieldName) => `${fieldName} — सेव की गई सीमा`,
    closePreviewButton: "बंद करें",
    loadingMapText: "नक्शा लोड हो रहा है...",

    mapPreviewLabel: "खेत की सीमा का नक्शा",
    mapDrawInstruction:
      "सीमा बनाने के लिए नक्शे पर कोने दबाएं। सही करने के लिए हरे बिंदु को खींचें।",
    undoPointButton: "आखिरी कोना हटाएं",
    clearBoundaryButton: "सीमा साफ़ करें",
    boundaryActiveBadge: "सीमा सक्रिय",
    cornersLabel: "कोने:",
    minCornersHint: "(कम से कम 3 ज़रूरी)",
    approxAreaLabel: "अनुमानित रकबा:",
    boundaryDisclaimerLabel: "ज़रूरी सूचना:",
    boundaryDisclaimerBody:
      "नक्शे पर बनाई गई सीमा केवल योजना बनाने के लिए अनुमानित सीमा है, यह सरकारी ज़मीन का पक्का नक्शा नहीं है।",
    confirmRequiredLabel: "पुष्टि ज़रूरी:",
    confirmRequiredBody:
      "मैं पुष्टि करता/करती हूँ कि नक्शे पर बनी यह सीमा मेरे खेत की सही अनुमानित सीमा है और यह सरकारी सर्वे नहीं है।",

    irrigationLabels: {
      Canal: "नहर",
      "Tubewell / Borewell": "ट्यूबवेल / बोरवेल",
      "Drip Irrigation": "टपक सिंचाई (ड्रिप)",
      Sprinkler: "फव्वारा (स्प्रिंकलर)",
      Rainfed: "बारिश पर निर्भर",
      Other: "अन्य",
    },
    areaUnitLabels: {
      acres: "एकड़ (Acres)",
      hectares: "हेक्टेयर (Hectares)",
    },
    areaUnitShort: {
      acres: "एकड़",
      hectares: "हेक्टेयर",
    },
  },
  Hinglish: {
    title: "Mere Khet",
    subtitlePrefix: "Nakshe par seema banakar apne khet jodein aur sambhalein:",
    defaultFarmLabel: "aapka khet",
    registerFieldButton: "+ Naya Khet Jodein",
    closeFormButton: "Form Band Karein",
    createFormTitle: "Naya Khet Jodein",
    editFormTitle: (fieldName) => `Khet Sudharein: ${fieldName}`,
    mapBoundaryBadge: "Khet ki Seema",
    fieldNameLabel: "Khet ka Naam *",
    fieldNamePlaceholder: "Jaise: North Canal Plot",
    cropNameLabel: "Fasal ka Naam *",
    cropNamePlaceholder: "Jaise: Gehun / Wheat",
    sowingDateLabel: "Buwai ki Taareekh *",
    irrigationLabel: "Sinchai ka Saadhan *",
    areaUnitLabel: "Rakbe ki Ikai *",
    cancelButton: "Cancel",
    savingButton: "Save ho raha hai...",
    updateFieldButton: "Badlaav Save Karein",
    confirmSaveFieldButton: "Seema Pakki Karke Save Karein",
    loadingFields: "Aapke khet load ho rahe hain...",
    emptyTitle: "Abhi koi khet register nahi hai.",
    emptyBody:
      "Nakshe par khet ki seema banakar save karne ke liye upar '+ Naya Khet Jodein' dabayein.",
    colFieldName: "Khet ka Naam",
    colCrop: "Fasal",
    colSowingDate: "Buwai",
    colIrrigation: "Sinchai",
    colArea: "Rakba",
    colBoundary: "Seema",
    colActions: "Kaam",
    confirmedBadge: "Pakka",
    viewingHealthButton: "Khet ka Haal Khula",
    viewHealthButton: "Khet ka Haal",
    hideMapButton: "Naksha Chhupayein",
    viewMapButton: "Naksha Dekhein",
    editButton: "Sudharein",
    deleteButton: "Hatayein",
    deleteConfirmTitle: (fieldName) => `Kya aap "${fieldName}" ko hatana chahte hain?`,
    deleteConfirmBody:
      "Hatane par is khet ki seema aur judi hui jaankari mit jayegi.",
    confirmDeleteButton: "Haan, Hatayein",
    deletingButton: "Hat raha hai...",
    deleteErrorFallback: "Khet hatane mein dikkat aayi. Phir se koshish karein.",
    saveErrorFallback: "Khet save karne mein dikkat aayi. Phir se koshish karein.",
    missingCornersError: "Kripya nakshe par kam se kam 3 kone chunein.",
    missingConfirmationError:
      "Kripya khet ki seema pakki karne wala box chunein.",
    boundaryPreviewTitle: (fieldName) => `${fieldName} — Saved Seema`,
    closePreviewButton: "Band Karein",
    loadingMapText: "Naksha load ho raha hai...",

    mapPreviewLabel: "Khet ki Seema ka Naksha",
    mapDrawInstruction:
      "Seema banane ke liye nakshe par kone dabayein. Theek karne ke liye hare bindu ko khinchein.",
    undoPointButton: "Pichhla Kona Hatayein",
    clearBoundaryButton: "Seema Saaf Karein",
    boundaryActiveBadge: "Seema Active",
    cornersLabel: "Kone:",
    minCornersHint: "(kam se kam 3 zaroori)",
    approxAreaLabel: "Anumanit Rakba:",
    boundaryDisclaimerLabel: "Zaroori Jaankari:",
    boundaryDisclaimerBody:
      "Nakshe par banayi gayi seema sirf yojana ke liye anumanit seema hai, yeh sarkari zameen ka pakka naksha nahi hai.",
    confirmRequiredLabel: "Pushti Zaroori:",
    confirmRequiredBody:
      "Main pushti karta/karti hoon ki yeh seema mere khet ki sahi anumanit seema hai aur sarkari survey nahi hai.",

    irrigationLabels: {
      Canal: "Nahar (Canal)",
      "Tubewell / Borewell": "Tubewell / Borewell",
      "Drip Irrigation": "Drip Sinchai",
      Sprinkler: "Sprinkler",
      Rainfed: "Baarish par Nirbhar",
      Other: "Anya (Other)",
    },
    areaUnitLabels: {
      acres: "Acres (Ekad)",
      hectares: "Hectares",
    },
    areaUnitShort: {
      acres: "acres",
      hectares: "ha",
    },
  },
  English: {
    title: "My Fields",
    subtitlePrefix: "Register and manage farm plots with saved map boundaries for",
    defaultFarmLabel: "your farm",
    registerFieldButton: "+ Register Field",
    closeFormButton: "Close Form",
    createFormTitle: "Register New Field",
    editFormTitle: (fieldName) => `Edit Field: ${fieldName}`,
    mapBoundaryBadge: "Field Boundary",
    fieldNameLabel: "Field Name *",
    fieldNamePlaceholder: "e.g. North Canal Plot",
    cropNameLabel: "Crop Name *",
    cropNamePlaceholder: "e.g. Wheat",
    sowingDateLabel: "Sowing Date *",
    irrigationLabel: "Irrigation Source *",
    areaUnitLabel: "Area Unit *",
    cancelButton: "Cancel",
    savingButton: "Saving...",
    updateFieldButton: "Update Field",
    confirmSaveFieldButton: "Confirm & Save Field",
    loadingFields: "Loading registered fields...",
    emptyTitle: "No fields registered yet.",
    emptyBody:
      "Tap '+ Register Field' above to mark your field corners on the map and save it.",
    colFieldName: "Field Name",
    colCrop: "Crop",
    colSowingDate: "Sowing Date",
    colIrrigation: "Irrigation",
    colArea: "Area",
    colBoundary: "Boundary",
    colActions: "Actions",
    confirmedBadge: "Confirmed",
    viewingHealthButton: "Viewing Field Health",
    viewHealthButton: "View Field Health",
    hideMapButton: "Hide Map",
    viewMapButton: "View Map",
    editButton: "Edit",
    deleteButton: "Delete",
    deleteConfirmTitle: (fieldName) => `Delete "${fieldName}"?`,
    deleteConfirmBody:
      "Deleting this field will remove its saved boundary and observation history.",
    confirmDeleteButton: "Confirm Delete",
    deletingButton: "Deleting...",
    deleteErrorFallback: "Could not delete the field. Please try again.",
    saveErrorFallback: "Could not save the field. Please try again.",
    missingCornersError: "Please mark at least 3 corners on the map.",
    missingConfirmationError:
      "Please check the confirmation box to confirm the field boundary.",
    boundaryPreviewTitle: (fieldName) => `${fieldName} — Saved Boundary`,
    closePreviewButton: "Close",
    loadingMapText: "Loading interactive map...",

    mapPreviewLabel: "Field Boundary Preview",
    mapDrawInstruction:
      "Tap on the map to add field corners. Drag any green point to adjust.",
    undoPointButton: "Undo Corner",
    clearBoundaryButton: "Clear Boundary",
    boundaryActiveBadge: "Boundary Active",
    cornersLabel: "Corners:",
    minCornersHint: "(min 3 required)",
    approxAreaLabel: "Approx. Area:",
    boundaryDisclaimerLabel: "Boundary Note:",
    boundaryDisclaimerBody:
      "Map boundaries are approximate planning outlines only and are not official legal or government land surveys.",
    confirmRequiredLabel: "Confirmation Required:",
    confirmRequiredBody:
      "I confirm that this outline accurately represents my field for planning purposes and is not an official land survey.",

    irrigationLabels: {
      Canal: "Canal",
      "Tubewell / Borewell": "Tubewell / Borewell",
      "Drip Irrigation": "Drip Irrigation",
      Sprinkler: "Sprinkler",
      Rainfed: "Rainfed",
      Other: "Other",
    },
    areaUnitLabels: {
      acres: "Acres",
      hectares: "Hectares",
    },
    areaUnitShort: {
      acres: "acres",
      hectares: "ha",
    },
  },
};

export function getMyFieldsCopy(language?: PreferredLanguage): MyFieldsCopy {
  return MY_FIELDS_COPY[language ?? "Hinglish"] ?? MY_FIELDS_COPY.Hinglish;
}

export function getIrrigationLabel(
  value: string,
  language?: PreferredLanguage
): string {
  const copy = getMyFieldsCopy(language);
  return copy.irrigationLabels[value] ?? value;
}

export function getAreaUnitLabel(
  unit: AreaUnit,
  language?: PreferredLanguage
): string {
  const copy = getMyFieldsCopy(language);
  return copy.areaUnitLabels[unit] ?? unit;
}

export interface HistoryCopy {
  title: string;
  subtitle: string;
  selectFieldAriaLabel: string;
  voicePrivacyNotePrefix: string;
  voiceTabName: string;
  voicePrivacyNoteSuffix: string;
  emptyNoFieldPrefix: string;
  myFieldsTabName: string;
  emptyNoFieldSuffix: string;
  loadingHistory: string;
  emptyObservations: string;
  sortedNewestLabel: string;
  showTechnicalDetails: string;
  hideTechnicalDetails: string;
  registeredFieldsLogTitle: string;
  sownPrefix: string;
  cloudLabel: string;
  unavailableLabel: string;
  safetyNoteLabel: string;
  safetyNoteText: string;
}

const HISTORY_COPY: Record<PreferredLanguage, HistoryCopy> = {
  Hindi: {
    title: "खेत का इतिहास",
    subtitle: "तारीख के अनुसार खेत की पिछली हरियाली और दर्ज किए गए खेतों का रिकॉर्ड।",
    selectFieldAriaLabel: "इतिहास के लिए खेत चुनें",
    voicePrivacyNotePrefix: "बोलकर पूछे गए सवाल अपने आप सेव नहीं होते, जब तक आप",
    voiceTabName: "पूछें",
    voicePrivacyNoteSuffix: "में सेव करने की अनुमति न दें।",
    emptyNoFieldPrefix: "इतिहास देखने के लिए पहले",
    myFieldsTabName: "मेरे खेत",
    emptyNoFieldSuffix: "में अपना खेत जोड़ें।",
    loadingHistory: "पिछला रिकॉर्ड लोड हो रहा है...",
    emptyObservations: "इस खेत के लिए अभी कोई पिछली जानकारी दर्ज नहीं है।",
    sortedNewestLabel: "नयी से पुरानी तारीख",
    showTechnicalDetails: "तकनीकी जानकारी देखें",
    hideTechnicalDetails: "तकनीकी जानकारी छुपाएं",
    registeredFieldsLogTitle: "दर्ज किए गए खेतों का विवरण",
    sownPrefix: "बुवाई:",
    cloudLabel: "बादल:",
    unavailableLabel: "उपलब्ध नहीं",
    safetyNoteLabel: "ज़रूरी बात:",
    safetyNoteText:
      "सैटेलाइट से केवल खेत की हरियाली दिखती है। यह बीमारी, पानी की ज़रूरत या पैदावार की पक्की जांच नहीं है।",
  },
  Hinglish: {
    title: "Khet ka Itihaas",
    subtitle: "Taareekh ke hisaab se khet ki pichhli hariyali aur darj khet ka record.",
    selectFieldAriaLabel: "Itihaas ke liye khet chunein",
    voicePrivacyNotePrefix: "Bolkar poochhe gaye sawaal apne aap save nahi hote, jab tak aap",
    voiceTabName: "Poochhein",
    voicePrivacyNoteSuffix: "mein save karne ki anumati na dein.",
    emptyNoFieldPrefix: "Itihaas dekhne ke liye pehle",
    myFieldsTabName: "Mere Khet",
    emptyNoFieldSuffix: "mein apna khet jodein.",
    loadingHistory: "Pichhla record load ho raha hai...",
    emptyObservations: "Is khet ke liye abhi koi pichhli jaankari darj nahi hai.",
    sortedNewestLabel: "Nayi se purani taareekh",
    showTechnicalDetails: "Takneeki jaankari dekhein / Technical Details",
    hideTechnicalDetails: "Takneeki jaankari chhupayein / Hide Details",
    registeredFieldsLogTitle: "Darj Khet ka Record",
    sownPrefix: "Buwai:",
    cloudLabel: "Baadal:",
    unavailableLabel: "Uplabdh nahi",
    safetyNoteLabel: "Zaroori baat:",
    safetyNoteText:
      "Satellite se sirf khet ki hariyali dikhti hai. Yeh bimari, paani ki zaroorat ya paidawar ki pakki jaanch nahi hai.",
  },
  English: {
    title: "Farm & Observation History",
    subtitle: "Past field greenness records and registered crop details sorted by date.",
    selectFieldAriaLabel: "Select field for history",
    voicePrivacyNotePrefix: "Voice questions are not saved automatically unless you opt in under",
    voiceTabName: "Ask AgriWise",
    voicePrivacyNoteSuffix: ".",
    emptyNoFieldPrefix: "Register a field in",
    myFieldsTabName: "My Fields",
    emptyNoFieldSuffix: "to start viewing observation history.",
    loadingHistory: "Loading observation history...",
    emptyObservations: "No historical observations recorded for this field.",
    sortedNewestLabel: "Newest to oldest",
    showTechnicalDetails: "Technical Details",
    hideTechnicalDetails: "Hide Technical Details",
    registeredFieldsLogTitle: "Registered Fields Log",
    sownPrefix: "Sown:",
    cloudLabel: "Cloud:",
    unavailableLabel: "Unavailable",
    safetyNoteLabel: "Important Note:",
    safetyNoteText:
      "Satellite data shows surface greenness only. It does not diagnose disease, irrigation needs, or yield.",
  },
};

export function getHistoryCopy(language?: PreferredLanguage): HistoryCopy {
  return HISTORY_COPY[language ?? "Hinglish"] ?? HISTORY_COPY.Hinglish;
}

export const PREFERRED_LANGUAGE_ENUM_VALUES: PreferredLanguage[] = [
  "Hindi",
  "Hinglish",
  "English",
];

const LANGUAGE_DISPLAY_LABELS: Record<PreferredLanguage, string> = {
  Hindi: "हिंदी",
  Hinglish: "Hinglish",
  English: "English",
};

export function getLanguageDisplayLabel(lang: PreferredLanguage): string {
  return LANGUAGE_DISPLAY_LABELS[lang] ?? lang;
}

export interface ProfileCopy {
  title: string;
  subtitle: string;
  editProfileButton: string;
  cancelButton: string;
  loadingProfile: string;
  farmerNameLabel: string;
  preferredLanguageLabel: string;
  locationLabel: string;
  locationNotSpecified: string;
  accountTypeLabel: string;
  demoAccountBadge: string;
  registeredFarmerBadge: string;
  demoAccountNotice: string;
  nameInputLabel: string;
  namePlaceholder: string;
  languageInputLabel: string;
  locationInputLabel: string;
  locationPlaceholder: string;
  savingButton: string;
  saveProfileButton: string;
  createFarmerSubmitButton: string;
  saveErrorFallback: string;
  saveSuccessMessage: string;
  createSuccessMessage: string;

  // Separate Account Switching & New Farmer Section
  accountSectionTitle: string;
  accountSectionSubtitle: string;
  switchFarmerLabel: string;
  demoTag: string;
  newFarmerButton: string;
  createFormTitle: string;
}

const PROFILE_COPY: Record<PreferredLanguage, ProfileCopy> = {
  Hindi: {
    title: "किसान प्रोफ़ाइल",
    subtitle: "आपकी व्यक्तिगत जानकारी और पसंदीदा भाषा।",
    editProfileButton: "प्रोफ़ाइल सुधारें",
    cancelButton: "रद्द करें",
    loadingProfile: "प्रोफ़ाइल लोड हो रही है...",
    farmerNameLabel: "किसान का नाम",
    preferredLanguageLabel: "पसंदीदा भाषा",
    locationLabel: "गाँव / शहर",
    locationNotSpecified: "दर्ज नहीं है",
    accountTypeLabel: "खाता प्रकार",
    demoAccountBadge: "डेमो खाता (DEMO)",
    registeredFarmerBadge: "पंजीकृत किसान",
    demoAccountNotice:
      "यह एक उदाहरण (Demo) खाता है। आप इसकी भाषा बदल सकते हैं या नीचे नया किसान खाता जोड़ सकते हैं।",
    nameInputLabel: "नाम *",
    namePlaceholder: "जैसे: रमेश कुमार",
    languageInputLabel: "पसंदीदा भाषा *",
    locationInputLabel: "गाँव / शहर (वैकल्पिक)",
    locationPlaceholder: "जैसे: करनाल, हरियाणा",
    savingButton: "सेव हो रहा है...",
    saveProfileButton: "प्रोफ़ाइल सेव करें",
    createFarmerSubmitButton: "नया किसान जोड़ें",
    saveErrorFallback: "प्रोफ़ाइल सेव करने में दिक्कत आई। कृपया फिर से कोशिश करें।",
    saveSuccessMessage: "प्रोफ़ाइल सफलतापूर्वक सेव हो गई।",
    createSuccessMessage: "नया किसान खाता जुड़ गया।",

    accountSectionTitle: "खाता बदलें या नया जोड़ें",
    accountSectionSubtitle:
      "परिवार के किसी और किसान का खाता चुनें या नया खाता बनाएं।",
    switchFarmerLabel: "किसान चुनें",
    demoTag: "(डेमो)",
    newFarmerButton: "+ नया किसान जोड़ें",
    createFormTitle: "नया किसान खाता बनाएं",
  },
  Hinglish: {
    title: "Kisan Profile",
    subtitle: "Aapki vyaktigat jaankari aur pasandida bhasha.",
    editProfileButton: "Profile Sudharein",
    cancelButton: "Cancel",
    loadingProfile: "Profile load ho rahi hai...",
    farmerNameLabel: "Kisan ka Naam",
    preferredLanguageLabel: "Pasandida Bhasha",
    locationLabel: "Gaon / Shahar",
    locationNotSpecified: "Darj nahi hai",
    accountTypeLabel: "Account Prakaar",
    demoAccountBadge: "Demo Account (DEMO)",
    registeredFarmerBadge: "Registered Kisan",
    demoAccountNotice:
      "Yeh ek udaaharan (Demo) account hai. Aap iski bhasha badal sakte hain ya neeche naya kisan account jod sakte hain.",
    nameInputLabel: "Naam *",
    namePlaceholder: "Jaise: Ramesh Kumar",
    languageInputLabel: "Pasandida Bhasha *",
    locationInputLabel: "Gaon / Shahar (Optional)",
    locationPlaceholder: "Jaise: Karnal, Haryana",
    savingButton: "Save ho raha hai...",
    saveProfileButton: "Profile Save Karein",
    createFarmerSubmitButton: "Naya Kisan Jodein",
    saveErrorFallback: "Profile save karne mein dikkat aayi. Phir se koshish karein.",
    saveSuccessMessage: "Profile safaltapoorvak save ho gayi.",
    createSuccessMessage: "Naya kisan account jud gaya.",

    accountSectionTitle: "Account Badlein ya Naya Jodein",
    accountSectionSubtitle:
      "Kisi aur kisan ka account chunein ya naya account banayein.",
    switchFarmerLabel: "Kisan Chunein",
    demoTag: "(Demo)",
    newFarmerButton: "+ Naya Kisan Jodein",
    createFormTitle: "Naya Kisan Account Banayein",
  },
  English: {
    title: "Farmer Profile",
    subtitle: "Your personal details and preferred language.",
    editProfileButton: "Edit Profile",
    cancelButton: "Cancel",
    loadingProfile: "Loading farmer profile...",
    farmerNameLabel: "Farmer Name",
    preferredLanguageLabel: "Preferred Language",
    locationLabel: "Location",
    locationNotSpecified: "Not specified",
    accountTypeLabel: "Account Type",
    demoAccountBadge: "Demo Account (DEMO)",
    registeredFarmerBadge: "Registered Farmer",
    demoAccountNotice:
      "This is a sample Demo Account. You can change its language or create a new farmer account below.",
    nameInputLabel: "Name *",
    namePlaceholder: "e.g. Ramesh Kumar",
    languageInputLabel: "Preferred Language *",
    locationInputLabel: "Location (Optional)",
    locationPlaceholder: "e.g. Karnal, Haryana",
    savingButton: "Saving...",
    saveProfileButton: "Save Profile",
    createFarmerSubmitButton: "Create Farmer",
    saveErrorFallback: "Failed to save farmer profile. Please try again.",
    saveSuccessMessage: "Profile saved successfully.",
    createSuccessMessage: "New farmer profile created.",

    accountSectionTitle: "Switch or Add Account",
    accountSectionSubtitle:
      "Switch to another farmer profile or register a new farmer.",
    switchFarmerLabel: "Select Farmer",
    demoTag: "(Demo)",
    newFarmerButton: "+ New Farmer",
    createFormTitle: "Create New Farmer Account",
  },
};

export function getProfileCopy(language?: PreferredLanguage): ProfileCopy {
  return PROFILE_COPY[language ?? "Hinglish"] ?? PROFILE_COPY.Hinglish;
}
