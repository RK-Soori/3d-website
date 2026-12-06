/* Piecewise-linear lookup of "tracked objects in Earth orbit" by year. */
export function makeCountAt(curve) {
  return (y) => {
    if (y <= curve[0][0]) return curve[0][1];
    for (let i = 1; i < curve.length; i++) {
      if (y <= curve[i][0]) {
        const [y0, c0] = curve[i - 1], [y1, c1] = curve[i];
        return c0 + (c1 - c0) * ((y - y0) / (y1 - y0));
      }
    }
    return curve[curve.length - 1][1];
  };
}
