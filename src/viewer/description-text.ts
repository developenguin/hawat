export const comments = /<!--[\s\S]*?(?:-->|$)/g;

// What draws nothing: comments, images without alternative text and link definitions.
const invisible = [comments, /!\[\]\([^)]*\)/g, /^ {0,3}\[[^\]^]+\]:.*$/gm];

export const hasText = (description: string) =>
  invisible.reduce((text, pattern) => text.replaceAll(pattern, ""), description).trim() !== "";
