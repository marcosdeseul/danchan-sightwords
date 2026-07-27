import { useEffect, useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import canonicalContent from "virtual:sight-words-content";
import { defaultProgress } from "./game";
import {
  defaultPhraseStageProgress,
  phraseMissionId,
  PHRASE_MISSION_COUNT,
} from "./phraseForest";
import { PhraseForestWorld } from "./PhraseForestWorld";
import type {
  PhraseStageContent,
  PhraseStageProgress,
  ProgressState,
} from "./types";

const STORY_SESSION_ID = "storybook-phrase-forest";

interface PhraseForestStoryArgs {
  stageId: number;
  missionNumber: number;
  roundNumber: number;
}

const meta = {
  title: "Phrase Forest/Stages",
  parameters: {
    layout: "fullscreen",
  },
  globals: {
    viewport: {
      value: "tabletLandscape",
      isRotated: false,
    },
  },
  argTypes: {
    stageId: { table: { disable: true } },
    missionNumber: { table: { disable: true } },
    roundNumber: { table: { disable: true } },
  },
  render: (args) => <PhraseForestStoryHarness {...args} />,
} satisfies Meta<PhraseForestStoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Stage6: Story = {
  name: "Stage 6 · Two-Word Groups",
  args: { stageId: 6, missionNumber: 1, roundNumber: 3 },
};

export const Stage7: Story = {
  name: "Stage 7 · Describing Phrases",
  args: { stageId: 7, missionNumber: 1, roundNumber: 1 },
};

export const Stage8: Story = {
  name: "Stage 8 · Action Phrases",
  args: { stageId: 8, missionNumber: 1, roundNumber: 1 },
};

export const Stage9: Story = {
  name: "Stage 9 · Action and Object",
  args: { stageId: 9, missionNumber: 1, roundNumber: 1 },
};

export const Stage10: Story = {
  name: "Stage 10 · Location Phrases",
  args: { stageId: 10, missionNumber: 1, roundNumber: 1 },
};

export const Stage11: Story = {
  name: "Stage 11 · Movement and Direction",
  args: { stageId: 11, missionNumber: 1, roundNumber: 1 },
};

export const Stage12: Story = {
  name: "Stage 12 · Time Phrases",
  args: { stageId: 12, missionNumber: 1, roundNumber: 1 },
};

export const Stage13: Story = {
  name: "Stage 13 · Expanded Noun Phrases",
  args: { stageId: 13, missionNumber: 1, roundNumber: 1 },
};

export const Stage14: Story = {
  name: "Stage 14 · Expanded Action Phrases",
  args: { stageId: 14, missionNumber: 1, roundNumber: 1 },
};

export const Stage15: Story = {
  name: "Stage 15 · Mixed Phrase Fluency",
  args: { stageId: 15, missionNumber: 1, roundNumber: 1 },
};

function PhraseForestStoryHarness({
  stageId,
  missionNumber,
  roundNumber,
}: PhraseForestStoryArgs) {
  const initialProgress = useMemo(
    () => storyProgress(stageId, missionNumber, roundNumber),
    [stageId, missionNumber, roundNumber],
  );
  const [progress, setProgress] = useState(initialProgress);

  useEffect(() => {
    document.body.classList.add("phrase-forest");
    return () => document.body.classList.remove("phrase-forest");
  }, []);

  useEffect(() => setProgress(initialProgress), [initialProgress]);

  if (!canonicalContent.phraseForest) {
    throw new Error("Phrase Forest content is unavailable.");
  }

  return (
    <div className="app-shell">
      <PhraseForestWorld
        content={canonicalContent.phraseForest}
        progress={progress}
        sessionId={STORY_SESSION_ID}
        speechNotice=""
        commitProgress={(nextProgress) => {
          setProgress(nextProgress);
          return nextProgress;
        }}
        speakText={() => true}
      />
    </div>
  );
}

function storyProgress(
  stageId: number,
  missionNumber: number,
  roundNumber: number,
): ProgressState {
  const phraseForest = canonicalContent.phraseForest;

  if (!phraseForest) {
    throw new Error("Phrase Forest content is unavailable.");
  }

  const stageIndex = phraseForest.stages.findIndex((stage) => stage.id === stageId);

  if (stageIndex < 0) {
    throw new Error(`Unknown Phrase Forest stage: ${stageId}`);
  }

  const progress = defaultProgress(canonicalContent);
  const availableStages = phraseForest.stages.slice(0, stageIndex + 1);
  const completedStages = availableStages.slice(0, -1);

  progress.phraseForest.activeStageId = stageId;
  progress.phraseForest.unlockedStageIds = availableStages.map((stage) => stage.id);
  progress.phraseForest.completedStageIds = completedStages.map((stage) => stage.id);

  completedStages.forEach((stage) => {
    progress.phraseForest.stages[String(stage.id)] = completedStageProgress(stage);
  });

  const activeState = defaultPhraseStageProgress();
  activeState.completedMissionIds = missionIds(stageId).slice(
    0,
    Math.max(0, Math.min(missionNumber - 1, PHRASE_MISSION_COUNT - 1)),
  );
  activeState.currentRoundIndex = Math.max(0, roundNumber - 1);
  progress.phraseForest.stages[String(stageId)] = activeState;

  return progress;
}

function completedStageProgress(stage: PhraseStageContent): PhraseStageProgress {
  const completedMissionIds = missionIds(stage.id);
  const completedCheckpointIds = completedMissionIds.slice(15, 18);

  return {
    ...defaultPhraseStageProgress(),
    completedMissionIds,
    completedCheckpointIds,
    checkpointSessionIds: Object.fromEntries(
      completedCheckpointIds.map((id, index) => [
        id,
        `${STORY_SESSION_ID}-${stage.id}-${index + 1}`,
      ]),
    ),
    checkpointAttemptSessionIds: [STORY_SESSION_ID],
    completed: true,
    mastered: true,
    restoredArea: true,
    companionUnlocked: true,
  };
}

function missionIds(stageId: number): string[] {
  return Array.from(
    { length: PHRASE_MISSION_COUNT },
    (_, index) => phraseMissionId(stageId, index),
  );
}
