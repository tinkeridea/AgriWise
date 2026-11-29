import type { FieldIntelligenceReport } from "@/lib/api";

/**
 * Conservative NDVI change threshold to avoid treating tiny numerical
 * fluctuations as meaningful vegetation greenness shifts.
 */
export const NDVI_TREND_THRESHOLD = 0.02;

export type GreennessTrendCategory =
  | "increased"
  | "decreased"
  | "stable"
  | "insufficient";

export interface FarmerFriendlyReportExplanation {
  category: GreennessTrendCategory;
  trendLabel: string;
  summary: string;
  nextStep: string;
  voiceText: string;
}

export function buildFarmerFriendlyExplanation(
  report: FieldIntelligenceReport
): FarmerFriendlyReportExplanation {
  const demoPrefix = report.is_demo
    ? "ध्यान दें: यह केवल उदाहरण (DEMO DATA) है, असली सैटेलाइट तस्वीर नहीं। "
    : "";

  if (
    !report.sufficient_data ||
    report.latest_ndvi === null ||
    report.previous_ndvi === null ||
    report.ndvi_change_abs === null
  ) {
    const summary =
      "अभी आपके खेत की स्थिति समझने के लिए पर्याप्त सैटेलाइट जानकारी उपलब्ध नहीं है।";
    const nextStep =
      "सही बदलाव समझने के लिए एक और साफ सैटेलाइट तस्वीर आने का इंतज़ार करें, और तब तक खेत में जाकर फसल को सामान्य रूप से देखते रहें।";
    return {
      category: "insufficient",
      trendLabel: "पर्याप्त जानकारी नहीं",
      summary: `${demoPrefix}${summary}`,
      nextStep,
      voiceText: `${demoPrefix}${summary} ${nextStep}`,
    };
  }

  if (report.ndvi_change_abs > NDVI_TREND_THRESHOLD) {
    const summary = "आपके खेत में हरियाली बढ़ने के संकेत मिले हैं।";
    const nextStep =
      "पिछली तस्वीर की तुलना में हरियाली के संकेत बढ़े हैं। अपनी सामान्य देखभाल जारी रखें और खेत में जाकर फसल की बढ़वार खुद भी देखें। यह केवल हरियाली का संकेत है, बीमारी या पैदावार की पक्की जांच नहीं।";
    return {
      category: "increased",
      trendLabel: "हरियाली बढ़ी",
      summary: `${demoPrefix}${summary}`,
      nextStep,
      voiceText: `${demoPrefix}${summary} ${nextStep}`,
    };
  }

  if (report.ndvi_change_abs < -NDVI_TREND_THRESHOLD) {
    const summary =
      "पिछली तस्वीर के मुकाबले इस बार हरियाली के संकेत थोड़े कम मिले हैं।";
    const nextStep =
      "कृपया खेत में जाकर फसल के पत्तों और मिट्टी की स्थिति को ध्यान से देखें। यह जानकारी केवल हरियाली में बदलाव दिखाती है, किसी बीमारी, पानी की कमी या खाद की ज़रूरत की पुष्टि नहीं करती।";
    return {
      category: "decreased",
      trendLabel: "हरियाली में कमी",
      summary: `${demoPrefix}${summary}`,
      nextStep,
      voiceText: `${demoPrefix}${summary} ${nextStep}`,
    };
  }

  const summary = "आपके खेत की हरियाली में कोई बड़ा बदलाव नहीं दिखा।";
  const nextStep =
    "पिछली तस्वीर और नई तस्वीर में हरियाली लगभग एक जैसी है। समय-समय पर खेत में जाकर फसल की पत्तियों और मिट्टी को देखते रहें। यह केवल हरियाली का संकेत है, फसल की सेहत की पक्की जांच नहीं।";
  return {
    category: "stable",
    trendLabel: "हरियाली लगभग समान",
    summary: `${demoPrefix}${summary}`,
    nextStep,
    voiceText: `${demoPrefix}${summary} ${nextStep}`,
  };
}
