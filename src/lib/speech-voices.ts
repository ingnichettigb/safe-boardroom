// Names are hints only: browsers expose different installed/online voices.
export function italianVoices(voices: SpeechSynthesisVoice[]) {
  const italian = voices.filter((voice) => /^it(?:[-_]|$)/i.test(voice.lang));
  const standard = italian.find((voice) => voice.localService && !/natural|neural|online|google/i.test(voice.name))
    ?? italian.find((voice) => voice.localService)
    ?? italian[0];
  const preferred = italian.find((voice) => /natural|neural/i.test(voice.name))
    ?? italian.find((voice) => /online|google/i.test(voice.name))
    ?? standard;
  return { preferred, standard };
}