// af_heart's H and 6 keep a short tail of the Kokoro word, then stop.
// The cut is the trimmed Kokoro audio from the start through the rising zero
// crossing at or before the given time. A raised-cosine fade ends that cut,
// then 20 ms of silence is added in front and 50 ms after. The voice-wide
// loudness match runs after this, the same as for every other word.

export const AF_HEART_TAIL_LEAD_MS = 20;
export const AF_HEART_TAIL_TAIL_MS = 50;

export const AF_HEART_TAIL_CUTS = Object.freeze({
  H: Object.freeze({ endMs: 326, fadeOutMs: 12 }),
  6: Object.freeze({ endMs: 397, fadeOutMs: 15 }),
});

/** Python 3 round: halves go to the even integer. 50 ms at 22050 Hz is 1102.5. */
function roundHalfEven(value) {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

function msToSamples(ms, sampleRate) {
  return roundHalfEven((ms * sampleRate) / 1000);
}

function risingZeroAtOrBefore(samples, index) {
  let j = Math.min(samples.length - 1, Math.max(0, index));
  while (j > 1 && !(samples[j - 1] <= 0 && samples[j] > 0)) j -= 1;
  return j;
}

/**
 * Trim one af_heart recording. Characters without a tail cut are returned unchanged.
 * The result is not loudness-matched; the generator does that for the whole voice.
 */
export function afHeartPostTrim(character, samples, sampleRate) {
  const spec = AF_HEART_TAIL_CUTS[character];
  if (!spec) return samples;
  if (!(samples instanceof Float32Array) || samples.length < 2) {
    throw new Error(`af_heart ${character} needs trimmed speech before the tail cut`);
  }
  if (!Number.isFinite(sampleRate) || sampleRate < 8000) {
    throw new Error("af_heart tail cut needs a sample rate");
  }
  const end = risingZeroAtOrBefore(samples, msToSamples(spec.endMs, sampleRate));
  const fade = msToSamples(spec.fadeOutMs, sampleRate);
  if (end <= fade) throw new Error(`af_heart ${character} tail cut is shorter than its fade`);
  const lead = msToSamples(AF_HEART_TAIL_LEAD_MS, sampleRate);
  const tail = msToSamples(AF_HEART_TAIL_TAIL_MS, sampleRate);
  const out = new Float32Array(lead + end + tail);
  out.set(samples.subarray(0, end), lead);
  const fadeStart = lead + end - fade;
  for (let i = 0; i < fade; i += 1) {
    out[fadeStart + i] *= 0.5 + 0.5 * Math.cos((Math.PI * i) / fade);
  }
  return out;
}
