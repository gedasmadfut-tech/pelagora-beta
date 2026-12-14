/** World units per grid cell. */
export const CELL = 2;
/** Height of a platform's walkable top surface above sea level (y = 0). */
export const PLATFORM_TOP = 1.2;
/** Starting credits for a fresh sandbox. */
export const START_CREDITS = 20000;
/** Fraction of a building's cost returned when it is demolished. */
export const REFUND_RATE = 0.5;

export const cellKey = (x: number, z: number) => `${x},${z}`;
