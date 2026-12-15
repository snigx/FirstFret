"use client";

/**
 * Lightweight coordinator ensuring only one continuous practice/backing/tuner
 * audio stream runs at a time across the page content and the persistent MetronomeDock.
 */
type StopCallback = () => void;

const activeStoppers = new Map<string, StopCallback>();

export function registerAudioStopper(id: string, stop: StopCallback): () => void {
  activeStoppers.set(id, stop);
  return () => {
    if (activeStoppers.get(id) === stop) {
      activeStoppers.delete(id);
    }
  };
}

export function stopOtherAudio(exceptId?: string): void {
  for (const [id, stop] of activeStoppers.entries()) {
    if (id !== exceptId) {
      try {
        stop();
      } catch {
        // Best-effort cleanup across audio engines
      }
    }
  }
}

export function stopAllCoordinatedAudio(): void {
  stopOtherAudio(undefined);
}
