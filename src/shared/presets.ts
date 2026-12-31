// H.264 with 4:2:0 chroma needs even dimensions.
export function isResolution(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[1-9]\d{0,3}x[1-9]\d{0,3}$/.test(value) &&
    value.split("x").every((n) => Number(n) <= 8192 && Number(n) % 2 === 0)
  );
}

export function isFrameRate(value: unknown): value is number {
  return (
    typeof value === "number" &&
    value >= 1 &&
    value <= 240 &&
    /^\d+(?:\.\d{1,3})?$/.test(String(value))
  );
}
