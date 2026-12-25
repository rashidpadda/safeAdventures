/**
 * One question to ask before this screen is left, set by whatever holds unsaved changes. Buttons
 * that leave (sign out) ask it too: the link and reload warnings cannot see them.
 */
let pending: string | null = null;

export function setLeaveQuestion(question: string | null) {
  pending = question;
}

/** True when it is fine to go: nothing is unsaved, or the person chose to lose it. */
export function confirmLeave(): boolean {
  return pending === null || window.confirm(pending);
}
