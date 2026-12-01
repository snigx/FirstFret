import {
  PrismaClient,
  InstrumentType,
  DifficultyLevel,
  UkuleleTuningType,
  type Prisma,
} from "@prisma/client";
import { DEFAULT_JAM_PRESETS } from "../src/core/jam/generator";

const prisma = new PrismaClient();

const CURRICULUM_LESSONS = [
  // ==================== GUITAR — BEGINNER ====================
  {
    slug: "guitar-beg-m1-first-chords",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 1,
    moduleTitle: "First Chords & Posture",
    lessonOrder: 1,
    title: "Your First Two Chords: Em & A",
    estimatedMinutes: 8,
    teachesChords: ["Em", "A"],
    skillKey: "guitar_open_em_a",
    contentJson: {
      summary:
        "Start playing real music in minutes using Em and A—two of the most beginner-friendly open chords on guitar.",
      keyPoints: [
        "Hold the pick gently between thumb and curled index side at a slight downward angle.",
        "Strum all 6 strings on Em and from the 5th (A) string down on A major.",
      ],
      tabData: {
        lines: 6,
        notes: [
          { string: 6, fret: 0 },
          { string: 5, fret: 2 },
          { string: 4, fret: 2 },
          { string: 3, fret: 0 },
        ],
      },
      troubleshootingTips: [
        "Place fingertips just behind the metal fret wire (not on top of it) to prevent string buzz.",
        "Keep your thumb resting behind the middle of the neck rather than wrapping over the top.",
      ],
      pairedDrill: { type: "OMC", chords: ["Em", "A"], targetScore: 30 },
    },
  },
  {
    slug: "guitar-beg-m1-d-and-easy-g",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 1,
    moduleTitle: "First Chords & Posture",
    lessonOrder: 2,
    title: "Adding D & 1-Finger G",
    estimatedMinutes: 10,
    teachesChords: ["D", "G"],
    skillKey: "guitar_open_d_g",
    contentJson: {
      summary:
        "Build clean finger arches on D major and start with the high-success 1-finger G shape before transitioning to full G.",
      keyPoints: [
        "Play 1-finger G (`xx0003`) first for instant Day-1 wins, then add your bass fingers.",
        "Use your index finger as a guide anchor when moving between A and D.",
      ],
      troubleshootingTips: [
        "Mute the 6th and 5th strings on D major—strum only from the 4th (D) string down.",
        "Curl your ring finger on the 2nd string so the thin 1st string rings out clearly.",
      ],
      pairedDrill: { type: "OMC", chords: ["D", "A"], targetScore: 30 },
    },
  },
  {
    slug: "guitar-beg-m2-core-open-chords",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 2,
    moduleTitle: "Core Open Chords",
    lessonOrder: 1,
    title: "C, Am, E & Dm with Anchor Fingers",
    estimatedMinutes: 12,
    teachesChords: ["C", "Am", "E", "Dm"],
    skillKey: "guitar_open_c_am",
    contentJson: {
      summary:
        "Master the essential open chord family using anchor fingers so your hand glides effortlessly between C and Am.",
      keyPoints: [
        "Leave your index finger planted on String 2, Fret 1 when changing C ↔ Am.",
        "Notice E major and Am share the exact same finger shape shifted one string over.",
      ],
      troubleshootingTips: [
        "Arch your ring finger on C major so the open 3rd (G) string stays unmuted.",
      ],
      pairedDrill: { type: "OMC", chords: ["G", "C"], targetScore: 30 },
    },
  },
  {
    slug: "guitar-beg-m3-strumming-the-pattern",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 3,
    moduleTitle: "Strumming, 7ths & Scales",
    lessonOrder: 1,
    title: "THE Strumming Pattern (D-DU-UDU) & 7th Chords",
    estimatedMinutes: 12,
    teachesChords: ["A7", "D7", "E7", "Cadd9", "Dsus4"],
    skillKey: "guitar_strum_the_pattern",
    contentJson: {
      summary:
        "Keep your strumming arm swinging like a pendulum in steady 8th notes while playing D-DU-UDU and soulful 7th/sus embellishments.",
      keyPoints: [
        "Count '1 & 2 & 3 & 4 &'—miss the strings on the '&' after 1 and the '3' downbeat.",
        "Use Cadd9 and Dsus4 to add instant movement over basic folk progressions.",
      ],
      troubleshootingTips: [
        "Never pause your arm during missed strokes—continuous motion locks in timing.",
      ],
      pairedDrill: { type: "OMC", chords: ["G", "Cadd9"], targetScore: 35 },
    },
  },
  {
    slug: "guitar-beg-m3-pentatonic-power",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 3,
    moduleTitle: "Strumming, 7ths & Scales",
    lessonOrder: 2,
    title: "Power Chords (E5, A5, D5) & First Minor Pentatonic",
    estimatedMinutes: 12,
    teachesChords: ["E5", "A5", "D5"],
    skillKey: "guitar_power_pentatonic",
    contentJson: {
      summary:
        "Play rock rhythm riffs with 2-finger power chords, palm muting, and alternate-picked Minor Pentatonic patterns.",
      keyPoints: [
        "Rest the edge of your picking palm lightly right at the bridge saddle for tight palm mutes.",
        "Practice alternate down-up picking on the 1st-position A Minor Pentatonic scale.",
      ],
      tabData: {
        lines: 6,
        notes: [
          { string: 6, fret: 5 },
          { string: 6, fret: 8 },
          { string: 5, fret: 5 },
          { string: 5, fret: 7 },
        ],
      },
      troubleshootingTips: [
        "Lightly touch unused thin strings with the underside of your fretting index finger to silence noise.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["E5", "A5"], targetScore: 40 },
    },
  },

  // ==================== GUITAR — INTERMEDIATE ====================
  {
    slug: "guitar-int-m1-e-shape-barres",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 1,
    moduleTitle: "Movable Barre Chords",
    lessonOrder: 1,
    title: "Mastering the E-Shape F Barre Chord",
    estimatedMinutes: 12,
    teachesChords: ["F", "Bm"],
    skillKey: "guitar_barre_f",
    contentJson: {
      summary:
        "Unlock the entire fretboard by turning the open E shape into a movable barre chord starting at Fret 1 (F).",
      keyPoints: [
        "Learn Small F (xx3211) and Fmaj7 first if full 6-string barres cause wrist fatigue.",
        "Shift the E-shape up to Fret 3 for G major and Fret 5 for A major.",
      ],
      troubleshootingTips: [
        "Roll your index finger slightly onto its bony thumb-side edge instead of pressing flat with the soft pad.",
        "Use gentle arm pull rather than squeezing purely with your thumb.",
      ],
      pairedDrill: { type: "OMC", chords: ["F", "C"], targetScore: 25 },
    },
  },
  {
    slug: "guitar-int-m1-a-shape-barres",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 1,
    moduleTitle: "Movable Barre Chords",
    lessonOrder: 2,
    title: "A-Shape Movable Barres: B, C#m & Bm",
    estimatedMinutes: 12,
    teachesChords: ["B", "C#m"],
    skillKey: "guitar_barre_a_shape",
    contentJson: {
      summary:
        "Pair 5th-string root A-shape barres with your E-shape barres so every chord is within two frets.",
      keyPoints: [
        "Touch the 6th string lightly with the tip of your index finger to mute it cleanly.",
      ],
      troubleshootingTips: [
        "Keep your ring finger flat across strings 4, 3, and 2 (or stack fingers 2-3-4) without muting string 1.",
      ],
      pairedDrill: { type: "OMC", chords: ["Bm", "G"], targetScore: 25 },
    },
  },
  {
    slug: "guitar-int-m2-caged-system",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 2,
    moduleTitle: "CAGED Fretboard Fluency",
    lessonOrder: 1,
    title: "Connecting the 5 CAGED Shapes & Major Scale",
    estimatedMinutes: 14,
    teachesChords: ["C", "A", "G", "E", "D"],
    skillKey: "guitar_caged_system",
    contentJson: {
      summary:
        "See how open C, A, G, E, and D chord shapes interlock seamlessly from Fret 0 to Fret 15.",
      keyPoints: [
        "Open the Interactive Scale Fretboard and toggle CAGED Zones to visualize all 5 interlocking boxes.",
      ],
      troubleshootingTips: [
        "Always locate the root notes inside each CAGED shape before soloing over it.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["C", "G"], targetScore: 45 },
    },
  },
  {
    slug: "guitar-int-m3-blues-fingerstyle",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 3,
    moduleTitle: "Blues, Funk & Fingerstyle",
    lessonOrder: 1,
    title: "12-Bar Blues Shuffle, Bends & Travis Picking",
    estimatedMinutes: 15,
    teachesChords: ["E7", "A7", "B7"],
    skillKey: "guitar_blues_travis",
    contentJson: {
      summary:
        "Combine dominant 7th shuffle grooves, whole-step string bends, and alternating thumb Travis picking.",
      keyPoints: [
        "Support string bends with two or three fingers behind the bending finger for pitch control.",
        "Keep an independent thumb alternating bass notes on beats 1-2-3-4 during fingerstyle.",
      ],
      troubleshootingTips: [
        "Pre-check your whole-step bend pitch by playing two frets higher first, then bending up to match.",
      ],
      pairedDrill: { type: "PERFECT_FAST", chords: ["A7", "D7", "E7"], targetScore: 30 },
    },
  },

  // ==================== GUITAR — ADVANCED ====================
  {
    slug: "guitar-adv-m1-ii-v-i-voicings",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.ADVANCED,
    moduleNumber: 1,
    moduleTitle: "Extended & Jazz Harmony",
    lessonOrder: 1,
    title: "Smooth Voice Leading on II–V–I Progressions",
    estimatedMinutes: 15,
    teachesChords: ["Dm7", "G7", "Cmaj7"],
    skillKey: "guitar_jazz_ii_v_i",
    contentJson: {
      summary:
        "Connect Dm7, G13/G7, and Cmaj7 shell voicings with minimal finger movement across strings 6, 4, 3, and 2.",
      keyPoints: [
        "Focus on guide tones (3rds and 7ths) resolving by half-step between V7 and Imaj7.",
      ],
      troubleshootingTips: [
        "Mute the 5th and 1st strings on 6th-string root shell voicings so upper extensions ring clearly.",
      ],
      pairedDrill: { type: "PERFECT_FAST", chords: ["Dm7", "G7", "Cmaj7"], targetScore: 30 },
    },
  },
  {
    slug: "guitar-adv-m2-modes-arpeggios",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.ADVANCED,
    moduleNumber: 2,
    moduleTitle: "Modes & Chord-Tone Soloing",
    lessonOrder: 1,
    title: "Dorian, Mixolydian & Playing the Changes",
    estimatedMinutes: 16,
    teachesChords: ["Am7", "D9"],
    skillKey: "guitar_modes_dorian_mixo",
    contentJson: {
      summary:
        "Highlight the natural 6th of Dorian over minor grooves and the flat 7th of Mixolydian over dominant vamps.",
      keyPoints: [
        "Practice targeting chord 3rds on Beat 1 as changes move from Dm7 to G7.",
      ],
      troubleshootingTips: [
        "Avoid running scale patterns mechanically—sing a short phrase first and locate those guide tones.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["Am7", "D9"], targetScore: 60 },
    },
  },
  {
    slug: "guitar-adv-m3-chord-melody",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.ADVANCED,
    moduleNumber: 3,
    moduleTitle: "Chord-Melody & Odd Meters",
    lessonOrder: 1,
    title: "Walking Bass + Comping & 5/4 Odd Time",
    estimatedMinutes: 18,
    teachesChords: ["Cmaj9", "Fmaj7"],
    skillKey: "guitar_chord_melody",
    contentJson: {
      summary:
        "Combine walking basslines on beats 1–4 with syncopated chord stabs and hybrid-picked double stops in 5/4 time.",
      keyPoints: [
        "Group 5/4 as 3+2 ('1-2-3 1-2') while keeping hybrid pick+finger attacks balanced.",
      ],
      troubleshootingTips: [
        "Practice bassline alone at 75% tempo before adding upper chord voices on the 'and' of 2 and 4.",
      ],
      pairedDrill: { type: "PERFECT_FAST", chords: ["Cmaj7", "Dm7"], targetScore: 35 },
    },
  },

  // ==================== UKULELE — BEGINNER ====================
  {
    slug: "uke-beg-m1-four-chords",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 1,
    moduleTitle: "Day-1 Four Chords",
    lessonOrder: 1,
    title: "Play Hundreds of Songs with C, Am, F & G7",
    estimatedMinutes: 8,
    teachesChords: ["C", "Am", "F", "G7"],
    skillKey: "uke_core_four",
    contentJson: {
      summary:
        "Learn the iconic 4-chord progression (I–vi–IV–V) on Ukulele using relaxed index-fingertip strumming with no pick.",
      keyPoints: [
        "Hold the ukulele snugly against your chest with your strumming forearm—never use a hard plastic pick.",
        "Strum over the sweet spot where the neck meets the body for warm tone.",
      ],
      tabData: {
        lines: 4,
        notes: [
          { string: 4, fret: 0 },
          { string: 3, fret: 0 },
          { string: 2, fret: 0 },
          { string: 1, fret: 3 },
        ],
      },
      troubleshootingTips: [
        "Keep your index finger anchored on the 2nd string, 1st fret when moving between F and G7.",
        "Re-check tuning every session—nylon and fluorocarbon strings stretch quickly.",
      ],
      pairedDrill: { type: "OMC", chords: ["C", "F"], targetScore: 35 },
    },
  },
  {
    slug: "uke-beg-m2-essential-open",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 2,
    moduleTitle: "Essential Open Chords",
    lessonOrder: 1,
    title: "G, D, Em, A & Dm Smooth Transitions",
    estimatedMinutes: 10,
    teachesChords: ["G", "D", "Em", "A", "Dm"],
    skillKey: "uke_open_g_d_em",
    contentJson: {
      summary:
        "Expand beyond C-Am-F-G7 into G major, staircase Em, D major, and Dm so you unlock hundreds of pop and folk songs.",
      keyPoints: [
        "Slide your ring finger from C (0003) into G (0232) cleanly without lifting your whole hand.",
      ],
      troubleshootingTips: [
        "Use fingertips on the compact soprano/concert fretboard so adjacent strings don't get muted.",
      ],
      pairedDrill: { type: "OMC", chords: ["C", "G"], targetScore: 35 },
    },
  },
  {
    slug: "uke-beg-m3-island-strum-tab",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.BEGINNER,
    moduleNumber: 3,
    moduleTitle: "Island Strum & 4-Line TAB",
    lessonOrder: 1,
    title: "The Island Strum (D-D-U-U-D-U) & Reading Uke TAB",
    estimatedMinutes: 12,
    teachesChords: ["E7", "A7", "D7"],
    skillKey: "uke_island_strum",
    contentJson: {
      summary:
        "Master the quintessential ukulele Island Strum groove, 3/4 waltz strumming, and reading 4-line Ukulele TAB.",
      keyPoints: [
        "Brush down with the nail side of your index finger and up with the fleshy fingertip pad.",
      ],
      tabData: {
        lines: 4,
        notes: [
          { string: 3, fret: 0 },
          { string: 3, fret: 2 },
          { string: 2, fret: 0 },
          { string: 2, fret: 1 },
        ],
      },
      troubleshootingTips: [
        "Say 'Down, Down-Up, Up-Down-Up' out loud before adding chord changes.",
      ],
      pairedDrill: { type: "OMC", chords: ["F", "G7"], targetScore: 35 },
    },
  },

  // ==================== UKULELE — INTERMEDIATE ====================
  {
    slug: "uke-int-m1-bb-partial-barre",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 1,
    moduleTitle: "Partial & Full Barres",
    lessonOrder: 1,
    title: "Conquering the B♭ Partial Barre & Bm Full Barre",
    estimatedMinutes: 12,
    teachesChords: ["Bb", "Bm"],
    skillKey: "uke_barre_bb",
    contentJson: {
      summary:
        "Flatten the tip of your index finger across strings 1 and 2 at Fret 1 for a buzz-free B♭ chord, then graduate to full 4-string barres.",
      keyPoints: [
        "Pull gently backward with your fretting arm instead of pinching purely with your thumb.",
      ],
      troubleshootingTips: [
        "Press right next to the 1st fret wire and verify each string individually with Chord Perfect.",
      ],
      pairedDrill: { type: "OMC", chords: ["F", "Bb"], targetScore: 25 },
    },
  },
  {
    slug: "uke-int-m2-movable-blues",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 2,
    moduleTitle: "Movable Shapes & Blues",
    lessonOrder: 1,
    title: "Up-the-Neck Movable Voicings & 12-Bar Blues",
    estimatedMinutes: 13,
    teachesChords: ["Fmaj7", "Cm7", "B7"],
    skillKey: "uke_movable_blues",
    contentJson: {
      summary:
        "Play 12-Bar Blues shuffles and warm maj7/m7 movable voicings up the neck, understanding High-G vs Low-G bass behavior.",
      keyPoints: [
        "On High-G, the 4th string creates close voice clustering; on Low-G it provides a warm bass root.",
      ],
      troubleshootingTips: [
        "Swing your 8th-note shuffle feel evenly rather than rushing the upstrokes.",
      ],
      pairedDrill: { type: "PERFECT_FAST", chords: ["C7", "F7", "G7"], targetScore: 30 },
    },
  },
  {
    slug: "uke-int-m3-chucking",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 3,
    moduleTitle: "Percussive Chucking",
    lessonOrder: 1,
    title: "Percussive Chucking (D-D-Chuck-U-D-U) & Hammer-Ons",
    estimatedMinutes: 12,
    teachesChords: ["C", "G", "Am", "F"],
    skillKey: "uke_chucking_rhythm",
    contentJson: {
      summary:
        "Add a crisp snare-drum backbeat on beats 2 & 4 by muting strings with the palm edge right as your fingers brush down.",
      keyPoints: [
        "Land your strumming hand heel on the strings immediately after the downward strum motion.",
      ],
      troubleshootingTips: [
        "Isolate just 'Down-Chuck' slowly at 60 BPM before inserting it into the Island Strum.",
      ],
      pairedDrill: { type: "OMC", chords: ["C", "G"], targetScore: 40 },
    },
  },

  // ==================== UKULELE — ADVANCED ====================
  {
    slug: "uke-adv-m1-campanella-intro",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.ADVANCED,
    moduleNumber: 1,
    moduleTitle: "Campanella & Chord-Melody",
    lessonOrder: 1,
    title: "High-G Campanella Scale Etude",
    estimatedMinutes: 15,
    teachesChords: ["Cmaj7", "Am7", "Dm7", "G9"],
    skillKey: "uke_campanella_c",
    contentJson: {
      summary:
        "Use re-entrant High-G tuning to let consecutive melody notes ring across adjacent open strings like little bells.",
      keyPoints: [
        "Alternate plucking fingers (thumb, index, middle, ring) across strings so notes overlap smoothly.",
      ],
      tabData: {
        lines: 4,
        notes: [
          { string: 3, fret: 0 },
          { string: 3, fret: 2 },
          { string: 2, fret: 0 },
          { string: 4, fret: 0 },
          { string: 1, fret: 0 },
        ],
      },
      troubleshootingTips: [
        "This arrangement requires High-G re-entrant tuning (G4-C4-E4-A4); Low-G changes the octave contour.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["Cmaj7"], targetScore: 40 },
    },
  },
  {
    slug: "uke-adv-m2-jazz-inversions",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.ADVANCED,
    moduleNumber: 2,
    moduleTitle: "Extended Jazz Voicings",
    lessonOrder: 1,
    title: "9ths, 13ths & Close-Voiced Jazz Inversions",
    estimatedMinutes: 15,
    teachesChords: ["G9", "C13", "Gdim7"],
    skillKey: "uke_jazz_inversions",
    contentJson: {
      summary:
        "Voice-lead jazz standards up to the 12th fret using compact 4-string drop-2 and close-position inversions.",
      keyPoints: [
        "Keep melody notes on the top 1st (A) string while shifting inner 3rd/7th guide tones beneath.",
      ],
      troubleshootingTips: [
        "Keep finger pressure light above fret 7 to avoid pulling notes sharp on high tension strings.",
      ],
      pairedDrill: { type: "PERFECT_FAST", chords: ["Dm7", "G7", "Cmaj7"], targetScore: 30 },
    },
  },
  {
    slug: "uke-adv-m3-chord-melody-lowg",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.ADVANCED,
    moduleNumber: 3,
    moduleTitle: "Solo Chord-Melody & Harmonics",
    lessonOrder: 1,
    title: "Low-G Counterpoint & Natural Harmonics",
    estimatedMinutes: 16,
    teachesChords: ["Cmaj7", "Fmaj7"],
    skillKey: "uke_lowg_counterpoint",
    contentJson: {
      summary:
        "Pair Low-G walking basslines on string 4 with bell-like 12th-fret natural harmonics and solo fingerstyle phrasing.",
      keyPoints: [
        "Lightly touch directly above the 12th fret wire and lift immediately after plucking for crisp harmonics.",
      ],
      troubleshootingTips: [
        "Switch to Low-G (G3-C4-E4-A4) preset when practicing bass-counterpoint arrangements.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["Cmaj7", "Fmaj7"], targetScore: 45 },
    },
  },
  // ==================== F17 GUIDED PATHWAYS — GUITAR INTERMEDIATE & ADVANCED ====================
  {
    slug: "guitar-pathway-caged-shapes",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 4,
    moduleTitle: "4-Week CAGED & Triads Pathway",
    lessonOrder: 1,
    title: "CAGED Fretboard Mastery: Connecting the 5 Shapes",
    estimatedMinutes: 15,
    teachesChords: ["C", "A", "G", "E", "D"],
    skillKey: "guitar_pathway_caged",
    contentJson: {
      summary:
        "Break out of open-position boxes in 4 weeks by connecting C, A, G, E, and D chord zones across the entire guitar neck.",
      keyPoints: [
        "Find every Root note across the 6th, 5th, and 4th strings first before building each CAGED shape.",
        "Switch the Interactive Fretboard to CAGED View and improvise chord tones over Jam Tracks.",
      ],
      troubleshootingTips: [
        "If full A- or C-shape barres feel tense, focus on strings 4–2 (inner triad voicing) while maintaining clean rhythm.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["C", "G", "D"], targetScore: 40 },
      pathwayLinks: [
        { label: "Open CAGED Fretboard", href: "/fretboard?mode=caged" },
        { label: "Jam Over Pop Changes", href: "/jam" },
        { label: "Practice With Riff Repeater", href: "/songs" },
      ],
    },
  },
  {
    slug: "guitar-pathway-triads-neck",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 4,
    moduleTitle: "4-Week CAGED & Triads Pathway",
    lessonOrder: 2,
    title: "Triads Across the Neck (Strings 1–3 & 2–4)",
    estimatedMinutes: 14,
    teachesChords: ["G", "D", "Em", "C"],
    skillKey: "guitar_pathway_triads",
    contentJson: {
      summary:
        "Target sparkling 3-note Root, 1st-inversion, and 2nd-inversion triads on top string sets to sound melodic inside any band.",
      keyPoints: [
        "Voice-lead G -> D -> Em -> C within frets 3–7 using minimal finger movement.",
        "Use Chord-Tone overlays on Jam Tracks to land cleanly on 3rds and 5ths on beat 1.",
      ],
      troubleshootingTips: [
        "Lightly rest your picking-hand palm or unused fretting finger tip against muted lower strings so 3-string triads ring cleanly.",
      ],
      pairedDrill: { type: "OMC", chords: ["G", "D", "C"], targetScore: 36 },
      pathwayLinks: [
        { label: "Explore Triad Degrees", href: "/fretboard?mode=degrees" },
        { label: "Live Triad Jam Track", href: "/jam" },
        { label: "Riff Repeater Songs", href: "/songs" },
      ],
    },
  },
  {
    slug: "guitar-pathway-blues-soloing",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 5,
    moduleTitle: "Blues Soloing Pathway",
    lessonOrder: 1,
    title: "Blues Soloing Over 12-Bar Changes (A & C)",
    estimatedMinutes: 16,
    teachesChords: ["A7", "D7", "E7"],
    skillKey: "guitar_pathway_blues_solo",
    contentJson: {
      summary:
        "Blend the A Minor Pentatonic / Blues scale with A7, D7, and E7 guide tones so every phrase follows the 12-bar chord changes.",
      keyPoints: [
        "Shift from Minor 3rd (C) to Major 3rd (C#) on the A7 bar, then resolve to F# on the D7 turnaround.",
        "Use the Riff Repeater in Songs to gradually speed up blues phrases in +5% steps.",
      ],
      troubleshootingTips: [
        "Leave 1–2 beats of space between licks; phrasing breathes when you stop playing like a metronome exercise.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["A7", "D7", "E7"], targetScore: 42 },
      pathwayLinks: [
        { label: "A Blues Scale Neck Map", href: "/fretboard" },
        { label: "12-Bar Blues in A Jam Track", href: "/jam" },
        { label: "12-Bar Blues Riff Repeater", href: "/songs" },
      ],
    },
  },
  {
    slug: "guitar-adv-pathway-caged-jazz",
    instrument: InstrumentType.GUITAR,
    level: DifficultyLevel.ADVANCED,
    moduleNumber: 4,
    moduleTitle: "CAGED Voice-Leading & Improvisation",
    lessonOrder: 1,
    title: "II–V–I Chord-Tone Soloing Across CAGED",
    estimatedMinutes: 18,
    teachesChords: ["Dm7", "G7", "Cmaj7"],
    skillKey: "guitar_adv_pathway_251",
    contentJson: {
      summary:
        "Connect 3rd-to-7th guide-tone lines across all 5 CAGED zones over swinging walking bass and shell comping.",
      keyPoints: [
        "Step the F (7th of Dm7) down a half-step to E (3rd of Cmaj7) via B on G7.",
      ],
      troubleshootingTips: [
        "Slow the Jazz II–V–I jam track down to 85 BPM while locking in guide tones before increasing speed.",
      ],
      pairedDrill: { type: "PERFECT_FAST", chords: ["Dm7", "G7", "Cmaj7"], targetScore: 30 },
      pathwayLinks: [
        { label: "CAGED Neck Zones", href: "/fretboard?mode=caged" },
        { label: "Jazz II–V–I Jam Track", href: "/jam" },
        { label: "Browse Song Riff Repeater", href: "/songs" },
      ],
    },
  },
  // ==================== F17 GUIDED PATHWAYS — INTERMEDIATE UKULELE ====================
  {
    slug: "uke-pathway-lowg-baritone-melody",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 4,
    moduleTitle: "Low-G, Baritone & Triad Pathways",
    lessonOrder: 1,
    title: "Low-G & Baritone Chord-Melody Foundations",
    estimatedMinutes: 14,
    teachesChords: ["Am", "F", "C", "G", "D"],
    skillKey: "uke_pathway_lowg_baritone",
    contentJson: {
      summary:
        "Master linear bass-to-treble fingerpicking on Low-G (G3-C4-E4-A4) and Baritone (D3-G3-B3-E4) tunings with rich harmonic support.",
      keyPoints: [
        "Switch your active tuning preset to Low-G or Baritone in the Tuner or Fretboard before rehearsing.",
        "Assign thumb (p) to strings 4–3 and i-m fingers to strings 2–1 for balanced counterpoint.",
      ],
      troubleshootingTips: [
        "Keep a consistent right-hand wrist arch so wound Low-G/D strings project warmly without snapping.",
      ],
      pairedDrill: { type: "OMC", chords: ["C", "G", "Am"], targetScore: 34 },
      pathwayLinks: [
        { label: "Fretboard Chord-Tone Map", href: "/fretboard" },
        { label: "Island & Jazz Uke Jam Tracks", href: "/jam" },
        { label: "Practice Low-G Songs + Riff Repeater", href: "/songs" },
      ],
    },
  },
  {
    slug: "uke-pathway-triads-blues-caged",
    instrument: InstrumentType.UKULELE,
    level: DifficultyLevel.INTERMEDIATE,
    moduleNumber: 4,
    moduleTitle: "Low-G, Baritone & Triad Pathways",
    lessonOrder: 2,
    title: "4-String Triads & 12-Bar Blues Uke Soloing",
    estimatedMinutes: 15,
    teachesChords: ["C7", "F7", "G7", "Dm7"],
    skillKey: "uke_pathway_triads_blues",
    contentJson: {
      summary:
        "Break past open cowboy chords on ukulele using movable triad inversions, CAGED shapes, and 12-bar blues turnarounds.",
      keyPoints: [
        "Move the standard D-shape/F-shape up the neck while muting unneeded open strings.",
        "Solo over the 12-Bar Blues in C jam track targeting Root, 3rd, and b7 tones.",
      ],
      troubleshootingTips: [
        "Anchor your index finger cleanly across partial barres on frets 5 and 7 without squeezing your thumb flat.",
      ],
      pairedDrill: { type: "SCALE_RUNNER", chords: ["C7", "F7", "G7"], targetScore: 38 },
      pathwayLinks: [
        { label: "CAGED Uke Neck Zones", href: "/fretboard?mode=caged" },
        { label: "12-Bar Blues in C Jam Track", href: "/jam" },
        { label: "Riff Repeater Uke Songs", href: "/songs" },
      ],
    },
  },
];

const PRACTICE_SONGS = [
  // ==================== GUITAR — BEGINNER (3) ====================
  {
    slug: "guitar-campfire-two-chord-groove",
    title: "Campfire Sunrise (2-Chord Starter)",
    artist: "FirstFret Originals",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.BEGINNER,
    bpm: 82,
    timeSignature: "4/4",
    tuningId: "guitar-standard",
    capo: 0,
    strummingPattern: "D-D-D-D",
    requiredChords: ["Em", "A"],
    chordProContent: `{title: Campfire Sunrise (2-Chord Starter)}
{artist: FirstFret Originals}
{bpm: 82}
{strumming: D-D-D-D}
{section: Verse 1}
[Em]Morning light comes through the pine,
[A]Take a breath and keep the time.
[Em]Four steady strums on every bar,
[A]That's how you start on your guitar.
{section: Chorus}
[Em]Slow and clean, let each note ring,
[A]Every chord is everything.
[Em]Anchor down and move with ease,
[A]Playing songs beneath the trees.`,
  },
  {
    slug: "guitar-three-chord-highway",
    title: "Three-Chord Highway",
    artist: "FirstFret Folk Collective",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.BEGINNER,
    bpm: 94,
    timeSignature: "4/4",
    tuningId: "guitar-standard",
    capo: 0,
    strummingPattern: "D-DU-UDU",
    requiredChords: ["G", "C", "D"],
    chordProContent: `{title: Three-Chord Highway}
{artist: FirstFret Folk Collective}
{bpm: 94}
{strumming: D-DU-UDU}
{section: Verse 1}
[G]Rolling out at break of day,
[C]Three open chords to light the way,
[D]Keep your right hand moving free,
[G]Back to home on beat number three.
{section: Chorus}
[G]Down, down-up, up-down-up,
[C]Fill the rhythm to the cup,
[D]Switch to D then back to G,
[G]Simple song in harmony.`,
  },
  {
    slug: "guitar-evening-waltz-folk",
    title: "Evening Harbor Waltz",
    artist: "Public Domain Arrangement",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.BEGINNER,
    bpm: 88,
    timeSignature: "3/4",
    tuningId: "guitar-standard",
    capo: 0,
    strummingPattern: "D-DU-DU",
    requiredChords: ["G", "Em", "C", "D"],
    chordProContent: `{title: Evening Harbor Waltz}
{artist: Public Domain Arrangement}
{bpm: 88}
{time: 3/4}
{strumming: D-DU-DU}
{section: Verse 1}
[G]Lanterns glow along the bay,
[Em]Soft three-quarter rhythms sway,
[C]Gentle arches on each fret,
[D]Best beginner song you've met.
{section: Chorus}
[G]One two three and ring it clear,
[Em]Every open string we hear,
[C]Switch on beat one nice and light,
[D]Sailing through the quiet night.`,
  },

  // ==================== GUITAR — INTERMEDIATE (3) ====================
  {
    slug: "guitar-barre-road-anthem",
    title: "Barre Road Anthem",
    artist: "FirstFret Sessions",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.INTERMEDIATE,
    bpm: 102,
    timeSignature: "4/4",
    tuningId: "guitar-standard",
    capo: 0,
    strummingPattern: "D-DU-UDU",
    requiredChords: ["C", "G", "Am", "F"],
    chordProContent: `{title: Barre Road Anthem}
{artist: FirstFret Sessions}
{bpm: 102}
{strumming: D-DU-UDU}
{section: Verse 1}
[C]Started out with open strings,
[G]Now the barre chord F takes wing,
[Am]Roll that index edge in tight,
[F]Every single note rings bright.
{section: Chorus}
[C]From the first fret up the neck,
[G]Keep your wrist relaxed in check,
[Am]Smooth transitions on the one,
[F]Barre chord plateau now is won.`,
  },
  {
    slug: "guitar-midnight-blues-shuffle",
    title: "Midnight 12-Bar Blues Shuffle",
    artist: "FirstFret Blues Lab",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.INTERMEDIATE,
    bpm: 92,
    timeSignature: "4/4",
    tuningId: "guitar-standard",
    capo: 0,
    strummingPattern: "D-U-D-U",
    requiredChords: ["A7", "D7", "E7"],
    chordProContent: `{title: Midnight 12-Bar Blues Shuffle}
{artist: FirstFret Blues Lab}
{bpm: 92}
{strumming: D-U-D-U}
{section: 12-Bar Chorus}
[A7]Four bars swinging on the one,
[D7]Move to four and let it run,
[A7]Back to A7 nice and tight,
[E7]Turnaround into the night,
[D7]Walk it down from five to four,
[A7]Hit that [E7]shuffle once more.`,
  },
  {
    slug: "guitar-drop-d-canyon-riff",
    title: "Drop-D Canyon Echo",
    artist: "FirstFret Rock Studio",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.INTERMEDIATE,
    bpm: 108,
    timeSignature: "4/4",
    tuningId: "guitar-drop-d",
    capo: 0,
    strummingPattern: "D-D-U-D-U",
    requiredChords: ["D5", "C", "G", "A5"],
    chordProContent: `{title: Drop-D Canyon Echo}
{artist: FirstFret Rock Studio}
{bpm: 108}
{tuning: Drop D}
{strumming: D-D-U-D-U}
{section: Verse 1}
[D5]Low string dropped to thunderous D,
[C]Single finger power key,
[G]Ring out wide across the ridge,
[A5]Palm mute tight beside the bridge.
{section: Chorus}
[D5]Heavy rhythm, steady groove,
[C]Feel the open fifths all move,
[G]Lock the downbeat with the snare,
[D5]Canyon echoes everywhere.`,
  },

  // ==================== GUITAR — ADVANCED (3) ====================
  {
    slug: "guitar-autumn-ii-v-i-etude",
    title: "Autumn Cafe II–V–I Etude",
    artist: "FirstFret Jazz Collective",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.ADVANCED,
    bpm: 112,
    timeSignature: "4/4",
    tuningId: "guitar-standard",
    capo: 0,
    strummingPattern: "D-Rest-U-D",
    requiredChords: ["Dm7", "G7", "Cmaj7", "Am7"],
    chordProContent: `{title: Autumn Cafe II–V–I Etude}
{artist: FirstFret Jazz Collective}
{bpm: 112}
{strumming: D-Rest-U-D}
{section: A Section}
[Dm7]Guide tones sliding down by half,
[G7]Warm dominant chord on the staff,
[Cmaj7]Resolve onto the major seven,
[Am7]Sixth-degree turnaround heaven.
{section: Bridge}
[Dm7]Charleston rhythm on beat one,
[G7]And-of-two until it's done,
[Cmaj7]Let the shell voicing breathe,
[Cmaj7]Jazz harmony underneath.`,
  },
  {
    slug: "guitar-dorian-funk-pocket",
    title: "Dorian Funk Pocket",
    artist: "FirstFret Fusion",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.ADVANCED,
    bpm: 104,
    timeSignature: "4/4",
    tuningId: "guitar-standard",
    capo: 0,
    strummingPattern: "D-Chuck-U-U-Chuck-U",
    requiredChords: ["Am7", "D9", "Fmaj7", "E7"],
    chordProContent: `{title: Dorian Funk Pocket}
{artist: FirstFret Fusion}
{bpm: 104}
{strumming: D-Chuck-U-U-Chuck-U}
{section: Vamp}
[Am7]Sixteenth-note wrist stays loose and dry,
[D9]Dorian sixth goes dancing by,
[Am7]Ghost scratches lock the pocket tight,
[D9]Funk comping glowing in the night.
{section: Turnaround}
[Fmaj7]Step down smoothly to the six,
[E7]Altered dominant in the mix,
[Am7]Drop right back into the groove,
[D9]Every muted scratch will move.`,
  },
  {
    slug: "guitar-dadgad-celtic-air",
    title: "DADGAD Highland Air",
    artist: "Traditional Modal Arrangement",
    instrument: InstrumentType.GUITAR,
    ukuleleType: null,
    level: DifficultyLevel.ADVANCED,
    bpm: 80,
    timeSignature: "4/4",
    tuningId: "guitar-dadgad",
    capo: 0,
    strummingPattern: "D-DU-UDU",
    requiredChords: ["D5", "G", "A7", "Bm"],
    chordProContent: `{title: DADGAD Highland Air}
{artist: Traditional Modal Arrangement}
{bpm: 80}
{tuning: DADGAD}
{strumming: D-DU-UDU}
{section: Verse 1}
[D5]Open drones ring far and wide,
[G]Misty valley on the hillside,
[Bm]Suspended voicings float in air,
[A7]Modal resonance everywhere.
{section: Chorus}
[D5]Let the high strings shimmer free,
[G]Hammer-ons across string three,
[A7]Drone and melody combined,
[D5]Peaceful DADGAD sound to find.`,
  },

  // ==================== UKULELE — BEGINNER (3) ====================
  {
    slug: "uke-island-breeze-four-chords",
    title: "Island Breeze (4-Chord Starter)",
    artist: "FirstFret Originals",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.HIGH_G,
    level: DifficultyLevel.BEGINNER,
    bpm: 96,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-D-U-U-D-U",
    requiredChords: ["C", "Am", "F", "G7"],
    chordProContent: `{title: Island Breeze (4-Chord Starter)}
{artist: FirstFret Originals}
{bpm: 96}
{strumming: D-D-U-U-D-U}
{section: Verse 1}
[C]Warm ocean wind across the sand,
[Am]Four easy chords beneath your hand,
[F]Index stays anchored nice and slow,
[G7]Ready for the chorus glow.
{section: Chorus}
[C]Down down up, up down up we play,
[Am]Let the island strum carry the day.
[F]Anchor your finger and switch nice and clean,
[G7]Best four chords you have ever seen.`,
  },
  {
    slug: "uke-sunny-day-three-chords",
    title: "Sunny Porch Morning (3 Chords)",
    artist: "FirstFret Ukulele Club",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.HIGH_G,
    level: DifficultyLevel.BEGINNER,
    bpm: 86,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-U-D-U",
    requiredChords: ["C", "F", "G7"],
    chordProContent: `{title: Sunny Porch Morning (3 Chords)}
{artist: FirstFret Ukulele Club}
{bpm: 86}
{strumming: D-U-D-U}
{section: Verse 1}
[C]Coffee steaming in the dawn,
[F]Dew drops sparkling on the lawn,
[G7]Three bright chords are all you need,
[C]Plant that Day-1 practice seed.
{section: Chorus}
[C]Steady down and up we strum,
[F]Listen to the nylon hum,
[G7]Pivot on your index guide,
[C]Play along with porchside pride.`,
  },
  {
    slug: "uke-five-chord-campfire",
    title: "Starlight Ukulele (5-Chord Unlock)",
    artist: "FirstFret Originals",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.HIGH_G,
    level: DifficultyLevel.BEGINNER,
    bpm: 92,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-D-U-U-D-U",
    requiredChords: ["C", "Am", "F", "G7", "Em"],
    chordProContent: `{title: Starlight Ukulele (5-Chord Unlock)}
{artist: FirstFret Originals}
{bpm: 92}
{strumming: D-D-U-U-D-U}
{section: Verse 1}
[C]Lanterns flicker by the sea,
[Am]One new chord sets music free,
[F]Step down to the gentle E minor,
[Em]Every transition growing finer.
{section: Chorus}
[F]Add just Em to your core four,
[G7]Open up a hundred more,
[C]Island strum across the night,
[Am]Every bar feels crisp and bright.`,
  },

  // ==================== UKULELE — INTERMEDIATE (3) ====================
  {
    slug: "uke-chucking-beach-grooves",
    title: "Beachside Chucking Groove",
    artist: "FirstFret Uke Sessions",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.HIGH_G,
    level: DifficultyLevel.INTERMEDIATE,
    bpm: 104,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-D-Chuck-U-D-U",
    requiredChords: ["F", "Bb", "C", "Dm"],
    chordProContent: `{title: Beachside Chucking Groove}
{artist: FirstFret Uke Sessions}
{bpm: 104}
{strumming: D-D-Chuck-U-D-U}
{section: Verse 1}
[F]Partial barre on B flat first,
[Bb]Percussive chuck on beat two burst,
[C]Snap the wrist and mute the strings,
[Dm]Hear the groove the backbeat brings.
{section: Chorus}
[F]Down, down, chuck-up, down-up clean,
[Bb]Tightest pocket you have seen,
[C]Keep the B flat clear and true,
[F]Island rhythm shining through.`,
  },
  {
    slug: "uke-low-g-midnight-ballad",
    title: "Low-G Midnight Ballad",
    artist: "FirstFret Acoustic Uke",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.LOW_G,
    level: DifficultyLevel.INTERMEDIATE,
    bpm: 78,
    timeSignature: "4/4",
    tuningId: "uke-low-g",
    capo: 0,
    strummingPattern: "D-DU-UDU",
    requiredChords: ["Am", "F", "C", "G"],
    chordProContent: `{title: Low-G Midnight Ballad}
{artist: FirstFret Acoustic Uke}
{bpm: 78}
{tuning: Low-G}
{strumming: D-DU-UDU}
{section: Verse 1}
[Am]Wound fourth string sings deep and low,
[F]Linear voicings gently flow,
[C]Thumb picks out the bassline warm,
[G]Steady shelter from the storm.
{section: Chorus}
[Am]Hear the octave drop on G,
[F]Full guitar-like depth for free,
[C]Arpeggiate each string in time,
[G]Low-G chordal climb.`,
  },
  {
    slug: "uke-baritone-folk-ramble",
    title: "Baritone Acoustic Ramble",
    artist: "FirstFret Baritone Project",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.BARITONE,
    level: DifficultyLevel.INTERMEDIATE,
    bpm: 96,
    timeSignature: "4/4",
    tuningId: "uke-baritone",
    capo: 0,
    strummingPattern: "D-DU-UDU",
    requiredChords: ["G", "C", "D", "Em"],
    chordProContent: `{title: Baritone Acoustic Ramble}
{artist: FirstFret Baritone Project}
{bpm: 96}
{tuning: Baritone DGBE}
{strumming: D-DU-UDU}
{section: Verse 1}
[G]Tuned D-G-B-E rich and wide,
[C]Baritone voices side by side,
[D]Four top strings of guitar tone,
[G]Warm acoustic all its own.
{section: Chorus}
[Em]Ring the minor six out clear,
[C]Every baritone note we hear,
[D]Smooth transitions on beat one,
[G]Baritone strumming's begun.`,
  },

  // ==================== UKULELE — ADVANCED (3) ====================
  {
    slug: "uke-campanella-bells-etude",
    title: "Campanella Morning Bells",
    artist: "FirstFret Classical Uke",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.HIGH_G,
    level: DifficultyLevel.ADVANCED,
    bpm: 84,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-U-D-U",
    requiredChords: ["Cmaj7", "Am7", "Dm7", "G7"],
    chordProContent: `{title: Campanella Morning Bells}
{artist: FirstFret Classical Uke}
{bpm: 84}
{tuning: High-G}
{strumming: D-U-D-U}
{section: Etude Part A}
[Cmaj7]High-G rings across open strings,
[Am7]Harp-like sparkle as each note sings,
[Dm7]Keep your fretting fingers light,
[G7]Bell-like tones shine crystal bright.
{section: Etude Part B}
[Cmaj7]Let each note overlap the next,
[Am7]Cross-string melody never vexed,
[Dm7]P-I-M-A flowing free,
[G7]Campanella artistry.`,
  },
  {
    slug: "uke-jazz-turnaround-swing",
    title: "Honolulu Swing Turnaround",
    artist: "FirstFret Uke Jazz",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.HIGH_G,
    level: DifficultyLevel.ADVANCED,
    bpm: 118,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-Chuck-D-Chuck",
    requiredChords: ["Cmaj7", "A7", "Dm7", "G9"],
    chordProContent: `{title: Honolulu Swing Turnaround}
{artist: FirstFret Uke Jazz}
{bpm: 118}
{strumming: D-Chuck-D-Chuck}
{section: Chorus}
[Cmaj7]One six two five swinging fast,
[A7]Dominant six adds spice at last,
[Dm7]Move up to the fifth-fret shape,
[G9]Smooth ninth voicing takes its place.
{section: Tag}
[Cmaj7]Chunk the backbeats two and four,
[A7]Close inversions on the floor,
[Dm7]Clean release before each hit,
[G9]Ukulele jazz legit.`,
  },
  {
    slug: "uke-low-g-chord-melody-nocturne",
    title: "Low-G Chord-Melody Nocturne",
    artist: "FirstFret Fingerstyle Uke",
    instrument: InstrumentType.UKULELE,
    ukuleleType: UkuleleTuningType.LOW_G,
    level: DifficultyLevel.ADVANCED,
    bpm: 72,
    timeSignature: "3/4",
    tuningId: "uke-low-g",
    capo: 0,
    strummingPattern: "D-DU-DU",
    requiredChords: ["Cmaj7", "Fmaj7", "Dm7", "G7"],
    chordProContent: `{title: Low-G Chord-Melody Nocturne}
{artist: FirstFret Fingerstyle Uke}
{bpm: 72}
{time: 3/4}
{tuning: Low-G}
{strumming: D-DU-DU}
{section: Part A}
[Cmaj7]Bass note blooms on low G3,
[Fmaj7]Melody floats on string A free,
[Dm7]Twelfth-fret chime at phrase's end,
[G7]Counterpoint voices blend.
{section: Part B}
[Cmaj7]Gentle thumb and finger roll,
[Fmaj7]Dynamic swells give music soul,
[Dm7]Resolve softly on beat one,
[G7]Solo chord-melody done.`,
  },
];

async function main() {
  for (const lesson of CURRICULUM_LESSONS) {
    await prisma.lesson.upsert({
      where: { slug: lesson.slug },
      update: lesson,
      create: lesson,
    });
  }

  for (const song of PRACTICE_SONGS) {
    await prisma.song.upsert({
      where: { slug: song.slug },
      update: song,
      create: song,
    });
  }

  for (const preset of DEFAULT_JAM_PRESETS) {
    const presetData = {
      title: preset.title,
      style: preset.style,
      instrument:
        preset.instrument === "UKULELE"
          ? InstrumentType.UKULELE
          : InstrumentType.GUITAR,
      bpm: preset.bpm,
      timeSignature: preset.timeSignature,
      progressionJson: preset.progressionJson as unknown as Prisma.InputJsonValue,
      isPublic: true,
    };
    await prisma.jamTrackPreset.upsert({
      where: { id: preset.id },
      update: presetData,
      create: {
        id: preset.id,
        userId: null,
        ...presetData,
      },
    });
  }

  console.log(
    `Seeded ${CURRICULUM_LESSONS.length} lessons, ${PRACTICE_SONGS.length} practice songs, and ${DEFAULT_JAM_PRESETS.length} jam presets.`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
