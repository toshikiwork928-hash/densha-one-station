// All station platform surfaces use the route/ballast datum (track.at(s, lat, 0)),
// not the railhead. Cars are placed at +0.38 m and the commuter door is at
// +1.16 m relative to its origin. A 1.51 m platform leaves a 3 cm step for
// commuters; stock with different floor heights keeps its original geometry.
export const PLATFORM_TOP = 1.51;
export const PLATFORM_RISE = PLATFORM_TOP - 1.10;

// Horizontal clearance is independent of PLATFORM_TOP. The widest door sill
// is 1.45 m from the centre line. Keep extra room for body swing at turnouts.
export const PLATFORM_EDGE = 1.51;
export const TURNOUT_EDGE = 1.55;
