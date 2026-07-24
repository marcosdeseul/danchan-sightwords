import type { PhraseActivity } from "../phraseForest";

export interface PhraseSuccessMoment {
  emoji: string;
  title: string;
  message: string;
}

interface StageMissionPresentation {
  emoji: string;
  matchHeading: string;
  buildHeading: string;
  matchInstruction: string;
  buildInstruction: string;
  successTitle: string;
  successMessage: (phrase: string) => string;
  successEmoji: string;
}

const STAGE_MISSION_PRESENTATIONS: Record<number, StageMissionPresentation> = {
  6: presentation(
    "🌉", "Choose the bridge supply", "Build the supply label",
    "Read the whole phrase and choose the exact piece the Fox needs.",
    "Put the words together to label the next bridge piece.",
    "Bridge piece placed!", "🪵",
    (phrase) => `“${phrase}” connected another part of the path.`,
  ),
  7: presentation(
    "🌼", "Wake the matching garden", "Build the garden label",
    "Read the describing word so the correct garden scene can bloom.",
    "Put the describing phrase in order to wake the flowers.",
    "The garden changed!", "🌷",
    (phrase) => `“${phrase}” brought the matching colors and details back.`,
  ),
  8: presentation(
    "🐇", "Choose Rabbit’s movement", "Build the action card",
    "Read the complete action phrase before choosing Rabbit’s move.",
    "Put the action words in order to teach Rabbit the move.",
    "Rabbit learned the move!", "🐇💨",
    (phrase) => `Rabbit followed the “${phrase}” action card.`,
  ),
  9: presentation(
    "🛠️", "Choose the workshop task", "Build the repair card",
    "Read both the action and the object to choose the exact repair task.",
    "Put the task words in order for the Beaver’s repair list.",
    "Workshop task complete!", "🦫✅",
    (phrase) => `The Beaver completed “${phrase}” on the repair list.`,
  ),
  10: presentation(
    "📍", "Find the hiding place", "Build the location clue",
    "Read the location word and find the squirrel in that exact place.",
    "Put the location clue in order to guide the Owl.",
    "Hiding place found!", "🦉📍",
    (phrase) => `The Owl used “${phrase}” to find the right place.`,
  ),
  11: singleModePresentation(
    "🧭", "Guide Deer through the trail",
    "Read the movement phrase and choose the route that travels in that direction.",
    "Trail section restored!", "🦌🧭",
    (phrase) => `Deer followed “${phrase}” along the homeward trail.`,
  ),
  12: singleModePresentation(
    "🕰️", "Place the activity in time",
    "Read the time phrase and place the activity in the correct part of the forest day.",
    "The forest clock moved!", "✨🕰️",
    (phrase) => `“${phrase}” put another activity in its proper time.`,
  ),
  13: singleModePresentation(
    "🔎", "Grow the landmark phrase",
    "Add the detail words in their natural order to identify the exact landmark.",
    "Landmark found!", "🦔🔎",
    (phrase) => `Hedgehog used every detail in “${phrase}” to find the right place.`,
  ),
  14: singleModePresentation(
    "🛟", "Build the next rescue step",
    "Keep the longer action chunks together and place them in a meaningful order.",
    "Rescue step complete!", "🦝✅",
    (phrase) => `Raccoon completed the “${phrase}” rescue step.`,
  ),
  15: singleModePresentation(
    "🌳", "Find the phrase stepping stones",
    "Place a break where one meaningful phrase ends and the next begins.",
    "Reading path connected!", "🐻📖",
    (phrase) => `The line “${phrase}” now has clear phrase stepping stones.`,
  ),
};

export function stageMissionPresentation(stageId: number, activity: PhraseActivity) {
  const stage = STAGE_MISSION_PRESENTATIONS[stageId] || STAGE_MISSION_PRESENTATIONS[6];
  return {
    emoji: stage.emoji,
    heading: activity === "match" ? stage.matchHeading : stage.buildHeading,
    instruction: activity === "match" ? stage.matchInstruction : stage.buildInstruction,
  };
}

export function stageSuccessMoment(
  stageId: number,
  phrase: string,
  missionCompleted: boolean,
  checkpoint: boolean,
  checkpointQualified: boolean,
  dailyReview = false,
): PhraseSuccessMoment {
  if (dailyReview && checkpoint && missionCompleted) {
    return checkpointQualified
      ? {
        emoji: "⭐",
        title: "Reading Star earned!",
        message: `You remembered “${phrase}” all by yourself. Now your adventure continues!`,
      }
      : {
        emoji: "🌱",
        title: "Memory practice complete",
        message: "Help made this good practice. These phrases will visit again another day.",
      };
  }

  if (checkpoint && missionCompleted && checkpointQualified) {
    return {
      emoji: "⭐",
      title: "First Reading Star earned!",
      message: `You read “${phrase}” independently. Keep exploring Phrase Forest!`,
    };
  }

  const stage = STAGE_MISSION_PRESENTATIONS[stageId] || STAGE_MISSION_PRESENTATIONS[6];
  return {
    emoji: stage.successEmoji,
    title: stage.successTitle,
    message: stage.successMessage(phrase),
  };
}

export function StageWorldMission({
  stageId,
  instruction,
  missionRound,
  missionRounds,
}: {
  stageId: number;
  instruction: string;
  missionRound: number;
  missionRounds: number;
}) {
  const stage = STAGE_MISSION_PRESENTATIONS[stageId] || STAGE_MISSION_PRESENTATIONS[6];
  return (
    <div className={`stage-world-mission is-stage-${stageId}`}>
      <span className="stage-world-mission-emoji" aria-hidden="true">{stage.emoji}</span>
      <div>
        <strong>World mission</strong>
        <p>{instruction}</p>
      </div>
      <span className="stage-world-mission-count">Step {missionRound} of {missionRounds}</span>
    </div>
  );
}

export function restoredAreaEmoji(stageId: number): string {
  const restored: Record<number, string> = {
    6: "🌉",
    7: "🌷🌼🌻",
    8: "🌿🎯🌿",
    9: "🛖🛠️",
    10: "🌳🏡🌳",
    11: "🌲🛤️🏡",
    12: "🌅🕰️🌙",
    13: "🪧🌳🔎",
    14: "🛖🛟✨",
    15: "🌳📖✨",
  };
  return restored[stageId] || restored[6];
}

export function stageProgressEmoji(stageId: number, completedMissions: number): string {
  const chapter = Math.min(Math.floor(completedMissions / 5), 3);
  const progress: Record<number, string[]> = {
    6: ["🪵 · · · 🪵", "🪵 ━ · 🪵", "🪵 ━━ 🪵", "🌉 · ✨"],
    7: ["🌱 · 🌱", "🌱 🌷 🌱", "🌼 🌷 🌱", "🌼 🌷 🌻"],
    8: ["🌿 · 🌿", "🌿 🐇 🌿", "🌿 🐇 🎯", "🌿 🎯 🌿"],
    9: ["🪵 · 🔧", "🪵 🛠️ 🔧", "🛖 🛠️ 🔧", "🛖 🧰 ✨"],
    10: ["🌳 · 🌳", "🌳 🐿️ 🌳", "🌳 🏡 🌳", "🌳 🏡 🦉"],
    11: ["🌲 · 🏡", "🌲 🦌 · 🏡", "🌲 🛤️ · 🏡", "🌲 🛤️ 🦌 🏡"],
    12: ["🌑 · 🌑", "🌅 · 🌑", "🌅 🕰️ 🌑", "🌅 🕰️ 🌙"],
    13: ["🌫️ · 🌳", "🪧 · 🌳", "🪧 🦔 🌳", "🪧 🦔 🔎 🌳"],
    14: ["🌲 · 🛟", "🌲 🦝 🛟", "🛖 🦝 🛟", "🛖 🦝 ✨"],
    15: ["🌱 · 📖", "🌳 · 📖", "🌳 🐻 📖", "🌳 🐻 📖 ✨"],
  };
  return (progress[stageId] || progress[6])[chapter];
}

export function stageProgressMessage(
  stageId: number,
  completedMissions: number,
  fallback: string,
): string {
  const chapter = Math.min(Math.floor(completedMissions / 5), 3);
  const messages: Record<number, string[]> = {
    6: ["The bridge pieces are waiting.", "The first bridge section is connected.", "The crossing is taking shape.", "One final set of phrase gates remains."],
    7: ["The garden is sleeping.", "The first flowers are awake.", "Descriptions are repainting the garden.", "The garden scavenger hunt is ready."],
    8: ["The clearing is still.", "Rabbit has started moving.", "More action stations are awake.", "The final action course is ready."],
    9: ["The repair list is waiting.", "The first workshop tools are working.", "Habitats are being repaired.", "The final repair list is ready."],
    10: ["The grove friends are hidden.", "The first hiding places are mapped.", "The treehouse clues are taking shape.", "The final grove search is ready."],
    11: ["The homeward trails are broken.", "Deer found the first route.", "The branching paths are reconnecting.", "The final trail home is ready."],
    12: ["The glade is stuck in time.", "Morning light has returned.", "The forest clock is moving again.", "The final day-and-night cycle is ready."],
    13: ["The landmarks are hidden in mist.", "The first detail signs are visible.", "Hedgehog can identify more places.", "The final landmark search is ready."],
    14: ["The rescue station is closed.", "The first rescue steps are working.", "Raccoon has restored the rescue plan.", "The final rescue is ready."],
    15: ["The Great Reading Tree is quiet.", "The first phrase paths are glowing.", "More reading branches are connected.", "The final independent phrase trail is ready."],
  };
  return (messages[stageId] || [fallback, fallback, fallback, fallback])[chapter];
}

function presentation(
  emoji: string,
  matchHeading: string,
  buildHeading: string,
  matchInstruction: string,
  buildInstruction: string,
  successTitle: string,
  successEmoji: string,
  successMessage: (phrase: string) => string,
): StageMissionPresentation {
  return {
    emoji,
    matchHeading,
    buildHeading,
    matchInstruction,
    buildInstruction,
    successTitle,
    successMessage,
    successEmoji,
  };
}

function singleModePresentation(
  emoji: string,
  heading: string,
  instruction: string,
  successTitle: string,
  successEmoji: string,
  successMessage: (phrase: string) => string,
): StageMissionPresentation {
  return presentation(
    emoji,
    heading,
    heading,
    instruction,
    instruction,
    successTitle,
    successEmoji,
    successMessage,
  );
}
