// Help on a review link (decided directly, 1 Dec 2026): written for
// whoever opens the link, often for the first time, with no account. Only
// what's on the link itself, so nothing points to pages they can't open.
// Kept apart from the team's help (lib/help-content.ts), which is about
// Frank as a whole. Keep each true to the link as it works today.

export type LinkHelpBlock = { kind: "p"; text: string } | { kind: "steps"; items: string[] } | { kind: "list"; items: string[] };

export interface LinkHelpArticle {
  id: string;
  title: string;
  summary: string;
  blocks: LinkHelpBlock[];
}

export const LINK_HELP: LinkHelpArticle[] = [
  {
    id: "reviewing",
    title: "Reviewing the Work",
    summary: "Choose your name, look through each piece and leave your comments.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Choose your name under Who are you? Only the people your agency has added for you are listed; if you're not there, ask them to add you.",
          "Pick a piece from the list. The ones this link was sent for come first, then others waiting for your review, then ones recently approved.",
          "Write your comment and press Post. You can change your own comment afterwards with Edit.",
        ],
      },
      {
        kind: "list",
        items: [
          "Content shows each piece as it will look: a social post in a phone (scroll inside it to read the caption, and use the arrows for a carousel's slides), a web page or an email in a browser window you can scroll, and print or other pieces in an iPad.",
          "Brief shows what the piece is about.",
          "Feed, for a social post, shows how it will sit among the others in your grid.",
          "A piece made for several platforms shows each one's name above it; pick one to see it as it will look there.",
        ],
      },
    ],
  },
  {
    id: "pointing",
    title: "Pointing at Part of the Artwork",
    summary: "Pin a spot or draw an area, so your comment is about exactly that.",
    blocks: [
      { kind: "p", text: "On a computer, the comment box has two buttons above it, Pin and Area, for anything with a picture." },
      {
        kind: "steps",
        items: [
          "Press Pin and click the spot on the artwork, or press Area and drag a box around part of it.",
          "It's numbered and waits above the comment box. Say what it's about, then press Post. To start again, remove it with the ×.",
        ],
      },
      { kind: "p", text: "A comment with a pin or area says so (Pin 1, Area 2); click that to see it on the artwork again. On a video, pause where you mean and comment: the comment is tied to that moment, and clicking its time goes back to it." },
    ],
  },
  {
    id: "approving",
    title: "Approving",
    summary: "What Approve does, and why you might not see it.",
    blocks: [
      { kind: "p", text: "When a piece is waiting for your review, Approve sits beside Post. Approving it tells your agency it can go ahead, and leaves a comment saying you approved it." },
      {
        kind: "list",
        items: [
          "Approve only shows when your agency has let you approve on this link. If it isn't there, comment instead, and your agency will approve it with you.",
          "A piece that's already approved, or not waiting on you, says so where the comment box would be.",
        ],
      },
    ],
  },
  {
    id: "account",
    title: "Seeing All Your Work in One Place",
    summary: "An optional account, and how it differs from this link.",
    blocks: [
      { kind: "p", text: "You don't need an account to comment or approve: this link is enough, and your agency can send you more." },
      { kind: "p", text: "With an account, you can see all of your work in one place, whenever you like, without waiting for a link. Create Account, at the bottom of the comments, sets one up with your email; Log In is for when you already have one." },
    ],
  },
];
