// What was typed into a box of tags but not added with its button still counts when the form is saved.

/** The tags with the one still being typed added too, unless it is blank or already there. */
export function withPending(tags: string[], draft: string): string[] {
  const pending = draft.trim().replace(/\s+/g, ' ');
  if (pending === '' || tags.some((tag) => tag.toLowerCase() === pending.toLowerCase())) return tags;
  return [...tags, pending];
}
