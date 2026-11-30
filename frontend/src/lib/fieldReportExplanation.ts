import type { FieldIntelligenceReport, PreferredLanguage } from "@/lib/api";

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

interface ExplanationCopySet {
  demoPrefix: string;
  insufficient: { trendLabel: string; summary: string; nextStep: string };
  increased: { trendLabel: string; summary: string; nextStep: string };
  decreased: { trendLabel: string; summary: string; nextStep: string };
  stable: { trendLabel: string; summary: string; nextStep: string };
}

const EXPLANATION_COPY: Record<PreferredLanguage, ExplanationCopySet> = {
  Hindi: {
    demoPrefix:
      "ध्यान दें: यह केवल उदाहरण (DEMO DATA) है, असली सैटेलाइट तस्वीर नहीं। ",
    insufficient: {
      trendLabel: "पर्याप्त जानकारी नहीं",
      summary:
        "अभी आपके खेत की स्थिति समझने के लिए पर्याप्त सैटेलाइट जानकारी उपलब्ध नहीं है।",
      nextStep:
        "सही बदलाव समझने के लिए एक और साफ सैटेलाइट तस्वीर आने का इंतज़ार करें, और तब तक खेत में जाकर फसल को सामान्य रूप से देखते रहें।",
    },
    increased: {
      trendLabel: "हरियाली बढ़ी",
      summary: "आपके खेत में हरियाली बढ़ने के संकेत मिले हैं।",
      nextStep:
        "पिछली तस्वीर की तुलना में हरियाली के संकेत बढ़े हैं। अपनी सामान्य देखभाल जारी रखें और खेत में जाकर फसल की बढ़वार खुद भी देखें। यह केवल हरियाली का संकेत है, बीमारी या पैदावार की पक्की जांच नहीं।",
    },
    decreased: {
      trendLabel: "हरियाली में कमी",
      summary:
        "पिछली तस्वीर के मुकाबले इस बार हरियाली के संकेत थोड़े कम मिले हैं।",
      nextStep:
        "कृपया खेत में जाकर फसल के पत्तों और मिट्टी की स्थिति को ध्यान से देखें। यह जानकारी केवल हरियाली में बदलाव दिखाती है, किसी बीमारी, पानी की कमी या खाद की ज़रूरत की पुष्टि नहीं करती।",
    },
    stable: {
      trendLabel: "हरियाली लगभग समान",
      summary: "आपके खेत की हरियाली में कोई बड़ा बदलाव नहीं दिखा।",
      nextStep:
        "पिछली तस्वीर और नई तस्वीर में हरियाली लगभग एक जैसी है। समय-समय पर खेत में जाकर फसल की पत्तियों और मिट्टी को देखते रहें। यह केवल हरियाली का संकेत है, फसल की सेहत की पक्की जांच नहीं।",
    },
  },
  Hinglish: {
    demoPrefix:
      "Dhyan dein: Yeh sirf udaaharan (DEMO DATA) hai, asli satellite tasveer nahi. ",
    insufficient: {
      trendLabel: "Paryaapt jaankari nahi",
      summary:
        "Abhi aapke khet ki sthiti samajhne ke liye paryaapt satellite jaankari uplabdh nahi hai.",
      nextStep:
        "Sahi badlaav samajhne ke liye ek aur saaf satellite tasveer aane ka intezaar karein, aur tab tak khet mein jaakar fasal ko khud dekhte rahein.",
    },
    increased: {
      trendLabel: "Hariyali badhi",
      summary: "Aapke khet mein hariyali badhne ke sanket mile hain.",
      nextStep:
        "Pichhli tasveer ke mukable hariyali ke sanket badhe hain. Apni samanya dekhbhaal jaari rakhein aur khet mein jaakar fasal ko khud bhi dekhein. Yeh sirf hariyali ka sanket hai, bimari ya paidawar ki pakki jaanch nahi.",
    },
    decreased: {
      trendLabel: "Hariyali mein kami",
      summary:
        "Pichhli tasveer ke mukable is baar hariyali ke sanket thode kam mile hain.",
      nextStep:
        "Kripya khet mein jaakar fasal ke patton aur mitti ki sthiti ko dhyan se dekhein. Yeh jaankari sirf hariyali mein badlaav dikhati hai, kisi bimari, paani ki kami ya khaad ki zaroorat ki pushti nahi karti.",
    },
    stable: {
      trendLabel: "Hariyali lagbhag samaan",
      summary: "Aapke khet ki hariyali mein koi bada badlaav nahi dikha.",
      nextStep:
        "Pichhli tasveer aur nayi tasveer mein hariyali lagbhag ek jaisi hai. Samay-samay par khet mein jaakar pattiyon aur mitti ko dekhte rahein. Yeh sirf hariyali ka sanket hai, fasal ki sehat ki pakki jaanch nahi.",
    },
  },
  English: {
    demoPrefix:
      "Note: This is sample data (DEMO DATA), not a real satellite observation. ",
    insufficient: {
      trendLabel: "Not enough data",
      summary:
        "There is not enough satellite information yet to compare changes in your field.",
      nextStep:
        "Wait for another clear satellite pass to see the trend, and continue checking your crop directly in the field.",
    },
    increased: {
      trendLabel: "Greenness increased",
      summary: "Signs of increased greenness were observed in your field.",
      nextStep:
        "Greenness increased compared with the previous observation. Continue your normal field care and inspect the crop in person. This shows greenness only and does not confirm disease or yield.",
    },
    decreased: {
      trendLabel: "Greenness decreased",
      summary:
        "Greenness appeared slightly lower compared with the previous observation.",
      nextStep:
        "Please visit your field and inspect the leaves and soil closely. This shows a change in greenness only and does not confirm disease, water stress, or fertilizer need.",
    },
    stable: {
      trendLabel: "Greenness mostly stable",
      summary: "No major change in field greenness was observed.",
      nextStep:
        "Greenness looks similar to the previous observation. Keep checking your crop leaves and soil regularly in person. This indicates greenness only, not overall crop health.",
    },
  },
};

export function buildFarmerFriendlyExplanation(
  report: FieldIntelligenceReport,
  language: PreferredLanguage = "Hindi"
): FarmerFriendlyReportExplanation {
  const copy = EXPLANATION_COPY[language] ?? EXPLANATION_COPY.Hindi;
  const demoPrefix = report.is_demo ? copy.demoPrefix : "";

  let category: GreennessTrendCategory = "stable";
  if (
    !report.sufficient_data ||
    report.latest_ndvi === null ||
    report.previous_ndvi === null ||
    report.ndvi_change_abs === null
  ) {
    category = "insufficient";
  } else if (report.ndvi_change_abs > NDVI_TREND_THRESHOLD) {
    category = "increased";
  } else if (report.ndvi_change_abs < -NDVI_TREND_THRESHOLD) {
    category = "decreased";
  }

  const chosen = copy[category];
  return {
    category,
    trendLabel: chosen.trendLabel,
    summary: `${demoPrefix}${chosen.summary}`,
    nextStep: chosen.nextStep,
    voiceText: `${demoPrefix}${chosen.summary} ${chosen.nextStep}`,
  };
}
