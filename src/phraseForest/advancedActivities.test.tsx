// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AdvancedPhraseActivity } from "./advancedActivities";
import type { PhraseInteractionContent, PhraseItemContent } from "../types";

afterEach(() => cleanup());

describe("advanced Phrase Forest activities", () => {
  test("traverses the route represented by the direction phrase", () => {
    const correct = item(
      "route-correct",
      "down the road",
      { kind: "route", direction: "down the", landmark: "road", landmarkSymbol: "🛣️" },
    );
    const wrong = item(
      "route-wrong",
      "up the road",
      { kind: "route", direction: "up the", landmark: "road", landmarkSymbol: "🛣️" },
    );
    const onCorrect = vi.fn();
    const onError = vi.fn();
    render(
      <AdvancedPhraseActivity
        item={correct}
        choices={[wrong, correct]}
        disabled={false}
        onCorrect={onCorrect}
        onError={onError}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Route option 1/ }));
    expect(onError).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: /Route option 2/ }));
    expect(onCorrect).toHaveBeenCalledOnce();
  });

  test("places an activity in the correct time slot", () => {
    const onCorrect = vi.fn();
    renderActivity(
      item("timeline", "read in the morning", {
        kind: "timeline",
        activity: "read",
        activitySymbol: "📖",
        slot: "morning",
        slotLabel: "Morning",
        order: 1,
      }),
      onCorrect,
    );

    fireEvent.click(screen.getByRole("button", { name: "Morning" }));
    expect(onCorrect).toHaveBeenCalledOnce();
  });

  test("inserts detail words into an expanded noun phrase", () => {
    const onCorrect = vi.fn();
    renderActivity(
      item("expand", "the little red ball", {
        kind: "expand",
        baseTokens: ["the", "ball"],
        detailTokens: ["little", "red"],
        insertAt: 1,
      }),
      onCorrect,
    );

    fireEvent.click(screen.getByRole("button", { name: "little" }));
    fireEvent.click(screen.getByRole("button", { name: "red" }));
    expect(onCorrect).toHaveBeenCalledOnce();
  });

  test("orders meaningful rescue action chunks", () => {
    const onCorrect = vi.fn();
    renderActivity(
      item("sequence", "could not find the map", {
        kind: "sequence",
        chunks: ["could not", "find the map"],
      }),
      onCorrect,
    );

    fireEvent.click(screen.getByRole("button", { name: "could not" }));
    fireEvent.click(screen.getByRole("button", { name: "find the map" }));
    expect(onCorrect).toHaveBeenCalledOnce();
  });

  test("accepts only the authored natural phrase boundary", () => {
    const onCorrect = vi.fn();
    const onError = vi.fn();
    const chunkItem = item("chunk", "the little dog went into the house", {
      kind: "chunk",
      chunks: ["the little dog", "went into the house"],
    });
    render(
      <AdvancedPhraseActivity
        item={chunkItem}
        choices={[chunkItem]}
        disabled={false}
        onCorrect={onCorrect}
        onError={onError}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Toggle phrase break after little" }));
    fireEvent.click(screen.getByRole("button", { name: "Check phrase breaks" }));
    expect(onError).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    fireEvent.click(screen.getByRole("button", { name: "Toggle phrase break after dog" }));
    fireEvent.click(screen.getByRole("button", { name: "Check phrase breaks" }));
    expect(onCorrect).toHaveBeenCalledOnce();
  });
});

function renderActivity(activityItem: PhraseItemContent, onCorrect: () => void) {
  return render(
    <AdvancedPhraseActivity
      item={activityItem}
      choices={[activityItem]}
      disabled={false}
      onCorrect={onCorrect}
      onError={() => undefined}
    />,
  );
}

function item(
  id: string,
  text: string,
  interaction: PhraseInteractionContent,
): PhraseItemContent {
  return {
    id,
    text,
    tokens: text.split(" "),
    contrastKey: id,
    meaningSafe: true,
    accessibilityText: `Accessible scene for ${text}`,
    visual: { kind: "symbol", symbol: "✨" },
    interaction,
  };
}
