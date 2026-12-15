// Immediate form hints only. The API validates every submission independently.
export const messageLimit = 2000;
export const emailLimit = 254;

export function isMailbox(value: string) {
  return (
    value.length <= emailLimit && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)
  );
}
