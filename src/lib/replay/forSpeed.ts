/*
 * Shortens a transition for the replay speed so it fits in the replay time it stands for: 1× and
 * 2× are unchanged, 10× is 5× shorter, 60× is 30× shorter.
 */
export const forSpeed = <T extends { visualDuration?: number; duration?: number }>(
  transition: T,
  speed: number
): T => {
  const factor = Math.max(1, speed / 2);
  return {
    ...transition,
    ...(transition.visualDuration === undefined
      ? {}
      : { visualDuration: transition.visualDuration / factor }),
    ...(transition.duration === undefined ? {} : { duration: transition.duration / factor })
  };
};

/* Sound (the start, team radio) plays by itself only at 1× and 2×: any faster and it would lag */
export const isAudibleSpeed = (speed: number) => speed <= 2;
