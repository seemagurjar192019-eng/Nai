import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLE_INTERACTIVE_SPRING,
  DOCK_DROPLET_BASE_WIDTH,
  computeBackgroundDepthScale,
  computeDropletTransform,
  computeElasticStretchScaleX,
  computeSheetDragRatio,
  isPointerMovementTap,
  shouldDismissSheetDrag,
} from './motion-physics';

test('APPLE_INTERACTIVE_SPRING matches high-response interruptible Apple physics constants', () => {
  assert.deepEqual(APPLE_INTERACTIVE_SPRING, {
    type: 'spring',
    stiffness: 520,
    damping: 32,
    mass: 0.65,
  });
});

test('computeDropletTransform translates center and uses GPU scaleX without mutating width', () => {
  const idle = computeDropletTransform({
    slot: { left: 80, width: 74, center: 117 },
    navWidth: 380,
    isScrubbing: false,
  });

  // Target width = 74 - 4 = 70 => scaleX = 0.7, x = 117 - 50 = 67
  assert.equal(idle.x, 117 - DOCK_DROPLET_BASE_WIDTH / 2);
  assert.equal(idle.scaleX, 0.7);
  assert.equal(idle.scaleY, 1);

  const scrubbing = computeDropletTransform({
    slot: { left: 80, width: 74, center: 117 },
    navWidth: 380,
    pointerRelX: 150,
    isScrubbing: true,
  });
  assert.equal(scrubbing.x, 150 - DOCK_DROPLET_BASE_WIDTH / 2);
  assert.equal(scrubbing.scaleX, 0.784);
  assert.equal(scrubbing.scaleY, 1.16);
});

test('computeDropletTransform clamps scrubbing pointer within nav track bounds', () => {
  const leftClamped = computeDropletTransform({
    slot: { left: 8, width: 74, center: 45 },
    navWidth: 380,
    pointerRelX: -20,
    isScrubbing: true,
  });
  // minCenter = 4 + 70/2 = 39 => x = 39 - 50 = -11
  assert.equal(leftClamped.x, -11);

  const rightClamped = computeDropletTransform({
    slot: { left: 298, width: 74, center: 335 },
    navWidth: 380,
    pointerRelX: 450,
    isScrubbing: true,
  });
  // maxCenter = 380 - 4 - 35 = 341 => x = 341 - 50 = 291
  assert.equal(rightClamped.x, 291);
});

test('shouldDismissSheetDrag evaluates distance and flick velocity accurately', () => {
  assert.equal(shouldDismissSheetDrag({ offsetY: 125, velocityY: 50 }), true);
  assert.equal(shouldDismissSheetDrag({ offsetY: 32, velocityY: 500 }), true);
  assert.equal(shouldDismissSheetDrag({ offsetY: 10, velocityY: 500 }), false);
  assert.equal(shouldDismissSheetDrag({ offsetY: -40, velocityY: -600 }), false);
  assert.equal(shouldDismissSheetDrag({ offsetY: 65, velocityY: 120 }), false);
});

test('computeSheetDragRatio and computeBackgroundDepthScale map 0.96 <-> 1.0 smoothly', () => {
  assert.equal(computeSheetDragRatio(-20), 0);
  assert.equal(computeSheetDragRatio(110, 220), 0.5);
  assert.equal(computeSheetDragRatio(400, 220), 1);

  assert.equal(computeBackgroundDepthScale(false, 0.5), 1);
  assert.equal(computeBackgroundDepthScale(true, 0), 0.96);
  assert.equal(computeBackgroundDepthScale(true, 0.5), 0.98);
  assert.equal(computeBackgroundDepthScale(true, 1), 1);
});

test('computeElasticStretchScaleX and isPointerMovementTap behave within bounds', () => {
  assert.equal(computeElasticStretchScaleX(0), 1);
  assert.equal(computeElasticStretchScaleX(1, 1.2), 1.2);
  assert.equal(isPointerMovementTap(3, 4), true);
  assert.equal(isPointerMovementTap(0, 14), false);
});
