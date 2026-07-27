import type { Preview } from "@storybook/react-vite";
import { MINIMAL_VIEWPORTS } from "storybook/viewport";
import "../src/styles.css";

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    controls: {
      expanded: true,
    },
    viewport: {
      options: {
        ...MINIMAL_VIEWPORTS,
        tabletLandscape: {
          name: "Tablet landscape (1024 × 768)",
          styles: {
            width: "1024px",
            height: "768px",
          },
          type: "tablet",
        },
        tabletPortrait: {
          name: "Tablet portrait (768 × 1024)",
          styles: {
            width: "768px",
            height: "1024px",
          },
          type: "tablet",
        },
      },
    },
    options: {
      storySort: {
        order: [
          "Phrase Forest",
          ["Stages"],
          "Characters",
          ["All stages", "Character explorer", "All monsters", "Monster explorer", "Treasure reward reveal"],
          "Game",
        ],
      },
    },
  },
};

export default preview;
