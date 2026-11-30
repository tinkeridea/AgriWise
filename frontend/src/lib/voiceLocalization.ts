import type { PreferredLanguage } from "@/lib/api";

export interface VoiceCopy {
  headerTitle: string;
  headerSubtitle: string;
  fullScreenEnter: string;
  fullScreenExit: string;
  stageIdleHeadline: string;
  stageIdleSubtitle: (fieldLabel: string | null) => string;
  stagePermissionHeadline: string;
  stagePermissionSubtitle: string;
  stageListeningHeadline: string;
  stageListeningSubtitle: string;
  stageProcessingHeadline: string;
  stageProcessingSubtitle: (fieldLabel: string | null) => string;
  stagePreparingAudioHeadline: string;
  stagePreparingAudioSubtitle: string;
  stageSpeakingHeadline: string;
  stageSpeakingSubtitle: string;
  stageTranscriptReadyHeadline: string;
  stageTranscriptReadySubtitle: string;
  stageErrorHeadline: string;
  stageErrorSubtitle: string;
  stopListeningButton: string;
  retryMicButton: string;
  micAriaStart: string;
  micAriaStop: string;
  questionLabel: string;
  clearButton: string;
  questionPlaceholder: string;
  hearingLabel: string;
  typingModeNotice: string;
  sampleHeading: string;
  sampleQuestions: string[];
  saveConsentLabel: string;
  askButton: string;
  askingButton: string;
  answerHeading: string;
  listenButton: string;
  replayButton: string;
  preparingAudioButton: string;
  stopAudioButton: string;
  demoDataBadge: string;
  demoDataNotice: string;
  realDataBadge: string;
  showTechnicalDetails: string;
  hideTechnicalDetails: string;
  noteLabel: string;
  emptyPanelTitle: string;
  emptyPanelBody: string;
  errorTitle: string;
  offlineTitle: string;
  offlineBody: string;
  noFieldLabel: string;
  latestLabel: string;
  unavailableLabel: string;
  emptyQuestionError: string;
  recordingFailedError: string;
  noAudioCapturedError: string;
  transcriptionFailedError: string;
  micBlockedError: string;
  browserUnsupportedError: string;
  browserStartFailedError: string;
  networkError: string;
  fieldAriaLabel: string;
  languageAriaLabel: string;
}

const VOICE_COPY: Record<PreferredLanguage, VoiceCopy> = {
  Hindi: {
    headerTitle: "AgriWise से पूछें",
    headerSubtitle: "अपने खेत के बारे में बोलकर या लिखकर पूछें",
    fullScreenEnter: "बड़ी स्क्रीन",
    fullScreenExit: "बाहर निकलें",
    stageIdleHeadline: "बोलने के लिए माइक दबाएं",
    stageIdleSubtitle: (fieldLabel) =>
      fieldLabel
        ? `चुना गया खेत: ${fieldLabel}`
        : "अपना सवाल बोलने के लिए माइक दबाएं",
    stagePermissionHeadline: "माइक की अनुमति जांच रहे हैं...",
    stagePermissionSubtitle: "कृपया अनुमति मांगने पर 'Allow' दबाएं",
    stageListeningHeadline: "सुन रहा हूँ...",
    stageListeningSubtitle: "बोलने के बाद लाल बटन दबाएं",
    stageProcessingHeadline: "आपका सवाल समझ रहा हूँ...",
    stageProcessingSubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} की जानकारी देख रहे हैं...`
        : "आपके खेत की जानकारी देख रहे हैं...",
    stagePreparingAudioHeadline: "जवाब की आवाज़ तैयार हो रही है...",
    stagePreparingAudioSubtitle: "कृपया कुछ सेकंड रुकें",
    stageSpeakingHeadline: "जवाब बोल रहा हूँ...",
    stageSpeakingSubtitle: "रोकने के लिए 'रोकें' बटन दबाएं",
    stageTranscriptReadyHeadline: "आपका सवाल तैयार है",
    stageTranscriptReadySubtitle:
      "नीचे सवाल जांचें और 'सवाल पूछें' बटन दबाएं",
    stageErrorHeadline: "आवाज़ में दिक्कत आई",
    stageErrorSubtitle: "फिर से कोशिश करें या नीचे लिखकर पूछें",
    stopListeningButton: "बोलना रोकें",
    retryMicButton: "फिर से माइक चलाएं",
    micAriaStart: "बोलने के लिए माइक दबाएं",
    micAriaStop: "सुनना बंद करें",
    questionLabel: "आपका सवाल",
    clearButton: "साफ़ करें",
    questionPlaceholder: "यहाँ अपना सवाल लिखें या माइक से बोलें...",
    hearingLabel: "सुना जा रहा है:",
    typingModeNotice:
      "इस ब्राउज़र में माइक उपलब्ध नहीं है। आप नीचे अपना सवाल लिखकर पूछ सकते हैं।",
    sampleHeading: "सीधे पूछने के लिए चुनें:",
    sampleQuestions: [
      "मेरे खेत का ताज़ा हाल बताइए।",
      "मेरी फसल में पत्ते पीले क्यों हो रहे हैं?",
      "मुझे अपने खेत की सिंचाई कब करनी चाहिए?",
    ],
    saveConsentLabel: "मेरा सवाल सेव करें (वैकल्पिक)",
    askButton: "सवाल पूछें",
    askingButton: "समझ रहा हूँ...",
    answerHeading: "AgriWise का जवाब",
    listenButton: "सुनें",
    replayButton: "फिर सुनें",
    preparingAudioButton: "तैयार हो रहा है...",
    stopAudioButton: "रोकें",
    demoDataBadge: "डेमो डेटा",
    demoDataNotice:
      "डेमो डेटा: अभी असली सैटेलाइट जानकारी उपलब्ध नहीं है, इसलिए उदाहरण डेटा दिखाया गया है।",
    realDataBadge: "खेत डेटा",
    showTechnicalDetails: "तकनीकी जानकारी देखें",
    hideTechnicalDetails: "तकनीकी जानकारी छुपाएं",
    noteLabel: "ज़रूरी बात:",
    emptyPanelTitle: "यहाँ आपका जवाब दिखेगा",
    emptyPanelBody:
      "माइक दबाकर बोलें या ऊपर दिए गए किसी सवाल पर टैप करें।",
    errorTitle: "सवाल पूरा नहीं हो सका",
    offlineTitle: "सहायक अभी उपलब्ध नहीं है",
    offlineBody:
      "अभी जवाब तैयार नहीं हो सका। नीचे आपके खेत की सेव की गई जानकारी दिख रही है।",
    noFieldLabel: "कोई खेत नहीं चुना गया",
    latestLabel: "ताज़ा जानकारी",
    unavailableLabel: "उपलब्ध नहीं",
    emptyQuestionError: "कृपया पहले बोलें या अपना सवाल लिखें।",
    recordingFailedError:
      "आवाज़ रिकॉर्ड नहीं हो सकी। कृपया फिर से कोशिश करें या लिखकर पूछें।",
    noAudioCapturedError:
      "आवाज़ सुनाई नहीं दी। कृपया माइक दबाकर थोड़ा ज़ोर से बोलें।",
    transcriptionFailedError:
      "आवाज़ को शब्दों में बदलने में दिक्कत आई। फिर से बोलें या नीचे लिखकर पूछें।",
    micBlockedError:
      "माइक की अनुमति बंद है। ब्राउज़र सेटिंग में माइक चालू करें या नीचे लिखकर पूछें।",
    browserUnsupportedError:
      "इस ब्राउज़र में बोलकर पूछने की सुविधा उपलब्ध नहीं है। कृपया नीचे लिखकर पूछें।",
    browserStartFailedError:
      "माइक शुरू नहीं हो सका। कृपया फिर से कोशिश करें या लिखकर पूछें।",
    networkError:
      "इंटरनेट या सर्वर से जुड़ने में दिक्कत आई। कृपया थोड़ी देर बाद फिर कोशिश करें।",
    fieldAriaLabel: "आवाज़ सहायक के लिए खेत चुनें",
    languageAriaLabel: "भाषा चुनें",
  },
  Hinglish: {
    headerTitle: "AgriWise se Poochhein",
    headerSubtitle: "Apne khet ke baare mein bolkar ya likhkar poochhein",
    fullScreenEnter: "Badi Screen",
    fullScreenExit: "Bahar Niklein",
    stageIdleHeadline: "Bolne ke liye mic dabayein",
    stageIdleSubtitle: (fieldLabel) =>
      fieldLabel
        ? `Chuna gaya khet: ${fieldLabel}`
        : "Apna sawaal bolne ke liye mic dabayein",
    stagePermissionHeadline: "Mic ki anumati check kar rahe hain...",
    stagePermissionSubtitle: "Anumati maangne par 'Allow' dabayein",
    stageListeningHeadline: "Sun raha hoon...",
    stageListeningSubtitle: "Bolne ke baad laal button dabayein",
    stageProcessingHeadline: "Aapka sawaal samajh raha hoon...",
    stageProcessingSubtitle: (fieldLabel) =>
      fieldLabel
        ? `${fieldLabel} ki jaankari dekh rahe hain...`
        : "Aapke khet ki jaankari dekh rahe hain...",
    stagePreparingAudioHeadline: "Jawab ki awaaz taiyaar ho rahi hai...",
    stagePreparingAudioSubtitle: "Kripya kuch second rukein",
    stageSpeakingHeadline: "Jawab bol raha hoon...",
    stageSpeakingSubtitle: "Rokne ke liye 'Rokein' button dabayein",
    stageTranscriptReadyHeadline: "Aapka sawaal taiyaar hai",
    stageTranscriptReadySubtitle:
      "Neeche sawaal jaanchein aur 'Sawaal Poochhein' button dabayein",
    stageErrorHeadline: "Awaaz mein dikkat aayi",
    stageErrorSubtitle: "Phir se koshish karein ya neeche likhkar poochhein",
    stopListeningButton: "Bolna Rokein",
    retryMicButton: "Phir Se Mic Chalayein",
    micAriaStart: "Bolne ke liye mic dabayein",
    micAriaStop: "Sunna band karein",
    questionLabel: "Aapka Sawaal",
    clearButton: "Saaf Karein",
    questionPlaceholder: "Yahan apna sawaal likhein ya mic se bolein...",
    hearingLabel: "Sun rahe hain:",
    typingModeNotice:
      "Is browser mein mic uplabdh nahi hai. Aap neeche apna sawaal likhkar poochh sakte hain.",
    sampleHeading: "Seedhe poochhne ke liye chunein:",
    sampleQuestions: [
      "Mere khet ka taaza haal bataiye.",
      "Meri fasal ke patte peele kyun ho rahe hain?",
      "Mujhe apne khet mein sinchai kab karni chahiye?",
    ],
    saveConsentLabel: "Mera sawaal save karein (optional)",
    askButton: "Sawaal Poochhein",
    askingButton: "Samajh raha hoon...",
    answerHeading: "AgriWise ka Jawab",
    listenButton: "Sunein",
    replayButton: "Phir Sunein",
    preparingAudioButton: "Taiyaar ho raha hai...",
    stopAudioButton: "Rokein",
    demoDataBadge: "DEMO DATA",
    demoDataNotice:
      "DEMO DATA: Abhi asli satellite jaankari uplabdh nahi hai, isliye udaaharan data dikhaya gaya hai.",
    realDataBadge: "Khet Data",
    showTechnicalDetails: "Takneeki jaankari dekhein / Technical Details",
    hideTechnicalDetails: "Takneeki jaankari chhupayein / Hide Details",
    noteLabel: "Zaroori baat:",
    emptyPanelTitle: "Yahan aapka jawab dikhega",
    emptyPanelBody:
      "Mic dabakar bolein ya upar diye gaye kisi sawaal par tap karein.",
    errorTitle: "Sawaal poora nahi ho saka",
    offlineTitle: "Assistant abhi uplabdh nahi hai",
    offlineBody:
      "Abhi jawab taiyaar nahi ho saka. Neeche aapke khet ki saved jaankari dikh rahi hai.",
    noFieldLabel: "Koi khet nahi chuna gaya",
    latestLabel: "Taaza jaankari",
    unavailableLabel: "Uplabdh nahi",
    emptyQuestionError: "Kripya pehle bolein ya apna sawaal likhein.",
    recordingFailedError:
      "Awaaz record nahi ho saki. Phir se koshish karein ya neeche likhkar poochhein.",
    noAudioCapturedError:
      "Awaaz sunai nahi di. Kripya mic dabakar thoda zor se bolein.",
    transcriptionFailedError:
      "Awaaz samajhne mein dikkat aayi. Phir se bolein ya neeche likhkar poochhein.",
    micBlockedError:
      "Mic ki anumati band hai. Browser settings mein mic chalu karein ya neeche likhkar poochhein.",
    browserUnsupportedError:
      "Is browser mein bolkar poochhne ki suvidha uplabdh nahi hai. Kripya neeche likhkar poochhein.",
    browserStartFailedError:
      "Mic shuru nahi ho saka. Phir se koshish karein ya neeche likhkar poochhein.",
    networkError:
      "Internet ya server se judne mein dikkat aayi. Kripya thodi der baad phir koshish karein.",
    fieldAriaLabel: "Voice assistant ke liye khet chunein",
    languageAriaLabel: "Bhasha chunein",
  },
  English: {
    headerTitle: "Ask AgriWise",
    headerSubtitle: "Ask about your field by speaking or typing",
    fullScreenEnter: "Full Screen",
    fullScreenExit: "Exit Full Screen",
    stageIdleHeadline: "Tap the mic and speak",
    stageIdleSubtitle: (fieldLabel) =>
      fieldLabel
        ? `Selected field: ${fieldLabel}`
        : "Tap the mic to ask your question",
    stagePermissionHeadline: "Checking microphone permission...",
    stagePermissionSubtitle: "Please tap Allow if prompted",
    stageListeningHeadline: "Listening...",
    stageListeningSubtitle: "Tap the red button when you finish speaking",
    stageProcessingHeadline: "Understanding your question...",
    stageProcessingSubtitle: (fieldLabel) =>
      fieldLabel
        ? `Checking ${fieldLabel} details...`
        : "Checking your field details...",
    stagePreparingAudioHeadline: "Preparing voice answer...",
    stagePreparingAudioSubtitle: "Please wait a moment",
    stageSpeakingHeadline: "Speaking your answer...",
    stageSpeakingSubtitle: "Tap Stop anytime to pause voice",
    stageTranscriptReadyHeadline: "Your question is ready",
    stageTranscriptReadySubtitle:
      "Review your question below and tap Ask AgriWise",
    stageErrorHeadline: "Something needs attention",
    stageErrorSubtitle: "Try the mic again or type your question below",
    stopListeningButton: "Stop Listening",
    retryMicButton: "Retry Mic",
    micAriaStart: "Tap the mic and speak",
    micAriaStop: "Stop listening",
    questionLabel: "Your Question",
    clearButton: "Clear",
    questionPlaceholder: "Speak with the mic or type your question here...",
    hearingLabel: "Hearing:",
    typingModeNotice:
      "Voice input is unavailable in this browser. Type your question below to ask.",
    sampleHeading: "Tap a question to ask:",
    sampleQuestions: [
      "How is my field doing?",
      "Why are my crop leaves turning yellow?",
      "When should I irrigate my field?",
    ],
    saveConsentLabel: "Save my question (optional)",
    askButton: "Ask AgriWise",
    askingButton: "Understanding...",
    answerHeading: "AgriWise Answer",
    listenButton: "Listen",
    replayButton: "Replay",
    preparingAudioButton: "Preparing...",
    stopAudioButton: "Stop",
    demoDataBadge: "DEMO DATA",
    demoDataNotice:
      "DEMO DATA: Sample values are shown because real satellite observations are not available yet.",
    realDataBadge: "Field Data",
    showTechnicalDetails: "Technical Details",
    hideTechnicalDetails: "Hide Technical Details",
    noteLabel: "Note:",
    emptyPanelTitle: "Your answer will appear here",
    emptyPanelBody:
      "Tap the mic to speak, or tap one of the sample questions to ask right away.",
    errorTitle: "Could Not Complete Question",
    offlineTitle: "Assistant Unavailable Right Now",
    offlineBody:
      "Could not generate an answer right now. Your saved field summary is shown below.",
    noFieldLabel: "No field selected",
    latestLabel: "Latest",
    unavailableLabel: "Unavailable",
    emptyQuestionError: "Please speak or enter a question first.",
    recordingFailedError:
      "Audio recording failed. Please retry or type your question below.",
    noAudioCapturedError:
      "No audio was captured. Please tap the mic and speak clearly.",
    transcriptionFailedError:
      "Could not understand the audio. Please retry or type your question below.",
    micBlockedError:
      "Microphone permission is blocked. Allow microphone access in browser settings or type your question below.",
    browserUnsupportedError:
      "Voice input is not supported in this browser. Please type your question below.",
    browserStartFailedError:
      "Could not start the microphone. Please retry or type your question below.",
    networkError:
      "Network error while contacting AgriWise. Please try again in a moment.",
    fieldAriaLabel: "Select field for voice assistant",
    languageAriaLabel: "Select language",
  },
};

export function getVoiceCopy(language?: PreferredLanguage): VoiceCopy {
  return VOICE_COPY[language ?? "Hinglish"] ?? VOICE_COPY.Hinglish;
}
