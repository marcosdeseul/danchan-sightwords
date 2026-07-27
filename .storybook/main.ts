import { createRequire } from "node:module";
import type { StorybookConfig } from "@storybook/react-vite";
import type { Plugin } from "vite";

const require = createRequire(import.meta.url);
const { PUBLIC_CONTENT } = require("../server/content.js") as {
  PUBLIC_CONTENT: unknown;
};
const STORY_CONTENT_ID = "virtual:sight-words-content";
const RESOLVED_STORY_CONTENT_ID = `\0${STORY_CONTENT_ID}`;

const canonicalContentPlugin: Plugin = {
  name: "canonical-sight-words-content",
  resolveId(id) {
    return id === STORY_CONTENT_ID ? RESOLVED_STORY_CONTENT_ID : null;
  },
  load(id) {
    return id === RESOLVED_STORY_CONTENT_ID
      ? `export default ${JSON.stringify(PUBLIC_CONTENT)};`
      : null;
  },
};

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  viteFinal(viteConfig) {
    viteConfig.plugins = [...(viteConfig.plugins || []), canonicalContentPlugin];
    return viteConfig;
  },
};

export default config;
