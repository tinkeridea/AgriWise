import assert from "node:assert/strict";
import test from "node:test";
import {
  extractSpeechResults,
  finalizeSessionTranscript,
  getRecognitionLocale,
  mapSpeechError,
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
