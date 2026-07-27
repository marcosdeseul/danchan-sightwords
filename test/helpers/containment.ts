import { expect, type Page } from "@playwright/test";

export interface ContainmentSpec {
  name: string;
  boxSelector: string;
  contentSelector?: string;
  minimumBoxes?: number;
}

interface ElementMeasurement {
  selector: string;
  visible: boolean;
  width: number;
  height: number;
  leftOverflow: number;
  rightOverflow: number;
  topOverflow: number;
  bottomOverflow: number;
}

interface BoxMeasurement extends ElementMeasurement {
  scrollWidth: number;
  clientWidth: number;
  scrollHeight: number;
  clientHeight: number;
  contents: ElementMeasurement[];
}

const ROUNDING_TOLERANCE = 1;

export async function expectContainedElements(
  page: Page,
  spec: ContainmentSpec,
): Promise<void> {
  const measurements = await page.locator(spec.boxSelector).evaluateAll(
    (boxes, { contentSelector }) => boxes.map((box, boxIndex) => {
      const boxElement = box as HTMLElement;
      const boxRect = boxElement.getBoundingClientRect();
      const boxStyle = getComputedStyle(boxElement);
      const measure = (
        element: Element,
        selector: string,
      ): ElementMeasurement => {
        const child = element as HTMLElement;
        const rect = child.getBoundingClientRect();
        const style = getComputedStyle(child);

        return {
          selector,
          visible:
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            Number.parseFloat(style.opacity || "1") > 0 &&
            rect.width > 0 &&
            rect.height > 0,
          width: rect.width,
          height: rect.height,
          leftOverflow: Math.max(0, boxRect.left - rect.left),
          rightOverflow: Math.max(0, rect.right - boxRect.right),
          topOverflow: Math.max(0, boxRect.top - rect.top),
          bottomOverflow: Math.max(0, rect.bottom - boxRect.bottom),
        };
      };
      const contents = contentSelector
        ? Array.from(boxElement.querySelectorAll(contentSelector)).map(
          (element, contentIndex) => measure(
            element,
            `${contentSelector}[${contentIndex}]`,
          ),
        )
        : [];

      return {
        ...measure(boxElement, `box[${boxIndex}]`),
        visible:
          boxStyle.display !== "none" &&
          boxStyle.visibility !== "hidden" &&
          Number.parseFloat(boxStyle.opacity || "1") > 0 &&
          boxRect.width > 0 &&
          boxRect.height > 0,
        scrollWidth: boxElement.scrollWidth,
        clientWidth: boxElement.clientWidth,
        scrollHeight: boxElement.scrollHeight,
        clientHeight: boxElement.clientHeight,
        contents,
      } satisfies BoxMeasurement;
    }),
    { contentSelector: spec.contentSelector },
  );

  expect(
    measurements.length,
    `${spec.name} should render the expected boxes`,
  ).toBeGreaterThanOrEqual(spec.minimumBoxes || 1);

  measurements.forEach((box, boxIndex) => {
    expect(box.visible, `${spec.name} box ${boxIndex + 1} should be visible`).toBe(true);
    expect(
      box.scrollWidth - box.clientWidth,
      `${spec.name} box ${boxIndex + 1} should not hide horizontal content`,
    ).toBeLessThanOrEqual(ROUNDING_TOLERANCE);
    expect(
      box.scrollHeight - box.clientHeight,
      `${spec.name} box ${boxIndex + 1} should not hide vertical content`,
    ).toBeLessThanOrEqual(ROUNDING_TOLERANCE);

    if (spec.contentSelector) {
      expect(
        box.contents.length,
        `${spec.name} box ${boxIndex + 1} should render its contents`,
      ).toBeGreaterThan(0);
    }

    box.contents.forEach((content) => {
      const label = `${spec.name} box ${boxIndex + 1} ${content.selector}`;
      expect(content.visible, `${label} should be visible`).toBe(true);
      expect(content.width, `${label} should have width`).toBeGreaterThan(0);
      expect(content.height, `${label} should have height`).toBeGreaterThan(0);
      expect(content.leftOverflow, `${label} should fit on the left`).toBeLessThanOrEqual(
        ROUNDING_TOLERANCE,
      );
      expect(content.rightOverflow, `${label} should fit on the right`).toBeLessThanOrEqual(
        ROUNDING_TOLERANCE,
      );
      expect(content.topOverflow, `${label} should fit on the top`).toBeLessThanOrEqual(
        ROUNDING_TOLERANCE,
      );
      expect(content.bottomOverflow, `${label} should fit on the bottom`).toBeLessThanOrEqual(
        ROUNDING_TOLERANCE,
      );
    });
  });
}
