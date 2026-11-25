import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addOrMergeBagItem,
  computeSmoothWalkAngle,
  easeOutExpo,
  formatMoney,
  getBagSummary,
  getCameraPositionAndTarget,
  getCollectionPrintIds,
  getDomCropStyle,
  getFocusPose,
  getPrintCrop,
  getWalkOffset,
  getWalkPose,
  interpolateFocusPose,
  nearestOuterSlotAngle,
  removeBagItemByKey,
  shortestAngleCopy,
  SLOT_STEP,
  stepWalkSlot,
  updateBagItemQuantity,
} from './galleryMath';

test('getPrintCrop computes exact inset pixel bounds and WebGL UV offset/repeat', () => {
  const p0 = getPrintCrop(0);
  assert.equal(p0.x, 6);
  assert.equal(p0.y, 6);
  assert.equal(p0.w, 563);
  assert.equal(p0.h, 757);
  assert.ok(Math.abs(p0.repeatX - 563 / 1744) < 1e-9);
  assert.ok(Math.abs(p0.repeatY - 757 / 2336) < 1e-9);
  assert.ok(Math.abs(p0.offsetX - 6 / 1744) < 1e-9);
  assert.ok(Math.abs(p0.offsetY - (1 - 763 / 2336)) < 1e-9);

  // Print 8 is bottom-right cell: col [1168, 1743], row [1555, 2335]
  const p8 = getPrintCrop(8);
  assert.equal(p8.x, 1174);
  assert.equal(p8.y, 1561);
  assert.equal(p8.w, 563);
  assert.equal(p8.h, 768);
});

test('getDomCropStyle scales sheet background size and negative offset to element dimensions', () => {
  const style = getDomCropStyle(0, 563, 757);
  assert.equal(style.backgroundSize, '1744.000px 2336.000px');
  assert.equal(style.backgroundPosition, '-6.000px -6.000px');
});

test('camera pose math faces tangent when yaw=0, outer wall when yaw=+pi/2, inner wall when yaw=-pi/2', () => {
  const forward = getCameraPositionAndTarget({ th: 0, r: 15.6, yaw: 0, y: 1.92, pitch: 0 });
  assert.deepEqual(
    forward.position.map((v) => Number(v.toFixed(4))),
    [15.6, 1.92, 0],
  );
  // At th=0, tangent is (0, 0, -1)
  assert.deepEqual(
    forward.lookAt.map((v) => Number(v.toFixed(4))),
    [15.6, 1.92, -1],
  );

  const outer = getCameraPositionAndTarget(getFocusPose('outer', 0, false));
  assert.ok(outer.lookAt[0] > outer.position[0]); // Looking outward toward R=18

  const inner = getCameraPositionAndTarget(getFocusPose('inner', 0, false));
  assert.ok(inner.lookAt[0] < inner.position[0]); // Looking inward toward RIN=12.2
});

test('shortestAngleCopy chooses closest equivalent angle within +-pi', () => {
  const twoPi = 2 * Math.PI;
  const wrapped = shortestAngleCopy(0.1, twoPi - 0.1);
  assert.ok(Math.abs(wrapped - (twoPi + 0.1)) < 1e-9);

  const wrappedNeg = shortestAngleCopy(twoPi - 0.1, 0.1);
  assert.ok(Math.abs(wrappedNeg - -0.1) < 1e-9);
});

test('stepWalkSlot snaps to adjacent 2pi/36 corridor slots', () => {
  const d = getWalkOffset(false);
  const next = stepWalkSlot(d, 1, d);
  assert.ok(Math.abs(next - (d - SLOT_STEP)) < 1e-9);
  const prev = stepWalkSlot(d, -1, d);
  assert.ok(Math.abs(prev - (d + SLOT_STEP)) < 1e-9);
});

test('nearestOuterSlotAngle finds closest outer-wall copy of print index', () => {
  // With 17 prints across 36 outer slots, print 0 sits at slots 0, 17, 34
  const nearPi = nearestOuterSlotAngle(0, Math.PI + 0.05);
  assert.equal(nearPi.slotIndex, 17);
  assert.ok(Math.abs(nearPi.angle - 17 * SLOT_STEP) < 1e-9);
});

test('interpolateFocusPose applies independent easing curves where travel leads and turn lags', () => {
  const from = getWalkPose(0, false);
  const to = getFocusPose('outer', -0.5, false);
  const mid = interpolateFocusPose(from, to, 0.5);
  // Quartic ease-out at 0.5 is 1 - 0.5^4 = 0.9375; quadratic is 0.75; cubic is 0.875
  const thProgress = (mid.th - from.th) / (to.th - from.th);
  const yawProgress = (mid.yaw - from.yaw) / (to.yaw - from.yaw);
  const rProgress = (mid.r - from.r) / (to.r - from.r);
  assert.ok(Math.abs(thProgress - 0.9375) < 1e-9);
  assert.ok(Math.abs(yawProgress - 0.75) < 1e-9);
  assert.ok(Math.abs(rProgress - 0.875) < 1e-9);
  assert.ok(thProgress > rProgress && rProgress > yawProgress);
  assert.equal(easeOutExpo(1), 1);
  assert.ok(computeSmoothWalkAngle(0, 1, 0.36) > 0.6 && computeSmoothWalkAngle(0, 1, 0.36) < 0.65);
});

test('getCollectionPrintIds returns current print plus next three wrapping around 17', () => {
  assert.deepEqual(getCollectionPrintIds(0), [0, 1, 2, 3]);
  assert.deepEqual(getCollectionPrintIds(15), [15, 16, 0, 1]);
});

test('bag helpers add, merge identical variants, update quantities, remove, and total cleanly', () => {
  const { items: first, key } = addOrMergeBagItem([], {
    printId: 0,
    paper: 'Art Paper',
    size: '11.7 × 16.5" (A3)',
    signature: 'Unsigned',
    frame: 'Unframed',
    quantity: 1,
    unitPrice: 60,
    addedAt: 1000,
  });
  assert.equal(first.length, 1);
  assert.deepEqual(getBagSummary(first), { count: 1, subtotal: 60 });

  const { items: merged } = addOrMergeBagItem(first, {
    printId: 0,
    paper: 'Art Paper',
    size: '11.7 × 16.5" (A3)',
    signature: 'Unsigned',
    frame: 'Unframed',
    quantity: 2,
    unitPrice: 60,
    addedAt: 2000,
  });
  assert.equal(merged.length, 1);
  assert.deepEqual(getBagSummary(merged), { count: 3, subtotal: 180 });

  const dec = updateBagItemQuantity(merged, key, -1);
  assert.deepEqual(getBagSummary(dec), { count: 2, subtotal: 120 });

  const cleared = removeBagItemByKey(dec, key);
  assert.equal(cleared.length, 0);
  assert.equal(formatMoney(60, 'VND'), '1.500.000 ₫');
  assert.equal(formatMoney(60, 'VND', false), '1.500.000₫');
  assert.equal(formatMoney(60, 'USD'), '$ 60.00');
  assert.equal(formatMoney(60, 'USD', false), '$60');
  assert.equal(formatMoney(4.8, 'USD'), '$ 4.80');
  assert.equal(formatMoney(79.8, 'USD'), '$ 79.80');
});
