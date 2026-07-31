import type {
  PhraseItemContent,
  PhraseStageContent,
} from "../types";
import { stableNumber } from "./utils";

const PROXIMITY_RELATIONS = new Set(["near", "by", "beside"]);
const CONTAINMENT_RELATIONS = new Set(["in", "inside", "within"]);

export function meaningChoicesForItem(
  stage: PhraseStageContent,
  item: PhraseItemContent,
): PhraseItemContent[] {
  const allItems = [...stage.practicePhrases, ...stage.checkpointPhrases];
  const group = allItems.filter((candidate) =>
    candidate.contrastKey === item.contrastKey && candidate.id !== item.id,
  );
  const choices = [item];
  const presentationKeys = new Set([phraseChoicePresentationKey(item)]);

  for (const candidate of group) {
    const presentationKey = phraseChoicePresentationKey(candidate);

    if (!presentationKeys.has(presentationKey)) {
      choices.push(candidate);
      presentationKeys.add(presentationKey);
    }
    if (choices.length === 3) {
      break;
    }
  }
  const rotation = stableNumber(item.id) % choices.length;

  return [...choices.slice(rotation), ...choices.slice(0, rotation)];
}

export function phraseChoicePresentationKey(item: PhraseItemContent): string {
  if (item.interaction?.kind === "route") {
    return `route:${phraseRouteVariant(item.interaction.direction)}`;
  }

  if (item.visual.kind === "symbol") {
    return `symbol:${item.visual.symbol}`;
  }

  const relation = item.visual.relation;
  const family = PROXIMITY_RELATIONS.has(relation)
    ? "proximity"
    : CONTAINMENT_RELATIONS.has(relation)
      ? "containment"
      : relation;

  return [
    "location",
    item.visual.anchor,
    item.visual.target,
    family,
  ].join(":");
}

export function phraseRouteVariant(direction: string): string {
  const normalized = direction.trim().toLocaleLowerCase("en-US");

  if (normalized.startsWith("down")) return "down";
  if (normalized.startsWith("up")) return "up";
  if (normalized.startsWith("across")) return "across";
  if (normalized.startsWith("along")) return "along";
  if (normalized.startsWith("toward")) return "toward";
  if (normalized.startsWith("over")) return "over";
  if (normalized.startsWith("past")) return "past";
  if (normalized.startsWith("into")) return "into";
  if (normalized.startsWith("out")) return "out";
  if (normalized.startsWith("around")) return "around";
  if (normalized.startsWith("through")) return "through";
  if (normalized.startsWith("under")) return "under";

  return "toward";
}

export function shuffledPhraseTokens(item: PhraseItemContent): Array<{
  id: string;
  text: string;
}> {
  const tokens = item.tokens.map((text, index) => ({
    id: `${item.id}-token-${index}`,
    text,
  }));

  if (tokens.length < 2) {
    return tokens;
  }

  const rotation = (stableNumber(item.id) % (tokens.length - 1)) + 1;
  return [...tokens.slice(rotation), ...tokens.slice(0, rotation)];
}
