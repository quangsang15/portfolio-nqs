export type Pose = { progress: number; x: number; y: number };
export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export function frame(scroll: number, length: number) {
  const progress = clamp(scroll / Math.max(1, length));
  const entering = clamp((progress - 0.38) / 0.62);
  return {
    progress,
    about: progress >= 0.5,
    intro: 1 - clamp(progress / 0.48),
    details: entering * entering * (3 - 2 * entering),
  };
}

export const aboutHash = "#about";
export function localizedPath(lang: string, search: string, about: boolean) {
  return "/" + lang + search + (about ? aboutHash : "");
}
