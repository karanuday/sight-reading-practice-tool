import { expect } from '@playwright/test';

export function assertPausedBarlineMoved(pausedX, originalX, beatSpacing) {
  expect(originalX - pausedX).toBeGreaterThanOrEqual(beatSpacing - 2);
}
