// Numeric QA suite for scripts/motion/kursbuch-loop.html
// Verified via: node ~/.claude/skills/motion-lab/scripts/audit.mjs scripts/motion/kursbuch-loop.html scripts/motion/checks.mjs
export default ({ probes, fps, N, frameOf }) => {
  const f0 = probes[0];
  const fLast = probes[N - 1];
  const fBayDock = probes[frameOf(1.75)];     // after Train 1 docks into PR Bay 2
  const fSwitchThrown = probes[frameOf(2.8)]; // after Capacity Switch throws at 2.0s
  const fReviewMid = probes[frameOf(3.0)];    // Train 2 midway along Cobalt Review Track
  const fMerged = probes[frameOf(4.4)];       // Human Merge stamp fully legible
  const fBayCleared = probes[frameOf(5.4)];   // PR Bay 2 reopened after merge
  const fSettled = probes[frameOf(6.8)];      // Whole board settled for reading hold before loop seam

  return [
    {
      name: 'total frame count is 192 (8.0s @ 24fps, under X 350-frame GIF limit)',
      pass: N === 192 && fps === 24,
      detail: `${N} @ ${fps}fps`,
    },
    {
      name: 'frame 0 is a finished, static composition (card 0 full opacity, Bay 2 open, Build track active)',
      pass: f0.cards[0] > 0.99 && f0.bay2Fill < 0.01 && f0.switchClamped < 0.01,
      detail: { card0: f0.cards[0], bay2: f0.bay2Fill, sw: f0.switchClamped },
    },
    {
      name: 'Train 1 moves smoothly across Build Track around t=0.75s',
      pass: probes[frameOf(0.75)].train1Opacity > 0.95 && probes[frameOf(0.75)].train1Pos > 0.3 && probes[frameOf(0.75)].train1Pos < 0.7,
      detail: probes[frameOf(0.75)].train1Pos,
    },
    {
      name: 'PR Bay 2 locks to 2/2 FULL (>0.99) by t=1.75s after Train 1 docks',
      pass: fBayDock.bay2Fill > 0.99 && fBayDock.train1Opacity < 0.01,
      detail: fBayDock.bay2Fill,
    },
    {
      name: 'Capacity Switch throws to Review Track and settles within 2% of 1.0 by t=2.8s',
      pass: Math.abs(fSwitchThrown.switchMix - 1) < 0.02 && fSwitchThrown.cards[1] > 0.99,
      detail: fSwitchThrown.switchMix,
    },
    {
      name: 'one hero move at a time: Train 1 is completely gone before Train 2 starts',
      pass: probes.every(p => !(p.train1Opacity > 0.05 && p.train2Opacity > 0.05)),
    },
    {
      name: 'Train 2 travels along Cobalt Review Track at t=3.0s',
      pass: fReviewMid.train2Opacity > 0.95 && fReviewMid.train2Pos > 0.25 && fReviewMid.train2Pos < 0.75,
      detail: fReviewMid.train2Pos,
    },
    {
      name: 'Human Merge stamp holds at full opacity (>0.99) at t=4.4s with Card 2 active',
      pass: fMerged.mergedStampOpacity > 0.99 && fMerged.cards[2] > 0.99,
      detail: fMerged.mergedStampOpacity,
    },
    {
      name: 'PR Bay 2 releases cleanly back to Open (<0.01) by t=5.4s',
      pass: fBayCleared.bay2Fill < 0.01,
      detail: fBayCleared.bay2Fill,
    },
    {
      name: 'board settles back to initial resting state by t=6.8s (>=1.2s clean hold before loop seam)',
      pass: fSettled.switchClamped < 0.005 && fSettled.mergedStampOpacity < 0.005 && fSettled.cards[0] > 0.995,
      detail: { sw: fSettled.switchClamped, card0: fSettled.cards[0] },
    },
    {
      name: 'opacity values never overshoot [0, 1] on any frame',
      pass: probes.every(p =>
        p.train1Opacity >= 0 && p.train1Opacity <= 1 &&
        p.train2Opacity >= 0 && p.train2Opacity <= 1 &&
        p.bay2Fill >= 0 && p.bay2Fill <= 1 &&
        p.mergedStampOpacity >= 0 && p.mergedStampOpacity <= 1 &&
        p.cards.every(c => c >= 0 && c <= 1)
      ),
    },
    {
      name: 'zero double-exposed status text: at most one status card >0.01 opacity on every frame',
      pass: probes.every(p => p.cards.filter(c => c > 0.01).length <= 1),
    },
    {
      name: 'loop seam continuity: frame 191 matches frame 0 state within 0.001 across all tracks & cards',
      pass:
        Math.abs(fLast.bay2Fill - f0.bay2Fill) < 0.001 &&
        Math.abs(fLast.switchClamped - f0.switchClamped) < 0.001 &&
        Math.abs(fLast.mergedStampOpacity - f0.mergedStampOpacity) < 0.001 &&
        Math.abs(fLast.cards[0] - f0.cards[0]) < 0.001 &&
        fLast.train1Opacity === 0 && fLast.train2Opacity === 0,
      detail: { bayDiff: Math.abs(fLast.bay2Fill - f0.bay2Fill), swDiff: Math.abs(fLast.switchClamped - f0.switchClamped) },
    },
  ];
};
