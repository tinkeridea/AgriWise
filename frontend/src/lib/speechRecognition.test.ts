import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  extractSpeechResults,
  finalizeSessionTranscript,
  getRecognitionLocale,
  mapSpeechError,
  resolveInitialQuestionDraft,
} from "./speechRecognition.ts";

test("getRecognitionLocale maps Hindi, English, and Hinglish locales accurately", () => {
  assert.equal(getRecognitionLocale("Hindi"), "hi-IN");
  assert.equal(getRecognitionLocale("English"), "en-IN");
  assert.equal(getRecognitionLocale("Hinglish", "hi-IN"), "hi-IN");
  assert.equal(getRecognitionLocale("Hinglish", "en-IN"), "en-IN");
});

test("extractSpeechResults prevents duplicated words and keeps final separate from interim", () => {
  const results = {
    length: 3,
    0: { isFinal: true, 0: { transcript: "Mere khet ka" } },
    1: { isFinal: true, 0: { transcript: "latest update" } },
    2: { isFinal: false, 0: { transcript: "kya hai" } },
  };

  const firstPass = extractSpeechResults(results);
  assert.equal(firstPass.finalText, "Mere khet ka latest update");
  assert.equal(firstPass.interimText, "kya hai");

  // Re-running on updated SpeechRecognitionResultList must not duplicate finalized words
  const secondPass = extractSpeechResults({
    length: 3,
    0: { isFinal: true, 0: { transcript: "Mere khet ka" } },
    1: { isFinal: true, 0: { transcript: "latest update" } },
    2: { isFinal: true, 0: { transcript: "kya hai" } },
  });
  assert.equal(secondPass.finalText, "Mere khet ka latest update kya hai");
  assert.equal(secondPass.interimText, "");
});

test("finalizeSessionTranscript preserves partial interim speech on stop/onend", () => {
  const committed = finalizeSessionTranscript(
    "",
    "मेरे खेत का",
    "ताजा अपडेट"
  );
  assert.equal(committed, "मेरे खेत का ताजा अपडेट");

  // Does not duplicate if final already includes trailing phrase
  const deduped = finalizeSessionTranscript(
    "Wheat field:",
    "What is the latest NDVI",
    "latest NDVI"
  );
  assert.equal(deduped, "Wheat field: What is the latest NDVI");
});

test("mapSpeechError gives actionable guidance and notes preserved partial text", () => {
  const msgNoSpeech = mapSpeechError("no-speech", true);
  assert.match(msgNoSpeech, /partial transcript was preserved/i);

  const msgDenied = mapSpeechError("not-allowed", false);
  assert.match(msgDenied, /Microphone permission/i);
});

test("resolveInitialQuestionDraft populates empty or sample-prefilled box, protects manual input, and allows second sample selection", () => {
  assert.equal(
    resolveInitialQuestionDraft("", false, "Mere khet ka haal batao."),
    "Mere khet ka haal batao."
  );
  // Manual input must never be overwritten
  assert.equal(
    resolveInitialQuestionDraft("My custom typed question", false, "Sample Q"),
    null
  );
  // Second sample selection updates a previous sample draft
  assert.equal(
    resolveInitialQuestionDraft("Sample 1", true, "Sample 2"),
    "Sample 2"
  );
  // Empty/null initialQuestion is ignored
  assert.equal(resolveInitialQuestionDraft("", false, null), null);
  assert.equal(resolveInitialQuestionDraft("", false, "   "), null);
});

test("VoiceAssistantSection and DashboardClient wire one-time handoff, browser STT stop ready UI, and preserve Gemini MediaRecorder", () => {
  const dashboardSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/DashboardClient.tsx"),
    "utf8"
  );
  assert.match(dashboardSrc, /initialQuestion=\{pendingAssistantQuestion\}/);
  assert.match(
    dashboardSrc,
    /onConsumeInitialQuestion=\{\(\) => setPendingAssistantQuestion\(null\)\}/
  );

  const voiceSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/VoiceAssistantSection.tsx"),
    "utf8"
  );
  assert.match(voiceSrc, /resolveInitialQuestionDraft/);
  assert.match(voiceSrc, /onConsumeInitialQuestion\?\.\(\)/);
  assert.match(voiceSrc, /setTranscriptReady\(Boolean\(committed\.trim\(\)\)\)/);
  assert.match(voiceSrc, /showTranscriptReady/);
  assert.match(voiceSrc, /ttsLoading[\s\S]*isSpeaking[\s\S]*showTranscriptReady/);
  assert.match(voiceSrc, /min-h-\[44px\][\s\S]*handleSubmitQuestion/);
  // Gemini MediaRecorder auto-transcribe & submit path remains intact
  assert.match(voiceSrc, /mediaRecorderRef\.current\.state !== "inactive"/);
  assert.match(voiceSrc, /transcribeVoiceAudio\(audioBlob, language\)/);
});
