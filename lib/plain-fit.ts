// How large work with no template is drawn (direct instruction, 30 Dec
// 2026): whole, in its own shape, as large as its room allows. One too long
// for that (an email, a page saved as a picture) would be a thin strip, so
// it's drawn at a width that reads and scrolls within its border.
export function plainFit({ ratio, w, h, email = false, longW }: { ratio: number; w: number; h: number; email?: boolean; longW: number }): {
  w: number;
  long: boolean;
} {
  const long = ratio < (email ? 0.6 : 0.3);
  const whole = Math.min(w, h * ratio);
  return { w: Math.round(long ? Math.min(w, longW) : email ? Math.min(whole, longW) : whole), long };
}
