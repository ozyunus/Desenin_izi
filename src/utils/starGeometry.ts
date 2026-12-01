export interface StarGeometryOptions {
  cx: number;
  cy: number;
  radius: number;
  rotationDeg?: number;
  scaleX?: number;
  scaleY?: number;
}

/**
 * İki eş karenin aynı merkez etrafında 45° döndürülmesiyle oluşan
 * birleşimin dış sınırının (16 köşeli sekiz uçlu yıldız) SVG yolunu üretir.
 */
export function buildEightPointStarPath({
  cx,
  cy,
  radius,
  rotationDeg = 0,
  scaleX = 1,
  scaleY = 1,
}: StarGeometryOptions): string {
  const a = radius / Math.SQRT2;
  const b = radius - a; // a * (sqrt(2) - 1)

  const rawVertices: [number, number][] = [
    [0, -radius],
    [b, -a],
    [a, -a],
    [a, -b],
    [radius, 0],
    [a, b],
    [a, a],
    [b, a],
    [0, radius],
    [-b, a],
    [-a, a],
    [-a, b],
    [-radius, 0],
    [-a, -b],
    [-a, -a],
    [-b, -a],
  ];

  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const transformed = rawVertices.map(([vx, vy]) => {
    const sx = vx * scaleX;
    const sy = vy * scaleY;
    const rx = sx * cos - sy * sin + cx;
    const ry = sx * sin + sy * cos + cy;
    return `${rx.toFixed(2)},${ry.toFixed(2)}`;
  });

  return `M ${transformed[0]} L ${transformed.slice(1).join(' L ')} Z`;
}

/**
 * 16 eşit kenarlı yıldız dış sınırının analitik toplam çevre uzunluğunu döndürür.
 */
export function getEightPointStarPerimeter(radius: number): number {
  return 16 * radius * (Math.SQRT2 - 1);
}
