"use strict";

const LANDMARK_SYMBOLS = Object.freeze({
  ball: "⚽",
  boat: "⛵",
  book: "📘",
  box: "📦",
  car: "🚗",
  city: "🏙️",
  door: "🚪",
  field: "🌾",
  farm: "🚜",
  fish: "🐟",
  ground: "🟫",
  hill: "⛰️",
  horse: "🐎",
  house: "🏠",
  map: "🗺️",
  mountain: "🏔️",
  picture: "🖼️",
  river: "🏞️",
  road: "🛣️",
  room: "🛋️",
  school: "🏫",
  tree: "🌳",
  wall: "🧱",
  water: "💧",
});

const ACTION_SYMBOLS = Object.freeze({
  come: "⬅️",
  eat: "🍽️",
  go: "➡️",
  help: "🤝",
  listen: "👂",
  look: "👀",
  play: "🎲",
  read: "📖",
  run: "🏃",
  sing: "🎵",
  study: "📚",
  walk: "🚶",
  watch: "👀",
  work: "🛠️",
  write: "✍️",
});

const TIME_SLOTS = Object.freeze([
  { phrase: "in the morning", slot: "morning", label: "Morning", order: 1, emoji: "🌅" },
  { phrase: "after school", slot: "after-school", label: "After school", order: 2, emoji: "🎒" },
  { phrase: "in the evening", slot: "evening", label: "Evening", order: 3, emoji: "🌇" },
  { phrase: "at night", slot: "night", label: "Night", order: 4, emoji: "🌙" },
  { phrase: "every day", slot: "every-day", label: "Every day", order: 5, emoji: "🔁" },
]);

const DETAIL_VARIANTS = Object.freeze([
  { determiner: "the", details: ["little", "red"] },
  { determiner: "a", details: ["very", "old"] },
  { determiner: "my", details: ["big", "blue"] },
  { determiner: "that", details: ["small", "green"] },
  { determiner: "one", details: ["new", "white"] },
]);

const ANIMATE_PREDICATES = Object.freeze([
  "went into the house",
  "ran down the road",
  "came back home",
  "went across the field",
  "will come back at night",
]);

const TRAVEL_PREDICATES = Object.freeze([
  "went down the road",
  "came around the house",
  "will go toward the city",
  "went across the field",
  "will come back at night",
]);

const FLYING_PREDICATES = Object.freeze([
  "went over the house",
  "came down at night",
  "will fly across the water",
  "went toward the tree",
  "will come back in the morning",
]);

const WATER_PREDICATES = Object.freeze([
  "went across the water",
  "came down the river",
  "will go along the river",
  "went past the house",
  "will come back in the morning",
]);

function advancedStageSpecs() {
  return [
    {
      id: 11,
      title: "Stage 11",
      subtitle: "Movement and Direction",
      areaName: "Branching Trail",
      companion: { id: "deer", name: "Deer", emoji: "🦌" },
      restoration: "Homeward Trail Network",
      intro: "Read each direction to reconnect the trail and lead Deer home.",
      groups: stageElevenGroups(),
    },
    {
      id: 12,
      title: "Stage 12",
      subtitle: "Time Phrases",
      areaName: "Clockwork Glade",
      companion: { id: "firefly", name: "Firefly", emoji: "✨" },
      restoration: "Forest Day-and-Night Clock",
      intro: "Place each activity at the right time to restart the forest clock.",
      groups: stageTwelveGroups(),
    },
    {
      id: 13,
      title: "Stage 13",
      subtitle: "Expanded Noun Phrases",
      areaName: "Landmark Grove",
      companion: { id: "hedgehog", name: "Hedgehog", emoji: "🦔" },
      restoration: "Detailed Landmark Grove",
      intro: "Add every useful detail so Hedgehog can find the exact landmark.",
      groups: stageThirteenGroups(),
    },
    {
      id: 14,
      title: "Stage 14",
      subtitle: "Expanded Action Phrases",
      areaName: "Rescue Hollow",
      companion: { id: "raccoon", name: "Raccoon", emoji: "🦝" },
      restoration: "Forest Rescue Station",
      intro: "Keep action chunks together to complete each rescue step.",
      groups: stageFourteenGroups(),
    },
    {
      id: 15,
      title: "Stage 15",
      subtitle: "Mixed Phrase Fluency",
      areaName: "Great Reading Tree",
      companion: { id: "bear", name: "Bear", emoji: "🐻" },
      restoration: "Great Reading Tree",
      intro: "Find the phrase boundaries that make each complete line meaningful.",
      groups: stageFifteenGroups(),
    },
  ];
}

function stageElevenGroups() {
  const groups = [
    ["road", ["down the", "up the", "across the", "along the", "toward the"]],
    ["river", ["across the", "along the", "toward the", "over the", "past the"]],
    ["room", ["into the", "out of the", "across the", "around the", "toward the"]],
    ["house", ["into the", "out of the", "around the", "toward the", "past the"]],
    ["door", ["through the", "out the", "toward the", "past the", "around the"]],
    ["tree", ["around the", "toward the", "past the", "under the", "over the"]],
    ["school", ["toward the", "past the", "around the", "into the", "out of the"]],
    ["hill", ["up the", "down the", "across the", "around the", "toward the"]],
    ["field", ["across the", "through the", "around the", "toward the", "past the"]],
    ["water", ["across the", "into the", "out of the", "toward the", "over the"]],
    ["mountain", ["up the", "down the", "around the", "toward the", "past the"]],
    ["city", ["into the", "out of the", "through the", "toward the", "past the"]],
    ["farm", ["into the", "out of the", "around the", "toward the", "past the"]],
    ["ground", ["across the", "along the", "over the", "toward the", "down to the"]],
    ["wall", ["around the", "toward the", "past the", "over the", "under the"]],
  ];

  return groups.map(([landmark, directions]) => ({
    key: landmark,
    items: directions.map((direction) => ({
      text: `${direction} ${landmark}`,
      accessibilityText: `A forest route going ${direction} ${landmark}`,
      visual: { kind: "symbol", symbol: `🦌 ➜ ${LANDMARK_SYMBOLS[landmark]}` },
      interaction: {
        kind: "route",
        direction,
        landmark,
        landmarkSymbol: LANDMARK_SYMBOLS[landmark],
      },
    })),
  }));
}

function stageTwelveGroups() {
  const activities = [
    "read", "write", "play", "walk", "run",
    "work", "help", "study", "sing", "listen",
    "eat", "watch", "look", "go", "come",
  ];

  return activities.map((activity) => ({
    key: activity,
    items: TIME_SLOTS.map((time) => ({
      text: `${activity} ${time.phrase}`,
      accessibilityText: `${activity} scheduled for ${time.label}`,
      visual: { kind: "symbol", symbol: `${ACTION_SYMBOLS[activity]} ${time.emoji}` },
      interaction: {
        kind: "timeline",
        activity,
        activitySymbol: ACTION_SYMBOLS[activity],
        slot: time.slot,
        slotLabel: time.label,
        order: time.order,
      },
    })),
  }));
}

function stageThirteenGroups() {
  const nouns = [
    "ball", "house", "dog", "car", "book",
    "box", "door", "room", "tree", "road",
    "horse", "boat", "game", "picture", "school",
  ];

  return nouns.map((noun) => ({
    key: noun,
    items: DETAIL_VARIANTS.map(({ determiner, details }) => {
      const tokens = [determiner, ...details, noun];
      return {
        text: tokens.join(" "),
        accessibilityText: `${noun} identified by the details ${details.join(" and ")}`,
        visual: { kind: "symbol", symbol: `🔎 ${LANDMARK_SYMBOLS[noun] || "✨"}` },
        interaction: {
          kind: "expand",
          baseTokens: [determiner, noun],
          detailTokens: details,
          insertAt: 1,
        },
      };
    }),
  }));
}

function stageFourteenGroups() {
  return [
    actionChunkGroup("find", ["could not"], ["find the book", "find the map", "find the ball", "find the door", "find the answer"]),
    actionChunkGroup("return", ["will come back"], ["home", "soon", "later", "today", "again"]),
    actionChunkGroup("down", ["went down"], ["the road", "the hill", "the field", "the ground", "the mountain"]),
    actionChunkGroup("help", ["can help"], ["the child", "the boy", "the girl", "the mother", "the father"]),
    actionChunkGroup("open", ["should open"], ["the door", "the box", "the book", "the window", "the room"]),
    actionChunkGroup("carry", ["will carry"], ["the box", "the book", "the water", "the wood", "the food"]),
    actionChunkGroup("see", ["could not see"], ["the moon", "the dog", "the birds", "the house", "the light"]),
    actionChunkGroup("follow", ["will follow"], ["the road", "the line", "the map", "the plan", "the child"]),
    actionChunkGroup("enter", ["went into"], ["the room", "the house", "the school", "the water", "the city"]),
    actionChunkGroup("search", ["look around"], ["the tree", "the house", "the room", "the school", "the car"]),
    actionChunkGroup("take", ["take the book", "take the map", "take the ball", "take the box", "take the food"], ["home"]),
    actionChunkGroup("exit", ["come out of"], ["the room", "the house", "the door", "the school", "the water"]),
    actionChunkGroup("turn", ["turn toward"], ["the tree", "the house", "the school", "the door", "the car"]),
    actionChunkGroup("walk", ["walk along"], ["the road", "the river", "the field", "the water", "the ground"]),
    actionChunkGroup("run", ["run across"], ["the river", "the road", "the field", "the room", "the ground"]),
  ];
}

function actionChunkGroup(key, firstChunks, secondChunks) {
  return {
    key,
    items: Array.from({ length: 5 }, (_, index) => {
      const chunks = [
        firstChunks[firstChunks.length === 1 ? 0 : index],
        secondChunks[secondChunks.length === 1 ? 0 : index],
      ];
      return {
        text: chunks.join(" "),
        accessibilityText: `A rescue plan with the action chunks ${chunks.join(" then ")}`,
        visual: { kind: "symbol", symbol: `🦝 ${index + 1}️⃣ ✅` },
        interaction: { kind: "sequence", chunks },
      };
    }),
  };
}

function stageFifteenGroups() {
  const groups = [
    ["the little dog", ANIMATE_PREDICATES, "🐕"],
    ["the young boy", ANIMATE_PREDICATES, "👦"],
    ["the young girl", ANIMATE_PREDICATES, "👧"],
    ["my old horse", ANIMATE_PREDICATES, "🐎"],
    ["the black birds", FLYING_PREDICATES, "🐦"],
    ["our good friends", ANIMATE_PREDICATES, "🧑‍🤝‍🧑"],
    ["the big car", TRAVEL_PREDICATES, "🚗"],
    ["the little boat", WATER_PREDICATES, "⛵"],
    ["the old man", ANIMATE_PREDICATES, "👨"],
    ["the young child", ANIMATE_PREDICATES, "🧒"],
    ["the little fish", WATER_PREDICATES, "🐟"],
    ["the white horse", ANIMATE_PREDICATES, "🐎"],
    ["the happy family", ANIMATE_PREDICATES, "👨‍👩‍👧"],
    ["the good teacher", ANIMATE_PREDICATES, "🧑‍🏫"],
    ["the small animal", ANIMATE_PREDICATES, "🐾"],
  ];

  return groups.map(([subject, predicates, symbol]) => ({
    key: subject.replaceAll(" ", "-"),
    items: predicates.map((predicate) => {
      const chunks = [subject, predicate];
      return {
        text: chunks.join(" "),
        accessibilityText: `A complete reading line about ${subject}, with its natural phrase boundary after ${subject}`,
        visual: { kind: "symbol", symbol: `${symbol} ➜ 🌲` },
        interaction: { kind: "chunk", chunks },
      };
    }),
  }));
}

module.exports = { advancedStageSpecs };
