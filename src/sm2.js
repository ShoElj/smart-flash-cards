export function calculateSM2(quality, repetitions, easinessFactor, interval) {
  let newRepetition = 0;
  let newEasinessFactor = 0;
  let newInterval = 0;
  let isRepeatAgain = false;

  // 1. Check if the user FAILED (quality < 3)
  if (quality < 3) {
    // User failed to recall.
    newRepetition = 0; // Reset repetition streak
    newInterval = 1; // Show again tomorrow
    newEasinessFactor = easinessFactor; // Don't change easiness
    isRepeatAgain = true; // Mark to repeat in this session
  } else {
    // 2. The user PASSED (quality >= 3)
    // Calculate new easiness factor
    newEasinessFactor =
      easinessFactor +
      (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));

    // Easiness factor cannot go below 1.3
    if (newEasinessFactor < 1.3) {
      newEasinessFactor = 1.3;
    }

    // Update repetition streak
    newRepetition = repetitions + 1;

    // Calculate new interval
    if (newRepetition === 1) {
      newInterval = 1;
    } else if (newRepetition === 2) {
      newInterval = 6;
    } else {
      newInterval = Math.round(interval * newEasinessFactor);
    }
  }

  return {
    newRepetition,
    newEasinessFactor,
    newInterval,
    isRepeatAgain,
  };
}