import { expect, test } from "@playwright/test";
import {
  expectContainedElements,
  type ContainmentSpec,
} from "../helpers/containment";

const TABLET_VIEWPORTS = [
  { name: "landscape", width: 1024, height: 768 },
  { name: "portrait", width: 768, height: 1024 },
] as const;

const STAGE_CONTAINMENT: Record<number, ContainmentSpec[]> = {
  6: [symbolSceneSpec("Stage 6 scene choices")],
  7: [symbolSceneSpec("Stage 7 scene choices")],
  8: [symbolSceneSpec("Stage 8 scene choices")],
  9: [symbolSceneSpec("Stage 9 scene choices")],
  10: [{
    name: "Stage 10 location scenes",
    boxSelector: ".phrase-meaning-choices .phrase-scene",
    contentSelector: [
      ".phrase-scene-anchor",
      ".phrase-scene-target",
      ".phrase-scene-anchor .phrase-scene-symbol-row",
      ".phrase-scene-target .phrase-scene-symbol-row",
      ".phrase-scene-table",
    ].join(", "),
    minimumBoxes: 3,
  }],
  11: [{
    name: "Stage 11 route choices",
    boxSelector: ".route-activity > button",
    contentSelector: [
      ".route-path",
      ".route-path > i",
      ".route-path > strong",
      ".route-path > em",
      ".route-path > b",
    ].join(", "),
    minimumBoxes: 3,
  }],
  12: [
    {
      name: "Stage 12 activity card",
      boxSelector: ".advanced-phrase-activity",
      contentSelector: ".timeline-activity-card",
    },
    {
      name: "Stage 12 timeline choices",
      boxSelector: ".timeline-track > button",
      contentSelector: "span, strong",
      minimumBoxes: 5,
    },
  ],
  13: [
    {
      name: "Stage 13 expanded phrase",
      boxSelector: ".expanded-phrase-line",
      contentSelector: "strong",
    },
    {
      name: "Stage 13 detail choices",
      boxSelector: ".detail-token-bank > button",
      minimumBoxes: 2,
    },
  ],
  14: [
    {
      name: "Stage 14 rescue steps",
      boxSelector: ".rescue-sequence > li",
      minimumBoxes: 2,
    },
    {
      name: "Stage 14 action chunks",
      boxSelector: ".sequence-chunk-bank > button",
      minimumBoxes: 2,
    },
  ],
  15: [
    {
      name: "Stage 15 chunk line",
      boxSelector: ".chunk-line",
      contentSelector: [
        ":scope > span",
        ":scope > span > strong",
        ":scope > span > button",
      ].join(", "),
    },
    {
      name: "Stage 15 actions",
      boxSelector: ".chunk-actions > button",
      minimumBoxes: 2,
    },
  ],
};

for (const viewport of TABLET_VIEWPORTS) {
  for (const stageId of Object.keys(STAGE_CONTAINMENT).map(Number)) {
    test(`keeps every Stage ${stageId} component inside its box in tablet ${viewport.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.goto(
        `/iframe.html?id=phrase-forest-stages--stage-${stageId}&viewMode=story`,
      );

      await expect(page.locator(`.phrase-world-stage-${stageId}`)).toBeVisible();

      for (const spec of STAGE_CONTAINMENT[stageId]) {
        await expectContainedElements(page, spec);
      }
    });
  }
}

function symbolSceneSpec(name: string): ContainmentSpec {
  return {
    name,
    boxSelector: ".phrase-meaning-choices .phrase-scene",
    contentSelector: [
      ".phrase-scene-symbol-row",
      ".phrase-scene-symbol-row > span",
      ".phrase-scene-table",
    ].join(", "),
    minimumBoxes: 3,
  };
}
