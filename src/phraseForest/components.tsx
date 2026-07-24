import {
  currentPhraseMissionIndex,
  phraseChapterProgress,
  phraseCheckpointStatus,
  phraseMissionForStage,
} from "../phraseForest";
import type {
  PhraseForestContent,
  PhraseItemContent,
  PhraseStageContent,
  PhraseStageProgress,
  ProgressState,
} from "../types";
import {
  restoredAreaEmoji,
  stageProgressEmoji,
  stageProgressMessage,
} from "./stagePresentation";
import type { PhraseSuccessMoment } from "./stagePresentation";
export {
  StageWorldMission,
  stageMissionPresentation,
  stageProgressEmoji,
  stageProgressMessage,
  stageSuccessMoment,
} from "./stagePresentation";
export type { PhraseSuccessMoment } from "./stagePresentation";

export function PhraseStageTabs({
  content,
  progress,
  onSelect,
}: {
  content: PhraseForestContent;
  progress: ProgressState;
  onSelect: (stageId: number) => void;
}) {
  return (
    <nav className="phrase-stage-tabs" aria-label="Phrase Forest stages">
      {content.stages.map((stage) => {
        const state = progress.phraseForest.stages[String(stage.id)];
        const unlocked = progress.phraseForest.unlockedStageIds.includes(stage.id);
        const stars = phraseCheckpointStatus(stage.id, state).qualified;
        return (
          <button
            type="button"
            key={stage.id}
            className={`phrase-stage-tab${progress.phraseForest.activeStageId === stage.id ? " is-active" : ""}`}
            disabled={!unlocked}
            onClick={() => onSelect(stage.id)}
          >
            <span className="phrase-stage-companion" aria-hidden="true">
              {state.companionUnlocked ? stage.companion.emoji : "🌱"}
            </span>
            <span>
              <strong>{stage.title}</strong>
              <small>{stage.subtitle}</small>
            </span>
            <em>{state.completedMissionIds.length}/{stage.missionCount} · ⭐ {stars}/3</em>
          </button>
        );
      })}
    </nav>
  );
}

export function PhraseScoreStrip({
  stage,
  stageState,
  completedAreas,
}: {
  stage: PhraseStageContent;
  stageState: PhraseStageProgress;
  completedAreas: number;
}) {
  const missionIndex = currentPhraseMissionIndex(stageState, stage.id);
  const mission = phraseMissionForStage(stage, missionIndex);
  const checkpointStatus = phraseCheckpointStatus(stage.id, stageState);
  const chapterTitle = stageState.completed ? "Complete" : mission.chapterTitle;
  const chapterPath = stageState.completed ? "5/5" : `${phraseChapterProgress(missionIndex)}/5`;
  return (
    <div className="score-strip phrase-score-strip" aria-label="Phrase Forest progress summary">
      <div className="metric"><strong>{stageState.completedMissionIds.length}</strong><span>Missions</span></div>
      <div className="metric"><strong>{chapterTitle}</strong><span>Adventure</span></div>
      <div className="metric"><strong>{chapterPath}</strong><span>Chapter path</span></div>
      <div className="metric"><strong>⭐ {checkpointStatus.qualified}/{checkpointStatus.required}</strong><span>Reading stars</span></div>
      <div className="metric"><strong>{completedAreas}</strong><span>Areas restored</span></div>
    </div>
  );
}

export function PhraseSuccessCard({
  moment,
  onContinue,
}: {
  moment: PhraseSuccessMoment;
  onContinue: () => void;
}) {
  return (
    <section className="phrase-success-card" aria-live="polite" aria-atomic="true">
      <span aria-hidden="true">{moment.emoji}</span>
      <h3>{moment.title}</h3>
      <p>{moment.message}</p>
      <button type="button" onClick={onContinue}>Continue reading</button>
    </section>
  );
}

export function DailyReadingBanner({
  stage,
  stars,
}: {
  stage: PhraseStageContent;
  stars: number;
}) {
  return (
    <section className="daily-reading-banner" aria-labelledby="dailyReadingTitle">
      <span aria-hidden="true">🌅</span>
      <div>
        <p>Today’s warm-up · ⭐ {stars}/3</p>
        <h2 id="dailyReadingTitle">Remember {stage.subtitle}</h2>
        <span>Finish this quick memory challenge, then continue your current adventure.</span>
      </div>
    </section>
  );
}

export function PhrasePrompt({
  item,
  onPlayPhrase,
  onPlayWord,
}: {
  item: PhraseItemContent;
  onPlayPhrase: () => void;
  onPlayWord: (word: string) => void;
}) {
  return (
    <div className="phrase-prompt">
      <div className="phrase-text" aria-label={`Phrase: ${item.text}`}>
        {item.tokens.map((word, index) => (
          <button
            type="button"
            key={`${item.id}-word-${index}`}
            onClick={() => onPlayWord(word)}
            aria-label={`Hear ${word}`}
          >
            {word}
          </button>
        ))}
      </div>
      <button className="phrase-play-button" type="button" onClick={onPlayPhrase}>
        <span aria-hidden="true">🔊</span>
        Hear the whole phrase
      </button>
    </div>
  );
}

export function MeaningChoices({
  choices,
  disabled,
  onChoose,
  stageId,
}: {
  choices: PhraseItemContent[];
  disabled: boolean;
  onChoose: (choice: PhraseItemContent) => void;
  stageId?: number;
}) {
  return (
    <div className="phrase-meaning-choices" aria-label="Scene choices">
      {choices.map((choice, index) => (
        <button
          key={choice.id}
          type="button"
          disabled={disabled}
          aria-label={`Scene option ${index + 1}: ${choice.accessibilityText}`}
          onClick={() => onChoose(choice)}
        >
          <PhraseScene item={choice} stageId={stageId} />
        </button>
      ))}
    </div>
  );
}

export function PhraseBuilder({
  tokens,
  selectedTokenIds,
  disabled,
  onChoose,
  onReset,
}: {
  tokens: Array<{ id: string; text: string }>;
  selectedTokenIds: string[];
  disabled: boolean;
  onChoose: (tokenId: string) => void;
  onReset: () => void;
}) {
  const selected = selectedTokenIds.map((id) => tokens.find((token) => token.id === id))
    .filter((token): token is { id: string; text: string } => Boolean(token));
  return (
    <div className="phrase-builder">
      <div className="phrase-build-line" aria-label="Built phrase">
        {selected.length === 0
          ? <span>Choose the first word</span>
          : selected.map((token) => <strong key={token.id}>{token.text}</strong>)}
      </div>
      <div className="phrase-token-bank" aria-label="Available words">
        {tokens.map((token) => (
          <button
            key={token.id}
            type="button"
            disabled={disabled || selectedTokenIds.includes(token.id)}
            onClick={() => onChoose(token.id)}
          >
            {token.text}
          </button>
        ))}
      </div>
      <button className="phrase-reset-button" type="button" onClick={onReset} disabled={disabled}>
        Start over
      </button>
    </div>
  );
}

export function PhraseScene({ item, stageId }: { item: PhraseItemContent; stageId?: number }) {
  const visual = item.visual;
  const stageClass = stageId ? ` world-stage-${stageId}` : "";

  if (visual.kind === "location") {
    return (
      <span className={`phrase-scene is-location relation-${visual.relation}${stageClass}`} aria-hidden="true">
        <span className="phrase-scene-anchor"><SceneSymbol value={visual.anchor} /></span>
        <span className="phrase-scene-target"><SceneSymbol value={visual.target} /></span>
      </span>
    );
  }

  return (
    <span className={`phrase-scene is-symbol${stageClass}`} aria-hidden="true">
      <SceneSymbol value={visual.symbol} />
    </span>
  );
}

export function SceneSymbol({ value }: { value: string }) {
  return (
    <span className="phrase-scene-symbol-row">
      {value.split(" ").map((part, index) => part === "[table]"
        ? <span className="phrase-scene-table" key={`table-${index}`} />
        : <span key={`${part}-${index}`}>{part}</span>)}
    </span>
  );
}

export function ForestProgressPanel({
  content,
  stage,
  stageState,
  missionIndex,
  completedStageIds,
}: {
  content: PhraseForestContent;
  stage: PhraseStageContent;
  stageState: PhraseStageProgress;
  missionIndex: number;
  completedStageIds: number[];
}) {
  return (
    <aside className="forest-progress-panel" aria-label="Phrase Forest restoration">
      <section className={`forest-scene-card world-stage-${stage.id}`}>
        <div className="forest-sky" aria-hidden="true">☀️</div>
        <div className="forest-trees" aria-hidden="true">🌲 🌳 🌲</div>
        <div className="forest-landmark" aria-hidden="true">
          {stageState.restoredArea
            ? restoredAreaEmoji(stage.id)
            : stageProgressEmoji(stage.id, stageState.completedMissionIds.length)}
        </div>
        <div className="forest-companion" aria-hidden="true">
          {stageState.companionUnlocked ? stage.companion.emoji : "❔"}
        </div>
        <h2>{stage.areaName}</h2>
        <p>{stageState.restoredArea
          ? `${stage.restoration} restored`
          : stageProgressMessage(stage.id, stageState.completedMissionIds.length, stage.intro)}</p>
      </section>

      <section className="forest-path-block">
        <h2>Restoration path</h2>
        <div className="forest-mission-path" aria-label={`${stageState.completedMissionIds.length} of ${stage.missionCount} missions complete`}>
          {Array.from({ length: stage.missionCount }, (_, index) => (
            <span
              key={index}
              className={[
                index < stageState.completedMissionIds.length ? "is-complete" : "",
                index === missionIndex && !stageState.completed ? "is-current" : "",
              ].filter(Boolean).join(" ")}
            >
              {index + 1}
            </span>
          ))}
        </div>
      </section>

      <section className="forest-companion-block">
        <h2>Forest companions</h2>
        <div className="forest-companion-list">
          {content.stages.map((candidate) => (
            <span
              key={candidate.id}
              className={completedStageIds.includes(candidate.id) ? "is-unlocked" : ""}
              title={completedStageIds.includes(candidate.id) ? candidate.companion.name : "Not found yet"}
            >
              {completedStageIds.includes(candidate.id) ? candidate.companion.emoji : "❔"}
            </span>
          ))}
        </div>
      </section>
    </aside>
  );
}

export function CompanionReward({
  stage,
  hasNextStage,
  worldComplete = false,
  onContinue,
  onStay,
}: {
  stage: PhraseStageContent;
  hasNextStage: boolean;
  worldComplete?: boolean;
  onContinue: () => void;
  onStay: () => void;
}) {
  return (
    <section className="companion-reward-overlay" role="dialog" aria-modal="true" aria-labelledby="companionRewardTitle">
      <div className="companion-reward-card">
        <p className="companion-reward-emoji" aria-hidden="true">{stage.companion.emoji}</p>
        <p>{worldComplete ? "Phrase Forest complete" : "Area restored"}</p>
        <h2 id="companionRewardTitle">
          {worldComplete ? "The Great Reading Tree is shining!" : `${stage.companion.name} joined you!`}
        </h2>
        <strong>{stage.restoration}</strong>
        <p>{worldComplete
          ? `${stage.companion.name} joined you, and Sentence City is now visible beyond the forest.`
          : "You restored a Great Library page by reading every phrase mission."}</p>
        <div className="companion-reward-actions">
          <button type="button" onClick={onStay}>Visit this area</button>
          <button type="button" className="is-primary" onClick={onContinue}>
            {hasNextStage
              ? "Continue the trail"
              : worldComplete
                ? "See Sentence City preview"
                : "See the restored forest"}
          </button>
        </div>
      </div>
    </section>
  );
}
