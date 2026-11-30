import assert from "node:assert/strict";
import test from "node:test";
import { getVoiceCopy } from "./voiceLocalization.ts";

test("getVoiceCopy returns exact localized mic prompts and 3 sample questions per language", () => {
  const hindi = getVoiceCopy("Hindi");
  assert.equal(hindi.stageIdleHeadline, "बोलने के लिए माइक दबाएं");
  assert.equal(hindi.sampleQuestions.length, 3);
  for (const q of hindi.sampleQuestions) {
    assert.doesNotMatch(q, /NDVI|vegetation condition/i);
  }

  const hinglish = getVoiceCopy("Hinglish");
  assert.equal(hinglish.stageIdleHeadline, "Bolne ke liye mic dabayein");
  assert.equal(hinglish.sampleQuestions.length, 3);
  for (const q of hinglish.sampleQuestions) {
    assert.doesNotMatch(q, /NDVI|vegetation condition/i);
  }

  const english = getVoiceCopy("English");
  assert.equal(english.stageIdleHeadline, "Tap the mic and speak");
  assert.equal(english.sampleQuestions.length, 3);
  for (const q of english.sampleQuestions) {
    assert.doesNotMatch(q, /NDVI|vegetation condition/i);
  }
});

test("getVoiceCopy keeps technical jargon out of farmer-facing status messages", () => {
  for (const lang of ["Hindi", "Hinglish", "English"] as const) {
    const copy = getVoiceCopy(lang);
    assert.doesNotMatch(copy.stageProcessingHeadline, /Gemini|LLM|Ollama/i);
    assert.doesNotMatch(copy.stageListeningSubtitle, /hi-IN|en-IN/i);
    assert.ok(copy.stageTranscriptReadyHeadline.length > 0);
    assert.ok(copy.stageTranscriptReadySubtitle.length > 0);
  }
});

test("getVoiceCopy provides localized transcript-ready copy in Hindi, Hinglish, and English", () => {
  assert.equal(getVoiceCopy("Hindi").stageTranscriptReadyHeadline, "आपका सवाल तैयार है");
  assert.equal(getVoiceCopy("Hinglish").stageTranscriptReadyHeadline, "Aapka sawaal taiyaar hai");
  assert.equal(getVoiceCopy("English").stageTranscriptReadyHeadline, "Your question is ready");
});
