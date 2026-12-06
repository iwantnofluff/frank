// Pages made for a computer (direct instruction): on a phone they say so
// in place of a squashed page (ViewTransition). The clients, a client's
// projects, a project's posts and a post itself fit a phone.
export const COMPUTER_ONLY = [/^\/settings/, /^\/clients\/[^/]+\/(settings|knowledge)/, /^\/analytics/, /^\/calendar/, /^\/visibility/, /^\/profile/];

// Whether a link goes to one: on a phone it isn't offered (decided
// directly, 6 Dec 2026: no link that only says to open it on a computer).
export function isComputerOnly(href: string): boolean {
  const path = href.split(/[?#]/)[0];
  return COMPUTER_ONLY.some((r) => r.test(path));
}
