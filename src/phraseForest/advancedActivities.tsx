import { useMemo, useState } from "react";
import { phraseRouteVariant } from "./choices";
import type {
  PhraseInteractionContent,
  PhraseItemContent,
} from "../types";

interface AdvancedPhraseActivityProps {
  item: PhraseItemContent;
  choices: PhraseItemContent[];
  disabled: boolean;
  onCorrect: () => void;
  onError: (message: string) => void;
}

export function AdvancedPhraseActivity(props: AdvancedPhraseActivityProps) {
  const interaction = props.item.interaction;

  if (!interaction) {
    return null;
  }

  if (interaction.kind === "route") {
    return <RouteActivity {...props} />;
  }
  if (interaction.kind === "timeline") {
    return <TimelineActivity {...props} interaction={interaction} />;
  }
  if (interaction.kind === "expand") {
    return <ExpansionActivity key={props.item.id} {...props} interaction={interaction} />;
  }
  if (interaction.kind === "sequence") {
    return <SequenceActivity key={props.item.id} {...props} interaction={interaction} />;
  }
  return <ChunkBoundaryActivity key={props.item.id} {...props} interaction={interaction} />;
}

function RouteActivity({
  item,
  choices,
  disabled,
  onCorrect,
  onError,
}: AdvancedPhraseActivityProps) {
  const routeChoices = choices.filter((choice) => choice.interaction?.kind === "route");

  return (
    <div className="advanced-phrase-activity route-activity" aria-label="Forest route choices">
      {routeChoices.map((choice, index) => {
        const route = choice.interaction as Extract<PhraseInteractionContent, { kind: "route" }>;
        return (
          <button
            type="button"
            key={choice.id}
            disabled={disabled}
            aria-label={`Route option ${index + 1}: ${choice.accessibilityText}`}
            onClick={() => {
              if (choice.id === item.id) {
                onCorrect();
              } else {
                onError("That trail goes a different way. Read the direction phrase again.");
              }
            }}
          >
            <span
              className={`route-path route-${phraseRouteVariant(route.direction)}`}
              data-route-variant={phraseRouteVariant(route.direction)}
              aria-hidden="true"
            >
              <i />
              <strong>{routeArrow(route.direction)}</strong>
              <em>🦌</em>
              <b>{route.landmarkSymbol}</b>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const TIMELINE_SLOTS = [
  { id: "morning", label: "Morning", emoji: "🌅" },
  { id: "after-school", label: "After school", emoji: "🎒" },
  { id: "evening", label: "Evening", emoji: "🌇" },
  { id: "night", label: "Night", emoji: "🌙" },
  { id: "every-day", label: "Every day", emoji: "🔁" },
] as const;

function TimelineActivity({
  disabled,
  onCorrect,
  onError,
  interaction,
}: AdvancedPhraseActivityProps & {
  interaction: Extract<PhraseInteractionContent, { kind: "timeline" }>;
}) {
  return (
    <div className="advanced-phrase-activity timeline-activity">
      <div className="timeline-activity-card" aria-label={`Activity: ${interaction.activity}`}>
        <span aria-hidden="true">{interaction.activitySymbol}</span>
        <strong>{interaction.activity}</strong>
      </div>
      <div className="timeline-track" aria-label="Choose a time">
        {TIMELINE_SLOTS.map((slot) => (
          <button
            type="button"
            key={slot.id}
            disabled={disabled}
            onClick={() => {
              if (slot.id === interaction.slot) {
                onCorrect();
              } else {
                onError(`That is ${slot.label.toLowerCase()}. Read the whole time phrase again.`);
              }
            }}
          >
            <span aria-hidden="true">{slot.emoji}</span>
            <strong>{slot.label}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}

function ExpansionActivity({
  item,
  disabled,
  onCorrect,
  onError,
  interaction,
}: AdvancedPhraseActivityProps & {
  interaction: Extract<PhraseInteractionContent, { kind: "expand" }>;
}) {
  const detailBank = useMemo(
    () => [...interaction.detailTokens].reverse(),
    [interaction.detailTokens],
  );
  const [selected, setSelected] = useState<string[]>([]);
  const expanded = [...interaction.baseTokens];
  expanded.splice(interaction.insertAt, 0, ...selected);

  const chooseDetail = (detail: string) => {
    const next = [...selected, detail];
    setSelected(next);
    if (next.length < interaction.detailTokens.length) {
      return;
    }

    const completed = [...interaction.baseTokens];
    completed.splice(interaction.insertAt, 0, ...next);
    if (completed.join(" ") === item.text) {
      onCorrect();
    } else {
      onError("Those details are useful, but their order changed the phrase. Try them again.");
      setSelected([]);
    }
  };

  return (
    <div className="advanced-phrase-activity expansion-activity">
      <p>Grow the landmark phrase with both detail tiles.</p>
      <div className="expanded-phrase-line" aria-label={`Expanded phrase: ${expanded.join(" ")}`}>
        {expanded.map((token, index) => <strong key={`${token}-${index}`}>{token}</strong>)}
      </div>
      <div className="detail-token-bank" aria-label="Available detail words">
        {detailBank.map((detail) => (
          <button
            type="button"
            key={detail}
            disabled={disabled || selected.includes(detail)}
            onClick={() => chooseDetail(detail)}
          >
            {detail}
          </button>
        ))}
      </div>
      <button
        className="advanced-reset-button"
        type="button"
        disabled={disabled}
        onClick={() => setSelected([])}
      >
        Reset details
      </button>
    </div>
  );
}

function SequenceActivity({
  disabled,
  onCorrect,
  onError,
  interaction,
}: AdvancedPhraseActivityProps & {
  interaction: Extract<PhraseInteractionContent, { kind: "sequence" }>;
}) {
  const chunkBank = useMemo(() => [...interaction.chunks].reverse(), [interaction.chunks]);
  const [selected, setSelected] = useState<string[]>([]);

  const chooseChunk = (chunk: string) => {
    const next = [...selected, chunk];
    setSelected(next);
    if (next.length < interaction.chunks.length) {
      return;
    }

    if (next.every((value, index) => value === interaction.chunks[index])) {
      onCorrect();
    } else {
      onError("The rescue steps are out of order. Start with the action chunk that belongs first.");
      setSelected([]);
    }
  };

  return (
    <div className="advanced-phrase-activity sequence-activity">
      <ol className="rescue-sequence" aria-label="Rescue action sequence">
        {interaction.chunks.map((_, index) => (
          <li key={index}>{selected[index] || `Step ${index + 1}`}</li>
        ))}
      </ol>
      <div className="sequence-chunk-bank" aria-label="Available action chunks">
        {chunkBank.map((chunk) => (
          <button
            type="button"
            key={chunk}
            disabled={disabled || selected.includes(chunk)}
            onClick={() => chooseChunk(chunk)}
          >
            {chunk}
          </button>
        ))}
      </div>
      <button
        className="advanced-reset-button"
        type="button"
        disabled={disabled}
        onClick={() => setSelected([])}
      >
        Reset rescue steps
      </button>
    </div>
  );
}

function ChunkBoundaryActivity({
  item,
  disabled,
  onCorrect,
  onError,
  interaction,
}: AdvancedPhraseActivityProps & {
  interaction: Extract<PhraseInteractionContent, { kind: "chunk" }>;
}) {
  const [boundaries, setBoundaries] = useState<number[]>([]);
  const targetBoundaries = interaction.chunks.slice(0, -1).map((_, chunkIndex) =>
    interaction.chunks.slice(0, chunkIndex + 1)
      .reduce((total, chunk) => total + chunk.split(" ").length, 0),
  );

  const toggleBoundary = (position: number) => {
    setBoundaries((current) => current.includes(position)
      ? current.filter((candidate) => candidate !== position)
      : [...current, position].sort((a, b) => a - b));
  };

  const submit = () => {
    if (
      boundaries.length === targetBoundaries.length &&
      boundaries.every((position, index) => position === targetBoundaries[index])
    ) {
      onCorrect();
      return;
    }
    onError("That break changes the meaning. Keep words that belong together on the same stepping stone.");
  };

  return (
    <div className="advanced-phrase-activity chunk-activity">
      <p>Tap between words to place the natural phrase break.</p>
      <div className="chunk-line" aria-label={`Complete line: ${item.text}`}>
        {item.tokens.map((word, index) => (
          <span key={`${word}-${index}`}>
            <strong>{index === 0 ? capitalize(word) : word}{index === item.tokens.length - 1 ? "." : ""}</strong>
            {index < item.tokens.length - 1 && (
              <button
                type="button"
                className={boundaries.includes(index + 1) ? "is-selected" : ""}
                aria-label={`Toggle phrase break after ${word}`}
                aria-pressed={boundaries.includes(index + 1)}
                disabled={disabled}
                onClick={() => toggleBoundary(index + 1)}
              >
                /
              </button>
            )}
          </span>
        ))}
      </div>
      <div className="chunk-actions">
        <button type="button" disabled={disabled} onClick={submit}>Check phrase breaks</button>
        <button type="button" disabled={disabled} onClick={() => setBoundaries([])}>Reset</button>
      </div>
    </div>
  );
}

function routeArrow(direction: string): string {
  const variant = phraseRouteVariant(direction);
  if (variant === "up") return "↗";
  if (variant === "down") return "↘";
  if (variant === "across") return "→";
  if (variant === "along") return "⇒";
  if (variant === "past") return "⇥";
  if (variant === "into") return "↪";
  if (variant === "out") return "↩";
  if (variant === "around") return "↻";
  if (variant === "through") return "⇢";
  if (variant === "over") return "⤴";
  if (variant === "under") return "⤵";
  return "➜";
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
