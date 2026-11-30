import assert from "node:assert/strict";
import test from "node:test";
import {
  cleanMarkdownMarkers,
  findSuitableIndianBrowserVoice,
} from "./voicePlayback";

function fakeVoice(lang: string, name: string): SpeechSynthesisVoice {
  return {
    default: false,
    lang,
    localService: true,
    name,
    voiceURI: name,
  };
}

test("rejects unsuitable en-US voice when Hindi or Hinglish is requested", () => {
  const voices = [
    fakeVoice("en-US", "Microsoft David"),
    fakeVoice("en-GB", "Microsoft George"),
  ];
  assert.equal(findSuitableIndianBrowserVoice(voices, "Hindi"), null);
  assert.equal(findSuitableIndianBrowserVoice(voices, "Hinglish"), null);
});

test("selects hi-IN voice when available for Hindi and Hinglish", () => {
  const voices = [
    fakeVoice("en-US", "Microsoft David"),
    fakeVoice("hi-IN", "Microsoft Swara"),
  ];
  assert.equal(
    findSuitableIndianBrowserVoice(voices, "Hindi")?.name,
    "Microsoft Swara"
  );
  assert.equal(
    findSuitableIndianBrowserVoice(voices, "Hinglish")?.name,
    "Microsoft Swara"
  );
});

test("strips literal markdown markers from assistant answers", () => {
  assert.equal(
    cleanMarkdownMarkers("**24 नवंबर 2026** ko `NDVI` 0.19 tha."),
    "24 नवंबर 2026 ko NDVI 0.19 tha."
  );
});
