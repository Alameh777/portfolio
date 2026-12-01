/**
 * Per-frame values shared between the camera rig and scene objects.
 * Plain mutable object, read inside useFrame, so animating it never re-renders React.
 */
export const sceneFx = {
  /** 0 = in the room, 1 = inside the monitor. Drives light dimming / screen brightening. */
  zoom: 0,
  /** World position of the top of the mug (set by MohammadDesk once the model loads). */
  mugTop: null as null | [number, number, number],
};
