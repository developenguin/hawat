export type Rgb = [number, number, number];
export type Lab = [number, number, number];

export const parseHex = (hex: string): Rgb => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
};

const linear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

const toLinear = ([r, g, b]: Rgb): Rgb => [linear(r), linear(g), linear(b)];

export const luminance = (hex: string) => {
  const [r, g, b] = toLinear(parseHex(hex));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(first: string, second: string) {
  const [lighter, darker] = [luminance(first), luminance(second)].toSorted((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

const labFunction = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);

export function labOfLinear([r, g, b]: Rgb): Lab {
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const [fx, fy, fz] = [labFunction(x), labFunction(y), labFunction(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export const lab = (hex: string) => labOfLinear(toLinear(parseHex(hex)));

export type Deficiency = "protanopia" | "deuteranopia" | "tritanopia";

// Machado, Oliveira and Fernandes 2009, severity 1.0, applied to linear RGB.
const machado: Record<Deficiency, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

export function simulatedLab(hex: string, deficiency: Deficiency): Lab {
  const rgb = toLinear(parseHex(hex));
  const [r, g, b] = machado[deficiency].map((row) =>
    Math.min(
      1,
      Math.max(
        0,
        row.reduce((sum, weight, index) => sum + weight * (rgb[index] ?? 0), 0),
      ),
    ),
  );
  return labOfLinear([r ?? 0, g ?? 0, b ?? 0]);
}

const hue = (b: number, a: number) => (b === 0 && a === 0 ? 0 : (Math.atan2(b, a) * 180) / Math.PI);
const radians = (angle: number) => (angle * Math.PI) / 180;

// CIEDE2000 as in Sharma, Wu and Dalal 2005.
export function ciede2000([l1, a1, b1]: Lab, [l2, a2, b2]: Lab): number {
  const meanChroma = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 0.5 * (1 - Math.sqrt(meanChroma ** 7 / (meanChroma ** 7 + 25 ** 7)));
  const [a1p, a2p] = [(1 + g) * a1, (1 + g) * a2];
  const [c1p, c2p] = [Math.hypot(a1p, b1), Math.hypot(a2p, b2)];
  const [h1p, h2p] = [(hue(b1, a1p) + 360) % 360, (hue(b2, a2p) + 360) % 360];
  const chromaProduct = c1p * c2p;
  let hueDifference = 0;
  if (chromaProduct !== 0) {
    hueDifference = h2p - h1p;
    if (hueDifference > 180) hueDifference -= 360;
    else if (hueDifference < -180) hueDifference += 360;
  }
  const deltaL = l2 - l1;
  const deltaC = c2p - c1p;
  const deltaH = 2 * Math.sqrt(chromaProduct) * Math.sin(radians(hueDifference / 2));
  const meanL = (l1 + l2) / 2;
  const meanC = (c1p + c2p) / 2;
  let meanH = h1p + h2p;
  if (chromaProduct !== 0) {
    if (Math.abs(h1p - h2p) <= 180) meanH /= 2;
    else meanH = (meanH < 360 ? meanH + 360 : meanH - 360) / 2;
  }
  const t =
    1 -
    0.17 * Math.cos(radians(meanH - 30)) +
    0.24 * Math.cos(radians(2 * meanH)) +
    0.32 * Math.cos(radians(3 * meanH + 6)) -
    0.2 * Math.cos(radians(4 * meanH - 63));
  const rotation =
    -Math.sin(radians(2 * 30 * Math.exp(-(((meanH - 275) / 25) ** 2)))) *
    2 *
    Math.sqrt(meanC ** 7 / (meanC ** 7 + 25 ** 7));
  const sl = 1 + (0.015 * (meanL - 50) ** 2) / Math.sqrt(20 + (meanL - 50) ** 2);
  const sc = 1 + 0.045 * meanC;
  const sh = 1 + 0.015 * meanC * t;
  const [lTerm, cTerm, hTerm] = [deltaL / sl, deltaC / sc, deltaH / sh];
  return Math.sqrt(lTerm ** 2 + cTerm ** 2 + hTerm ** 2 + rotation * cTerm * hTerm);
}
