export interface ElementPosition {
  startX: number;
  startY: number;
  width: number;
  height: number;
}

export const findIntersectingElements = (
  selection: ElementPosition,
  elements: Map<string, HTMLElement>,
) => {
  const selRect = normalizeRect(selection);

  const selectedElements: HTMLElement[] = [];
  let checked = 0;
  return new Promise<HTMLElement[]>((resolve) => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (rectsIntersect(selRect, entry.boundingClientRect)) {
          selectedElements.push(entry.target as HTMLElement);
        }
        checked--;
        if (checked === 0) {
          resolve(selectedElements);
        }
      }
      observer.disconnect();
    });

    elements.forEach((element) => {
      observer.observe(element);
      checked++;
    });
  });
};

export const normalizeRect = (rect: ElementPosition) => {
  let { startX, startY, width, height } = rect;

  if (width < 0) {
    startX = startX + width;
    width = Math.abs(width);
  }

  if (height < 0) {
    startY = startY + height;
    height = Math.abs(height);
  }

  return { startX, startY, width, height };
};

const rectsIntersect = (rect1: ElementPosition, rect2: DOMRect): boolean => {
  const r2 = {
    startX: rect2.left,
    startY: rect2.top,
    width: rect2.width,
    height: rect2.height,
  };

  // ref https://developer.mozilla.org/en-US/docs/Games/Techniques/2D_collision_detection
  return !(
    rect1.startX > r2.startX + r2.width ||
    rect1.startX + rect1.width < r2.startX ||
    rect1.startY > r2.startY + r2.height ||
    rect1.startY + rect1.height < r2.startY
  );
};
