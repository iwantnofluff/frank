// Frank's help articles (direct instruction: a help panel like Slack's,
// opened from the "?" in the header). Plain data, so the panel can search
// and show them. Keep each article true to what the app does today; when a
// feature changes, change its article in the same piece of work.

export type HelpBlock =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "steps"; items: string[] }
  | { kind: "note"; text: string }
  // Frank's mark, drawn: its three lines, each with its label.
  | { kind: "mark"; items: string[] };

export interface HelpArticle {
  id: string;
  title: string;
  category: string;
  summary: string;
  blocks: HelpBlock[];
  // Only for the team, or only for a client's own people (direct
  // instruction: what a client sees is the team's to know, and signed in
  // against a review link the client's). Everyone, when not set.
  audience?: "team" | "client";
}

export interface HelpCategory {
  id: string;
  label: string;
}

export const HELP_CATEGORIES: HelpCategory[] = [
  { id: "start", label: "Getting Started" },
  { id: "clients", label: "Clients and Client Settings" },
  { id: "posts", label: "Projects and Posts" },
  { id: "reviews", label: "Reviews and Approvals" },
  { id: "claude", label: "Drafting with Frank" },
  { id: "team", label: "Your Team" },
  { id: "account", label: "Settings and Billing" },
];

// The cards at the top of the panel, in order.
export const HELP_TOPICS = ["create-client", "plan-posts", "send-for-review", "write-with-claude", "connect-instagram"];

export const HELP_ARTICLES: HelpArticle[] = [
  // From "Frank Logo Concepts Brief" (the brand story, supplied directly).
  {
    id: "the-frank-mark",
    title: "The Frank Mark",
    category: "start",
    summary: "Three lines: the work, the review, the approval. The whole job in one mark.",
    blocks: [
      { kind: "mark", items: ["The work", "The review", "The approval"] },
      {
        kind: "p",
        text: "Every piece of client work goes the same way. Someone makes it, someone reviews it, someone signs it off. The Frank mark is that journey, top to bottom.",
      },
      {
        kind: "list",
        items: [
          "Red is the work. The brief, the concept, the creation. It's the longest line because that's where most of the effort goes.",
          "Orange is the review. Feedback, changes, versions. There's less of it, but this is where work usually stalls. Frank keeps it moving.",
          "Green is the approval. The shortest line and the final one: the green light.",
        ],
      },
      {
        kind: "p",
        text: "The lines get shorter as the work moves down, because each stage should take less effort than the one before. With the brief travelling alongside the work, review doesn't loop back to the start, and approval is a decision, not another discussion.",
      },
      { kind: "h", text: "Three readings, one mark" },
      {
        kind: "list",
        items: [
          "The process. Make, review, approve, with red, amber and green as the traffic-light signal everyone already understands.",
          "The F. The lines line up on a shared left edge, so they read as the arms of an F. The mark is the name.",
          "The comments. Stacked lines of different lengths look like a comment thread, which is where feedback lives in Frank: on the work, not scattered across WhatsApp, email and Drive.",
        ],
      },
      { kind: "h", text: "In short" },
      {
        kind: "p",
        text: "The Frank mark is three lines: red for the work, orange for the review, green for the approval. They shorten as the work moves towards sign-off, line up to form the F in Frank, and read like the comments that move work forward.",
      },
      { kind: "p", text: "Brief to green light. Frank. Faster approvals." },
    ],
  },
  {
    id: "sign-in",
    title: "Sign In and Sign Up",
    category: "start",
    summary: "Your workspace has its own address; sign in there.",
    blocks: [
      { kind: "p", text: "Every workspace has its own address, such as yourstudio.beingfrank.app. Sign in there with the account you signed up or were invited with: the page says Sign in to, and your workspace's name." },
      {
        kind: "list",
        items: [
          "At app.beingfrank.app, Sign In asks for your workspace address and takes you to it.",
          "Forgot your address? emails you the address of every workspace you belong to.",
          "Forgot password? sends a link to set a new one.",
          "To start a new workspace, sign up at app.beingfrank.app: a workspace name, its address and your details. It's free for 30 days, no card needed.",
        ],
      },
    ],
  },
  {
    id: "how-frank-works",
    title: "How Frank Works",
    category: "start",
    summary: "Clients, projects and posts, and the stages a post moves through.",
    blocks: [
      {
        kind: "p",
        text: "Frank is where your agency plans content, writes it, and gets it approved by your clients. Everything sits under a client, and every client has projects.",
      },
      { kind: "h", text: "Clients, projects and posts" },
      {
        kind: "list",
        items: [
          "A client is a brand you work for. Its [Client Settings](client:/settings/details) hold its [details](client:/settings/details), its [people](client:/settings/people), its [Knowledge](client:/settings/knowledge) and its [Instagram](client:/settings/instagram).",
          "A project is a piece of work for that client. A Content Planner project schedules posts by planned date and time. A Project tracks one-off pieces by due date, with a planned date for when each goes live.",
          "A post is one piece of content: its brief, its artwork, its Text on Image and its copy.",
        ],
      },
      { kind: "h", text: "The seven stages" },
      {
        kind: "steps",
        items: [
          "Concept: the post is planned and its Concept written, waiting for the client or your team to approve it.",
          "In Production: the Concept is approved and your team is making the artwork and copy.",
          "Internal Review: your team checks the artwork and copy.",
          "Client Review: the client sees it, through Frank or a review link, and comments.",
          "Approved: the client has signed it off.",
          "Live: it's gone out. Frank sets it when it finds the post on the client's connected Instagram, and your team can set it by hand.",
          "Cancel: it isn't going ahead. Your team can move a post here from any stage, and back.",
        ],
      },
      { kind: "p", text: "Each stage has its colour: Concept and In Production red, Internal Review and Client Review orange, Approved and Live green, and Cancel black. On a post, the Status pill at the top shows its stage and status in that colour." },
      { kind: "p", text: "A post moves to In Production when someone approves its Concept: Approve Concept, beside Post in its comments, or the green Approve Concept button in [the table's](project:) Concept column. The client can approve it too. It moves to Internal Review by itself when its first artwork or copy is saved, approved or not. Pick Internal Review, Client Review, Approved or Live to move it on from there, or Cancel if it isn't going ahead. In Client Review, Approve beside Post moves it to Approved, for your team, and for the client unless [the client's Preferences](client:/settings/preferences) say the agency approves: those are the only stages a client changes. Approved, by the button or picked by your team, leaves an Approved comment in that person's name (Client Approved from the client)." },
      { kind: "p", text: "Every stage can have statuses for your team, set for the whole workspace in [Settings → General → Statuses](/settings/general/statuses). A post takes its stage's first status when it gets there, and its stage pill shows it, lettered within the stage: 2a. In Progress (Content), 3b. Internal QC (Creative). In Production and Internal Review start with In Progress (Content) and In Progress (Creative); Internal QC (Copy), Internal QC (Creative) and Hold. The other stages start with none. For your team that pill opens a list, on the post and in [the table's](project:) Status column alike: every stage, each followed by its statuses, so a post can be moved to any of them, back to Concept or Production too. A post still in Concept moves on once its Concept is approved: Frank asks first, with Approve Concept (not to cancel it). Owners and Admins add, rename, reorder and remove them; removing one moves its posts to the first left in that stage. Clients don't see them, even in Client Review." },
      { kind: "p", text: "A cancelled post stays in the tables, the Board and the Calendar with a black 7. Cancel, and your client sees it the same way; untick 7. Cancel under Status in Filters to leave them out. It doesn't count as approved, late or live, so it's left out of Health, Analytics, the Report, the Dashboard, the feed and review links, and its artwork is kept. To bring it back, pick another stage: one that was approved is still approved if you move it back to Approved or Live. One cancelled before its Concept was approved goes back to Concept first." },
      { kind: "p", text: "A status in Concept, In Production or Internal Review can hide its posts (Hides its posts, beside it in Statuses). Its posts are left out of the tables, the calendar, the feed, the Share window and the counts until Show Hidden is ticked under Status in a table's Filters. A hidden post's own page still opens from a link or the bell." },
      { kind: "p", text: "A client can have its own statuses instead, in its [Client Settings → Statuses](client:/settings/statuses): Use Its Own starts them as a copy of the workspace's, to change for that client alone. Changes to the workspace's statuses then don't reach it, so its page lists any of the workspace's it doesn't have, each with Add to put it at the end of its stage. A client using the workspace's statuses shows them there, to read. Use the Agency's goes back, moving its posts to the workspace's status of the same name, or the stage's first." },
      { kind: "p", text: "A post with no date yet is an Idea (0. Idea), listed under No Scheduled Date at the foot of [the table](project:), where Add Date gives it one. Ideas are your team's only: clients don't see them." },
      { kind: "p", text: "A post in Concept with no artwork or copy yet opens on its Brief. If its Concept isn't written, your team has Add Concept there, which opens the Edit window at the Concept." },
      { kind: "p", text: "Once a post is Live, the date it really went live shows in brackets after its planned date, above the phone: green if it went live that day or earlier, red if later. Posts planned before 14 Oct 2026 count as live on their planned day." },
      { kind: "h", text: "Getting around" },
      { kind: "p", text: "The left rail follows where you are, and names the client. For your team it starts with the [Dashboard](/home). Anywhere inside a client you'll see [Clients](/dashboard) and [the client's projects](client:) (Casa Carigar Projects, opening its page); in a project and on its posts, the project as well (Spring Launch Planner, or Spring Launch Project), with its client's name in small capitals above it. Clients have a building for their icon, and projects a suitcase. Star a client or project to keep it on the rail: point at a client on [Clients](/dashboard), or a project on [the client's page](client:), and a star shows after its name. What you've starred sits on the rail below a thin line, clients first, each with a small star in its icon's corner, wherever you are, until you unstar it there. Stars are yours alone; the client and project you're in show above the line unless they're starred. Up to 8 show, then the starred list scrolls. A client's own people can star projects, not clients. [The client's Settings](client:/settings/details) are on [its page](client:), the settings icon (the cog) at the top right." },
      { kind: "p", text: "Frank's logo in the top left corner takes your team to the [Dashboard](/home), and a client's people to their [Clients](/dashboard) page. Your picture at the top right holds [My Profile](/profile), What's New, [Settings for your whole workspace](/settings/general/workspace), Frank Tour, Size (on a computer), Light/Dark and Sign out, with the version of Frank you're on and its date under Sign out." },
      { kind: "p", text: "To make Frank larger, pick a size beside Size in the menu under your picture, or in [My Profile → Preferences](/profile/preferences): Compact, which everyone starts on, Standard, or Comfortable, the largest. Text, buttons, icons and spacing grow together. It changes at once, for you alone, on any computer you use. Posts, downloaded reports and review links stay as they are. A narrow window steps down a size so everything fits, and a phone keeps its own larger text." },
      { kind: "p", text: "For a dark Frank, press the moon beside Light/Dark in the menu under your picture, and the sun to go back, on a computer or a phone. [My Profile → Preferences](/profile/preferences) has the same choice, with Match My Device to follow your computer or phone. Everyone starts on Light. It changes at once, for you alone, everywhere you're signed in. Your workspace's button, menu bar and status colours stay, adjusted to read on dark; the page, cards and text are Frank's own. Posts, downloaded reports, emails, sign-in and review links are always light." },
      { kind: "p", text: "Now and then a tip slides in at the top right for your team, for 5 seconds (it waits while your pointer is on it), about something in Frank worth knowing. See it in Action takes you to it, and Read More opens its Help topic. Choose how often in [My Profile](/profile), under Notifications: once a day, the first time you open Frank, to begin with; every 1, 2, 3 or 4 hours; or off." },
      { kind: "p", text: "Every workspace has a sample client, [Lumen Skin](client:): a made-up skincare brand with a Content Planner of posts at every stage and a Project of launch assets, some with artwork, copy and client comments, to explore Frank with. It's marked Sample, doesn't count towards your plan's clients or storage, and nobody can be invited to it. Everyone on your team can see it. It's never deleted, because Frank Tour uses it: 7 days after your first visit it's hidden from your lists. In [Workspace Settings → General → Preferences](/settings/general/preferences), under Sample Client, Owners and Admins can keep it in the lists, hide it or show it again, and Reset it to how it started." },
      { kind: "p", text: "Frank Tour walks you through the basics, one thing at a time, with the rest of the page dimmed: Next and Back (or the arrow keys) to move, Skip Tour or Esc to stop. It starts by itself the first time you open Frank, on a computer, and you can replay it from your menu whenever you like. Owners and Admins see how to set up; the team, how to work on posts; clients, how to review them." },
      { kind: "p", text: "Help, the ? at the top, holds these topics and a search. Ask Frank, the button beside it with Frank's mark, is where you ask a question, and you can ask from any page's Search too: type it and pick Ask Frank, last in the list. Ask Frank has a box at its foot, Ask Frank anything, and a few things to try: pick one to put it in the box, then send it or change it first. Type a question about using Frank and Frank answers from these topics, with links to the pages and topics it means, and Show Me where there's a walkthrough. Anyone in the workspace can ask, and these questions don't count towards your [AI limit](/settings/ai/credit-usage). The agency's team can also ask about its own work, such as how many posts were added today, which posts have missed their deadline, or which client has the most waiting for approval. Frank answers from the clients, projects and posts they can see: who added and leads each post, its captions and comments word for word (for the posts a question names, or the most recently active), and, for Owners and Admins, Analytics' own figures. It links the ones it names, and each of these answers uses one of the workspace's AI requests, or two once the workspace has more than 500 posts, since Frank reads them all. It doesn't hold Instagram's likes or reach. Each conversation is saved to your account, under Your Conversations in Ask Frank, on your phone and computer alike: open one to carry on, or use its ••• to rename or delete it. New Conversation starts a fresh one, and Frank only reads the conversation you're in. They're yours alone: nobody else in the workspace, Owners included, can read them, and they're kept until you delete them. Frank can get things wrong, so check anything important." },
      { kind: "p", text: "Most topics in Ask Frank have a Show Me button under their text, and each category one under its name: a short walkthrough of just that, in Frank Tour's look, on your sample client. A category's runs its topics one after another. Each starts from Clients or your menu and shows every click on the way. Ask Frank steps out of sight while it runs and comes back where you were. Stop, or Esc, ends it. Show Me is for your team, on a computer." },
      { kind: "p", text: "If you belong to more than one workspace, it lists them too: pick one to switch, still signed in." },
    ],
  },
  {
    id: "home",
    title: "Dashboard: What Needs You Today",
    category: "start",
    audience: "team",
    summary: "Posts due and overdue, what's missing, client feedback, your mentions and your favourites.",
    blocks: [
      { kind: "p", text: "The [Dashboard](/home) is the first page your team sees after signing in. It's your team's only: a client's own people start on Clients. Mine shows the posts you're on the Team of; Everyone's shows every post you can see. It starts on Mine if you're on any unfinished post, and remembers what you pick." },
      { kind: "h", text: "The four counts" },
      {
        kind: "list",
        items: [
          "Overdue: past their planned or due date and not approved.",
          "Due Soon: later today and in the next 7 days, not approved yet.",
          "With Client: in Client Review, with how long they've waited on average.",
          "Approved on Time: of this month's posts due so far, the share approved by their date, with last month's beside it.",
        ],
      },
      { kind: "p", text: "Click a count to see the posts behind it. On a computer the counts stay at the top as you scroll, so they're always to hand. Cancelled posts are left out of all four." },
      { kind: "h", text: "To Do" },
      { kind: "p", text: "The next step on each post, most urgent first, with why it's there. Frank works it out from the posts, so there's nothing to type in, and it uses no AI requests. Click a step to open its post. Once it's done in Frank, it leaves the list." },
      {
        kind: "list",
        items: [
          "Work through the open comments: the post has 5 or more still open, replies included, probably the urgent one.",
          "Reply to the client: they've commented and nobody has answered. Make the client's changes: they asked for changes, or rejected it.",
          "Write the concept, or check it and approve it: the post is still in Concept and due in the next 14 days or overdue.",
          "Write the copy, or Add the artwork or video: it's missing, and the post is due in the next 7 days or overdue.",
          "Send it to Internal Review: it has both, and is due in the next 7 days or overdue. Check it: it's in Internal Review and not on Hold. Its status says whose check it is: Internal QC (Copy) is Content's, Internal QC (Creative) Design's or Production's.",
          "Chase the client for approval: they've had it 3 days or more, or it's due within 2 days.",
          "The order: how close the date is. A post moves up when the client is waiting on you, when it has 5 or more open comments (the more, the higher), when more of it is missing, or when the client has had it a while.",
        ],
      },
      { kind: "p", text: "On Mine, a step is yours if you're on the post and it fits your position, the role type set on [My Profile](/profile):" },
      {
        kind: "list",
        items: [
          "Content: concepts, copy, checking the copy, and comments about the copy.",
          "Design: images, carousels and other still work. Production: videos. Making them, the client's changes to them, their comments and their checks.",
          "Account Management: replies to clients, posts to send to them and approvals to chase.",
          "Strategy: concepts to check. With Leadership, Marketing and Other, also the steps everyone on a post shares, such as checks and changes.",
        ],
      },
      { kind: "p", text: "If nobody on the post holds the right position, everyone on it sees the step. Everyone's says who each one is for. The i beside To Do (Today) explains how your own list is made." },
      { kind: "p", text: "A Team lead also sees their role's checks, busy comments and late work on every other post they can see, with who it's for. Owners and Admins switch it on in the Team Lead column of [Workspace Settings, under Team](/settings/team/users). It changes their To Do only, not what they can open." },
      { kind: "p", text: "Hold, beside a step in To Do (Today), moves it to To Do (Hold) until tomorrow, on your own Dashboard only. Bring Back returns it sooner. It doesn't change the post's status, so it isn't the same as setting a post to Hold. Clear Up, a tab in To Do (Today), lists posts more than 14 days past their date, to move, cancel or mark live." },
      { kind: "h", text: "The blocks" },
      {
        kind: "list",
        items: [
          "My Posts (Posts, on Everyone's): Overdue, Today, 7 Days (the next 7), and Missed, with the current month beside it, as in Missed (Dec), which lists what wasn't approved by its date this month.",
          "My Clients & Projects (Clients & Projects, on Everyone's): your Favourites, or your clients or projects, with how many of your unfinished posts each has. On the right, a building marks a client and a suitcase a project. Point at one and click its star to add it to Favourites and to the left rail. You can star a client on [Clients](/dashboard) too, after its name.",
          "Missing Content: every post due later today or in the next 7 days with no artwork or no copy yet, saying which, whoever's job it is. To Do has only the next step that's yours; this shows what a post is waiting on from others too. A website's or email's copy is optional, so it's never listed as missing, and its link counts as its artwork.",
          "Client Feedback: your clients' comments that nobody has marked done or closed. Sort, as in the tables, orders them by Reply (the ones nobody has answered first, to begin with), Date or Client, either way round. Click one to open the post at it; mark it Done there and it leaves the list. Approving a post clears what was said before.",
          "In Review: With Client is what's in Client Review, the longest wait first. To Check is what's in Internal Review for your team to check, leaving out anything on Hold.",
          "Mentions: the comments and Discussion messages that mention you and you haven't read. Opening one marks it read, as from the bell.",
          "Going Live: what's planned for today and the next 6 days, approved or not. Each day is a column of cards like the Board's, with the post's artwork, client, status, post type and comments. Scroll sideways for the later days, and click a card to open its post.",
        ],
      },
      { kind: "p", text: "Each post shows its client, project and formats, with its status on the line below, as the table's pills. With Client, in In Review, has no status pill, as every post there is in Client Review. Client Feedback shows the comment, its post and the post's status." },
      { kind: "p", text: "On a computer, point at a post to see it without opening it. In a list, point at its title or text; the preview opens beside the whole list, so you can move on to the next post." },
    ],
  },
  {
    id: "search",
    title: "Find a Page, Client, Project or Post Fast",
    category: "start",
    summary: "Search from the header, or press ⌘K.",
    blocks: [
      {
        kind: "p",
        text: "The search box in the header finds pages, clients, projects and posts you can see. Start typing and matches appear straight away, each marked Page, Client, Project or Post.",
      },
      {
        kind: "list",
        items: [
          "Type a page's name to open it: [Dashboard](/home), [Clients](/dashboard), a Settings page such as [Users](/settings/team/users) or [Reference Material](/settings/knowledge/reference-material), or a client's [Client Settings](client:/settings/details) pages such as [Discovery](client:/settings/knowledge).",
          "Type planner to list every [Content Planner](project:).",
          "Press ⌘K (Ctrl K on Windows) to jump into search from anywhere.",
          "Use the arrow keys to move through the results and Enter to open one, or click it.",
          "Projects show their client and type, so similar names are easy to tell apart.",
          "Type two or more letters of a post's name to find it; it shows its client and project, and opens on the post's page.",
        ],
      },
    ],
  },
  {
    id: "phone",
    title: "Frank on Your Phone",
    category: "start",
    summary: "Projects and posts fit your phone, for copying captions and opening Final Assets.",
    blocks: [
      {
        kind: "p",
        text: "Along the foot of the screen, a bar takes you around: Dashboard (what needs you today, for your team), Clients (your clients, or a client's projects), Notifications (the same list as the bell on a computer, with a count of unread), Activity and Search (pages, clients, projects and posts). Activity is your team's: everything happening across the projects you're part of, newest first, a day at a time, each line naming its project. All shows every client; tap a client's pill to see just theirs. A client's own people have Clients, Notifications and Search.",
      },
      {
        kind: "p",
        text: "On a phone, the menu button at the top left slides out the links that sit down the left on a computer: Dashboard for your team, Clients, and the client and project you're in. Tap beside it to close it. Your clients and a client's projects show as simple lists; adding a client, project or folder is done on a computer.",
      },
      {
        kind: "p",
        text: "Open a project on your phone and its posts show as cards, a month at a time, in date order. Each card has its date and stage, the first line of its caption (See more shows the rest), Copy Caption and Final Asset for your team, See Post to open it, Add Feedback for the client where they can comment, and Approve Concept while a concept is waiting. The arrows change the month, Today goes to today's posts (or the latest day before with one), and Filters narrows the list as in the table: Status, Language, Collection (once a post has one), Platform, Format, Media, Creatives and Copy. List and Timeline sit above the posts: in Timeline, tap a stack to slide its versions out, then tap one to open the post. Your team can tap a card's stage to move the post to another stage or status, as in the table.",
      },
      {
        kind: "p",
        text: "Open a post on your phone and it shows in one column, as on Instagram: where it sits and its stage, the post itself, then its buttons and comments.",
      },
      {
        kind: "list",
        items: [
          "Copy Caption copies the caption with its line breaks and paragraphs, ready to paste.",
          "Final Asset opens the link to the finished creative, for your team only.",
          "Comments are under the post: read them, reply, and add your own. Approve Concept is there while a concept is waiting, and Approve while the post is in Client Review.",
          "The project's name at the top takes you back to it.",
          "Pin and Area work on a phone: pick one, place it on the post, and you're brought back to the comment box.",
          "Adding clients, projects and posts, the table's columns and views, Ideas, editing, sharing and choosing versions stay on a computer.",
          "Settings, a client's Settings and Knowledge, Analytics, Calendar and My Profile are made for a computer: on a phone they say so, with a way back to your clients.",
        ],
      },
    ],
  },
  {
    id: "create-client",
    title: "Create a Client and Its First Project",
    category: "clients",
    summary: "Add a client, then the project its work will live in.",
    blocks: [
      { kind: "h", text: "Add the client" },
      {
        kind: "steps",
        items: [
          "Go to [Clients](/dashboard) and choose New Client. Only Owners and Admins can add a client; a User asks one of them.",
          "Give it a name, and if you like an industry, a description and a logo. Drag and zoom to fit the logo in the circle; zoom out a little to fit one that runs to its edges.",
          "Under Team, pick the Users on your team who'll work on it, if any. Owners and Admins see every client already.",
          "Choose Create Client. It appears in [your clients list](/dashboard).",
        ],
      },
      { kind: "h", text: "Add its first project" },
      {
        kind: "steps",
        items: [
          "Open [the client](client:) from [your clients list](/dashboard).",
          "Choose New Project and give it a name.",
          "Pick Project for one-off pieces such as ads or listings (it's selected to start), or Content Planner for scheduled posts, then its Type: one of your workspace's, such as Paid Campaign. Each type starts the project with its own columns.",
          "Next shows its Columns, every one of the type's ticked. Untick any to hide them in its table, drag them to reorder, rename them, or add the project's own with + Add Column. Whoever creates the project sets these; afterwards, changing them is for Owners and Admins.",
          "Choose Create. The project opens.",
        ],
      },
      {
        kind: "note",
        text: "A project's kind (Project or Content Planner) is fixed once it's made, so choose with care.",
      },
      { kind: "h", text: "Project types and Column Management" },
      { kind: "p", text: "Owners and Admins set up the types a new project can be in [Workspace Settings → General → Column Management](/settings/general/project-types): add, rename, reorder and remove them, under Content Planner and Project. Each type has its default columns: their order, which show, their names, and columns of its own of any kind. Projects already made keep their own columns, and renaming a type renames it on its projects too." },
      { kind: "p", text: "Each Project type starts with the columns its work needs. Web has Go-Live Date, Final Asset and Link, for the page's addresses, live or staging: add as many as you need in the Edit window, and each opens from the table in a new tab. Its Concept and Notes for Designer are hidden to begin with; tick them in the table's Columns if you need them. Email has Send Date, its pieces named Email. Neither has Copy or WIIFM Direction to begin with, as their pages and emails arrive with their words in them; an agency that writes the copy first can add them back. Amazon has Listing Copy (title, bullet points and description), Text on Image and Slides, for infographics and image sets. Print and Events has Print or Event Date, and no Copy, as the words are on the artwork. None has VO or Thumbnail Text, and each is offered its own formats (web, email, Amazon, or print) along with Other Creative. Other, Social Media and Launch start with every column. Whoever creates a project can still tick, untick, rename or add columns as it's made." },
      { kind: "p", text: "Each Project type also has a Workflow, in Column Management above its columns: Create, for work made in Frank, or Review, for work made elsewhere (a website in Figma or on a staging site, an email in your email tool) and brought here for feedback. Web, Email, and Print and Events start as Review. A new item of a Review type starts In Production, so nothing asks for its Concept to be approved; its window has no Production tab, and its Checks leave out Check Creative and Check Design, keeping the brand and WIIFM checks for its copy. Concept and Design stay on its Brief, and Copy on its Content tab, folded away as optional: click any to open it. Its table offers only the columns it has a field for, so none of Production's (VO, Text on Image, Thumbnail Text). Its page shows the uploaded work alone: no \"No copy yet\" or Write Copy under it, and no stand-in lines for the rest of the page. Copy written anyway still shows. Items already made keep their stage." },
      { kind: "p", text: "A Paid Campaign planner is for ads. It starts with columns for them, such as Ad Name, Product, Principles (any of your agency's 17, from The Fear Factor to Heuristics), TG, Objective (Meta's objectives, such as Leads: Subscribe), Funnel and Live Date, and a column for each caption and headline. Its posts are offered ad formats only, and their window calls things by those names, with Product to Funnel under Details. See [Plan Posts in the Content Planner](help:plan-posts) for an ad's captions and headlines." },
      { kind: "h", text: "A client's projects" },
      { kind: "p", text: "[The client's page](client:) lists its projects, Active or Archived. Sort, beside them, orders the list by Last Activity, Name or Date Added, either way round, and remembers your choice. On a computer, the client's name stays at the top as you scroll, and All Projects, its buttons and the column headings stop under it. [Clients](/dashboard) works the same way. Each row counts its posts in Concept, In Production, Internal Review and Client Review, its Missed Deadlines in red (posts whose date has passed and aren't live, or past their Due Date and not approved), and when one was last approved. For your team, Health shows how each is doing this month: see [Project Health](help:project-health)." },
      { kind: "p", text: "Your team can group projects in folders: Add Folder, then drag a project onto a folder to file it there, or onto the band that appears above the others to take it out. A folder's menu renames or deletes it, and clicking its band folds it." },
    ],
  },
  {
    id: "client-settings",
    title: "Client Settings",
    category: "clients",
    summary: "A client's details, people, Knowledge and Instagram, in one place.",
    blocks: [
      {
        kind: "p",
        text: "Open [a client's Settings](client:/settings/details) from the settings icon (the cog) at the top right of [the client's page](client:), as a project's are. A project's own settings (its name, details, people, folder, archiving) open from the settings icon (the cog) at the top of [the project's page](project:).",
      },
      {
        kind: "list",
        items: [
          "[Client Profile](client:/settings/details), under the client's name: the logo, name, industry and description, each saved on its own row by Owners and Admins, and archiving.\n\nOnce a client is archived, the Primary Owner and Owners can delete it for good, with everything in it, by typing its name. They can delete a project the same way at any time, without archiving it first, from its Settings, the cog at the top of its page.",
          "[Team](client:/settings/people): everyone with access to this client, in a table like [Users](/settings/team/users): your team and the client's own people, with the projects each is on, when they were added, their role, whether they can approve, and whether they've joined. Edit Projects, under someone's projects, changes them; Add or Invite People brings in someone new. Owners and Admins are on every client, so they're always listed.",
          "[Preferences](client:/settings/preferences): how long Approved artwork is kept (7, 14, 21 or 28 days) and what happens to Approved posts with no live date; whether the client can approve and whether a review link's Feed shows the project's other posts; and what a new review link starts with. Owners and Admins change them; each saves as it's picked.\n\nNotifications: whether the team hears in Frank's bell and by email when the client comments or approves, and who hears: the post's lead (everyone on the client when a post has no lead), everyone on the client, or Owners and Admins.",
          "[Knowledge → Discovery](client:/settings/knowledge): what Frank knows about the client, used when copy is drafted and checked.",
          "[Knowledge → Strategy](client:/settings/strategy): what's been decided for each month (objective, key messages, themes and campaigns, offers, key dates, notes).\n\nAdd a month with Add Month; archive one to tidy the list. [Draft with Frank](help:write-with-claude) follows the month a post goes live in, archived or not; empty fields are left out.",
          "[Connections → Instagram](client:/settings/instagram): the client's account, so a post's Feed shows its real posts.",
        ],
      },
      { kind: "h", text: "People" },
      {
        kind: "list",
        items: [
          "Each person's projects are listed by name under them. Click one to open that project.",
          "Edit Projects opens a window to choose their projects. Save greys out with Saved once it's done.",
          "Approves, beside each Client, lets them approve on all this client's projects, new ones too. Off, they can still comment. A project can set its own in its Settings under People, which stays until Reset there.",
          "The User or Client tag is a dropdown: pick the other to switch them, straight away. A pending invite can be resent or removed from the same dropdown.",
          "+ Add or Invite People gives a User already on your team this client, from A User on Your Team, or invites someone new by email as a User or one of the client's own people, with the projects they're on. Each one added or invited brings you back to the window for the next.",
        ],
      },
      {
        kind: "note",
        text: "Owners and Admins change details and people. Users see them read only. A client's own people see their [Knowledge](client:/settings/knowledge) only.",
      },
    ],
  },
  {
    id: "knowledge",
    title: "Build a Client's Knowledge",
    category: "clients",
    summary: "Tone of voice, audience, research and more, for better copy and checks.",
    blocks: [
      { kind: "p", text: "A client's Knowledge is in its [Client Settings](client:/settings/details), under Knowledge: [Rules](client:/settings/rules) first, then [Discovery](client:/settings/knowledge). Rules are how the client writes and what its copy and creative always and never do, in three sections: Language (spelling, grammar and punctuation), Copy (Do's and Don'ts) and Creative (Do's and Don'ts). Frank never breaks them, and drafts, proofreads and checks by them. Discovery has fifteen areas, from About (who the client is) to Moodboard and References. Industry Dates, Events and Special Occasions is for the dates that matter in the client's industry: awards, festivals, trade events and special days, so posts can be planned around them. Online Presence is each channel and its handle. Proof Bank is the only place a claim may come from: one note a claim, its title the claim as it can be said, its text where it comes from." },
      { kind: "p", text: "On the Agency and Enterprise plans, a panel at the top says what the concept generator still needs: something written in About, Vision and Mission, Prioritised Features, Target Audience, Tone of Voice, Competitors and Online Presence (a note still reading Pending doesn't count). Each name takes you to its area." },
      { kind: "p", text: "Every client starts with notes to fill in, each reading Pending (in red) until it's written: Primary TG and Secondary TG under Target Audience, and, in Rules, Spelling, Grammar and Punctuation under Language, Do's and Don'ts under Copy, and Do's and Don'ts under Creative. Edit one to write it. Frank leaves a note out of everything it writes and checks while it still reads Pending." },
      { kind: "p", text: "The more of them are filled in, the more [Draft with Frank](help:write-with-claude) and [the checks](help:plan-posts) can draw on. An area with nothing in it yet says Pending, as a note still to write does." },
      {
        kind: "p",
        text: "Its Tone of Voice, Target Audience and Prioritised Features also show on [the client's page](client:), under Strategy Overview, with [the latest month's strategy](client:/settings/strategy) beside them (a month still to come, if that's the latest written; its arrows step through the others), so the brand is in front of you before you start. See All opens that area here.",
      },
      { kind: "p", text: "Each of those boxes is a short overview Frank writes from everything in it, in a few paragraphs, as a snapshot. A longer one fades at the foot of its box; hover over it to read it in full." },
      { kind: "p", text: "When something in it changes, Frank rewrites that box the next time someone on the team opens the client; until then the last one stays up." },
      { kind: "p", text: "Each rewrite counts toward your workspace's [monthly AI limit](/settings/ai/credit-usage), and if the limit is reached a box shows its first entry instead." },
      { kind: "p", text: "Frank reads notes in full, and links and files by their names only." },
      { kind: "h", text: "Add to an area" },
      {
        kind: "list",
        items: [
          "Write Note: a title and a few lines. Examples work better than adjectives.",
          "Upload File: a PDF or an image, such as a brand book or a moodboard. Files are read as they are.",
          "Notes can be edited later. Remove asks you to confirm first.",
        ],
      },
      {
        kind: "note",
        text: "Knowledge that applies to every client, such as your agency's own playbooks, belongs in [Workspace Settings, under Reference Material](/settings/knowledge/reference-material).",
      },
    ],
  },
  {
    id: "connect-instagram",
    title: "Connect a Client's Instagram",
    category: "clients",
    summary: "Show the client's real posts beside the planned ones.",
    blocks: [
      {
        kind: "p",
        text: "With [a client's Instagram](client:/settings/instagram) connected, a post's Feed shows the real profile and posts, so the client sees how planned posts will sit in their grid. Only Business and Creator accounts can be connected.",
      },
      { kind: "h", text: "Two ways to connect" },
      {
        kind: "list",
        items: [
          "Connect Instagram: signs in with the Instagram account this browser is signed into at instagram.com. Sign into the client's account there first.",
          "Send Link: makes a link the client opens to connect it themselves. It works once, for seven days.",
          "Or the client's own people: signed in to Frank, they choose Connect Instagram in a post's Feed Preview.",
        ],
      },
      {
        kind: "steps",
        items: [
          "Open the client's [Client Settings](client:/settings/details) and choose [Instagram](client:/settings/instagram).",
          "Choose Connect Instagram or Send Link.",
          "Once connected, check the username shown is the right account.",
        ],
      },
      { kind: "p", text: "A post's Feed shows posts in that post's language, and any with no language set, so a post and its translation don't sit side by side: open the Italian one to see the Italian posts. The account's real posts all show, whatever their language. Frank's planned posts sit among the real ones. Once Frank finds a post on the client's Instagram, the real post takes its tile. Until then a post at Live with its date still ahead says Scheduled, and one that's due but not found says Not found on Instagram." },
      { kind: "p", text: "Once an account is connected, Frank saves its follower and post counts once a day, so there's a record of how it grows. A client's [Report](help:client-report) shows it. Instagram only gives today's figure, so days before it was connected, or while it needs reconnecting, can't be filled in. Disconnecting the account deletes its daily counts." },
      {
        kind: "note",
        text: "If a connection stops working, it's marked Needs reconnecting. Choose Reconnect to sign in again. Owners and Admins connect accounts, and see every client's in [Workspace Settings → Connections → Instagram](/settings/connections/instagram).",
      },
    ],
  },
  {
    id: "plan-posts",
    title: "Plan Posts in the Content Planner",
    category: "posts",
    summary: "Brief a post, then add its artwork, Text on Image and copy.",
    blocks: [
      { kind: "p", text: "In a [Content Planner project](project:), choose + New. Use Window for the full form, or Row to add a post straight into [the table](project:): its Slides, VO, Text on Image, Caption, Alt Text and Notes for Designer can all be typed in the row, and its Status shows the pill it will get as you type." },
      { kind: "p", text: "On a post's own page, + New beside Edit takes you to its project's table with the window open for another post." },
      { kind: "p", text: "Speak It, at the top of the Brief, fills the window in from what you say: what the post is, its format, when it goes out and who's on it. On a post that's already made, say what to change; it keeps the post's name unless you rename it and adds to the Concept rather than replacing it. Check each field, then Create Post or Save. Each use is one of your [monthly AI requests](/settings/ai/credit-usage)." },
      { kind: "h", text: "The brief" },
      { kind: "p", text: "The Brief has four parts: Details, Concept, Design and Other Fields." },
      { kind: "p", text: "Once a post is made, Cancel, Save, and Save and Close are at the foot of its window on every tab. Save keeps the window open; Save and Close closes it after. Both save what you've changed on any tab: names, dates, the Team, formats, the Concept, links and the project's own fields. Anything kept as versions (the artwork, thumbnail, copy, VO, Text on Image and Notes for Designer) has its own Save button: if one isn't saved, Save and Close names it and takes you to it. Cancel says what would be lost before it closes." },
      {
        kind: "list",
        items: [
          "Details: Post Name, and every Format it goes out as. Social formats (Instagram, Facebook, LinkedIn, YouTube, Pinterest, WhatsApp Status) are offered in Amazon, Print and Events and Other projects too, for a launch or event with posts of its own; Web and Email projects keep to their own formats. A format is optional at first, so an idea or concept can be noted down before it's decided; [the table](project:) shows Add Format until one's chosen, and the Content tab asks for one first. A carousel asks how many slides it has, as does Other Creative Set: 2 to 20 images of any shape on one post, for anything that isn't in the list. Changing an Other Creative to a Set keeps its image as the first.",
          "Live Date: when the post really went live. Frank fills it in itself when it finds the post on the client's Instagram; for anything else, Meta or YouTube ads say, type it in here. It's the date Analytics counts late posts from. A Paid Campaign's table has a Live Date column; any other project's can add it from Columns.",
          "Planned Date and Time, and its Team: as many people from your team as are working on it, picked one at a time with + Add someone, whose list has a search and groups people by team, and taken off with the × on their name.\n\n[The table](project:) lists them all in its Team column, one a line, each with their role in brackets: the role type they picked for themselves (Content, Design, Production…, set in [My Profile](/profile)), unless a role is set for them on that project in its Settings, the cog on [its page](project:).\n\nIf the client has chosen that the post's Team hears about their comments and approvals, everyone on it does.",
          "Language, under Team: English, the other EU languages, Hindi or Hinglish. While it's blank, Frank fills it in from the copy, Text on Image or VO once they're saved (one small AI request a post), and it never changes one you've picked. [The table](project:) has a Language column, and a client's most used languages can be starred in the table's Filters, under Language, to come first in every language picker on its projects.",
          "Collection, under Language, is optional: a label such as Diwali 2027, to find a collection's posts by. Type to find one the client already has, or to add a new one. Each client has one list, shared by all its projects and planners, and a post has one collection at a time. Anyone on your team can add one; Owners and Admins can rename or delete one from the same list, with the pencil and the bin, and whoever made one can delete it. Deleting one takes it off its posts, which stay, and Frank asks first. The project's Settings, the cog on [its page](project:), list them all under Collections: when each was made and by whom, how many posts it's on across the client's projects, and when it was last used.\n\nWhen a collection hasn't been put on a post for over a month, and none of its posts are dated in the last month or still to come, Frank asks whoever made it, and the Owners and Admins, to delete it or keep it. Keep asks again in a month; Later asks tomorrow. Your client can see a post's collection and filter by it, but not change it.",
          "Concept: what's being made and why, and any References, each of which opens when clicked in [the table](project:). Paste an image into the box under References (click it, then ⌘V or Ctrl+V), or drop one in, for up to 8 reference images; only your team sees them.",
          "Design: Notes for Designer, for your team only: one overall note, and one for each slide on a carousel. [Design with Frank](help:design-with-frank), at the foot of the window, can write them with you. A line that starts with a label and a colon (Layout:, Style:, Guardrails:) shows the label as a heading, and lines starting with - as a list; click the notes to type in them.",
          "Notes for Designer are saved as versions, like the copy: Save Notes V1 the first time, then Save to V1 to change it or Save as V2 to start a new one. Earlier versions stay in their tabs, read only. On a new post, Create Post saves them as V1.",
          "Save Concept saves the Concept without the rest of the window; the References, under Notes for Designer, have their own Save References. On a new post they wait for Create Post.",
          "Other Fields: any columns the project adds of its own. Owners and Admins can show any such column somewhere else instead, from Shows in under its name in [the table's](project:) Columns, or for every project of a type in Column Management: in Details, Concept, Design or Other Fields on the Brief, at the end of Production, or after Copy on Content. Wherever it is, Save or Save and Close saves it.",
        ],
      },
      { kind: "h", text: "Production" },
      { kind: "p", text: "The Production tab, between the Brief and the Content, holds the words that go into making the creative." },
      {
        kind: "list",
        items: [
          "Thumbnail Text on Image, for a video post: the words on its cover.",
          "VO, for a video post (a Reel, Video Story, YouTube or other video format): the voiceover script. Only your team sees it.",
          "Text on Image: the words on each slide. In [the table](project:), a carousel's shows each slide's words under its own Slide heading; a single image shows just its words.",
          "Each is saved as versions of its own, like the copy: Save VO V1 (or Save Text on Image V1) the first time, then Save to V1 to change it or Save as V2 to start a new one. Earlier versions stay in their tabs, read only, and [the table](project:) shows the latest VO and Text on Image with their V and the earlier ones on hover. Point at a version's tab and click its × to delete it, as with the copy: deleting the latest puts the one before it back.",
          "Notes for Designer, as last saved on the Brief, read only: they're written and changed on the Brief.",
          "[Draft with Frank](help:write-with-claude), at the foot of the tab, drafts the VO, Text on Image and a video's Thumbnail Text on Image, with conversations of their own.",
        ],
      },
      { kind: "h", text: "The content" },
      {
        kind: "list",
        items: [
          "Creative: one slot per slide, or one for a single image or video, up to 300MB a file. A file dropped in isn't added until you press Save Creative V1 (then V2 and so on); closing first asks if you're sure.",
          "A carousel's slides can come from a PDF: drop it on the slides and each page becomes a slide, in order, the slide count changing to match when you save (up to 20 pages, or 10 for a Meta Carousel Ad). A Series (Instagram or Facebook) has a number of stories, 2 to 20, chosen as a carousel's slides are, each with its own upload and Text on Image box; a WhatsApp Status has 1 to 20. A Static Story or Video Story is a single piece.",
          "Final Asset, straight after the Creative: a link to where the finished creative is, such as its Google Drive folder. Save Link keeps it, and the saved link under the field opens it. With the field emptied, Remove Link takes it away. Once it's in, [the table's](project:) Creative column and the post (under its versions) show a green Final Asset button that opens it, or tick Final Asset in Columns to give it a column. Your team only; clients never see it.",
          "Thumbnail, for a video post: the cover the platform shows before the video plays, after the Final Asset. Drop or choose a JPG, PNG or WebP, or pick a frame from the video, which opens it right there (Use This Frame puts the frame in the slot), and press Save Thumbnail V1, then V2 and so on; earlier ones stay in their tabs. A frame is as sharp as the uploaded video, up to 720p, so upload an image for a full-resolution cover. On the post's page, Use as Thumbnail in [Fullscreen](help:fullscreen-safe-zones) saves a paused frame the same way. Saving one doesn't move the post's stage. Its words are on the Production tab. On the post's page the thumbnail is the video's cover in the phone until it plays, its version picked between Creative and Copy; your client sees it there too, and as the same cover on review links.",
          "Final Thumbnail, for a video post, after Final Asset: a link to the finished thumbnail, saved as Final Asset's is. [The table](project:) and the post show a Final Thumbnail button with Final Asset; with no link saved, it downloads the post's latest thumbnail from Frank. Your team only.",
          "A Meta ad (Feed, Stories / Reels or Carousel Ad) can have several captions and headlines, to test against each other. A new ad starts with one of each, Caption A and Headline A; Captions and Headlines on its Brief choose how many, up to 10 of each (in a Paid Campaign planner they're there from the start, before a format is picked). Draft with Frank writes them all, each with its own angle on the same offer, and Frank's checks look at each one, saying which a point is about.\n\nThe phone shows A. To show another, pick it in Versions, under Caption and Headline: the copy comes into view, and a video that fills the phone steps back to show it. Reset puts back A. Review links have the same Versions menu. A Paid Campaign's table has a column for each, with a dash past a post's number, and a duplicated post keeps its numbers.",
          "Stories are Static Story, Video Story, Series - Static or Series - Video/Static, for Instagram and for Facebook; tick both when a post goes to both. Pinterest's formats say what the Pin shows: Abstract Product Static, Model Static, Product Static, Model Video, Product Video, Mix Media Video or Mix Media Static.",
          "A post made before 23 Dec 2026 may still say Instagram Story, Facebook Story or Pinterest Pin. It works as before. To change it, open its Format, tick one of the new ones and untick the old, under No longer offered here.",
          "Ad formats are listed under their platform: Meta, Google and LinkedIn. Google's are its common creative specs (Static and Video, each Square, Landscape, Portrait or Vertical), its display banners (Medium Rectangle to Mobile Banner), each with its size beside it, and the Responsive Search Ad, words only. A banner is shown on a web page at no more than its own width.",
          "Copy: the caption and anything else the formats need. Save Copy V1 for the first version. After that, Save to the current version (Save to V1, say) puts your changes into it, offered only while nobody has commented on it, and Save as the next (Save as V2) makes a new one. Each is greyed until there's a change to save.\n\nCopy Caption, under the caption, copies it with its line breaks and paragraphs, ready to paste into Instagram or another platform.",
          "WIIFM Direction: each time copy is saved, Frank lists what's working in it, in 3 to 5 short points, each naming the psychology principle or bias the copy uses (curiosity gap, loss aversion and so on) and the words that use it. It never lists what isn't working.\n\nOn [the table](project:), Copy Caption and Copy WIIFM copy either one, ready to paste. They're for your team: a client's table has no Copy, Add or Update buttons.",
          "Check Creative, on the Checks tab: Frank reads each slide of the latest artwork and compares it with that slide's Text on Image, saying slide by slide whether it matches or what's different (missing or changed words, misspellings, wrong numbers). It needs the artwork uploaded and the Text on Image saved, uses one AI request from your [monthly allowance](/settings/ai/credit-usage), and needs a Claude model ([Settings → AI Governance → Drafting Model](/settings/ai/drafting-model)). It reads what's uploaded to Frank, not the Final Asset link. Acknowledge each thing that needs fixing or Ignore it, then Add To Comments fills a comment box with the acknowledged ones, to edit and post.",
          "On a video post (a Reel, Short, YouTube video or a single video Story), Check Creative reads a frame every 2 seconds, leaving out frames where nothing changed, and up to 30 in all (a longer video's spread evenly), plus the thumbnail. It checks the words on screen against the Text on Image and the thumbnail against its Thumbnail Text on Image, then gives Frank's view of the video: the hook, story flow, pacing, whether it works with the sound off, whether text stays clear of the app's buttons, the brand and the call to action. It can't hear the sound, so it goes by the VO script. It's still one AI request, and Text on Image isn't needed for Frank's view. Check Design reads up to 10 of the frames and the thumbnail.",
          "Check Design, on the Checks tab: Frank compares the latest artwork with this client's last 10 Approved or Live posts, saying whether the logo is about the usual size and in the usual place, whether the fonts match (the brand's own fonts when they're written in [the client's Knowledge](client:/settings/knowledge), otherwise the earlier posts), and whether the visual hierarchy works: alignment, size, proximity and spacing. Sizes are judged by eye, roughly, not measured. It uses one [AI request](/settings/ai/credit-usage), needs a [Claude model](/settings/ai/drafting-model), and has the same Acknowledge, Ignore and Add To Comments.",
          "While any check runs, it says Frank is checking. Once its result is in, Add To Comments opens a comment box under it, already filled with the result. Edit the words if you like, leave it Private or switch Private off for the client to see, then Post. A long comment on the post is cut to its first lines, with Read More to open it.",
          "Check Brand and Check WIIFM, at the top of the Checks tab, each have a Draft With Frank button beside Add To Comments once they find something to fix. It opens Draft with Frank with those pointers in its message box (not the ones found fine). Edit them if you like, then Send: Frank reviews your copy with them and writes better versions to Use. Each message uses one [AI request](/settings/ai/credit-usage).",
          "Check VO and Text on Image, on a video post's Checks tab under Check WIIFM: opens the VO and the Text on Image side by side, and Frank says whether they communicate the same thing. Each mismatch gets a note, marked Wording (a fact that differs, such as a number, name, price or place) or Meaning (a point one makes that the other misses, undercuts or changes). It checks what's written in the window, saved or not, and each check or Check Again uses one [AI request](/settings/ai/credit-usage). Any model can run it.",
          "Check the Month, at the foot of the Checks tab in a Content Planner: Frank reviews the direction of the month the post goes live in, across all of that project's posts for the month, against [the client's Knowledge](client:/settings/knowledge) and [that month's strategy](client:/settings/strategy). It reads the posts' concepts, copy, Text on Image and VO (not their artwork), and leaves out posts on a hidden status and Knowledge notes still reading Pending. You get a verdict (On track, Drifting or Off track), what of the strategy the posts carry and miss, where they fit the brand and fall short, the mix of formats and themes across the month, risks, and suggestions for the rest of the month. The month's first review is kept for your team, so opening it again costs nothing, and it says when the month's posts have changed since. Run Again writes a new one, using one [AI request](/settings/ai/credit-usage), shown but not kept until you press Save, which replaces the saved review. Clients never see it.",
          "Check Brand and Check the Month can be kept and shared. After Check Brand runs, Save keeps it as the post's saved check (over the last one); opened again, it shows the saved check, the copy version it was checked against, and a note once the copy has changed. Share to Slack posts the saved check to the project's Slack channel, naming the post, with the findings to fix (or the month's verdict) and a button that opens the post's Edit window on that check; sharing a check not saved yet saves it first. It needs Slack connected and a channel picked in the project's Settings.",
        ],
      },
      { kind: "h", text: "Proofreading" },
      { kind: "p", text: "Each time copy, a VO, Text on Image or Thumbnail Text on Image is saved, Frank proofreads what was saved, by your workspace's [proofreading rules](/settings/knowledge/proofreading) and following the client's [Tone of Voice](client:/settings/knowledge). Its suggestions are listed under the field, each with Fix, which puts it into the editor for you to save, and Ignore, which hides it for good on that version; Fix All does them all. Nothing changes until you choose, as some things are meant to be the way they are." },
      { kind: "p", text: "The rules are in [Workspace Settings → Knowledge → Proofreading](/settings/knowledge/proofreading), each with a switch: spelling, grammar, punctuation, full stops at the end of sentences (the last in a paragraph too, but not after headings, list lines or hashtags), British or American spelling, names as the brand writes them, capital letters, paragraph spacing, spaces, repeated words, hashtags, no em dashes, no colons and no AI-sounding phrases. Owners and Admins can add rules in their own words, and Preferred Words that are always written one way." },
      { kind: "p", text: "Each proofread is one of your workspace's [monthly AI requests](/settings/ai/credit-usage), your own rules included. Capitals, spaces, repeated words, repeated hashtags, paragraph spacing and Preferred Words are checked without AI, and checked again as you fix things, so with every AI rule off a save uses none." },
      { kind: "p", text: "Saving shows each step: compressing a video, uploading, then saving the version. Keep the window open until it says the version is saved." },
      { kind: "p", text: "A file goes up in pieces, so if the connection drops, Frank carries on from where it was once it's back; if it still can't, the reason shows under Save." },
      {
        kind: "note",
        text: "Earlier versions stay in each section's tabs, read only, and can be deleted if nobody has commented on them.",
      },
      { kind: "h", text: "The table" },
      {
        kind: "list",
        items: [
          "Columns, above [the table](project:), chooses its columns: tick one to show or hide it, and drag it to move it. Made by says who added each: Frank, one of your team by name, or Project Type for one that came with the project's type. Not recorded means it was added before Frank kept this. Owners and Admins can also rename a column (for the whole project) and add the project's own with + Add Column: Single Line Text, Large Text, Number, Date, Dropdown, Multiple Choice (any number of its options ticked), Checkbox or Links (any number, each opening in a new tab). Collection is there to tick, and is hidden until you do; click its cell to choose one. Final Asset and Final Thumbnail are there to tick too, for your team only: each shows its link in a column of its own, in place of the green button under Creative. A column of the project's own is as wide as its name and its buttons, so nothing in it is cut off; drag its edge to change that. A post's own columns are filled in on its Brief, under Other Fields. Which columns show, and their order, belong to the view you're on: the tabs above the table, with + to add another. Pin View, in a view's ⋯ menu, pins it for you alone: it moves to just after Main, with a pin, and the project opens on it. One view a project; Unpin View puts it back. Drag a view's tab to move it among the others: anyone on the team can, and the order is the same for everyone on the project. Main stays first, with your pinned view straight after it for you. Until they're dragged, views sit in order of name, and one added later goes after them.\n\nSave View keeps the columns, filters and sort on a view. A view can be Private, yours alone, with a lock on its tab: tick Private as you save it, or use Make Private in its ⋯ menu. [My Profile → My Views](/profile) puts a view you've made on your other projects too (or + beside the tabs adds one); it stays one view, so a change saved on any shows on all. Only a view's maker or an Owner can rename it, delete it or take it off a project; anyone on the team can save columns and filters over a shared one.",
          "Filters, above [the table](project:), narrows it: Status (with Show Hidden, for posts on a status that hides them), Language, Collection (any of those on the project's posts, the latest used first, with a search, or No Collection; there once a post has one), Platform and Format, each with any number ticked (in Format, Post includes Pinterest Pins, Story includes Series and WhatsApp Status, Reel includes YouTube Shorts, and Ad is any Meta, Google or LinkedIn ad; Other, in both, is anything else, or a post with no format yet; one goes grey when nothing ticked in the other list goes with it, as YouTube Video does with YouTube unticked, and WhatsApp with Story unticked), Media (Video or Static; a Story that can be either, such as Series - Video/Static, shows under both), Show (Active to begin with, Archived, or All, with archived ones faded), and Creatives and Copy (posts with or without them). Together, Platform, Format and Media find one kind of post: Instagram, Story and Video lists Instagram's video Stories. Changing them asks to save the view; Cancel beside Save puts it back.",
          "It opens on this month. When this week runs into the next one, as 28 December to 3 January does, it opens on next month instead, if anything is planned from today on: that table starts with this week, so what's coming up is there. Today goes to the same place, and the arrows to any other month.",
          "Sort, beside Filters, orders the table by Planned Date (to begin with), Post Name, Status, Internal Feedback (your team only) or Client Feedback, either way; clicking one of those headings does the same. By feedback goes by the date of the latest open comment from that side, newest first to begin with; posts with none open come last. An up and down arrow marks a heading you can sort by; once the table is in its order, a single arrow shows which way. Sorting by anything but the date shows the month as one list.",
          "Tick posts to act on them together: give them all a Collection (or take it off with No Collection), Archive or Restore them, or Duplicate them, each copy named “(Copy)” and keeping its status, dates, team, brief, language and collection, without its artwork, caption, Text on Image or VO.",
          "A row has a hint of green once its post is Approved or Live, and of red if it's in Cancel (or on a status that hides its posts). It deepens a little as you point at it. Owners and Admins can change both colours in [Customisation](/settings/general/customisation), on plans that include branding.",
          "A post's formats are coloured: green for video, rust for static, orange for a Story that can be either, such as Series - Video/Static.",
          "Table, Timeline, Board and Calendar, together beside the month, show the same posts four ways. The top of the page stays put as you scroll the posts, the Table's headings and the Calendar's weekdays with it; on the Board, each column scrolls on its own under its heading. Board, for your team, puts them in a column for each stage, Concept to Cancel, under their statuses' headings; tick 0. Idea in Filters, Status to add Ideas. Drag a card to another column, or onto a status, to move it, just as its status pill would; out of Concept, Frank asks to approve the Concept first. An Idea stays in Idea until it has a date. Click a card to open it.",
          "Timeline, straight after Table, runs the month's days down one line, each day's posts side by side under its date, each with its format and status. It opens at today, outlined in blue. A planner's goes by Planned Date, a day's posts in the order they go out with their times; three days or more with nothing planned are counted between the dates, and a post whose time has passed without being Approved says Overdue, both to your team only. A Project's goes by Due Date, a day's posts in order of name; a week or more between two dates says how many days it is, and a post past its Due Date and not yet Approved says Overdue, to your team only. Each creative shows whole, in its own shape; point at it to see it larger. A creative with more than one version has its number, such as V3, and two plain cards behind it, however many there are; with one version it stands alone. Click one of those, the cards behind it or See Versions beside it (they turn blue), to open its versions: the oldest stays where it is and the newer ones slide out to its right, the latest last. Point at any to see it larger, or click it to open the post. When there are more than fit, scroll sideways for the rest. Close Versions, after the last one (a cross on a phone), closes them, as do Esc and a click anywhere else. A creative with one version, and any post's name, opens the post at once. The latest six slide out; the rest are on the post's page. Your client has the Timeline as well. Posts with no date yet sit at the foot, for your team only.",
          "Nothing is typed straight into a cell. Each cell has its own Edit button, or Add when it's empty (Add Date, Add Team, Add Notes…), with an arrow, which opens the post's window at that field.",
          "The Creative column shows the latest artwork in a small phone with its file name under it (a video's thumbnail if it has one); hover it to see it larger, a video's thumbnail in place of the video.",
          "Internal Feedback shows your team's latest open comment, private or public, with who said it and when above it; only your team sees the column. Client Feedback, after it, shows the client's latest open comment the same way. Show All under either lists every comment from that side, newest first, on hover. For the client, while the post is in Concept or Client Review, the cell has a Write Feedback box (Enter or Post adds it as a comment on the post; Shift+Enter for a new line) and Add Feedback, which opens the post with its comment box ready, with Approve Concept beside it while a concept waits. Every project has both columns, a Web, Email, Amazon or Print and Events project as much as a Social Media planner; on those they sit last, after the project's own columns, until moved.",
        ],
      },
      { kind: "h", text: "A post's page" },
      {
        kind: "list",
        items: [
          "The project's name with a back arrow, above the section icons on the left, takes you back to [the table](project:) on that post's month, its row brought into view and lit for a moment, so you don't have to scroll to find it. On a phone the name at the top of the post does the same with its card.",
          "A post that goes out in several formats has a switch above the phone to show it as each one.",
          "Where there are no words yet, the phone says No copy yet, with Write Copy on the line under it for your team.",
          "Social posts show in a phone. A web page (Landing Page, Website Banner / Hero, Blog Header) shows in a desktop window, 1440 wide like a laptop's browser, as wide as fits and as tall as your screen allows: a page longer than the window scrolls inside it, the browser's bar staying at the top. Everything else (Amazon, email, print, slides, Other Creative) is shown on its own, whole, in a thin grey border, with any copy that goes with it underneath. A long email sits at its real 600px width and scrolls inside its border. Fullscreen makes any of them as large as your screen allows. Only social posts have a Feed, beside Brief and Content: a web page, an email, a listing or print has none, here or on a review link.",
          "Fullscreen, at the top right of the post, shows the phone over the whole window, as large as it fits, for a video or artwork that's too small on a laptop. The post plays and steps through its slides as usual. It opens with the comments folded into a tab at the right, showing how many are open: click it, or press C, to read and write them there, and Pin and Area work there too. The page keeps its own choice. Esc, the close button at the top right, or a click outside it closes it. For your team it also has [Safe Zones, Feed Crop and Use as Thumbnail](help:fullscreen-safe-zones).",
        ],
      },
    ],
  },
  {
    id: "fullscreen-safe-zones",
    title: "Check a Post Full Size: Safe Zones and Feed Crop",
    category: "posts",
    audience: "team",
    summary: "See where the platform's own buttons and words will cover the artwork, and pick a video's thumbnail from a frame.",
    blocks: [
      { kind: "p", text: "Fullscreen, at the top right of a post's page, shows the phone over the whole window, as large as it fits. At its top right, your team has tools for checking the artwork as the platform will show it: Safe Zones, Feed Crop on a Reel, and Use as Thumbnail on a video. Each shows only on the formats it's for." },
      { kind: "h", text: "Safe Zones" },
      { kind: "p", text: "Safe Zones Off turns them on. The areas the platform covers with its own buttons and words are shaded and named, and the area that's clear for text is outlined in dashes. Safe Zones On turns them off again, to see the post as it is. They're off each time a post opens, and stay as you set them while it's open." },
      {
        kind: "list",
        items: [
          "Instagram Reel: the top (back and create), the buttons down the lower right, and the name and caption over the foot. The clear area is an L around the buttons.",
          "Instagram and Facebook Stories and WhatsApp Status: the account and progress bar at the top, and the reply bar at the foot. Just inside each, a good zone, shaded lighter: fine for text, though the middle is best.",
          "Meta Stories / Reels Ad: no-go zones across the top and the foot.",
          "YouTube Short: search and menu at the top, the buttons down the right, and the channel, title and audio over the foot.",
          "Instagram Post: a margin around the edges.",
          "Instagram Carousel: a strip down the right, for the slide count and the buttons.",
        ],
      },
      { kind: "p", text: "On a video they stay over it while it plays, so every line of text on screen can be checked all the way through. Play, pause and the timeline work as usual underneath, and the zones follow the video when it fills the phone." },
      { kind: "h", text: "Feed Crop" },
      { kind: "p", text: "On an Instagram Reel, Feed Crop Off turns it on: it darkens what a follower doesn't see when the Reel shows in their feed, which keeps only the middle of the video (1080×1440 of its 1080×1920). Use it on its own or with Safe Zones." },
      { kind: "h", text: "Use as Thumbnail" },
      { kind: "p", text: "On a video post, pause on the frame you want (the arrow keys step a frame at a time), then choose Use as Thumbnail. It shows the frame, and Save as Thumbnail saves it as the post's next thumbnail version (V2, say). It's dimmed while the video plays." },
      { kind: "note", text: "Safe Zones follow Instagram's and YouTube's own guides, and are close rather than exact: check anything tight on a real phone. Clients see Fullscreen without them." },
    ],
  },
  {
    id: "artwork-after-live",
    title: "Artwork After a Post Goes Live",
    category: "posts",
    summary: "Approved posts' original artwork is removed 7 to 28 days after going live, as each client is set; a small copy, the copy and comments stay.",
    blocks: [
      { kind: "p", text: "To keep your storage free for work in progress, an Approved post's original artwork is removed some days after its live date, every version's. It's 7 days unless the client's Preferences ([Client Settings → Preferences](client:/settings/preferences)) say 14, 21 or 28." },
      { kind: "p", text: "Each image keeps a small, low-res copy in its place, marked on the post: Original removed on (the date). This is a low-res copy. Videos, GIFs and SVGs, and images uploaded before 2 November 2026, have no small copy and go entirely. The post, its copy and all its comments stay." },
      {
        kind: "list",
        items: [
          "Once an Approved post has gone live, its page says the day its artwork will be removed, so there's time to keep a copy.",
          "Posts that aren't Approved keep their artwork, whatever their date.",
          "On a review link, a post with no artwork left says Artwork removed, with the copy and comments still there. Its list says how many days the client keeps artwork, beside Approved.",
        ],
      },
      { kind: "h", text: "Posts with no live date" },
      { kind: "p", text: "An Approved post with no live date, in a [Project](assets:) say, isn't removed on its own unless [the client's Preferences](client:/settings/preferences) say to remove it. Otherwise, the same number of days after its due date, Owners and Admins get a notification under the bell in the header." },
      { kind: "p", text: "Opening it shows the post with Keep Artwork or Remove Artwork. Keep is for good: you won't be asked about that post again." },
    ],
  },
  {
    id: "project-health",
    title: "Project Health",
    category: "posts",
    audience: "team",
    summary: "How a project's month is going, out of 100, against the rest of your workspace.",
    blocks: [
      { kind: "p", text: "A project's health is one score out of 100 for a month, set against your whole workspace's posts that month: level with the workspace scores 75, better is higher, worse is lower. It shows on [the project's page](project:), after Settings, for the month you're looking at, and in the Health column on [the client's page](client:), for this month. It's for your team only." },
      { kind: "p", text: "Green is 75 or more, amber 55 to 74, red under 55. A month with no posts planned has none: a dash on the client's page." },
      { kind: "h", text: "What it's made of" },
      { kind: "p", text: "Point at the score for its parts: each with the project's figure, the workspace's and its own score. Only the parts with something to measure yet count, weighed as below." },
      {
        kind: "list",
        items: [
          "Approved on time (40%): of the posts due so far, how many were approved by their planned date (or due date, in a Project).",
          "Sent ahead, as promised (15%): how many were sent to the client as far ahead as promised: the client's lead time, 28 days unless set.",
          "Approved first time (15%): of the posts approved, how many took one version each, with no changes asked.",
          "Rework (10%): artwork and copy versions redone, per post. Fewer is better.",
          "Client comments (10%): the client's comments, per post. Fewer is better.",
          "Negative feedback (10%): the share of comments that read as negative. Less is better.",
        ],
      },
      { kind: "note", text: "It counts the posts planned in the month, from the same figures as [Analytics](/settings/analytics)." },
    ],
  },
  {
    id: "client-report",
    title: "A Client's Report",
    category: "clients",
    audience: "team",
    summary: "What you delivered, what's waiting on the client, what's next and how their Instagram grew, for a call.",
    blocks: [
      { kind: "p", text: "On a computer, open one of the client's projects and choose Report (the bar chart icon, beside Settings) at the top. Only your team can open it, never the client. It shows nothing about your team's own pace or rework, so you can share your screen." },
      { kind: "p", text: "It opens on the current month so far for that project. Project picks another of the client's projects, or all of them; Month opens any month's report already generated. The X at the top right goes back to the project." },
      {
        kind: "list",
        items: [
          "What We Delivered: a Content Planner's approved posts, on the day they went live (or their planned day, until Frank knows), each with how it did. Other projects' work is listed under them, on the day it was approved. Across all projects, the card at the top counts planner posts against the posts a month in the client's contract.",
          "The second row of numbers: how the month's Content Planner posts did together, beside the month before. Engagement adds up the figures Instagram gives Frank, which today are likes and comments; it says how many of the posts have them. The row shows once at least one post does.",
          "Waiting for Approval: what's in Client Review now, and anything past its planned date. Work they've asked for changes on is back with you, so it isn't here.",
          "What's Next: next month's objective and themes, and work planned for the next 30 days. Point at a post in this list, or in Waiting for Approval, to see it, as in the table's Creative column.",
          "Our Strategy: the objective, key messages, themes, offers and key dates from the client's Monthly Strategy. Its Notes and your workspace's own fields are never shown.",
          "Month by Month: this month beside the two before it, with likes, comments and the two together. Where only some of a month's posts have figures it says so, as the total and average come from those alone. What Worked: how each type of post did, and the three posts with the most engagement.",
          "Cancelled posts aren't in a report at all: any in 7. Cancel, or on a status set to hide its posts in [Settings → Statuses](/settings/general/statuses).",
          "Instagram Growth: a chart of the month, for Social Media planners. Choose Followers, Engagement, Likes or Comments above it. Followers are the account's, day by day; the others are the posts', on the day each went out, and only show once a post has figures. Frank saves the count once a day from when [their account is connected](help:connect-instagram), so growth shows after two days. Move along the line for a day's figure, or open Every day's figure. A PDF has whichever you've chosen.",
        ],
      },
      { kind: "h", text: "Generate Report" },
      { kind: "p", text: "Once a month is over, its report can be generated: the card at the top says which month, and there are no dates to pick. Generate Report writes everything in one go, which can take a minute or two:" },
      {
        kind: "list",
        items: [
          "Executive Summary: the month in two short paragraphs.",
          "Insights: three to five things that stood out.",
          "How the posts delivered on the month's strategy, if one is filled in, and why the best posts worked.",
          "What We Recommend: what to make more of, change or try next, once at least two of the month's posts have figures.",
          "An analysis of each Content Planner post, from its artwork, caption, figures and [the client's Knowledge](client:/settings/knowledge).",
        ],
      },
      { kind: "p", text: "The card says how many of your workspace's [AI requests](/settings/ai/credit-usage) it will use: one for the summary, Insights and strategy, one for What We Recommend and why the best posts worked, and one for every eight posts. A month with 12 posts uses four. The page itself uses none, and nor does opening a report again." },
      { kind: "p", text: "Each project has one report a month, and so does All projects. It's kept in Month for good, with the figures as they were the day it was generated, so it always reads the same. If Frank couldn't write part of it, Finish Report writes just that part. Edit changes any of Frank's words." },
      { kind: "note", text: "Only the month that's just ended can be generated, so generate November's before the end of December. Anyone on your team who can see the report's projects can open it, and nobody can delete it." },
      { kind: "h", text: "Download it for the client" },
      { kind: "p", text: "Open a generated report and choose Download PDF, then Save as PDF in the window that opens. It's the same report, on A4, with a cover carrying your logo and the client's. Buttons and empty sections are left out, and every post is included. Read it through first: Edit changes any of Frank's words, and the PDF has your version." },
      { kind: "note", text: "A report generated before December 2026's update has fewer sections. Finish Report adds the summary, the strategy and why the best posts worked, and keeps what's already there." },
      { kind: "h", text: "How Each Post Did" },
      { kind: "p", text: "In What We Delivered, each Content Planner post that went out in the month has a card: its artwork, caption, date and figures, and a link to it on Instagram once Frank has found it there. Order puts the newest first, or the ones with the most likes, comments, saves and shares." },
      {
        kind: "list",
        items: [
          "Likes and Comments: read from Instagram once a day, for posts Frank found on the client's connected account in the last 120 days.",
          "Views, reach, saves and shares: Frank can't read these yet. There's nothing to type in; they'll show by themselves, here and in the numbers at the top, once Instagram lets Frank have them.",
          "Average: the client's own average over the 90 days before that post, from posts in the same format when there are at least three, otherwise from all their posts.",
          "Engagement rate: likes, comments, saves and shares as a share of accounts reached. It shows once Frank can read all five.",
        ],
      },
      { kind: "p", text: "Frank finds a post on Instagram by its caption, so one edited while posting can be missed. Its card then says so: choose Find on Instagram, pick the post from the account's own (the nearest to its date come first) and choose Match Post. Its likes and comments come in at once and are read every day after that. Picked the wrong one? Change, beside See on Instagram, picks another, or Unmatch takes it off. Do this before you generate the month's report, as a generated report keeps the figures it was made with." },
      { kind: "p", text: "In a generated report, each card has Frank's analysis too. The artwork shown is always the post's latest, or Instagram's own picture where Frank has cleared the artwork. Frank looks at artwork only when your Drafting Model is a Claude one, and at a video's thumbnail rather than the video." },
    ],
  },
  {
    id: "other-content",
    title: "Track a Project",
    category: "posts",
    summary: "Deliverables with a due date and a planned date.",
    blocks: [
      {
        kind: "p",
        text: "Projects suit one-off pieces: ads, listings and other deliverables that go live somewhere rather than on a posting schedule. Each piece is an asset, named in [the table's](assets:) Asset Name column, and New Asset adds one.",
      },
      {
        kind: "list",
        items: [
          "Each asset has a Due Date, when the work is due, which sorts [the table](assets:) into weeks and places it on the calendar; an asset without one is an Idea.",
          "Its Planned Date is when it goes live. Live, late and when Approved artwork is removed all count from it.",
          "Notes for Designer are set in the asset's window, and an asset with several images has one for each. They're your team's only.",
          "The table also shows Principles. As in every table, each cell's Edit or Add button opens the asset at that field.",
        ],
      },
    ],
  },
  {
    id: "send-for-review",
    title: "Send Posts to Your Client for Review",
    category: "reviews",
    summary: "Share a review link at any status, for your client or your team.",
    blocks: [
      {
        kind: "steps",
        items: [
          "Choose Share on a post's page, at any status, then Create link, for this post or several.",
          "Under Link Settings, choose when it expires (in 7, 14 or 30 days, or never), whether it needs a passcode, and what the client can do with it.",
          "Copy it as Link Only, or with a message to send: Link + Instructions (no account needed, open it, pick your name, comment, Approve; an optional login) Link + Request (the post or project named in quotes, the link on its own line, and a short ask to comment or approve), or, for several posts, Link + Post List, which lists every post by name. Approve is left out when the link can't approve. The one you chose greys out with Copied once it's on your clipboard. Hover a button to read its whole message first.",
          "Send the link to your client, or keep it for your team. It's up to you.",
        ],
      },
      { kind: "p", text: "From a Project, the window and its messages say assets rather than posts (Current Asset, Multiple Assets, Link + Asset List), its assets are ticked in a list rather than a feed grid, and a link's account line offers Open Your Projects rather than a content planner." },
      {
        kind: "note",
        text: "Your client comments, asks for changes and approves (if you allow it) only while a post is in Client Review. Before that they can read it, under Not ready for review yet, and after it the link is theirs to read.",
      },
      { kind: "h", text: "Share a Table" },
      { kind: "p", text: "Share at the top of a project's Table gives the Table's own link, for clients who sign in to Frank. Copy it as Link + Instructions (open it, log in with the email you were invited with, comment in the table's Client Feedback column, or open a post and comment there), Link + Review (a short ask to log in and comment) or Just Link; hover a button to read its whole message first. Both say what the link opens on: the month if one's picked, concepts when only Concept is, and one post or several (“Your Dec concepts for Content Planner are ready for review”). Statuses Shown When It Opens picks which statuses the Table's filter starts on, and Month It Opens On which month it opens at (the months with posts, each counting those on the statuses picked; by default, whatever month it's opened in, on a phone too); the link carries them. Anyone signed out is asked to sign in first, then lands on the Table. Only people on the project can open it; anyone else is told it isn't available. Owners and Admins see, in the same window, who at the client can open it." },
      { kind: "h", text: "Your team on the link" },
      { kind: "p", text: "Along its top, a link has a header like Frank's own: the logos, the client and project, Help, and Sign in, which brings you back to the link. Signed in, your picture there holds who you are, Open in Frank and Sign out, and the comment box says who you're commenting as." },
      { kind: "p", text: "Every link has Log In, at the foot, under Optional; signed in, it's Open Your Content Planner instead. Signing in brings you back to the link. Anyone on your team who's signed in to Frank on that phone or computer sees the post's own comments on the link, Private ones too, and comments as themselves, with Private, On behalf of the client and @mentions, as on the post's page. There's no Approve for the team on a link; approve from the post's page." },
      { kind: "p", text: "A link opens on the post or posts you sent it for, under Sent for review, even once the client has commented. Every link also lists the project's other posts in Client Review, after them, under Also waiting for your review. A post the client has already given feedback on is left out of that list until your team adds a new version of it. Links are named for the client and the post, or the project when they're for several." },
      { kind: "p", text: "Approved posts come last, from recent days only (14 by default; set in [Workspace Settings → General → Preferences](/settings/general/preferences)), though a link always keeps the posts it was sent for. Each post shows its date above its name." },
      { kind: "h", text: "What your client sees" },
      { kind: "p", text: "It's one link for every device." },
      { kind: "p", text: "Brief, Content and Feed sit at the top right on a phone, and in the menu beside the post on a computer. Brief shows the post's brief as a Client reads it in Frank: its name, content type, format, dates, team, concept, references and text on image. Notes for Designer stay your team's." },
      { kind: "p", text: "On a phone it fills the screen like a post, scrolling down to the comments. On a computer the post sits in a phone, sized to the window, with the caption scrolling inside it." },
      { kind: "p", text: "With [the client's Instagram](client:/settings/instagram) connected there's a Feed view of their real grid too." },
      { kind: "p", text: "An approval counts once, however many times it's pressed." },
      {
        kind: "p",
        text: "[People](client:/settings/people) you've invited as Clients of that client are listed under Who are you?, so they can comment under their own name straight away, before they've accepted their invite and after it expires. On the client's Team page, a Client who hasn't made an account yet is marked No account yet. Only they can comment on a link.",
      },
      { kind: "p", text: "On the link your client is told what to do first: Pick your name. Comment + Post or Approve, above the name list (on a computer, its \"i\" says how to pin a spot or box an area), then the comment box and Approve. Last, under Optional: Want all of their posts in one place? Create Account or Log In; they don't need one to comment or approve. Once they're signed in, those are replaced by who they're signed in as and Open Your Content Planner, their planner for that client. There's no Close: a browser won't let a page close a tab it didn't open. Create Account opens a window with their email filled in (from the name they picked, or asked for in the window) to choose a password (one box, with Show); Frank then emails them a link, and logging in with that password from it activates the account and brings them back to the link, signed in, with a link to their content planner. Both the email and the password are needed, so nobody else can switch on their account by picking their name. Someone who already uses Frank keeps their own password and just gets the link. Not sent twice within a minute. Someone who has already joined is asked to log in instead." },
    ],
  },
  {
    id: "signed-in-or-link",
    title: "Signed In or Using a Review Link",
    category: "reviews",
    audience: "client",
    summary: "What changes when you sign in to Frank, compared with opening a review link.",
    blocks: [
      {
        kind: "p",
        text: "Your agency can send you a review link, which opens without an account, or invite you to sign in to Frank. Both show you posts and let you comment. Signing in puts all of your posts in one place, with more ways to give feedback.",
      },
      { kind: "h", text: "On a review link" },
      {
        kind: "list",
        items: [
          "Opens on any phone or computer without signing in, with a passcode if your agency added one. A link stops working after a time your agency sets; it then says it isn't available.",
          "Shows the posts it was sent for, then the project's other posts waiting for your review, then recently approved ones. Posts not ready yet are under Not ready for review yet, to read.",
          "Pick your name under Who are you? and comment as that name.",
          "Comment only while a post is in Client Review, and approve if your agency allows approving on links.",
          "Comment in words, with the moment kept on a video, or place a pin or mark an area on the artwork first. Give any comment a thumbs up or down. No replies, and no marking it done. You can edit or delete your own comment from the same browser while the post is in review.",
          "Brief, Content and Feed, as signed in.",
        ],
      },
      { kind: "h", text: "Signed in to Frank" },
      {
        kind: "list",
        items: [
          "Every project of yours, each in a table by month, with Table and Calendar views, and each post's own page.",
          "You comment as yourself, with your photo, or your brand's logo until you add one in My Profile.",
          "Comment in Concept as well as Client Review: Approve Concept on a post's concept, and Approve when it's in Client Review, if your agency has given you approval rights on the project. Without them you can still comment.",
          "Pin a spot on the artwork, mark an area, or select words in the caption to comment on just those. Reply to, edit, delete and mark done your own comments, give any a thumbs up or down, and filter them. Deleting your own leaves any replies under it, marked Comment deleted; Owners can delete anyone's, replies and all.",
          "Give feedback straight from the table, in its Client Feedback column.",
          "Read your brand's Knowledge (Discovery and Strategy) and its Strategy Overview on your client's page.",
          "Search for a project or page, and set your photo in My Profile.",
        ],
      },
      { kind: "h", text: "Moving between them" },
      {
        kind: "list",
        items: [
          "On a link, under Optional: Create Account or Log In. Once you're signed in, the link shows who you're signed in as and Open Your Content Planner.",
          "On a link you still comment by picking your name, even when signed in.",
        ],
      },
      { kind: "note", text: "Neither shows your agency's private comments, or any other client's work." },
    ],
  },
  {
    id: "comments",
    title: "Comment, Pin, Done and Close",
    category: "reviews",
    summary: "Talk about a post right where the point is, and approve its Concept.",
    blocks: [
      {
        kind: "list",
        items: [
          "Comments are Public, seen by the client, or Private, for your team only.",
          "Each name says whose side it's from: Rajesh Rana (No Fluff) for your workspace, Parth Dogra (Casa Carigar) for the client, review link guests included.",
          "Pin or Area, above the comment box: drop a pin or mark an area on the artwork, in Fullscreen and on a phone too, then type what it's about in the comment box. On a video, a comment made while it's paused is made at that moment, which the comment box says (Add a comment at 0:21…).",
          "Click anywhere on a video to play or pause it; the play button shows in the middle as you point at it, or, on a phone, until you first play it and then for a moment as you tap. Under it, Back 10 seconds, the timeline (click or drag anywhere along it; a playing video plays on from there), with a mark for each comment made at a moment (point at one to read it; click it to go to that moment, bringing the comments back if they're hidden), and the time. A Reel or a Meta ad's video opens filling the phone's screen, as in the app; Collapse, at its top right, shows it as a post with its caption.",
          "Select words in the caption, or in an ad's caption or headline, to comment on just those; the comment names which, such as Caption B. They go to the comment box too, and × takes them off.",
          "Speak, beside Pin and Area (beside Post on a phone): tap it, speak, and your words appear as you talk; Stop when you're done, check them, then Post. For your team Frank tidies the words (punctuation, capitals, the ums and repeats) without changing what you said, using one [AI request](/settings/ai/credit-usage); Undo puts back exactly what was heard. Clients and review link guests can speak comments too, kept as heard. It works in Chrome and Safari, but not in Firefox, or in Chrome on an iPhone.",
          "Until a post has artwork, its Text on Image shows in the artwork's place, and for your team its VO under it. Select words in either to comment on them. A comment on the VO is always Private, as the VO is for your team only.",
          "Feedback the client gave on the phone, by WhatsApp, by email or in a meeting: tick On behalf of the client, pick where they said it, and post. It shows as the client's, via you, counts as client feedback in [Analytics](/settings/analytics), and tells the rest of the team. With it ticked, Approve records the client's approval the same way, with where they said it.",
          "A client's comments show their own photo if they've added one, otherwise the client's [logo](client:/settings/details), or initials if there's no logo either. Notifications of their comments and approvals show the same. Every notification says who and where they're from: Maya Fernandes from Lumen Skin, or someone on your team from your agency. On a computer, hover a notification about a post to see the post, as in the table's Creative column. A review link always shows the logo.",
          "Type @ and pick someone on the project's team from the list to mention them. They get a notice in their bell, and a pop-up with Open Post: at once if Frank is open, or the next time they open it. Dismiss puts the pop-up away; the bell keeps it. With more than one waiting, they stack up, with how many at the top (1 of 3), arrows to go through them, and Dismiss All.",
          "Every comment says the version it was made on, such as CR V2 (Creative), CO V1 (Copy), TOI V1 (Text on Image) or VO V1, after its Public or Private label: of what it's about (the copy, Text on Image or VO for words picked out of them, otherwise the artwork). It's grey on the newest version and red on an earlier one, and pointing at it names every version it was made on. Click an earlier one to bring that version up. While an earlier version is showing, Old Version appears in red above the phone, and Reset in red beside Versions.",
          "For the team, Versions, beside Share (or, in a narrower window, at the top right of the post above Fullscreen, where Share, + and Edit go too if there's still no room), holds the post's versions: Creative, Copy, a video's Thumbnail, and, while a post has no artwork yet, Text on Image and VO (VO on a video post only), to show an earlier version's words on the placeholder. Earlier versions are red. While any is earlier, Reset beside Versions brings back the latest of all of them. A comment made there records the versions showing.",
          "Reply under any comment; Cancel or Esc closes the reply box. A comment with several replies shows the latest, with the rest behind “2 more replies” (however many there are); Hide earlier replies folds them again.",
          "Give any comment or reply a thumbs up or down: each shows how many, and pointing at one shows who. Press yours again to take it back. Clients can too, and review link guests as the name they picked.",
          "On a computer, the button at the right of the Comments header folds them into a slim tab showing how many are open, so the post has the room; click the tab, or press C, to bring them back. It stays the way you left it. While they're hidden, the count glows if an open comment mentions you.",
          "Press Done on a comment once it's dealt with, and it takes a hint of green and says who marked it and when. If it isn't going to be done, your team can Close it instead: say why if you like, then Close Comment. It takes a hint of red, with why in italics and who closed it and when, for the client too unless the comment is Private. Reopen brings either back as it was. Filter by All, Open, Done, Closed, Mine or Private. A Done, a Close, a new comment or an edit shows straight away on every screen with the post open, a review link included.",
          "Anyone can delete their own comment or reply, clients included; replies to it stay, under Comment deleted. The Primary Owner and Owners can delete any comment, and deleting one that way takes its replies with it.",
        ],
      },
      { kind: "h", text: "Approve the Concept" },
      { kind: "p", text: "While a post is in Concept with its Concept written, Approve Concept sits beside Post. Anyone on the post with approval rights on the project can press it, the client included, or use the green Approve Concept button in [the table's](project:) Concept column. Who has them is set in [the project's Settings](project:) under People, with Approves, and for a client's people in [the client's Team page](client:/settings/people) too." },
      { kind: "p", text: "While a post is in Client Review, Approve sits beside Post, for your team, and for the client unless [the client's Preferences](client:/settings/preferences) say the agency approves. It moves the post to Approved and leaves a comment in your name: Approved, or Client Approved from the client. Your team picking Approved as the post's stage leaves the same Approved comment." },
      { kind: "p", text: "Approving moves the post to In Production and adds a comment in the approver's name: Approved Concept from your team, Client Approved Concept from the client. The client's shows in [the table's](project:) Client Feedback column." },
      { kind: "note", text: "Clients see and add comments while a post is in Concept or Client Review, and never see private ones." },
    ],
  },
  {
    id: "write-with-claude",
    title: "Draft Copy with Frank",
    category: "claude",
    summary: "Draft from the concept, or have your own draft reviewed.",
    blocks: [
      { kind: "p", text: "There's a Draft with Frank at the foot of two tabs, each with its own conversations. On Content it drafts the copy: the caption and the other copy fields, so the post needs a format first. On Production it drafts the words for making the creative: the Text on Image, and a video's VO and Thumbnail Text on Image." },
      { kind: "p", text: "Frank reads the brief, the Notes for Designer (so the copy fits the visual), the WIIFM, [each format's direction](/settings/knowledge/format-directions), and [your workspace's](/settings/knowledge/reference-material) and [the client's Knowledge](client:/settings/knowledge), files included." },
      { kind: "p", text: "Its drafts follow your workspace's proofreading rules ([Workspace Settings → Knowledge → Proofreading](/settings/knowledge/proofreading)): British or American spelling, no em dashes or colons, no AI-sounding phrases, your own rules and Preferred Words, whichever are switched on. Reviewing your draft, it points out where the copy breaks one." },
      { kind: "p", text: "It also reads up to 8 of the client's Approved posts, to keep to their voice without repeating them, and up to 20 of the client's own comments, which it follows (not praise or approvals); if those clash with [the Knowledge](client:/settings/knowledge), Frank says so." },
      { kind: "p", text: "How far back each reaches, or whether Frank reads it at all, is set in [the client's Preferences](client:/settings/preferences) (by default, Approved posts from the last 12 months and comments from the last 90 days). The window lists what Frank reads for that client." },
      {
        kind: "list",
        items: [
          "Draft from the Concept: Frank offers a few drafts of that tab's fields.",
          "Review My Draft: Frank says what works in what you've written and how to improve it, looking only at the fields you've filled in.",
          "Clean My Draft: Frank tidies what you've written, keeping your words, structure and angle. It fixes grammar, spelling and flow, tightens loose phrasing and applies your proofreading rules, then offers one cleaned version of the fields you've filled in.",
          "Ask for changes in your own words: shorter, warmer, a different hook.",
          "Each part of a draft has its own Use This: the Caption, the Alt Text and the Text on Image each go into the editor on their own, and the button says Added.\n\nPress Added again to take it back out (the editor goes back to what it had), or Use This on another draft's to swap it in.\n\nOpen Draft with Frank again later and what you used still says Added; change any of it in the editor and it doesn't. Nothing is saved until you save it.",
        ],
      },
      {
        kind: "note",
        text: "Each message uses one of your workspace's [monthly AI requests](/settings/ai/credit-usage). Conversations stay with the post for your team.",
      },
    ],
  },
  {
    id: "concepts",
    title: "Suggest Concepts with Frank",
    category: "claude",
    audience: "team",
    summary: "Ask Frank for post ideas for a Content Planner, save or write them up, and add the ones you want to the Table.",
    blocks: [
      { kind: "p", text: "On the Agency and Enterprise plans, a Content Planner has Concept Generator (with a lightbulb) in its header. Frank plans, writes and checks post concepts for it from the client's Discovery, its strategy for the month, your House Style and Levers, and what your team has liked before. It needs About, Vision and Mission, Prioritised Features, Target Audience, Tone of Voice, Competitors and Online Presence written in the client's Discovery first, and says which are missing." },
      {
        kind: "steps",
        items: [
          "The page is laid out by stage: Ideas, then Concepts, then In the Table, with Saved apart. Each tab shows how many are waiting there.",
          "New Ideas asks Frank for more: choose a month or one date, how many ideas (for a month, it suggests a number from the client's contract, less what's already planned), the platforms, and if you like a rough idea to build them around. Add up to 5 images or PDFs to build on if you have them (a product shot, a key visual, a moodboard, a past ad or a brand deck): Frank builds the ideas around them and matches their look, unless your rough idea says otherwise. Then Suggest.",
          "Frank reads those files and the client's Knowledge files while it plans, and writes a short note of what they show and what matters in them. The note, not the files, guides writing up, More Ideas and Regenerate. What Frank Was Given, in the request's ⋯ menu, shows the files and the note.",
          "Frank plans each idea through its chain (feature, WIIFM, bucket, lever, funnel stage, date, format) and shows it short in Ideas, under the request it came from (each time you ask Frank is a request): its day and format, a title and the idea in a line or two. It picks one main lever and at most one supporting one from [Levers](/settings/knowledge/levers), so what you write there (what it is, how marketing uses it, examples) shapes the ideas. It doesn't read Reference Material. Why This shows its chain. Dates Frank Considered, in the request's ⋯ menu, shows which festivals and days it used or skipped, and why: check them.",
          "On each idea: Write Up, Save, or Dismiss it (with a reason if you like). Tick the ones you like and Write Up Ticked writes them together, which uses fewer AI requests than one at a time. More Ideas, on the request, suggests one new idea for each dismissed one, unlike what you dismissed. Written up, an idea becomes a concept: three Text on Image and three caption options, the visual and the approach, scored by a critic that flags any claim not in the Proof Bank.",
          "In Concepts, pick one from the list to see it in full: thumbs up or down, with a reason or two and a note if you like; pick the Text on Image and caption you want; Edit it in place (Frank's version is kept); or Regenerate a new one for the same slot, written with your feedback. Regenerate All Thumbs-Down does every one you disliked.",
          "Add to Table makes it a post at Concept on its day and time, with its format, the picked Text on Image, and the visual, the picked caption and the approach in its Concept, ready for your client to approve. Tick several in the list to add them together. In the Table lists what's been added, by whom, with a link to each post.",
        ],
      },
      { kind: "p", text: "Save puts any idea or concept into your own folder in Saved, out of its request and not in the Table. Everyone on the project has a folder and can open everyone's: write an idea up from there, or add a concept to the Table, when its time comes. Saved ones stay even if their request is hidden or deleted. Only you, or an Owner or Admin, can Unsave from your folder; one leaves it on its own once it's added to the Table." },
      { kind: "note", text: "Every step is one or more AI requests, counted towards your workspace's monthly limit: Suggest and More Ideas one each, Write Up two for every four ideas written up together. Files make Suggest a bigger request, read once: a long brand deck in Knowledge adds to every Suggest. Nothing reaches the planner unless you add it, and every idea is kept on the page, chosen or not. They're the planner's, shared by everyone on your team who can see the client: each request says who asked, and each idea or concept who last decided on it, edited it or added it. Once every idea in a request is written up, saved, added or dismissed, it moves to Past Requests at the foot of Ideas, showing where they went. Hide Request, in its ⋯ menu, puts it out of sight (Show hidden requests brings it back), and its ratings and notes still teach Frank; Owners and Admins can Delete Request for good, though posts already added to the planner stay. Clients never see concepts until they're posts." },
    ],
  },
  {
    id: "design-with-frank",
    title: "Design with Frank",
    category: "claude",
    summary: "A design direction for the post, written with you into its Notes for Designer.",
    blocks: [
      { kind: "p", text: "On a post's Brief, choose Design with Frank at the foot of the window. It's for your team only." },
      {
        kind: "list",
        items: [
          "Direction from the Concept: Frank offers a few broad directions, each with its idea, layout and style, leaving room for the designer. It needs a Concept or a reference first.",
          "Rework My Notes: Frank keeps what works in your Notes for Designer and sharpens what doesn't. It needs some notes first.",
          "Ask for changes in your own words: bolder, fewer props, another palette, or ask why.",
          "Use This puts a direction into the Notes for Designer, with its headings, and the button says Added. Nothing is saved until you save the notes, to the current version or as a new one.",
        ],
      },
      { kind: "p", text: "Frank reads the post's Concept, format and WIIFM; its Text on Image, copy and VO where they're written; up to 8 reference links' pages and preview images, and the images pasted into References; [each format's direction](/settings/knowledge/format-directions) and [the client's strategy for the month](client:/settings/strategy); and [your workspace's](/settings/knowledge/reference-material) and [the client's Knowledge](client:/settings/knowledge)." },
      { kind: "p", text: "A public Instagram reference's likes and comments show which did best." },
      {
        kind: "note",
        text: "Each direction, and each message after it, uses one of your workspace's [monthly AI requests](/settings/ai/credit-usage). Conversations stay with the post for your team.",
      },
    ],
  },
  {
    id: "project-activity-discussion",
    title: "A project's Activity Log and Discussion",
    category: "team",
    summary: "What's happened in a project, and a place for the team to talk about it, pin what matters and see what's new.",
    blocks: [
      {
        kind: "p",
        text: "At the top of [a project's page](project:), four icons, together in one group, open its Discussion, its Activity Log, its client's [Report](help:client-report) and its Settings. Only your team sees them, never the client.",
      },
      { kind: "p", text: "Settings (the cog on [the project's page](project:)) lists everyone on the project under People: Owners and Admins first (they're on every project), then the Users and Clients given it. Point at the i beside a heading there to read what it does." },
      { kind: "p", text: "Owners and Admins have Add or Invite People under the list: add a teammate who isn't on the project's client yet, which gives them the whole client as Team does, or invite someone new by email as a User or one of the client's own people." },
      { kind: "p", text: "Tick Post Default beside anyone on the team there to put them on every new post's Team. A new post starts with them, and its Team can still be changed. Owners and Admins choose." },
      { kind: "p", text: "Approves, the switch beside each name there, says who can approve on this project: Approve Concept, Approve in Client Review (on the client's behalf too), and moving a post to Approved or Live by its Status or the Board. Your team starts switched on. A client's people follow the Approves switch beside their name in [the client's Team page](client:/settings/people), which covers all that client's projects, new ones too; those invited before 22 Dec 2026 have it on, and anyone invited since has it off until an Owner or Admin turns it on. Their switch here shows From client while it follows that. Switch it here and this project keeps its own choice, even if the client's changes later; Reset puts it back. Without it, someone can still comment, but the Approve buttons don't show for them, and on a review link Approve stays off with a line saying why. [The client's Preferences](client:/settings/preferences) still decide whether the client approves at all." },
      { kind: "p", text: "Statuses says whose statuses the project's posts use: its client's, set in [Client Settings → Statuses](client:/settings/statuses)." },
      { kind: "p", text: "Slack says which channel the project's activity goes to. See [Post a Project's Activity to Slack](help:slack)." },
      { kind: "p", text: "It also has Roles: what each person on the team does on this project. Owners and Admins fill them in; each shows after the person's name in [the table's](project:) Team column, and a blank one shows nothing." },
      { kind: "p", text: "The Activity Log lists what happened, newest first, with who did it and when: posts added, edited, moved between stages, approved, archived or deleted; artwork and copy versions; comments; review links shared; and changes to the project and who's on it. A comment, approval or change request also says whether they're from your agency or the client." },
      { kind: "p", text: "Click a post's name to open it." },
      { kind: "p", text: "Discussion is for the team to talk about the project. Start a thread, or reply under one." },
      { kind: "p", text: "Type @ to mention someone on the project's team: they get a notice in their bell that opens the Discussion." },
      { kind: "p", text: "You can edit or delete your own messages, and new ones appear for everyone as they're posted." },
      { kind: "p", text: "Anyone on the team can Pin a thread. Pinned threads sit at the top under Pinned, for everyone, with who pinned them. Unpin puts a thread back in its place. Replies can't be pinned on their own: pin their thread." },
      { kind: "p", text: "A number on the Discussion icon shows how many messages and replies others have posted since you last opened it. It's yours alone: each person on the team sees their own, and it clears when you open the Discussion." },
    ],
  },
  {
    id: "slack",
    title: "Post a Project's Activity to Slack",
    category: "team",
    summary: "Each project's client activity and team comments, in a Slack channel of its choosing.",
    blocks: [
      { kind: "p", text: "First, an Owner or Admin connects your Slack once, in [Settings → Connections → Slack](/settings/connections/slack): Add to Slack, then approve Frank in Slack." },
      { kind: "p", text: "Then, in each project's Settings (the cog on [the project's page](project:)), Slack has Choose Channel: search your channels and pick one. Owners and Admins choose; your team sees which." },
      {
        kind: "list",
        items: [
          "Client activity: the client's comments, change requests and approvals, and feedback logged on their behalf.",
          "Team comments: your team's comments on the project's posts.",
          "Include Private comments: on to begin with. Everyone in the channel sees them, so turn it off if the channel includes people outside your team.",
        ],
      },
      { kind: "p", text: "Each message says who, from your agency or which client, did what on which post, quotes the words, and has Open in Frank, which goes to the post at that comment." },
      { kind: "p", text: "Under the comment box (and a reply's), a Slack tick shows whenever that comment would go to the channel, ticked to begin with. Untick it to keep one comment out of Slack. It can only keep a comment out: the project's settings still decide what goes. A client's comments have no tick." },
      { kind: "p", text: "Anyone @mentioned in a comment that's posted to the channel is tagged in it, so Slack lets them know. Frank finds them in Slack by their email, so it works when they use the same email in both; otherwise their name shows instead." },
      { kind: "p", text: "Frank posts to public channels as it is. For a private channel, invite it there first with /invite @Frank. If something stops it posting, the project's Settings say what." },
      { kind: "p", text: "Stop Posting takes the channel off a project. Disconnect in Settings stops every project's posts; each keeps its channel for when you connect again." },
    ],
  },
  {
    id: "working-together",
    title: "Working on the Same Post as Someone Else",
    category: "team",
    summary: "Who else is here, who's editing, and what happens if two of you save.",
    blocks: [
      { kind: "p", text: "On [a project's table](project:) and on a post, the pictures at the top are the others on your team who have it open right now." },
      { kind: "p", text: "Hover one to see where they are. A green dot means they have the post's Edit window open." },
      {
        kind: "p",
        text: "When someone else is editing the post you're on, it says so beside the post's tools and at the top of your Edit window. Nothing is locked: you can both carry on.",
      },
      { kind: "p", text: "If they save while you're editing, your save stops and tells you who changed it, when, and what." },
      { kind: "p", text: "Keep Theirs takes their changes and keeps the rest of yours, ready to save. Use Mine saves yours over theirs." },
      { kind: "p", text: "Text on Image works the same way, with Show Theirs." },
      { kind: "p", text: "Changes to the post also appear on everyone's page as they're made, without a refresh." },
    ],
  },
  {
    id: "roles",
    title: "Roles: Who Can Do What",
    category: "team",
    summary: "Primary Owner, Owner, Admin, User and Client, and what a review link's guest can do.",
    blocks: [
      {
        kind: "p",
        text: "Everyone in Frank is either on your team or at one of your clients, never both. On the team, each role can do everything the one below it can, plus more.",
      },
      { kind: "h", text: "Primary Owner" },
      {
        kind: "list",
        items: [
          "The one person the account belongs to. There's only ever one.",
          "Everything an Owner can do.",
          "Can't be removed, and their role only changes by handing ownership to someone else.",
        ],
      },
      { kind: "h", text: "Owner" },
      {
        kind: "list",
        items: [
          "Everything an Admin can do.",
          "Invites anyone (Owners, Admins, Users and Clients) and chooses or changes their roles.",
          "Changes the account's [web address](/settings/general/workspace), and reads [Frank support's activity](/settings/general/support-activity) in the account.",
          "Deletes projects, and archived clients, for good.",
        ],
      },
      { kind: "h", text: "Admin" },
      {
        kind: "list",
        items: [
          "Sees and works on every client and project.",
          "Manages the workspace's settings: [logo](/settings/general/workspace) and [colours](/settings/general/customisation), [Instagram connections](/settings/connections/instagram), [knowledge](/settings/knowledge/reference-material), [the drafting model](/settings/ai/drafting-model), [the plan](/settings/billing/plans) and [billing](/settings/billing/overview).",
          "Edits each client's [details](client:/settings/details), [people](client:/settings/people) and [Preferences](client:/settings/preferences), and archives clients and projects.",
          "Sees [Analytics](/settings/analytics), and decides on Approved artwork with no live date.",
          "Invites Admins, Users and Clients when an Owner allows them to.",
        ],
      },
      { kind: "h", text: "User" },
      {
        kind: "list",
        items: [
          "Works only on the clients they're given, and the projects they're on.",
          "Briefs posts, uploads artwork, writes and drafts copy, comments (privately or publicly), moves posts between stages, and sends them for review.",
          "Sees settings, but doesn't change the workspace's.",
        ],
      },
      { kind: "h", text: "Client" },
      {
        kind: "list",
        items: [
          "Someone at one of your clients, signed in to Frank. Can be at more than one of your clients.",
          "Sees that client's projects (or the ones they're on), the posts (not Ideas) and [the client's Knowledge](client:/settings/knowledge).",
          "Sees and adds public comments only while a post is in Concept or Client Review, and approves a post's Concept. Sees only each post's latest artwork and copy, with no Checks, and changes no other stage or status.",
          "Approves posts in Client Review, in Frank and on review links, unless [the client's Preferences](client:/settings/preferences) say the agency approves.",
          "Never sees private comments, other clients, or your settings.",
        ],
      },
      { kind: "h", text: "Review link guests" },
      {
        kind: "list",
        items: [
          "Anyone with a review link, without signing in. Not a role, but worth knowing what they can do.",
          "Sees the posts in Client Review (and what the link shares), comments under their name, and approves if the link and the client allow it.",
          "Never sees private comments, other projects' work, or anything beyond the link. A passcode can be added when sharing.",
        ],
      },
    ],
  },
  {
    id: "client-view",
    title: "What Your Clients See When They Sign In",
    category: "team",
    audience: "team",
    summary: "Every difference between a Client's view of Frank and your team's, screen by screen.",
    blocks: [
      {
        kind: "p",
        text: "A Client is someone at one of your clients who signs in to Frank with the email you invited. They see Frank much as your team does, with less in it and nothing they can change beyond their own comments. Here is every difference. For what anyone sees on a review link without signing in, see [Send Posts to Your Client for Review](help:send-for-review); for roles, [Roles: Who Can Do What](help:roles).",
      },
      { kind: "h", text: "Everywhere" },
      {
        kind: "list",
        items: [
          "No [Dashboard](/home): they start on Clients, and can star projects but not clients.",
          "Only their own client, or clients, and of its projects only the ones they're on. Never your other clients.",
          "No Ideas, no archived posts and no posts on a hidden status (Show Hidden is your team's).",
          "No Workspace Settings in their menu. Search finds their clients, projects and the client's Knowledge, never Settings.",
          "The bell, though Frank's notices (mentions, client activity, artwork removal) go to your team, so a client's bell stays quiet.",
          "Help, Ask Frank and their own Frank Tour, but no Show Me walkthroughs and no tips.",
          "Drafting with Frank, Checks, Proofread and WIIFM are your team's only.",
          "My Profile, with their photo, but no Notifications tab.",
          "If your workspace becomes read-only, they're told comments and approvals are paused.",
        ],
      },
      { kind: "h", text: "Clients and the client's page" },
      {
        kind: "list",
        items: [
          "No New Client, New Project, Add Folder, or renaming and deleting folders.",
          "Strategy Overview to read, without the links to add to it.",
          "Client Settings is only Knowledge: Discovery and Strategy, both to read. Nothing can be added, edited or removed.",
        ],
      },
      { kind: "h", text: "A project's table" },
      {
        kind: "list",
        items: [
          "No Share, + New, Discussion, Activity Log or Settings, no Active and Archived switch, and no faces of who else is looking.",
          "The VO, Notes for Designer and Internal Feedback columns are left out. They can't add or rename columns, save views, or tick rows.",
          "Every cell is to read: dates, times, copy and artwork. Status shows the post's stage, not your own status names.",
          "Only the latest copy and Text on Image, with no earlier versions on hover, as on a post's page.",
          "The Client Feedback column is theirs: while a post is in Concept or Client Review they choose Add Feedback or write in the cell, and approve a Concept there.",
        ],
      },
      { kind: "h", text: "A post's page" },
      {
        kind: "list",
        items: [
          "The post's stage to read, with no Status list; no Share, + New or Edit, so no post window.",
          "Brief, Content and Feed, but no Checks. The Brief has no Notes for Designer.",
          "Only the latest artwork and copy, with no Creative, Copy, Text on Image or VO version pickers.",
          "No VO. Until there's artwork, the Text on Image shows in its place, as it does for you.",
          "Fullscreen, without Safe Zones or the feed crop. The Final Asset link is your team's.",
          "Without artwork it says the agency hasn't uploaded it yet, with no Upload button.",
        ],
      },
      { kind: "h", text: "Comments" },
      {
        kind: "list",
        items: [
          "Only while a post is in Concept or Client Review. At any other stage the comments panel isn't there.",
          "Always Public. They never see Private comments, and have no Private filter, On behalf of or @mentions.",
          "They pin a spot, mark an area, select caption words, comment at a video's moment, reply, give thumbs up or down, and edit, delete and mark done their own comments.",
          "Approve Concept while a post is in Concept, and Approve while it's in Client Review, unless [the client's Preferences](client:/settings/preferences) say the agency approves. Each leaves a comment in their name: Client Approved Concept, or Client Approved.",
          "Their name shows with the client's, such as Parth Dogra (Casa Carigar), and in Slack as the client's.",
        ],
      },
    ],
  },
  {
    id: "team",
    title: "Invite Your Team and Your Clients",
    category: "team",
    summary: "Roles, and who can see and change what.",
    blocks: [
      {
        kind: "list",
        items: [
          "Primary Owner and Owners run the account, and add and manage Admins and Owners. Admins manage clients, projects and people: they add, edit, deactivate and remove Users and Clients.",
          "Users work on the clients and projects they're given.",
          "Clients are the brand's own people. They see their own projects, review posts and read their [Knowledge](client:/settings/knowledge).",
        ],
      },
      { kind: "p", text: "Invite people from [Workspace Settings, under Team](/settings/team/users). A project's Settings and [a client's Team page](client:/settings/people) also invite someone new, as a User or one of the client's own people, or add Users already on your team." },
      { kind: "p", text: "The New Client window on [Clients](/dashboard) adds Users already on your team." },
      { kind: "p", text: "Click a column's name there to sort by it, and again to turn it round, as on every table in Settings. Sort also has Role Type: Account Management, Content, Design and so on, with the people in each by name. The dropdown on the left shows everyone, your team or your clients' people. Each person can change the type of, resend invites to, and remove only the people below them. Owners and Admins can also set who is a Team lead, for anyone on the team: it adds their role's checks, busy comments and late work to their To Do on the [Dashboard](/home)." },
      {
        kind: "note",
        text: "Someone is either on your team or at a client, never both. Inviting a team member as a Client, or a client's person onto your team, is refused with the reason. To move someone across, change their type instead. A Client can be on more than one of your clients.",
      },
    ],
  },
  {
    id: "analytics",
    title: "Analytics: From Concept to Approval",
    category: "account",
    summary: "How long posts take, what holds them up, and what the feedback says. For Owners and Admins.",
    blocks: [
      {
        kind: "p",
        text: "[Workspace Settings → Analytics](/settings/analytics) shows how your work moves from concept to approval. Filter it by client, project, person, format and period.",
      },
      {
        kind: "list",
        items: [
          "Speed: the median time from a post being created to being approved, the time it spends in Concept, Internal Review and Client Review, how many were approved before going live, and posts going live within 7 days that aren't approved yet.",
          "Quality: how many artwork and copy versions an approved post took, how many were approved first time, and how often changes were requested.",
          "Feedback: comments from the client and from your team, what they're about (tone and brand, copy clarity, compliance, scope change and so on), their mood, what's still open, what was closed without being done, and issues that keep coming back for a client and format.",
          "Clients, Projects and People: the same numbers for each client, project and person leading posts, as averages, each table ending with an All row that every row's figures are green or red against. People adds a row for each team.",
          "Pick a person, client or project in the filters to see each number against everyone's, and a person's against their team's too, at the foot of each card. Counts such as late sends and rework compare as rates.",
          "Period can be a single calendar month, back to your first post.",
        ],
      },
      {
        kind: "note",
        text: "Time in each stage and each comment's mood are recorded from 8 October 2026, so older posts show only how long they took in all.",
      },
      { kind: "p", text: "For one project's month at a glance, see [Project Health](help:project-health). For what to tell a client on a call, see [their Report](help:client-report)." },
    ],
  },
  {
    id: "settings",
    title: "Workspace Settings",
    category: "account",
    summary: "Branding, Knowledge, AI, connections and billing.",
    blocks: [
      {
        kind: "p",
        text: "Open [Workspace Settings](/settings/general/workspace) from your picture at the top right of the header. Owners and Admins can change most of it. In its left menu, the section you're in stays open while you look through the others.",
      },
      {
        kind: "list",
        items: [
          "General: [Workspace Profile](/settings/general/workspace) (your workspace's logo, on plans that include branding, its name and its web address; the logo shows in the header, after Frank's, and until there is one, Owners and Admins can choose Add Logo there), [Customisation](/settings/general/customisation) (your brand colours, on the same plans: the presets, the interface, status and table row colours, and Reset to Default), [Preferences](/settings/general/preferences) (how long the bell keeps a notification once it's been read: 30, 60 or 90 days, unread ones always staying; how far back a review link lists Approved posts: 7, 14, 21 or 28 days, or Always, 14 by default; and how wide the Board's columns are: Compact, Default or Comfortable), [Statuses](/settings/general/statuses), [Column Management](/settings/general/project-types) (see [Create a Client and Its First Project](help:create-client)), [anything Frank's support has done](/settings/general/support-activity) in your account, and [Updates](/settings/general/updates): every version of Frank and what changed. What's New, in the menu under your picture, opens it too, and the version you're on, with its date, shows at the foot of that menu.\n\nAn open tab offers to reload when a new version goes live.\n\nThe bell has two tabs, All and Mentions, each counting what's unread, and lists unread then read. Mark All Read reads them all; on a computer, the filter beside it narrows the list to certain clients. Select, on the Read heading, picks read ones to delete.",
          "Announcements: Owners tell the workspace something, a title and a message, sent to your team alone or to your team and every client's people, picked each time. Each person it's for sees it as a pop-up the moment it's sent, or the next time they open Frank, and it stays in their bell, where clicking it shows it again. Closing the pop-up marks it read. Nothing is emailed, and once sent it can't be changed or taken back. [Announcements](/settings/general/announcements) lists everything sent, with who sent it and when.",
          "[Users](/settings/team/users): everyone in the workspace in one list, your team and each client's people, with when each was added, sorted by any heading with an up and down arrow, or Sort, with Reset to go back to how the list opens; and inviting people.",
          "Knowledge: the [Proofreading](/settings/knowledge/proofreading) rules Frank checks saved copy by, [Format Directions](/settings/knowledge/format-directions) for each format, [Reference Material](/settings/knowledge/reference-material) shared across every client, [Strategy Fields](/settings/knowledge/strategy-fields): your own fields added to every client's monthly Strategy after Objective to Notes, which Frank follows when drafting; and the [House Style](/settings/knowledge/house-style): how your workspace writes, under each client's own Tone of Voice and Rules, which win where they differ. It starts as Frank's default (plain and direct, the benefit early, no AI-sounding phrases, no em dashes, no preachy filler); Owners and Admins can write your own, or go back to the default. The concept generator, on the Agency and Enterprise plans, follows it. [Levers](/settings/knowledge/levers) are the psychology principles it builds each concept on, such as Social Proof or Authority: your workspace starts with Cialdini's six, and Owners and Admins add your own, edit them, or switch one off.",
          "AI Governance: [how much of the month's AI allowance has been used](/settings/ai/credit-usage), by day, feature and person (Owners and Admins), and [the AI model](/settings/ai/drafting-model) [Draft with Frank](help:write-with-claude) uses.",
          "Top-ups, on [Credit Usage](/settings/ai/credit-usage): on a paid plan, Owners and Admins can buy a pack of AI requests (100 for $29, 500 for $119, 1,000 for $219) with Top Up, there or on [Billing Overview](/settings/billing/overview), paid through Paddle like the plan, with its receipt in Billing → Invoices. A pack is used once the month's allowance runs out, the soonest-expiring pack first, so nothing stops when the allowance does. Packs carry over from month to month and expire 12 months after you buy them. They're kept if the plan changes, and aren't refunded. From 80% of the allowance, Credit Usage says so, with Top Up, and the message at the limit links there.",
          "Connections: [every client's Instagram](/settings/connections/instagram) in one list.",
          "Billing: [your plan](/settings/billing/overview) and [the plans you can move to](/settings/billing/plans), [the card you pay with](/settings/billing/payment-methods), [your invoices](/settings/billing/invoices), each with its plan, billing period, card and amount (point at an invoice's number to see what's on it, click it to open the PDF, or choose Download), and [the details printed on them](/settings/billing/invoice-settings).",
        ],
      },
    ],
  },
];

const BY_ID = new Map(HELP_ARTICLES.map((a) => [a.id, a]));
export const helpArticle = (id: string) => BY_ID.get(id) ?? null;

// Whether someone sees an article: one for the team or for clients only
// once it's known which they are.
export function helpVisible(a: HelpArticle, isStaff: boolean | null): boolean {
  if (!a.audience) return true;
  if (isStaff === null) return false;
  return a.audience === "team" ? isStaff : !isStaff;
}

// Articles whose title, summary or text has every word typed, best first
// (title matches ahead of body matches).
// Help text's links (phase147, direct instruction): "[words](target)": a
// workspace page ("/settings/…", "/dashboard"), a client's
// ("client:/settings/…", the client you're in, else the sample), a project's
// ("project:" a Content Planner, "assets:" a Project: the one you're in,
// else the sample's), or another topic ("help:<id>"). As plain words, for
// search.
export const HELP_LINK = /\[([^\]]+)\]\(([^)]+)\)/g;

export function helpPlain(text: string): string {
  return text.replace(HELP_LINK, "$1");
}

export function searchHelp(query: string, isStaff: boolean | null = null): HelpArticle[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const text = (a: HelpArticle) =>
    helpPlain([a.summary, ...a.blocks.flatMap((b) => ("items" in b ? b.items : [b.text]))].join(" ")).toLowerCase();
  return HELP_ARTICLES.filter((a) => helpVisible(a, isStaff)).map((a) => {
    const title = a.title.toLowerCase();
    const body = text(a);
    if (!words.every((w) => title.includes(w) || body.includes(w))) return null;
    return { a, score: words.filter((w) => title.includes(w)).length };
  })
    .filter((x): x is { a: HelpArticle; score: number } => !!x)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}
