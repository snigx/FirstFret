import type { DifficultyLevel, InstrumentKey } from "../tunings/presets";

export interface DiagnosticOption {
  id: string;
  label: string;
  points: number;
}

export interface DiagnosticQuestion {
  id: string;
  prompt: string;
  audioDemo?: {
    type: "chord";
    symbol: string;
  };
  options: DiagnosticOption[];
}

export function getDiagnosticQuestions(
  instrument: InstrumentKey
): DiagnosticQuestion[] {
  if (instrument === "UKULELE") {
    return [
      {
        id: "q1-chords",
        prompt: "Can you switch cleanly between C, Am, F, and G7 at 60+ BPM?",
        options: [
          { id: "no", label: "Not yet — I'm just starting out", points: 0 },
          { id: "slow", label: "Yes, slowly (~25–35 changes/min)", points: 1 },
          { id: "fast", label: "Yes, effortlessly without looking", points: 2 },
        ],
      },
      {
        id: "q2-barre",
        prompt: "Can you play B♭ (partial barre) and Bm full barre chords buzz-free?",
        options: [
          { id: "no", label: "No, barre chords still buzz or hurt", points: 0 },
          { id: "sometimes", label: "B♭ is clean, full barres need work", points: 1 },
          { id: "yes", label: "Yes, movable shapes up the neck are solid", points: 2 },
        ],
      },
      {
        id: "q3-rhythm",
        prompt: "How comfortable are you with Island Strum and percussive Chucking?",
        options: [
          { id: "basic", label: "I only do simple downstrums", points: 0 },
          { id: "island", label: "Island Strum is solid; learning Chucking", points: 1 },
          { id: "advanced", label: "Both Island Strum & Chucking are automatic", points: 2 },
        ],
      },
      {
        id: "q4-ear",
        prompt: "Tap 'Hear Reference' — what chord quality do you hear?",
        audioDemo: { type: "chord", symbol: "Am" },
        options: [
          { id: "unsure", label: "Not sure / still training my ear", points: 0 },
          { id: "major", label: "Major (bright/happy)", points: 0 },
          { id: "minor", label: "Minor (warm/melancholic)", points: 2 },
        ],
      },
      {
        id: "q5-solo",
        prompt: "Do you play Campanella fingerstyle, Low-G counterpoint, or jazz inversions?",
        options: [
          { id: "no", label: "No — haven't tried solo arrangements yet", points: 0 },
          { id: "learning", label: "Trying simple fingerpicking melodies", points: 1 },
          { id: "yes", label: "Yes, I arrange chord-melody & inversions", points: 2 },
        ],
      },
    ];
  }

  return [
    {
      id: "q1-chords",
      prompt: "Can you switch cleanly between G, C, and D at 60+ BPM?",
      options: [
        { id: "no", label: "Not yet — I'm brand new to guitar", points: 0 },
        { id: "slow", label: "Yes, at a steady pace (~30+ changes/min)", points: 1 },
        { id: "fast", label: "Yes, smoothly without looking at my fingers", points: 2 },
      ],
    },
    {
      id: "q2-barre",
      prompt: "Can you play an F or B♭ barre chord cleanly across all strings?",
      options: [
        { id: "no", label: "No — barre chords still buzz or mute", points: 0 },
        { id: "sometimes", label: "Sometimes, with slow setup", points: 1 },
        { id: "yes", label: "Yes, E-shape & A-shape barres are clean", points: 2 },
      ],
    },
    {
      id: "q3-rhythm",
      prompt: "Which strumming & picking skills feel comfortable right now?",
      options: [
        { id: "basic", label: "Simple downstrums / learning D-DU-UDU", points: 0 },
        { id: "syncopated", label: "16th-note strumming & 12-Bar Blues", points: 1 },
        { id: "advanced", label: "Hybrid/sweep picking, funk & odd meters", points: 2 },
      ],
    },
    {
      id: "q4-ear",
      prompt: "Tap 'Hear Reference' — what chord quality do you hear?",
      audioDemo: { type: "chord", symbol: "Am" },
      options: [
        { id: "unsure", label: "Not sure / still developing ear", points: 0 },
        { id: "major", label: "Major", points: 0 },
        { id: "minor", label: "Minor", points: 2 },
      ],
    },
    {
      id: "q5-theory",
      prompt: "Can you improvise across the neck using CAGED, Pentatonics, or Modes?",
      options: [
        { id: "no", label: "Not yet — focused on open chords", points: 0 },
        { id: "pentatonic", label: "Yes, 1–2 Minor Pentatonic / CAGED shapes", points: 1 },
        { id: "modes", label: "Yes, modes, arpeggios & II–V–I voice leading", points: 2 },
      ],
    },
  ];
}

export function evaluateDiagnosticScore(
  answers: Record<string, string>,
  questions: DiagnosticQuestion[]
): {
  totalPoints: number;
  maxPoints: number;
  recommendedLevel: DifficultyLevel;
  rationale: string;
} {
  let totalPoints = 0;
  let maxPoints = 0;

  for (const q of questions) {
    const bestOpt = Math.max(...q.options.map((o) => o.points));
    maxPoints += bestOpt;
    const chosen = q.options.find((o) => o.id === answers[q.id]);
    if (chosen) {
      totalPoints += chosen.points;
    }
  }

  if (totalPoints >= 8) {
    return {
      totalPoints,
      maxPoints,
      recommendedLevel: "ADVANCED",
      rationale:
        "You already have solid chord fluency, barre control, and rhythmic foundation—starting on Advanced modes, jazz harmony, and solo arranging.",
    };
  }
  if (totalPoints >= 4) {
    return {
      totalPoints,
      maxPoints,
      recommendedLevel: "INTERMEDIATE",
      rationale:
        "You know core open chords and basic strumming—starting on Intermediate barres, movable CAGED shapes, and blues/chucking grooves.",
    };
  }
  return {
    totalPoints,
    maxPoints,
    recommendedLevel: "BEGINNER",
    rationale:
      "Starting at Beginner gives you Day-1 high-success chord shapes, buzz-free technique, and your first playable songs right away.",
  };
}
