let sharedAudioContext: AudioContext | null = null;

/**
 * Lazily creates or resumes the shared playback AudioContext.
 * Must be called inside a synchronous user gesture (onClick / onTouchStart)
 * to satisfy iOS Safari and Chrome autoplay policies.
 */
export async function getAudioContext(): Promise<AudioContext> {
  if (typeof window === "undefined") {
    throw new Error("AudioContext is only available in the browser.");
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new AudioCtx();
  }

  if (sharedAudioContext.state === "suspended") {
    await sharedAudioContext.resume();
  }

  return sharedAudioContext;
}
