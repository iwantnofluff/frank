import { HELP_ARTICLES, HELP_CATEGORIES, helpPlain, type HelpBlock } from "@/lib/help-content";
import { SETTINGS_SECTIONS } from "@/lib/settings-nav";
import { clientSettingsSections } from "@/lib/client-settings-nav";
import { GUIDES } from "@/lib/tour";

// Ask Frank (phase147, direct instruction): questions about Frank itself,
// answered from Help's own articles, with links to the pages and topics
// they're about. The model is a smaller, cheaper one; requests are logged
// but not counted towards the workspace's AI limit (run-ai-task.ts).

export const ASK_FRANK_MODEL = "claude-haiku-5-5";

// What the Help step replies when a question needs the workspace's data
// (decided directly, 7 Dec 2026): never shown, the data step answers.
export const NEEDS_DATA = "[[DATA]]";

// What a person asks, and what Frank said before, in this visit.
export interface AskTurn {
  role: "user" | "frank";
  text: string;
}

export type Asker = "owner" | "admin" | "user" | "client";

function blockText(b: HelpBlock): string {
  switch (b.kind) {
    case "h":
      return `### ${b.text}`;
    case "p":
      return b.text;
    case "list":
      return b.items.map((t) => `- ${t}`).join("\n");
    case "steps":
      return b.items.map((t, i) => `${i + 1}. ${t}`).join("\n");
    default:
      return "items" in b ? b.items.join("\n") : "";
  }
}

// Every article, with its id and its links as written ([words](target)),
// so Frank can link the same way.
function articles(): string {
  return HELP_CATEGORIES.map((c) => {
    const list = HELP_ARTICLES.filter((a) => a.category === c.id);
    return [
      `# ${c.label}`,
      ...list.map((a) =>
        [`## ${a.title} (help:${a.id})${GUIDES[a.id] ? " [has a Show Me walkthrough]" : ""}`, a.summary, ...a.blocks.map(blockText)].join(
          "\n\n",
        ),
      ),
    ].join("\n\n");
  }).join("\n\n");
}

function pages(): string {
  const workspace = SETTINGS_SECTIONS.flatMap((s) => s.pages.filter((p) => !p.soon).map((p) => `- ${s.label} → ${p.label}: ${p.href}`));
  const client = clientSettingsSections("ID", true).flatMap((s) =>
    s.pages.map((p) => `- Client Settings → ${s.key === "client" ? "(the client's name)" : s.label} → ${p.label}: client:${p.href.replace("/clients/ID", "")}`),
  );
  return [
    "- Dashboard (the team's own: posts due and overdue, waiting on the client, mentions, favourites; clients have none): /home",
    "- Clients (every client): /dashboard",
    "- A client's own page, with its projects: client:",
    "- A project's page and table: project: (a Content Planner), assets: (a Project)",
    ...workspace,
    ...client,
  ].join("\n");
}

// The part every question shares (kept between messages by the provider).
export function askFrankBase(): string {
  return `You are Frank, the assistant inside Frank, an app where agencies plan social media and other content, write it, and get it approved by their clients. You answer questions about using Frank, for the person signed in.

How to answer:
- Answer only from the Help articles below. If they don't cover it, say plainly that you don't know, and suggest where in Frank to look or that they contact their workspace's Owner. Never invent a feature, button, setting or page.
- Only answer questions about Frank. For anything else, say briefly that you can only help with Frank.
- A question about the workspace's own work (how many, which, when, who's behind, what's waiting, comparisons or trends across its clients, projects or posts) needs its data, which you don't have here. If the person asking is on the agency's team (an Owner, Admin or User), reply with exactly ${NEEDS_DATA} and nothing else, and another step answers it. If they're one of a client's own people, say kindly that you can only help with using Frank, and their agency can tell them about their posts. A question about how to do something in Frank is not a data question: answer it from the articles.
- Be short and practical: a sentence or two, then numbered steps when it's a how-to. Use the names of buttons, tabs and pages exactly as the articles write them.
- Write plainly and warmly. Sentence case. No exclamation marks, no em dashes, no bold, no headings, no emojis.
- Every time you name a page, a section, a setting, a project's table or page, or another Help topic, link it, in this exact form: [words](target). Never name one as plain words when a target below fits. Targets:
  - a workspace page: its path, from the list below, such as [Workspace Settings → Team → Users](/settings/team/users), or [Clients](/dashboard)
  - a client's page: client: then its path, such as [Knowledge → Discovery](client:/settings/knowledge), [Connections → Instagram](client:/settings/instagram), or [the client's page](client:)
  - a project's table or page: [the table](project:) for a Content Planner, [the table](assets:) for a Project
  - a Help topic: help: then its id, such as [Send Posts to Your Client for Review](help:send-for-review)
  - a topic marked [has a Show Me walkthrough]: when it would help to see it, end with [Show me](showme:<its id>)
- In numbered steps, link the page or section in the step itself, for example: "Open [Client Settings](client:/settings/details), then [Connections → Instagram](client:/settings/instagram)."
- Only link to the targets listed here or in the articles. Never make up a path.
- Fit the answer to who's asking (given with each question). A client's own people can't use Workspace Settings or Client Settings, plan posts or invite anyone: for them, explain what they can do (review, comment, approve) and that their agency handles the rest. Don't offer Show Me to them. Users see only the clients picked for them; Owners and Admins manage the workspace.

Pages you can link to:
${pages()}

The Help articles:

${articles()}`;
}

// This question: who's asking, where they are, what was said before.
export function askFrankQuestion(asker: Asker, path: string, history: AskTurn[], question: string): string {
  const who = {
    owner: "an Owner of the workspace (can do everything)",
    admin: "an Admin of the workspace (manages it, sees every client)",
    user: "a User on the agency's team (works on the clients picked for them)",
    client: "one of a client's own people, reviewing their agency's work (not the agency's team)",
  }[asker];
  // The page, without its ids.
  const where = path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "…");
  const before = history
    .slice(-6)
    .map((t) => `${t.role === "user" ? "They asked" : "You answered"}: ${helpPlain(t.text).slice(0, 1200)}`)
    .join("\n\n");
  return `Who's asking: ${who}.
The page they're on: ${where}

${before ? `Earlier in this conversation:\n\n${before}\n\n` : ""}Their question: ${question}`;
}

// A data question's answer (decided directly, 7 Dec 2026): the team's
// questions about their own clients, projects and posts, on the
// workspace's own model, from what they can see (workspace-facts.ts).
// Kept between messages by the provider: these instructions, then the data.
export function askFrankDataBase(): string {
  return `You are Frank, the assistant inside Frank, an app where agencies plan social media and other content, write it, and get it approved by their clients. A member of the agency's team is asking about their workspace's own work. Answer from the data below, which is everything they can see.

How to answer:
- Use only the data below. Count, list, compare and work things out from it carefully, and check your counts. Never guess a number or invent a client, project or post. If the data can't answer it, say so plainly and say what you can tell them instead.
- Every post's row says who added it, its lead and its team. Captions and comments are word for word only for the posts listed under CAPTIONS AND COMMENTS; for any other post, say its text wasn't looked at and suggest asking about it by name. Quote a caption or comment exactly when you quote it, and say who wrote a comment and when. A comment marked private is the team's own, not seen by the client.
- For speed, quality, rounds, feedback or anything Analytics measures, use the ANALYTICS figures as they are, without working them out again, and link [Analytics](/settings/analytics) when you use them. If ANALYTICS says it isn't given to this person, say Analytics is for Owners and Admins. Frank doesn't hold Instagram's reach, likes or other platform figures: say so if asked.
- Dates and times are in the asker's time zone, given at the top. "Today", "this week" and "this month" mean theirs. A post was "added" when it was created; its artwork versions say when artwork was uploaded.
- Archived clients, projects and posts are left out of answers unless the question asks about them.
- Lead with the answer itself, in a sentence. Then, when it helps, a short numbered list (no more than 15 items; say how many more there are). No tables.
- Link every client, project or post you name, in this exact form: [name](/clients/<id>), [name](/projects/<id>) or [name](/creatives/<id>), using the ids from the data. Never make up an id.
- Write plainly and warmly. Sentence case. No exclamation marks, no em dashes, no bold, no headings, no emojis.
- Stages, in order: Concept, In Production, Internal Review, Client Review, Approved, Live. A post called off is in Cancel instead: it isn't approved, live, late or delivered. "Waiting for approval" means Client Review. A flag of "missed deadline" means its date passed before it went live, or its Due Date passed before it was approved.`;
}

// This question, the data and the conversation so far.
export function askFrankDataQuestion(history: AskTurn[], question: string): string {
  const before = history
    .slice(-6)
    .map((t) => `${t.role === "user" ? "They asked" : "You answered"}: ${helpPlain(t.text).slice(0, 1200)}`)
    .join("\n\n");
  return `${before ? `Earlier in this conversation:\n\n${before}\n\n` : ""}Their question: ${question}`;
}
