// am_michael's E and 6 keep only the part of the Kokoro reading George chose.
// Each starts at the rising zero crossing nearest the given time and keeps the rest.
// The cut is faded in, then given 20 ms of silence in front and 50 ms after.
// The voice-wide loudness match runs after this. H, I, and O are phoneme overrides only.

export const AM_MICHAEL_TRIM_LEAD_MS = 20;
export const AM_MICHAEL_TRIM_TAIL_MS = 50;

export const AM_MICHAEL_TRIMS = Object.freeze({
  E: Object.freeze({ nearMs: 450, fadeInMs: 7 }),
  6: Object.freeze({ nearMs: 432, fadeInMs: 5 }),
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

function risingZeroNearest(samples, index) {
  const target = Math.min(samples.length - 1, Math.max(1, index));
  let best = -1;
  let bestDistance = Infinity;
  for (let j = 2; j < samples.length; j += 1) {
    if (!(samples[j - 1] <= 0 && samples[j] > 0)) continue;
    const distance = Math.abs(j - target);
    if (distance < bestDistance || (distance === bestDistance && j < best)) {
      best = j;
      bestDistance = distance;
    }
  }
  if (best < 0) throw new Error("am_michael trim found no rising zero crossing");
  return best;
}

/**
 * Trim one am_michael recording. Characters without a cut are returned unchanged.
 * The result is not loudness-matched; the generator does that for the whole voice.
 */
export function amMichaelPostTrim(character, samples, sampleRate) {
  const spec = AM_MICHAEL_TRIMS[character];
  if (!spec) return samples;
  if (!(samples instanceof Float32Array) || samples.length < 2) {
    throw new Error(`am_michael ${character} needs trimmed speech before the cut`);
  }
  if (!Number.isFinite(sampleRate) || sampleRate < 8000) {
    throw new Error("am_michael cut needs a sample rate");
  }
  const lead = msToSamples(AM_MICHAEL_TRIM_LEAD_MS, sampleRate);
  const tail = msToSamples(AM_MICHAEL_TRIM_TAIL_MS, sampleRate);
  const start = risingZeroNearest(samples, msToSamples(spec.nearMs, sampleRate));
  const fade = msToSamples(spec.fadeInMs, sampleRate);
  const kept = samples.length - start;
  if (kept <= fade) throw new Error(`am_michael ${character} cut is shorter than its fade`);
  const out = new Float32Array(lead + kept + tail);
  out.set(samples.subarray(start), lead);
  for (let i = 0; i < fade; i += 1) {
    out[lead + i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
  }
  return out;
}
