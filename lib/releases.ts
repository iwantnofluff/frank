// Frank's updates (direct instruction): every version with what changed,
// newest first. Shown in Settings → General → Updates, and the newest is
// the version this build is; a new one puts a notice in the team's bell
// and asks open tabs to reload. Numbered 1.minor.patch: a bigger update (a
// new feature or section) moves the middle number, a fix or small change
// the last.
export interface Release {
  version: string; // "1.12.0"
  date: string; // YYYY-MM-DD, the day it went live
  title: string; // a few words on the headline change
  changes: string[]; // what changed, in plain words for the agency's team
}

export const RELEASES: Release[] = [
  {
    version: "1.191.13",
    date: "2027-01-02",
    title: "My Clients & Projects",
    changes: ["On the Dashboard, Clients & Projects is now called My Clients & Projects, as My Posts is. On Everyone's it's still Clients & Projects."],
  },
  {
    version: "1.191.12",
    date: "2027-01-02",
    title: "Sort on Clients and projects",
    changes: ["Clients and a client's projects have the same Sort as the Table, in the box with Active and Archived. Order by Last Activity, Name or Date Added, either way round."],
  },
  {
    version: "1.191.11",
    date: "2027-01-02",
    title: "End works in text boxes again",
    changes: ["The End key moves to the end of the line in a text box again, such as when you edit a comment. It stopped in 1.191.10."],
  },
  {
    version: "1.191.10",
    date: "2027-01-02",
    title: "No scrolling past the end",
    changes: ["A client's page that fits in the window no longer scrolls.", "A project's Health card opens upwards near the bottom of the window, so you see all of it.", "What scrolls behind a title or heading that stays fades out over a longer stretch, as the comments do."],
  },
  {
    version: "1.191.9",
    date: "2027-01-02",
    title: "Client pages stay in place",
    changes: ["On a computer, a client's name stays at the top of their page as the rest scrolls. All Projects, with its buttons, stops under it, then the column headings. Clients works the same way."],
  },
  {
    version: "1.191.8",
    date: "2027-01-02",
    title: "Headings stay on Clients and projects",
    changes: ["On a computer, the column headings on Clients and on a client's list of projects stay at the top as you scroll."],
  },
  {
    version: "1.191.7",
    date: "2027-01-02",
    title: "Quicker versions in Timeline",
    changes: ["Versions in Timeline open and close faster, easing to a stop at the end."],
  },
  {
    version: "1.191.6",
    date: "2027-01-02",
    title: "Close Versions in Timeline",
    changes: ["See all versions, beside a creative in Timeline, is now See Versions.", "On a computer, the versions opened in Timeline close with Close Versions, in words after the last one, in place of the cross.", "A title under a creative with See Versions beside it runs as far as the link before it wraps, its formats and status too."],
  },
  {
    version: "1.191.5",
    date: "2027-01-02",
    title: "See all versions in Timeline",
    changes: ["On a computer, a creative with more than one version in Timeline has See all versions beside it, which opens them as a click on its cards does."],
  },
  {
    version: "1.191.4",
    date: "2027-01-02",
    title: "Dashboard stays in place",
    changes: [
      "On a computer, the Dashboard's title and four counts stay at the top as you scroll the blocks, so you can click a count from anywhere. It brings up the top of its block.",
      "Wherever something stays at the top as you scroll, such as a table's headings or a window's tabs, what goes behind it now fades out softly.",
    ],
  },
  {
    version: "1.191.3",
    date: "2027-01-02",
    title: "Board stays in place",
    changes: ["On the Board, each column scrolls under its own heading, and the month, the views and Filters stay at the top, as in Table, Timeline and Calendar."],
  },
  {
    version: "1.191.2",
    date: "2027-01-02",
    title: "Timeline and Calendar stay in place",
    changes: [
      "As you scroll Timeline or Calendar, the month, the views and Filters stay at the top, as in Table. Calendar's weekdays stay in sight too.",
      "In Timeline, today's date is outlined in blue, not filled, and every date has a little more room in its pill.",
    ],
  },
  {
    version: "1.191.1",
    date: "2027-01-02",
    title: "Whole creatives in Timeline",
    changes: [
      "Each creative in Timeline shows whole, its card in its own shape: a square, a 4:5 carousel or a landscape is no longer cut to a phone's.",
      "More room between a date and its creatives in Timeline.",
      "Only a post with more than one version has the cards behind it, and they slide out a little slower, so you can follow them.",
      "In dark mode, the phone around a post is grey, not black, so you can see it: on the post's page, in the hover preview and in the small ones.",
    ],
  },
  {
    version: "1.191.0",
    date: "2027-01-02",
    title: "Timeline for planners",
    changes: [
      "Social Media planners have Timeline too, straight after Table, and on your phone: the month's days down one line, each day's posts side by side with their creatives and versions.",
      "A day's posts run in the order they go out, each with its time beside its name.",
      "Three days or more with nothing planned are counted between the dates, for your team only. A post that's late says Overdue, for your team only.",
      "In a Project's Timeline, today no longer says nothing is due when your filters are hiding what is.",
    ],
  },
  {
    version: "1.190.1",
    date: "2027-01-02",
    title: "Write Copy on its own line",
    changes: ["On a post with no copy, Write Copy sits on its own line under \"No copy yet\"."],
  },
  {
    version: "1.190.0",
    date: "2027-01-02",
    title: "Collections",
    changes: [
      "Give a post a Collection, such as Diwali 2027: an optional field on its Brief, under Language. Type to find one the client already has, or to add a new one. Each client has one list, for all its projects and planners.",
      "Filters has Collection once a post has one: tick any number, or No Collection, in the Table, Board, Calendar and Timeline and on your phone. Save it with a view to keep it.",
      "Tick Collection in Columns to see it in the table. Tick several posts to give them all a collection at once.",
      "A project's Settings list the client's collections: when each was made, its posts and when it was last used. Owners and Admins rename and delete them there; whoever made one can delete it too. Its posts stay.",
      "A collection not used for over a month is asked about: delete it, or keep it.",
      "Clients can see a post's collection and filter by it, but not change it.",
      "Filters open as tall as your screen allows, and Language lines up with the rest of its row.",
    ],
  },
  {
    version: "1.189.0",
    date: "2027-01-02",
    title: "Timeline for Projects",
    changes: [
      "Projects have a fourth view, straight after Table: Timeline. Days run down one line by Due Date, with each day's posts side by side under the date. It opens at today.",
      "Point at a creative to see it larger. Click one marked V2 or higher and its versions slide out in order, the latest last, and stay out till you close them; click a version to open the post.",
      "Posts past their Due Date and not yet Approved say Overdue, to your team only, and a week or more with nothing due says how long it is.",
      "On a phone, choose List or Timeline above a Project's posts. Tap a stack to open it out, then tap a version to open the post.",
      "Clients have it too, with the posts they can already see.",
    ],
  },
  {
    version: "1.188.3",
    date: "2027-01-01",
    title: "Small fixes",
    changes: [
      "A view you pin now sits just after Main, not before it. The project still opens on it.",
      "Pressing Escape the instant a date window opens from a table now closes only its calendar, not the whole window.",
      "In the feedback columns, Show All is on its own line under All done, as it is under a comment.",
      "Scroll for more, on the Board and the Dashboard, has the same pair of arrows as a heading that sorts.",
    ],
  },
  {
    version: "1.188.2",
    date: "2027-01-01",
    title: "Light, dark and size from your picture",
    changes: [
      "The menu under your picture has a sun and a moon: press one to switch Frank to light or dark at once, on a computer or a phone.",
      "It has your three sizes too, on a computer: Compact, Standard and Comfortable.",
    ],
  },
  {
    version: "1.188.1",
    date: "2027-01-01",
    title: "Sort by feedback",
    changes: ["A project's table sorts by Internal Feedback and Client Feedback: by when the latest open comment was left, newest first, then oldest. Click the heading, or use Sort. Posts with nothing open come last."],
  },
  {
    version: "1.188.0",
    date: "2027-01-01",
    title: "Dark mode",
    changes: [
      "Preferences, in My Profile, has Appearance: Light, Dark, or Match My Device, which follows your computer or phone. It's your choice alone, and everyone starts on Light.",
      "Posts, downloaded reports and review links are always light. Your workspace keeps its button, menu bar and status colours in Dark, adjusted to be easy to read.",
    ],
  },
  {
    version: "1.187.0",
    date: "2027-01-01",
    title: "Choose how large Frank is",
    changes: [
      "My Profile has a new page, Preferences, with three sizes: Compact (as now), Standard and Comfortable. Text, buttons, icons and spacing all grow together.",
      "It's your choice alone, and follows you to any computer. Everyone starts on Compact, so nothing changes until you pick another.",
    ],
  },
  {
    version: "1.186.1",
    date: "2027-01-01",
    title: "See which columns sort",
    changes: ["In every table, a column you can sort by has an up and down arrow beside its name. Click it to sort, and the arrow shows which way; click again to turn it round."],
  },
  {
    version: "1.186.0",
    date: "2026-12-30",
    title: "Just the creative, and social posts in Projects",
    changes: [
      "Amazon, email, print, slides and Other Creative no longer sit in an iPad or a mail window. The creative shows on its own, whole, in a thin grey border, with its copy underneath: on the post's page, in Fullscreen, on review links and in the tables. Social posts keep their phone and web pages their browser window.",
      "Amazon, Print and Events and Other projects can now have social posts: Instagram, Facebook, LinkedIn, YouTube, Pinterest and WhatsApp Status are in their Format list. Web and Email projects keep to their own formats.",
      "A Project with a social post in it has Platform in its table's Filters.",
    ],
  },
  {
    version: "1.185.6",
    date: "2026-12-30",
    title: "No Slide 1 on a single image",
    changes: ["Text on Image and Notes for Designer name each slide only when a post has more than one. A single image shows just its words, on the Brief, the review link, the table and in Proofread."],
  },
  {
    version: "1.185.5",
    date: "2026-12-29",
    title: "Shorter note on Approves",
    changes: ["The i beside Approves, on a client's Team, says only what the switch does there."],
  },
  {
    version: "1.185.4",
    date: "2026-12-29",
    title: "Settings shows where you are",
    changes: [
      "In Settings' left menu, the section you're in stays open while you look through the others.",
      "Client Settings' first section is now the client's name, over Client Profile (was About) and Team (was People). Client Profile's logo, name, industry and description are changed right on the page, each with its own Save.",
      "A client's Team, in Client Settings, is now the same table as Users: email, projects, date added, role, approval and status, with the dropdown, Sort and Reset. Owners and Admins are listed too.",
    ],
  },
  {
    version: "1.185.3",
    date: "2026-12-29",
    title: "Invoices in a table",
    changes: [
      "Billing's Invoices is a table, with each invoice's plan, billing period, card, amount and status, sorted by its headings. Point at an invoice's number to see what's on it, or click it to open the PDF.",
      "Workspace Name, Workspace URL and Logo are one page in Settings, General: Workspace Profile. Customisation, your brand colours, is under it.",
      "Users and Clients, in Settings' Team, have Reset beside Sort once you've sorted or narrowed the list.",
    ],
  },
  {
    version: "1.185.2",
    date: "2026-12-29",
    title: "Settings tables you can sort",
    changes: [
      "Every table in Settings now looks like a project's table: the same dark headings, which stay in view as you scroll. That's Team's Users and Clients, Analytics, and People in a project's settings.",
      "Click a column's name to sort by it, and again to turn it round, with an arrow as on Planned Date.",
      "Users has the tables' Sort menu, with Role Type: Account Management, Content, Design and so on, and the people in each by name. The All, team and Client pills are now a dropdown.",
      "Dates in Settings use three letters for September, as for the other months.",
    ],
  },
  {
    version: "1.185.1",
    date: "2026-12-29",
    title: "Tidier Team tables and Dashboard",
    changes: [
      "In Workspace Settings, Team, Team Lead has its own column, and the Users and Clients tables have smaller text, so more fits on a line and rows are shorter.",
      "On the Dashboard, the choices beside each block's title are smaller, Next 7 Days is now 7 Days, and My Posts says what it lists. On a phone, those choices sit on one row that scrolls sideways.",
    ],
  },
  {
    version: "1.185.0",
    date: "2026-12-29",
    title: "To Do for your position",
    changes: [
      "The Dashboard's To Do follows the position you hold. Production has the videos, Design the images and carousels, Content the concepts and copy, Account Management the replies, posts to send and approvals to chase, and Strategy the concepts to check. If nobody on a post holds the right position, everyone on it still sees the step.",
      "A post with 5 or more open comments moves up the list, and says how many.",
      "New: Team lead. Owners and Admins switch it on under a person's role in Workspace Settings, Team. A lead also sees their role's checks, busy comments and late work on posts they aren't on.",
      "An i beside To Do (Today) explains how your list is made.",
      "On a phone, the Dashboard's text is the same size as on the other pages. It was smaller.",
    ],
  },
  {
    version: "1.184.1",
    date: "2026-12-29",
    title: "Steadier iPad for sets",
    changes: [
      "Moving between the images of an Other Creative Set, the iPad stays upright; it turned on its side for a moment while the next one loaded. The next image is loaded ahead now, so it shows sooner.",
      "On Other Creative, Print, Presentation Slide, Hoarding / OOH and Packaging, the picture sits in the middle of the iPad, with the same space above and below.",
    ],
  },
  {
    version: "1.184.0",
    date: "2026-12-29",
    title: "Other Creative Set",
    changes: [
      "A new format, Other Creative Set: 2 to 20 images on one post, for work that isn't a carousel or a listing. Each image takes its own Text on Image, notes and comments, as a carousel's slides do. You'll find it under General, by Other Creative.",
      "Changing an Other Creative to a Set keeps the image already on it as the first.",
      "Fixed: on Other Creative, Print, Presentation Slide, Hoarding / OOH and Packaging, the copy shows under the picture again. It had moved to its right, sometimes out of sight. On a review link, their picture fits the screen whole.",
    ],
  },
  {
    version: "1.183.2",
    date: "2026-12-28",
    title: "Platform and Format follow each other",
    changes: ["In a planner's Filters, untick a platform and the formats only it has go grey: YouTube's Video and Thumbnail, say. Untick every format a platform has and the platform goes grey. Tick them again and all is as it was."],
  },
  {
    version: "1.183.1",
    date: "2026-12-28",
    title: "Every platform and format in Filters",
    changes: [
      "Platform and Format, in a planner's Filters, list everything, whether or not the project has a post in it yet. They showed only what its posts used.",
      "Four more in Format: YouTube Video, YouTube Thumbnail, Ad and Other. Two more in Platform: Google and Other. Every post is now under one of each.",
    ],
  },
  {
    version: "1.183.0",
    date: "2026-12-28",
    title: "Filter by Post, Carousel, Reel or Story",
    changes: [
      "Format, a new filter in a table's Filters: Post, Carousel, Reel and Story, whichever the project uses. It works with the others, so Instagram, Story and Video lists your Instagram video Stories.",
      "Tick as many as you like in Format, and in Platform too. Instagram, Facebook and WhatsApp are separate now, not one Meta; a view saved with Meta opens with all three ticked.",
      "Type is now called Media, and Posts is now called Show. They work as before, and your saved views keep them.",
    ],
  },
  {
    version: "1.182.4",
    date: "2026-12-28",
    title: "Who made a column, by name",
    changes: ["Made by, in a table's Columns, names the person who added a column. It said You to everyone. Columns that came with the project's type say Project Type, and older ones Frank has no record for say Not recorded."],
  },
  {
    version: "1.182.3",
    date: "2026-12-28",
    title: "Projects open on what's coming up",
    changes: ["When this week runs into next month, a project opens on next month, which starts with this week. Today goes there too. With nothing planned ahead, it stays on this month."],
  },
  {
    version: "1.182.2",
    date: "2026-12-28",
    title: "Delete a project without archiving it",
    changes: ["Owners see Delete Permanently in Project Settings from the start, not only once the project is archived. You still type its name to confirm."],
  },
  {
    version: "1.182.1",
    date: "2026-12-28",
    title: "A shorter People section",
    changes: ["People, in Project Settings and Client Settings, has one line at the top. Point at the i beside it, or beside a heading, to read more."],
  },
  {
    version: "1.182.0",
    date: "2026-12-28",
    title: "Cancel is its own stage",
    changes: [
      "7. Cancel comes after Live, in black: in the Status menu, the Board, Filters and Settings, Statuses. It was a status inside another stage.",
      "Posts already cancelled have moved there. Your clients see them as cancelled too.",
      "A cancelled post no longer counts as live, approved or late, and is left out of Health, Analytics, the Report, the feed and review links.",
      "Pick another stage to bring one back.",
    ],
  },
  {
    version: "1.181.0",
    date: "2026-12-28",
    title: "Choose your table row colours",
    changes: [
      "Settings, Customisation, Brand Colours has Table Row Colours: one for Approved and Live posts, one for cancelled ones.",
      "They start as the light green and red you have now, and Reset to Default brings those back.",
    ],
  },
  {
    version: "1.180.4",
    date: "2026-12-28",
    title: "Lighter green and red rows",
    changes: ["In the tables, the green on Approved and Live posts and the red on cancelled ones are half as strong."],
  },
  {
    version: "1.180.3",
    date: "2026-12-28",
    title: "Green for approved, red for cancelled",
    changes: [
      "In the tables, Approved and Live posts have a hint of green again, now the same green as a Done comment.",
      "Cancelled posts have a hint of red, as a closed comment does.",
      "The colour runs across the whole row, and deepens slightly on the one you point at.",
      "A post's Brief has Add Concept when its Concept isn't written yet.",
    ],
  },
  {
    version: "1.180.2",
    date: "2026-12-28",
    title: "Cleaner table rows",
    changes: ["In the tables every row is white, and the one you point at takes a slight shade, the same across the whole row."],
  },
  {
    version: "1.180.1",
    date: "2026-12-28",
    title: "Done and Closed comments are easier to tell apart",
    changes: [
      "A comment marked Done has a hint of green, and a closed one a hint of red.",
      "A Done comment says who marked it and when, as a closed one does.",
    ],
  },
  {
    version: "1.180.0",
    date: "2026-12-28",
    title: "Close a comment that isn't being done",
    changes: [
      "Resolve on a comment is now called Done. It works as it did, and the filter says Open and Done.",
      "Close, beside Done, is for feedback you've decided not to act on. Say why if you like. The comment turns grey and shows why, who closed it and when.",
      "The client sees it was closed, and the reason, in Frank and on the review link, unless the comment is Private.",
      "Reopen brings a closed comment back as it was. The comments filter has Closed too.",
      "Analytics counts closed comments apart from done ones, with how many were the client's. Ask Frank knows the difference as well.",
    ],
  },
  {
    version: "1.179.3",
    date: "2026-12-28",
    title: "Frank Tour starts every time",
    changes: [
      "Frank Tour starts even if you pick it from your menu while the page is still opening. Before, a quick click did nothing.",
      "Frank Tour and Show Me wait if the sample client is still being made, instead of saying it couldn't be got ready.",
      "Clients no longer see the tips meant for your team.",
      "On a phone, a client's projects no longer show Add Folder and New Project, which are made for a computer.",
    ],
  },
  {
    version: "1.179.2",
    date: "2026-12-28",
    title: "Levers read in full",
    changes: ["The Concept Generator now reads each of your Levers in full, with how marketing uses it, and the examples of the ones it picks. It read only the first 200 characters of what each one is before."],
  },
  {
    version: "1.179.1",
    date: "2026-12-28",
    title: "To Do in two blocks",
    changes: ["The Dashboard's To Do is now two blocks side by side: To Do (Today), and To Do (Hold) for the steps you've left until tomorrow. The Not Today button is now Hold."],
  },
  {
    version: "1.179.0",
    date: "2026-12-28",
    title: "A daily to do list",
    changes: [
      "The Dashboard starts with To Do: the next step on each post, most urgent first, and why. It covers replying to the client, making changes, writing copy, adding artwork, checking a post and chasing an approval.",
      "Steps go to whoever's on the post by their role: copy to Content, artwork to Design and Production, chasing the client to Account Management. If nobody on the post has the role, everyone on it sees the step.",
      "A step goes by itself once it's done in Frank. Not Today hides one from your list until tomorrow.",
      "Posts more than 14 days past their date are kept apart in Clear Up, to move, cancel or mark live.",
      "Needs Attention is now called Missing Content: every post due in the next 7 days without artwork or copy, whoever's job it is.",
    ],
  },
  {
    version: "1.178.5",
    date: "2026-12-27",
    title: "Previews open from a post's words",
    changes: ["In the Dashboard's lists, a post's preview opens only when you point at its title or text, not anywhere on its row."],
  },
  {
    version: "1.178.4",
    date: "2026-12-27",
    title: "Status pills on the Dashboard's lists",
    changes: ["On the Dashboard, a post's status pill is on its own line under its details, and is now in Needs Attention and Client Feedback too."],
  },
  {
    version: "1.178.3",
    date: "2026-12-27",
    title: "Format pills on the Dashboard",
    changes: ["The Dashboard's lists show each post's formats as the same coloured pills as the table."],
  },
  {
    version: "1.178.2",
    date: "2026-12-27",
    title: "Previews clear of the Dashboard's lists",
    changes: ["Pointing at a post in a Dashboard list opens its preview beside the whole list, so you can move straight to the posts above and below it."],
  },
  {
    version: "1.178.1",
    date: "2026-12-27",
    title: "A tidier Dashboard",
    changes: [
      "The Dashboard's blocks are now the same width side by side.",
      "Client Feedback has the tables' Sort: by reply, date or client, either way round. Its dates are on the right, as in Needs Attention.",
      "Clients & Projects says what each tab lists, and marks each client with a building and each project with a suitcase.",
      "My Posts names the month its missed posts are from, as in Missed (Dec). In Review's two tabs are now With Client and To Check.",
      "Going Live shows each day's posts as the Board's cards, with the same status pill as the table. Scroll sideways for the later days.",
      "Pointing at a post in a list opens its preview beside the titles, not over them.",
    ],
  },
  {
    version: "1.178.0",
    date: "2026-12-27",
    title: "A Dashboard for your team",
    changes: [
      "The Dashboard is the first page after signing in, and first on the left: posts overdue and due soon, what's waiting on clients, how many were approved on time, your unread mentions, and what goes live in the next 7 days.",
      "Switch between Mine, the posts you're on, and Everyone's. Click a count to see its posts, and point at a post to preview it.",
      "Needs Attention lists what's due in the next 7 days with no artwork or copy. Client Feedback lists clients' comments nobody has resolved. In Review shows what's with clients and what's ready for your team to check.",
      "Star a client, on the Dashboard or on Clients, to keep it in Favourites and on the left, with your starred projects.",
      "Clients now have a building for their icon, and projects a suitcase.",
      "Frank's logo now opens the Dashboard, and it's on the phone's bar too. Clients stays its own page, and your clients' people don't see the Dashboard.",
    ],
  },
  {
    version: "1.177.0",
    date: "2026-12-26",
    title: "The same Save buttons on every tab",
    changes: [
      "A post's Edit window has Cancel, Save, and Save and Close on every tab. Save keeps it open; Save and Close closes it after.",
      "Both save what you've changed on any tab. A date, team or format changed on the Brief used to be lost if you then closed from Content.",
      "If something kept as versions isn't saved, such as the copy or artwork, Save and Close names it and takes you to it.",
      "Cancel now warns about every unsaved change, and artwork you've dropped in stays there when you switch tabs.",
    ],
  },
  {
    version: "1.176.2",
    date: "2026-12-26",
    title: "Only the columns you can fill in",
    changes: [
      "Web, Email, and Print and Events projects no longer offer columns with nowhere to fill them in, such as Alt Text, VO, Text on Image and Slides.",
      "\"(optional)\" looks the same everywhere: a little smaller, in italics, level with the name beside it.",
    ],
  },
  {
    version: "1.176.1",
    date: "2026-12-26",
    title: "A simpler table for Web projects",
    changes: ["Web projects show Link after Creative and Final Asset after Team. Concept, Notes for Designer and Alt Text are hidden to begin with; tick them in Columns if you need them."],
  },
  {
    version: "1.176.0",
    date: "2026-12-26",
    title: "Links on Web projects, and Final Asset as a column",
    changes: [
      "Web projects have a Link column, after Team, for a page's live and staging addresses. Add as many as you need in the Edit window; each opens from the table.",
      "Final Asset and Final Thumbnail have columns of their own, for your team only. Web projects show Final Asset; tick either in Columns anywhere else.",
      "Links is a new kind of column you can add to any project.",
    ],
  },
  {
    version: "1.175.2",
    date: "2026-12-26",
    title: "The Brief reads like the table",
    changes: ["A post's Brief is at the table's text size, with the post's name in bold."],
  },
  {
    version: "1.175.1",
    date: "2026-12-26",
    title: "The Brief clear of the links beside it",
    changes: ["A post's Brief starts lower, so on a smaller window it no longer covers the link back to the table or the buttons on the right.", "The Brief shows formats and the team as pills, as the tables and the Edit window do."],
  },
  {
    version: "1.175.0",
    date: "2026-12-26",
    title: "Faster everywhere",
    changes: [
      "Clients, projects and posts open almost at once: Frank gets a page ready as you point at its link.",
      "Going back to a page you had open shows it straight away, then brings it up to date.",
      "Opening Frank, or a link to a project, shows the page with its content in place.",
      "Frank asks the database for much less work each time, and each page is a smaller download.",
    ],
  },
  {
    version: "1.174.0",
    date: "2026-12-26",
    title: "Find a post on Instagram yourself",
    changes: [
      "When Frank can't find a post on a client's Instagram, often because its caption was edited while posting, choose Find on Instagram on its card in the Report and pick it. Its likes and comments come in at once.",
      "Month by Month in a Report shows likes and comments as well as the total, and says when a month's figures come from only some of its posts.",
    ],
  },
  {
    version: "1.173.0",
    date: "2026-12-26",
    title: "More to see in a client's Report",
    changes: [
      "The Instagram Growth chart in a client's Report switches between Followers, Engagement, Likes and Comments. All but Followers show each post on the day it went out.",
      "Views, reach, saves and shares join it once Instagram lets Frank read them.",
      "Point at a post in What's Next, or in the Report's other lists, to see it, as in the table.",
      "Cancelled posts are left out of a Report. One cancelled after it was marked Live was counted as delivered.",
      "A project's Health score now comes with the page instead of after it.",
    ],
  },
  {
    version: "1.172.1",
    date: "2026-12-26",
    title: "Easier editing in a Report",
    changes: ["Editing Frank's words in a client's Report shows a blank line between points and paragraphs, so they're easier to tell apart."],
  },
  {
    version: "1.172.0",
    date: "2026-12-25",
    title: "A monthly report to send to the client",
    changes: [
      "Download PDF on a generated Report saves it as an A4 document with a cover, your logo and the client's, ready to send.",
      "A Report now has an executive summary, the month's strategy and how the posts delivered on it, the months side by side, what worked and why, and next month's aims.",
      "It opens with how the month's posts did together: engagement, the average per post, likes and comments, beside the month before. Views, reach, saves and shares join them once Instagram lets Frank read them.",
      "Posts whose artwork Frank has cleared show Instagram's own picture.",
      "Reports already generated get the new parts with Finish Report.",
    ],
  },
  {
    version: "1.171.6",
    date: "2026-12-25",
    title: "The Report in one column",
    changes: [
      "A client's Report reads down one column, with every section the same width and more room on both sides.",
      "What We Delivered and Post by Post are now one section: each post once, with its artwork, figures, Frank's analysis and its link on Instagram. Other projects' work is listed under the posts.",
      "By Format is now a line at the top of What We Delivered.",
    ],
  },
  {
    version: "1.171.5",
    date: "2026-12-25",
    title: "A Feed in one language, with honest labels",
    changes: [
      "A post's Feed, on its page and on a review link, shows posts in that post's language, so a post and its translation no longer look like repeats.",
      "With no Instagram connected, an Approved post past its date says Approved in the Feed, not Live, until someone moves it to Live.",
    ],
  },
  {
    version: "1.171.4",
    date: "2026-12-25",
    title: "The Report's margin matches Settings",
    changes: [
      "A client's Report has the same margin on the right as Settings, and its X stays in view as you scroll.",
      "When Frank has nothing to recommend, Insights uses the full width instead of sitting beside an empty box.",
    ],
  },
  {
    version: "1.171.3",
    date: "2026-12-25",
    title: "A tidier Post by Post heading",
    changes: ["On a client's Report, when Instagram's likes and comments were read is said under Post by Post, with Order on the same line."],
  },
  {
    version: "1.171.2",
    date: "2026-12-25",
    title: "A client's Report fills the page",
    changes: [
      "The Report uses the whole width. Insights sits beside What We Recommend, what was delivered beside what's next, and each post beside its analysis.",
      "The current month is called by its name: December's report can be generated from 1 January.",
    ],
  },
  {
    version: "1.171.1",
    date: "2026-12-25",
    title: "A steadier project page, and a way out of the Report",
    changes: [
      "A project's Health score loads with the page, not a second or more after it, and nothing beside it moves.",
      "The Active dropdown no longer flashes up at the top of a project while its table loads.",
      "On a client's Report, the project stays selected on the left, and an X at the top right goes back to it.",
    ],
  },
  {
    version: "1.171.0",
    date: "2026-12-25",
    title: "One report a month, on one press",
    changes: [
      "A client's report is made once a month, for the month that's just ended, with no dates to pick. Generate Report writes the insights, what to do next and an analysis of every post in one go.",
      "Month lists every report already generated, with its figures as they were. Opening one uses no AI requests.",
      "Eight posts are analysed on one AI request, so a month of 12 posts uses four in all.",
    ],
  },
  {
    version: "1.170.1",
    date: "2026-12-25",
    title: "Nothing to type in on the Report",
    changes: [
      "Add Figures and Write are gone from a client's Report. A post's figures come from Instagram by themselves, and Frank writes the analysis, which you can still edit.",
    ],
  },
  {
    version: "1.170.0",
    date: "2026-12-25",
    title: "Generate a client's Report, and keep every one",
    changes: [
      "Generate Report has Frank list the insights to raise on a call and what to do next, for the period and project you pick. It says how many AI requests it will use first, and the page itself uses none.",
      "Saved Reports keeps every one you generate, with its figures as they were that day. Generating again adds another.",
      "Post by Post shows how each planner post did against the client's own average. Likes and comments come from Instagram once a day, the rest you can type in, and Frank can draft an analysis of each post.",
      "Insights take the place of Notes for the Call.",
    ],
  },
  {
    version: "1.169.0",
    date: "2026-12-25",
    title: "A Report for each client",
    changes: [
      "On a computer, the bar chart icon beside Settings on a project opens the client's Report: what you delivered, what's waiting on them, what's next and how their Instagram grew. Pick a period, and one project or all of them. Only your team can open it.",
      "Notes for the Call, at its foot, are your team's own, and stay closed until you open them.",
      "Frank saves each connected Instagram account's followers once a day, so growth shows after two days.",
    ],
  },
  {
    version: "1.168.70",
    date: "2026-12-25",
    title: "Stories preview in a full phone",
    changes: [
      "Hovering a Story shows it in the same full-size phone as other posts, with the client's account at the top and the reply bar below the artwork.",
      "The word Ad on a Stories ad is white, so it reads over the artwork.",
    ],
  },
  {
    version: "1.168.69",
    date: "2026-12-25",
    title: "Notification previews show at once",
    changes: ["Hovering a notification shows its post almost instantly, artwork, caption and client together. Videos, GIFs and older uploads can take a moment longer."],
  },
  {
    version: "1.168.68",
    date: "2026-12-25",
    title: "See a notification's post on hover",
    changes: ["On a computer, hover a notification about a post to see the post beside it: its artwork, caption and client, as in the table's Creative column."],
  },
  {
    version: "1.168.67",
    date: "2026-12-24",
    title: "Your team named the same way as clients",
    changes: [
      "Mentions and announcements say who and where they're from, your own team included, such as Raj Rana from your agency's name.",
      "Slack messages and client activity emails use the same wording.",
      "In Activity, comments, approvals and change requests say whether they're from your agency or the client.",
    ],
  },
  {
    version: "1.168.66",
    date: "2026-12-24",
    title: "Notifications say who from which client",
    changes: [
      "A client's comment or approval in Notifications now names the person and their client, such as Maya Fernandes from Lumen Skin commented on a post.",
      "A comment your team logged for a client starts with the client's name, then who logged it.",
    ],
  },
  {
    version: "1.168.65",
    date: "2026-12-24",
    title: "A border around client logos on comments",
    changes: ["Client logos on comments and notifications have the same thin border as everywhere else, so a white logo still has an edge."],
  },
  {
    version: "1.168.64",
    date: "2026-12-24",
    title: "Client logos on client comments",
    changes: [
      "A client's comments show the client's logo, unless the person has added their own photo. Notifications of their comments and approvals do the same.",
      "Other notifications about a client's work show the client's logo in place of its initials.",
      "Fixed: a project's Health no longer shows through the Notifications panel.",
    ],
  },
  {
    version: "1.168.63",
    date: "2026-12-23",
    title: "Pinterest and Story formats",
    changes: [
      "Pinterest has seven formats in place of Pinterest Pin: Abstract Product Static, Model Static, Product Static, Model Video, Product Video, Mix Media Video and Mix Media Static.",
      "Stories are now Static Story, Video Story, Series - Static or Series - Video/Static, for Instagram and for Facebook. A series has 2 to 20 stories.",
      "Story posts whose artwork makes it clear move to the new formats. The rest keep the old one until someone picks another.",
      "The button to connect a client's Instagram now says Connect Instagram.",
    ],
  },
  {
    version: "1.168.62",
    date: "2026-12-23",
    title: "Approval rights across a client's projects",
    changes: [
      "Client Settings → People has an Approves switch beside each Client. It covers all that client's projects, new ones too.",
      "A project can still set its own in Project Settings → People. It keeps that choice when the client's changes, until Reset. From client shows when it's following the client's.",
      "Fixed: a client's people with no account yet couldn't approve on review links. They can again.",
    ],
  },
  {
    version: "1.168.61",
    date: "2026-12-22",
    title: "Approval rights per person",
    changes: [
      "Project Settings → People has an Approves switch beside each person: who can approve concepts and posts on that project. Your team starts switched on. A client's people invited from now on start switched off until an Owner or Admin turns them on; those invited before keep approving.",
      "Without it, someone can still comment, but the Approve buttons don't show for them, and a review link's Approve stays off with a line saying why.",
    ],
  },
  {
    version: "1.168.60",
    date: "2026-12-21",
    title: "A website's page on its own; Pinned by in line",
    changes: [
      "A Web, Email or Print and Events item shows its uploaded page alone, with no \"No copy yet\", Write Copy or stand-in lines under it. Copy written anyway still shows.",
      "\"Pinned by\" in a project's Discussion sits on the same line as the name beside it.",
    ],
  },
  {
    version: "1.168.59",
    date: "2026-12-21",
    title: "Drag a project's views into order",
    changes: [
      "Drag a view's tab to move it among a project's views. Anyone on the team can, and the order is the same for everyone. Main stays first, and your pinned view before it for you.",
    ],
  },
  {
    version: "1.168.58",
    date: "2026-12-21",
    title: "Feedback columns on every project; columns that fit",
    changes: [
      "Web, Email, Amazon, Print and Events and Other projects have Internal Feedback and Client Feedback, last in the table. Clients see Client Feedback only.",
      "A project's own column is as wide as its name and its buttons, so \"Add Text on Image (Italian)\" and the like are no longer cut off.",
    ],
  },
  {
    version: "1.168.57",
    date: "2026-12-21",
    title: "Pinned threads and unread counts in Discussion; full stops",
    changes: [
      "Anyone on a project's team can pin a Discussion thread. Pinned threads sit at the top for everyone, with who pinned them.",
      "A number on a project's Discussion icon shows how many messages others have posted since you last opened it. It's each person's own, and clears when you open it.",
      "A new proofreading rule, Full stops at the end of sentences, catches a sentence left without one, the last in a paragraph too. It's on to begin with.",
    ],
  },
  {
    version: "1.168.56",
    date: "2026-12-20",
    title: "Sharp web pages, and areas on them",
    changes: [
      "A web page, an email, or print and Amazon work shows sharp, from a larger copy made when it's uploaded: up to 2880 wide, a fraction of the original's size (a 20MB page is about 4MB). Social posts are as before.",
      "Area works on a long web page: an area counts by how far it's dragged on screen, not by its share of the whole page.",
    ],
  },
  {
    version: "1.168.55",
    date: "2026-12-19",
    title: "Review items open on Content; buttons the table's size",
    changes: [
      "A new item in a Review project, such as an email or a web page, moves on to its Content tab once it's made, never to a Production tab it doesn't have.",
      "Upload Creative and Write Copy on a post are the table's Add buttons, at the table's size, in a phone, an iPad or a desktop window alike.",
    ],
  },
  {
    version: "1.168.54",
    date: "2026-12-19",
    title: "Fullscreen beside its comments",
    changes: [
      "With the comments open in Fullscreen, the page, phone or iPad shrinks to fit beside them with room all round, so all of it shows; it grows back when they close.",
    ],
  },
  {
    version: "1.168.53",
    date: "2026-12-19",
    title: "Web, email and print, as themselves",
    changes: [
      "In a Review project, Copy is folded away with Concept and Design, and Web and Email start without Copy or WIIFM columns. Fields a format doesn't use no longer show in its window, unless the project's table has them.",
      "From a Project, Share picks assets from a list instead of a feed grid, and its messages, the review link and its Help talk about assets and your projects, not posts and a content planner.",
      "Words across a Project's pages, table and settings name its assets, its Platform filter and Check the Month are gone, and an asset with no format yet no longer shows as an Instagram post.",
    ],
  },
  {
    version: "1.168.52",
    date: "2026-12-19",
    title: "Feed for social posts only",
    changes: [
      "Only social posts have a Feed. A web page, an email, an Amazon listing or print shows Brief and Content alone, on its page and on review links.",
    ],
  },
  {
    version: "1.168.51",
    date: "2026-12-19",
    title: "Review projects",
    changes: [
      "A Project type can be Create or Review, in Column Management. Review is for work made elsewhere and brought to Frank for feedback, such as a website or an email: Web, Email, and Print and Events start as Review.",
      "A new item in a Review project starts In Production, so nothing asks for its Concept to be approved. Its window has no Production tab or creative checks, and its Concept and Design are folded away until you open them.",
    ],
  },
  {
    version: "1.168.50",
    date: "2026-12-19",
    title: "A taller desktop window",
    changes: [
      "A web page's or an email's desktop window is as tall as your screen allows, with room under it, so more of a long page shows at once. It still scrolls within.",
    ],
  },
  {
    version: "1.168.49",
    date: "2026-12-19",
    title: "Web pages and emails in a desktop window",
    changes: [
      "A landing page, website banner, blog header or email shows in a desktop window, a fixed 1440 × 900 like a laptop's browser, as large as fits. A long page scrolls inside it, the browser's bar staying at the top.",
      "An email sits at its real 600px width, centred under its subject and sender.",
    ],
  },
  {
    version: "1.168.48",
    date: "2026-12-19",
    title: "Projects start with the right columns",
    changes: [
      "A new Web, Email, Amazon or Print and Events project starts with the columns its work needs, named for it, and offers its own formats. Web has Go-Live Date and Copy; Email has Send Date; Amazon has Listing Copy, Text on Image and Slides; Print and Events has Text on Image and no Copy. None has VO or Thumbnail Text.",
      "Other, Social Media and Launch still start with every column, and a type you've already set up in Column Management is left as it is.",
    ],
  },
  {
    version: "1.168.47",
    date: "2026-12-18",
    title: "Buttons grouped in trays",
    changes: [
      "Groups of buttons sit together in one tray, the picked one a white pill in green: Table, Board and Calendar; Active and Archived; All and Mentions in the bell; a post's Brief, Content and Feed; and more.",
      "Actions that belong together share a tray too: Add Folder and New Project, a table's Sort, Filters and Columns, and a project's Discussion, Activity Log and Settings. Each stays lit while its menu or window is open.",
      "A project's Discussion, Activity Log and Settings icons are drawn to match a post's section icons.",
    ],
  },
  {
    version: "1.168.46",
    date: "2026-12-18",
    title: "Help, brought up to date",
    changes: [
      "Help now matches Frank as it is: an ad's captions and headlines, review links, Fullscreen, a post's Status, the bell, the phone, artwork after going live, Analytics and New Project.",
      "New in Help: Project Health, project types and Column Management, Paid Campaign planners, the table's Filters, Sort and views, Speak, thumbs, approving for your client, folded replies, thumbnails from a frame, Final Thumbnail and more.",
    ],
  },
  {
    version: "1.168.45",
    date: "2026-12-18",
    title: "Health on a client's page",
    changes: [
      "A client's page lists each project's health this month, out of 100 against the workspace, in a Health column; point at it for the breakdown. The team's only.",
      "A new Help topic for the team, Check a Post Full Size: Safe Zones and Feed Crop, says what each format's Safe Zones show, what a Reel's Feed Crop is, and how to use a paused frame as the thumbnail.",
    ],
  },
  {
    version: "1.168.44",
    date: "2026-12-17",
    title: "Tidier threads, simpler new ads",
    changes: [
      "A new ad starts with one caption and one headline, chosen in its Brief from the start. Add more as you need them.",
      "A duplicated post keeps its number of captions and headlines.",
      "A comment with several replies shows the latest, with the rest behind \"more replies\".",
    ],
  },
  {
    version: "1.168.43",
    date: "2026-12-17",
    title: "Comment on an ad's words",
    changes: ["Select words in an ad's caption or headline to comment on them, as on a post's caption. The comment names which caption or headline it's about."],
  },
  {
    version: "1.168.42",
    date: "2026-12-17",
    title: "New projects for everyone",
    changes: [
      "Anyone on your team who creates a project now sets up its columns too, without an error. Changing them later stays with Owners and Admins.",
      "Planners left without their columns by that error have them now.",
      "Reset in Versions puts a Reel or Story back to filling the phone.",
    ],
  },
  {
    version: "1.168.41",
    date: "2026-12-17",
    title: "See the copy you pick",
    changes: ["Picking a caption or headline in Versions scrolls the phone to it, so you see the words straight away."],
  },
  {
    version: "1.168.40",
    date: "2026-12-17",
    title: "As many captions and headlines as you need",
    changes: [
      "Choose in an ad's Brief how many captions and headlines it needs, up to 10 each. Its Content tab asks for that many, and the table adds a column for each extra one.",
      "Review links have Versions, as in Frank, to see each caption and headline, on a phone too.",
      "Picking another caption or headline takes a full-size video back to its own size, so the words show.",
    ],
  },
  {
    version: "1.168.39",
    date: "2026-12-17",
    title: "Cancel a reply",
    changes: ["Changed your mind about replying? The reply box has Cancel, and Escape closes it too."],
  },
  {
    version: "1.168.38",
    date: "2026-12-16",
    title: "Softer comment edges",
    changes: ["The comments list fades at its top and bottom where there's more to scroll to, instead of cutting off at the edge."],
  },
  {
    version: "1.168.37",
    date: "2026-12-16",
    title: "Tidier replies",
    changes: ["Replies are laid out like comments, their words and Private or Public label lined up the same way, and indented under the comment."],
  },
  {
    version: "1.168.36",
    date: "2026-12-16",
    title: "Thumbs on comments",
    changes: [
      "Give any comment or reply a thumbs up or down. Each shows how many, and pointing at one shows who. Press yours again to take it back.",
      "Your client's people can too, on review links, as the name they pick.",
    ],
  },
  {
    version: "1.168.35",
    date: "2026-12-16",
    title: "Approve for your client",
    changes: ["With On behalf of your client ticked, Approve records the approval as the client's, with where they said it, as a comment on their behalf does."],
  },
  {
    version: "1.168.34",
    date: "2026-12-15",
    title: "Find your team faster",
    changes: [
      "A post's Team list has a search, and people are grouped under their teams.",
      "No more thin white line beside a post's image or video in the phone, in Fullscreen or on the page.",
    ],
  },
  {
    version: "1.168.33",
    date: "2026-12-15",
    title: "New ad principles",
    changes: ["A Paid Campaign ad's Principles are now the agency's own 17, from The Fear Factor to Heuristics, in that order."],
  },
  {
    version: "1.168.32",
    date: "2026-12-15",
    title: "A clearer caption hint",
    changes: ["In Fullscreen, \"Scroll to read the caption\" shows in front, no longer dimmed behind it."],
  },
  {
    version: "1.168.31",
    date: "2026-12-15",
    title: "Sort a project's table",
    changes: [
      "Sort a project's table by Planned Date, Post Name or Status, from the new Sort button or by clicking those column headings. Pick either direction, and a saved view keeps its sort.",
      "Sorting by name or status shows the month you're on as one list.",
      "Planned Date's heading shows an arrow, as the table is sorted by it to begin with.",
      "Save as New View is now Save View.",
    ],
  },
  {
    version: "1.168.30",
    date: "2026-12-15",
    title: "Easier reading on a phone",
    changes: [
      "On a phone, a review link's account menu and Help use the app's larger text, and Help's topics are larger in the app too.",
      "A divider between Help and your picture on review links, as in the app.",
    ],
  },
  {
    version: "1.168.29",
    date: "2026-12-15",
    title: "A tidier phone top",
    changes: ["On a phone, a review link's post name and format sit beside the views, with the comment count under them and the arrows at the bottom right."],
  },
  {
    version: "1.168.28",
    date: "2026-12-15",
    title: "Room above a phone's post header",
    changes: ["On a phone, a review link's post header stops just below the top as you scroll, its corners still round."],
  },
  {
    version: "1.168.27",
    date: "2026-12-15",
    title: "Review header, sized as Frank's",
    changes: [
      "The review link's header matches Frank's own in every size.",
      "The client and project are back at the top of the post list.",
    ],
  },
  {
    version: "1.168.26",
    date: "2026-12-15",
    title: "Review links get a header",
    changes: ["Review links have a white header like Frank's own: the logos, the client and project, Help, and your picture or Sign in."],
  },
  {
    version: "1.168.25",
    date: "2026-12-15",
    title: "A quieter review bar",
    changes: ["Signed in on a review link, the bar shows just your picture; Open in Frank and Sign out are in its menu."],
  },
  {
    version: "1.168.24",
    date: "2026-12-15",
    title: "A bar on review links",
    changes: [
      "Review links have a bar along the top: signed in, who you are, Open in Frank and Sign out; signed out, a Sign in that brings you back.",
      "More room above \"Commenting as\".",
    ],
  },
  {
    version: "1.168.23",
    date: "2026-12-14",
    title: "Signed in on review links",
    changes: [
      "A review link shows your picture when you're signed in, with who you are, Open in Frank and Sign out.",
      "The comment box says who you're commenting as.",
    ],
  },
  {
    version: "1.168.22",
    date: "2026-12-14",
    title: "Share with a post list",
    changes: ["Sharing several posts for review can copy a message to the client listing every post by name."],
  },
  {
    version: "1.168.21",
    date: "2026-12-14",
    title: "Health named",
    changes: ["A project's health breakdown is headed by the project's name."],
  },
  {
    version: "1.168.20",
    date: "2026-12-14",
    title: "Project health",
    changes: [
      "A project's page shows its health for the month, out of 100, against the workspace; point at it for the breakdown. The team's only.",
      "Analytics' tables end with averages per person, client or project, not totals.",
      "Analytics' comparison lines line up across each row of cards.",
    ],
  },
  {
    version: "1.168.19",
    date: "2026-12-14",
    title: "More of Analytics compared",
    changes: [
      "The Clients, Projects and People tables end with an All row, each row's figures green or red against it; People adds a row for each team.",
      "Counts like late sends and rework compare as rates when a person, client or project is picked.",
      "The Project list shows each project's client first.",
    ],
  },
  {
    version: "1.168.18",
    date: "2026-12-14",
    title: "Analytics colours where they belong",
    changes: ["In Analytics, the picked person, client or project's own number shows green or red against everyone's, not the averages."],
  },
  {
    version: "1.168.17",
    date: "2026-12-14",
    title: "Tidier Analytics comparisons",
    changes: ["Analytics' comparisons sit at the foot of each card, one row each, lined up across the row."],
  },
  {
    version: "1.168.16",
    date: "2026-12-14",
    title: "Analytics compared",
    changes: [
      "Pick a person, client or project in Analytics to see each number against everyone's, and a person's against their team.",
      "Every Close button has a background, darker on hover.",
    ],
  },
  {
    version: "1.168.15",
    date: "2026-12-13",
    title: "Analytics by month",
    changes: ["Analytics' Period can be a single calendar month, back to your first post."],
  },
  {
    version: "1.168.14",
    date: "2026-12-13",
    title: "Board column width",
    changes: [
      "Board columns are a little wider.",
      "Owners and Admins can choose Compact, Default or Comfortable columns in Settings → General → Preferences.",
    ],
  },
  {
    version: "1.168.13",
    date: "2026-12-13",
    title: "The Board says it scrolls",
    changes: ["Pointing at a Board heading or its blank space says \"Scroll for more\" when there are columns off to a side."],
  },
  {
    version: "1.168.12",
    date: "2026-12-13",
    title: "Board previews for every post",
    changes: ["Pointing at a Board card with no artwork yet opens its preview too."],
  },
  {
    version: "1.168.11",
    date: "2026-12-13",
    title: "Low-res artwork kept, and a clearer Board",
    changes: [
      "When a post's artwork is removed after it goes live, a low-res copy stays, marked as one.",
      "Removed artwork no longer looks like \"No artwork yet\".",
      "The Board and Calendar show a post's picture in a small phone, as the Table does.",
      "A Board card's post types are coloured pills.",
    ],
  },
  {
    version: "1.168.10",
    date: "2026-12-13",
    title: "Roomier Board",
    changes: [
      "Each status on the Board sits evenly between the lines around it.",
      "Board columns are wider, scrolling sideways when they don't all fit.",
    ],
  },
  {
    version: "1.168.9",
    date: "2026-12-13",
    title: "Clearer Board, LinkedIn as LinkedIn",
    changes: [
      "The view switch reads Table, Board, Calendar.",
      "The Board's statuses show as pills, with faint lines between them.",
      "Post names are bold in the Table and Calendar.",
      "LinkedIn and Facebook posts show the client's name, with LinkedIn's logo round; only Instagram posts use the Instagram handle.",
    ],
  },
  {
    version: "1.168.8",
    date: "2026-12-13",
    title: "Posts as Instagram shows them",
    changes: [
      "Once a client's Instagram is connected, posts show under its handle and picture, in the hover and on review links too.",
      "Instagram's own icons under a post, Repost included, and the same comment bubble across Frank.",
      "Ads say \"Ad\", with a larger call to action and no Repost.",
      "A carousel's dots sit under its picture, centred above the icons.",
      "A post's time sits right under its caption in the hover.",
      "Board cards show how many comments each post has.",
    ],
  },
  {
    version: "1.168.7",
    date: "2026-12-13",
    title: "Tidier post details",
    changes: [
      "A video's time reads evenly, as \"0:36 / 1:19\".",
      "A post's copy sits a little higher under its picture, and the \"Copy saved\" date under the phone is gone.",
    ],
  },
  {
    version: "1.168.6",
    date: "2026-12-13",
    title: "Steadier video, simpler Calendar",
    changes: [
      "A video's timeline stays the same length as it plays, however its time changes.",
      "In the Calendar, the coloured line before each post is gone; its status pill shows the stage.",
    ],
  },
  {
    version: "1.168.5",
    date: "2026-12-13",
    title: "Late dates, and cards you can see moving",
    changes: [
      "A late post's date is red on its own page, as it is in the table.",
      "On the Board, pressing a card turns it blue before you drag it, so it's clear it can be moved.",
    ],
  },
  {
    version: "1.168.4",
    date: "2026-12-13",
    title: "Empty creatives, easier to spot",
    changes: ["A post with no creative yet shows the No artwork picture in its small phone in the table and in its square in the Calendar, which now stands out on a grey day."],
  },
  {
    version: "1.168.3",
    date: "2026-12-13",
    title: "Back to your card",
    changes: ["Back from a post you opened on the Board, its card lights up for a moment, as a table row does."],
  },
  {
    version: "1.168.2",
    date: "2026-12-13",
    title: "Every post's phone",
    changes: ["In the table and Calendar, a post with no creative yet shows a small empty phone, and pointing at it opens the preview's empty phone."],
  },
  {
    version: "1.168.1",
    date: "2026-12-13",
    title: "A clearer Board",
    changes: [
      "The Board's column headings are each in their stage's colour.",
      "A post that's late shows its date and edge in red; cards no longer list the team.",
      "The stage legend no longer shows under the Board.",
    ],
  },
  {
    version: "1.168.0",
    date: "2026-12-13",
    title: "Announcements",
    changes: [
      "Owners can send an announcement to the workspace from Settings, General, Announcements: a title and a message, to your team or to your team and every client's people.",
      "Each person it's for sees it as a pop-up the moment it's sent, or next time they open Frank, and it stays in their bell.",
    ],
  },
  {
    version: "1.167.1",
    date: "2026-12-13",
    title: "One header for every view",
    changes: ["The Calendar and Board are headed as the Table is, with the same dark bar, outline and corners, each starting in the same place."],
  },
  {
    version: "1.167.0",
    date: "2026-12-13",
    title: "Rules, their own page",
    changes: [
      "A client's Rules have their own page in Knowledge, above Discovery: Language (spelling, grammar and punctuation), Copy (Do's and Don'ts) and Creative (Do's and Don'ts). Every Client Rules note has moved into them.",
      "Frank reads all three when drafting, proofreading, checking and suggesting concepts, as it read Client Rules.",
    ],
  },
  {
    version: "1.166.7",
    date: "2026-12-12",
    title: "Instant previews, and Main",
    changes: [
      "Pointing at a post's Creative in the table, Calendar or Board shows its preview straight away, the picture already there, sharpening a moment later; no loading.",
      "The default view's tab above a project's table is now called Main.",
    ],
  },
  {
    version: "1.166.6",
    date: "2026-12-12",
    title: "Just the post on hover",
    changes: ["The phone that shows when you point at a post in the table, Calendar or Board now shows the post alone, with no stage strip above it; a Story fills the screen."],
  },
  {
    version: "1.166.5",
    date: "2026-12-12",
    title: "A cleaner hover phone",
    changes: ["The phone that shows when you point at a post in the table, Calendar or Board no longer repeats the post's name and logo above it; the post shows as its platform does. The Feed and Stories reviews are unchanged."],
  },
  {
    version: "1.166.4",
    date: "2026-12-12",
    title: "Pictures in the Calendar",
    changes: ["In a project's Calendar, a post with artwork shows a small picture of it beside its name, as on the Board."],
  },
  {
    version: "1.166.3",
    date: "2026-12-12",
    title: "Board starts without Ideas",
    changes: ["The Board opens without its 0. Idea column; tick 0. Idea in Filters, Status to show Ideas there. The Table and your saved views are unchanged."],
  },
  {
    version: "1.166.2",
    date: "2026-12-12",
    title: "Board follows your filters",
    changes: [
      "On the Board, only the stages your status filter shows have a column, and hidden statuses have no heading.",
      "Changing the Board's filters offers Save and Cancel, as the Table does.",
    ],
  },
  {
    version: "1.166.1",
    date: "2026-12-12",
    title: "Board, refined",
    changes: [
      "Back from a post opened on the Board, the project is still on the Board; Table and Calendar are kept the same way.",
      "Pointing at a post on the Board shows it in its phone, as the table's Creative column does.",
      "A thin line now sits between Table, Calendar and Board, and between the month's arrows.",
    ],
  },
  {
    version: "1.166.0",
    date: "2026-12-12",
    title: "The Board",
    changes: [
      "Board, beside Table and Calendar, shows a project's posts in a column for each stage, Idea to Live, under their statuses' headings. It shows the same month and filters as the Table, for your team.",
      "Drag a card to another column, or onto a status, to move it, just as its status pill would; out of Concept, Frank asks to approve the Concept first. Click a card to open it.",
    ],
  },
  {
    version: "1.165.1",
    date: "2026-12-12",
    title: "Copy stands out",
    changes: ["Every Copy button, in the tables, a post's window, on a phone and in the share windows, is dark grey with white words, so it stands apart from Update and Edit."],
  },
  {
    version: "1.165.0",
    date: "2026-12-12",
    title: "Ad formats by platform",
    changes: [
      "In a post's Format, ad formats are listed under Meta, Google and LinkedIn.",
      "Google's formats are its common creative specs, each with its size: Static and Video in Square, Landscape, Portrait or Vertical, and the display banners from Medium Rectangle to Mobile Banner. The Responsive Search Ad stays, words only. Display Banner, Performance Max Asset Group and YouTube Pre-roll are gone.",
      "A banner shows on its web page at no more than its own width.",
      "Starred projects are on the left rail as the page opens, rather than moving into place after.",
    ],
  },
  {
    version: "1.164.0",
    date: "2026-12-12",
    title: "Pin a view",
    changes: [
      "Pin View, in a view's ⋯ menu above the table: the view moves first, before Main Table, with a pin, and the project opens on it. It's yours alone, one a project; Unpin View puts it back.",
      "A starred project's star on the left rail is a little larger.",
    ],
  },
  {
    version: "1.163.0",
    date: "2026-12-11",
    title: "Delete your own comments",
    changes: [
      "Anyone can delete their own comment or reply, clients included; replies to it stay, under Comment deleted. Owners still delete anyone's, replies and all.",
      "On a review link, a guest deletes their own comment from the browser they posted it from, while the post is in Client Review.",
      "Replies show their date and time, as comments do.",
      "A project's star shows after its name on its own page too: on hover, and always once starred.",
      "When someone else saves a post you have open, the change to its date reads Planned Date.",
    ],
  },
  {
    version: "1.162.1",
    date: "2026-12-11",
    title: "Star sits lower",
    changes: ["On a client's page, the star after a project's name sits a little lower, nearer the name's middle."],
  },
  {
    version: "1.162.0",
    date: "2026-12-11",
    title: "Planned Date and Objectives",
    changes: [
      "Publish Date is now Planned Date, everywhere: the tables, a post's window, its date picker, the review page and Help.",
      "A Paid Campaign's Objective lists Meta's objectives: Awareness and Traffic, then Engagements, Leads, App promotion and Sales, each with its own under it. Once chosen, it reads with its group, such as Leads: Subscribe.",
      "Every Caption and Headline column has Copy, and +N earlier for its text in older versions, as Caption/Copy does.",
      "Starred projects on the rail show a small star in their icon's corner, below a line with more room above it. Star and unstar them on their client's page.",
    ],
  },
  {
    version: "1.161.0",
    date: "2026-12-11",
    title: "Starred projects",
    changes: [
      "Star a project to keep it on the left rail: point at it on its client's page and a star shows after its name. Starred projects sit below a line on the rail, wherever you are; stars are yours alone.",
      "Every project on the rail shows its client's name above its own.",
    ],
  },
  {
    version: "1.160.7",
    date: "2026-12-11",
    title: "Planner named once",
    changes: ["In the left rail, a project whose name already ends with Planner (or Project) isn't given the word twice: PPC Planner reads PPC Planner."],
  },
  {
    version: "1.160.6",
    date: "2026-12-11",
    title: "Play shown until played",
    changes: ["On a phone, a video's Play stays in the middle until it's first played, then shows for a moment with each tap."],
  },
  {
    version: "1.160.5",
    date: "2026-12-11",
    title: "Phones and ads' videos",
    changes: [
      "On a phone, a video's Play or Pause shows in the middle for a moment as you tap, then fades, rather than staying over it.",
      "A Meta ad shows the label over the phone that says to scroll for the caption, as a Reel does.",
    ],
  },
  {
    version: "1.160.4",
    date: "2026-12-11",
    title: "Proofreading under the ad's copy",
    changes: [
      "On an ad, Frank's proofreading shows under Call to Action, after all its copy, rather than under Caption A.",
      "Versions has a thin line between the saved versions and an ad's Caption and Headline.",
    ],
  },
  {
    version: "1.160.3",
    date: "2026-12-11",
    title: "Variants in Versions",
    changes: [
      "On a post's page, a Meta ad's caption and headline are picked in Versions, after Copy, rather than under the phone.",
      "A Meta Feed or Carousel Ad's video opens filling the phone, as a Reel's does.",
      "TG is a large box again.",
    ],
  },
  {
    version: "1.160.2",
    date: "2026-12-11",
    title: "Paid Campaign, tidied",
    changes: [
      "A Paid Campaign post can have several Principles. Any project can add a Multiple Choice field of its own.",
      "TG is one line, and a Paid Campaign post's Format offers ad formats only.",
      "The separate Headline field on Paid Campaign projects made earlier is gone, its text moved into each post's Headline A (or the next free headline), and Ad Copy is hidden there.",
    ],
  },
  {
    version: "1.160.1",
    date: "2026-12-11",
    title: "Frank and the variants",
    changes: [
      "On a Meta ad, Draft with Frank writes every caption and headline, each with its own angle on the same offer, headlines kept short.",
      "Check WIIFM, Check Brand and the WIIFM note judge each caption and headline on its own and say which a point is about.",
    ],
  },
  {
    version: "1.160.0",
    date: "2026-12-11",
    title: "Caption and headline variants",
    changes: [
      "A Meta ad (Feed, Stories / Reels or Carousel) takes Caption A to C and Headline A to E, A being the caption and headline it already had.",
      "The phone shows A, with Caption and Headline buttons under it to show another, on the post's page and its review link.",
      "A Paid Campaign's table has a column for each, in place of Headline and Ad Copy; any other project can add them from Columns.",
    ],
  },
  {
    version: "1.159.0",
    date: "2026-12-11",
    title: "Live Date, and Paid Campaign's columns",
    changes: [
      "A Live Date for each post, typed in by your team in the post's window for what Frank can't find itself, such as Meta and YouTube ads. It's the post's live date everywhere, Analytics included; one Frank found on Instagram stays as found.",
      "A new Paid Campaign project starts with Live Date, Language, Product, Ad Name, Principles, TG, Objective, Funnel, Format, Status, Creative, Concept, Notes for Designer, VO, Text on Image, Headline, Ad Copy, WIIFM Direction, the two Feedbacks and Team. Time, Slides, Thumbnail Text and Alt Text can be added back in Column Management.",
      "Any other project can add Live Date from its table's Columns.",
    ],
  },
  {
    version: "1.158.1",
    date: "2026-12-11",
    title: "The moment in the comment box",
    changes: [
      "While a video is paused, the comment box says the moment itself (Add a comment at 0:21…), in place of the chip under it. A comment made then is made at that moment.",
    ],
  },
  {
    version: "1.158.0",
    date: "2026-12-10",
    title: "Reels fill the phone",
    changes: [
      "A Reel opens filling the phone's screen, as in the app. Collapse, at its top right, shows it as a post with its caption.",
      "Click anywhere on a video to play or pause it; a large Play or Pause shows in the middle as you point at it. The bar's own Play is gone.",
      "The timeline is thicker and takes a click or a drag anywhere, a playing video playing on from there. Back 10 seconds and the time are larger.",
      "Clicking a comment's mark on the timeline brings the comments back if they're hidden, and its card is larger, its words the caption's size.",
      "Over the phone, the label says to scroll to read the caption, or, while a Reel fills the phone, to collapse it first.",
      "Reset sits before Versions.",
    ],
  },
  {
    version: "1.157.1",
    date: "2026-12-10",
    title: "A post's toolbar on one line",
    changes: [
      "In a narrower window, Versions moves to the post's top right, above Fullscreen, rather than the toolbar going onto two lines; Share, + and Edit follow it if there's still no room.",
      "A long post name stops short of the buttons beside it, its whole name on hover.",
    ],
  },
  {
    version: "1.157.0",
    date: "2026-12-10",
    title: "Versions in one menu",
    changes: [
      "On a post's page, its versions (Creative, Copy, a video's Thumbnail, Text on Image and VO) are in one Versions menu beside Share.",
      "While any shows an earlier version, Reset beside Versions brings back the latest of all of them. Clicking a comment made on an earlier version shows Reset too.",
      "Fullscreen sits on its own at the top right of the post.",
    ],
  },
  {
    version: "1.156.6",
    date: "2026-12-10",
    title: "Captions at their laptop size",
    changes: [
      "The caption in the phone is back to its earlier size on a laptop, larger in Fullscreen, and never smaller than 11px in a short window.",
    ],
  },
  {
    version: "1.156.5",
    date: "2026-12-10",
    title: "Captions true to the phone",
    changes: [
      "A post's caption and text scale with the phone, smaller in a small window and larger in Fullscreen, so they wrap as on a real phone at any size.",
    ],
  },
  {
    version: "1.156.4",
    date: "2026-12-10",
    title: "A narrower Settings menu",
    changes: [
      "Settings' left menu is as wide as its longest name, leaving more room for the page.",
      "On Statuses, each status's Hides its posts, arrows and Remove sit at the right of its row.",
    ],
  },
  {
    version: "1.156.3",
    date: "2026-12-10",
    title: "Settings' X out of the way",
    changes: [
      "Settings' X, top right, has a strip of its own, so nothing on the page scrolls under it.",
      "Analytics' Projects table names each project's client first.",
      "On Plans, Monthly and Annual move under the notes when the window is narrow, rather than running past the page's edge.",
    ],
  },
  {
    version: "1.156.2",
    date: "2026-12-10",
    title: "Clearer client statuses",
    changes: [
      "A client that uses your agency's statuses now lists them in its Statuses settings, read-only.",
      "A client with its own statuses lists the agency's statuses it doesn't have, each with Add to put it in.",
    ],
  },
  {
    version: "1.156.1",
    date: "2026-12-10",
    title: "Top-ups on Billing Overview",
    changes: [
      "Billing Overview shows your AI top-up credits, with Top Up beside them and a link to Credit Usage, where your packs are listed.",
      "Packs of 100, 500 and 1,000 AI requests can now be bought with Top Up.",
    ],
  },
  {
    version: "1.156.0",
    date: "2026-12-10",
    title: "AI request top-ups",
    changes: [
      "Credit Usage shows your top-up credits: each pack bought, what's left of it and when it expires. Owners and Admins on a paid plan will be able to buy packs of 100, 500 or 1,000 AI requests there with Top Up, once they go on sale shortly.",
      "A pack is used once the month's allowance runs out, the soonest-expiring first, so drafting and checks carry on. Packs carry over from month to month and last 12 months.",
      "From 80% of the allowance, Credit Usage says so, and the message at the limit links to Top Up.",
      "An Ask Frank question about your workspace's data counts as two requests once the workspace has more than 500 posts.",
    ],
  },
  {
    version: "1.155.3",
    date: "2026-12-10",
    title: "Roomier column table",
    changes: ["Column Management, a table's Columns and the New Project window space their columns further apart."],
  },
  {
    version: "1.155.2",
    date: "2026-12-09",
    title: "Every column in a post's window",
    changes: [
      "A post's window now has a place for every column in the table. A field its formats don't use, such as VO or Thumbnail Text on a static ad, Slides on a single image, or Copy on a Story, shows greyed with why.",
    ],
  },
  {
    version: "1.155.1",
    date: "2026-12-09",
    title: "Columns, laid out as a table",
    changes: [
      "Column Management, a table's Columns and the New Project window list columns as a table: Column, Made by, Type and Tab & Section, its heading kept in view as it scrolls.",
      "Every one of Frank's columns says where it is in a post's window; the ones you add can be moved there.",
      "The table has a Thumbnail Text column for a video's cover words, and a format's own size shows under it in Format, so everything in a post's window is in the table too.",
    ],
  },
  {
    version: "1.155.0",
    date: "2026-12-09",
    title: "Place your own fields",
    changes: [
      "Any column you add has Shows in, under its name: where it shows in a post's window, on the Brief (Details, Concept, Design or Other Fields), at the end of Production, or after Copy on Content.",
      "Set it in Column Management for every project of a type, or in a table's Columns picker for that project alone.",
    ],
  },
  {
    version: "1.154.5",
    date: "2026-12-09",
    title: "No On-screen Hook",
    changes: ["Instagram and Facebook Reels no longer have an On-screen Hook field: a Reel's words on screen go in its Text on Image."],
  },
  {
    version: "1.154.4",
    date: "2026-12-08",
    title: "One click to a pin",
    changes: [
      "Clicking a comment goes to its pin or area in one click: anywhere on the comment on review links, and on a phone the artwork comes into view.",
      "A pin's glow pulses outward only.",
    ],
  },
  {
    version: "1.154.3",
    date: "2026-12-08",
    title: "Bigger pins that glow; roles in Team",
    changes: [
      "Pins and areas on the artwork are twice the size, and glow until their comment is resolved, on posts and review links.",
      "In a post's window, Team shows each person's role after their name, on the people picked and in + Add someone.",
    ],
  },
  {
    version: "1.154.2",
    date: "2026-12-08",
    title: "Role type alone in Users",
    changes: ["In Settings → Team → Users, each team member's role type shows under their name on its own, without their designation as well."],
  },
  {
    version: "1.154.1",
    date: "2026-12-08",
    title: "One row per person in Users",
    changes: [
      "In Settings → Team → Users, someone on more than one client shows once, with all their clients listed and each removable on its own.",
      "Each team member's role type shows under their name, before their designation.",
    ],
  },
  {
    version: "1.154.0",
    date: "2026-12-08",
    title: "Role types",
    changes: [
      "Everyone on your team picks a role type: Account Management, Strategy, Content, Design, Production, Marketing, Leadership or Other. You'll be asked once when you next sign in, and can change it on My Profile.",
      "Every project shows each person's role type after their name in the Team column, unless a role is set for them on that project in its Settings.",
    ],
  },
  {
    version: "1.153.1",
    date: "2026-12-08",
    title: "Update Team and Add Feedback in the table",
    changes: [
      "In the table, a post's Team has Update Team, opening the post's Edit window at its Team.",
      "Internal Feedback always has Add Feedback for your team, straight to the post's comment box.",
      "Ask Frank and Help each open with a line on what they're for, without repeating their name.",
    ],
  },
  {
    version: "1.153.0",
    date: "2026-12-08",
    title: "Ask Frank, its own button",
    changes: [
      "Ask Frank has its own button in the header, beside Help (the ?). It opens with a few things to try, one with a teammate to pick, and your conversations, each with its date and time.",
      "Search can ask Frank: whatever you type, the last result asks Frank it.",
      "In a conversation, New Conversation sits under its name, the box says Continue discussing with Frank, and Ask is under the box, as wide as it.",
      "Help is its topics alone, without the box to ask Frank.",
    ],
  },
  {
    version: "1.152.0",
    date: "2026-12-07",
    title: "Your conversations with Frank",
    changes: [
      "Ask Frank keeps your conversations on your account, listed under Your Conversations: open one to carry on, rename or delete it from its menu, or start a New Conversation. Only you can read them.",
      "Ask Frank no longer counts the sample client in answers about your work.",
    ],
  },
  {
    version: "1.151.0",
    date: "2026-12-07",
    title: "Ask Frank about your work",
    changes: [
      "Your team can ask Frank about your own work: how many posts were added today, which have missed their deadline, what a client said about a post, who's leading it, or how fast approvals are. Frank answers from what you can see, quotes captions and comments, links the clients, projects and posts it names, and each answer uses one of your workspace's AI requests. Owners and Admins also get Analytics' figures.",
      "Only a view's maker can save over it. Anyone else who changes a view saves it as a new one.",
      "On a phone, Pin and Area sit clear of the comment box on review links too.",
    ],
  },
  {
    version: "1.150.1",
    date: "2026-12-07",
    title: "Only Owners remove others' views",
    changes: [
      "Only a view's maker or an Owner can rename it, delete it or take it off a project. Anyone on the team can still save columns and filters over a shared view.",
    ],
  },
  {
    version: "1.150.0",
    date: "2026-12-07",
    title: "Drag projects into folders; one sort",
    changes: [
      "On a client's page, drag a project onto a folder to file it there, or onto the band that appears above the other projects to take it out of its folder.",
      "Clients and a client's projects sort the same way: Latest activity, A–Z or Recently added. Deadline is no longer an option.",
      "On a phone, the sort sits under Active and Archived when they don't fit on one row.",
    ],
  },
  {
    version: "1.149.9",
    date: "2026-12-07",
    title: "A clearer Concept Generator introduction",
    changes: ["The Concept Generator's introduction is split into three short paragraphs."],
  },
  {
    version: "1.149.8",
    date: "2026-12-07",
    title: "What Saved does",
    changes: ["The Concept Generator and its Saved tab now say what saving does: an idea or concept set aside in your own folder, to write up, add to the Table or Unsave later."],
  },
  {
    version: "1.149.7",
    date: "2026-12-07",
    title: "Slides in paragraphs",
    changes: ["A concept's visual concept reads in paragraphs, the overall direction first and then each slide on its own, here and on the post once it's in the Table."],
  },
  {
    version: "1.149.6",
    date: "2026-12-07",
    title: "Saved concepts side by side",
    changes: ["On Saved, your saved concepts are listed on the left with the one you pick open beside them, as on Concepts."],
  },
  {
    version: "1.149.5",
    date: "2026-12-07",
    title: "Saved, said",
    changes: [
      "Renaming in Column Management, Statuses and Strategy Fields shows Saved with a tick once it's saved, and the box turns red if it didn't save.",
      "Saved concepts take the full width, and Feedback for Frank says what it's for under its heading.",
    ],
  },
  {
    version: "1.149.4",
    date: "2026-12-07",
    title: "Column Management",
    changes: ["Workspace Settings → General → Project Types is now called Column Management."],
  },
  {
    version: "1.149.3",
    date: "2026-12-07",
    title: "Clearer concept feedback",
    changes: [
      "A concept's Feedback for Frank says what it's for: your thumbs, reasons and note are what Regenerate with Feedback writes the new version from, and a note just typed is saved first.",
      "A concept's actions sit on one line, and a button's words never break over two lines anywhere.",
      "In My Views, Private sits right after a view's name; on a phone, Pin and Area are the same size inside.",
    ],
  },
  {
    version: "1.149.2",
    date: "2026-12-07",
    title: "Private views",
    changes: [
      "A view can be private, seen by you alone: tick Private as you save it, or use Make Private in its menu or My Views. A private view has a lock on its tab.",
      "The dashboard's counts say what they count and which: Clients | Active, Projects | Active, Posts | Waiting Approval and Posts | Waiting Feedback.",
    ],
  },
  {
    version: "1.149.1",
    date: "2026-12-07",
    title: "Pin and Area everywhere",
    changes: [
      "Pin and Area work on a Reel on review links, in Fullscreen and on a phone: a video pauses so the mark goes on that frame, at that moment.",
      "On a phone, picking Pin or Area shows the post, and placing it brings you back to the comment box.",
      "A review link's comments panel is spaced as a post page's.",
    ],
  },
  {
    version: "1.149.0",
    date: "2026-12-07",
    title: "Share your views across projects",
    changes: [
      "My Profile → My Views: put a view you've made on your other projects, or take it off one. It stays one view, so a change saved on any of them shows on all.",
      "The + beside Main Table now also lets you add one of your views to the project.",
      "On a phone, review links use the bigger text too, a notification opens its post at the comment, and Clients no longer shows the counts at the top.",
    ],
  },
  {
    version: "1.148.0",
    date: "2026-12-07",
    title: "Bigger on a phone",
    changes: [
      "On a phone, text, names, pills and buttons are about a fifth bigger, from the clients list to a post's comments, Activity, Notifications, Search and Help.",
      "On a phone, text boxes are big enough that an iPhone no longer zooms in when you type.",
    ],
  },
  {
    version: "1.147.4",
    date: "2026-12-07",
    title: "Thumbnails on a video's versions",
    changes: [
      "In a post's Content tab, a video's Creative versions show its thumbnail, once it has one, instead of a blank first frame.",
      "The Content tab now runs Creative, Final Asset, Thumbnail, then Final Thumbnail.",
    ],
  },
  {
    version: "1.147.3",
    date: "2026-12-07",
    title: "Final Thumbnail without a link",
    changes: ["With no Final Thumbnail link saved, Final Thumbnail downloads the post's latest thumbnail from Frank, a still picked from the video included."],
  },
  {
    version: "1.147.2",
    date: "2026-12-07",
    title: "Final Thumbnail on the post",
    changes: ["A post's page shows Final Thumbnail under Final Asset, on the right, for your team."],
  },
  {
    version: "1.147.1",
    date: "2026-12-07",
    title: "Final Thumbnail, and columns that move the same way",
    changes: [
      "A video post takes a Final Thumbnail link in its Content tab, after Final Asset. In the table it opens from a Final Thumbnail button, stacked with Final Asset under Update.",
      "Dragging a column by its heading in a table works as dragging a row in the Columns window: the grip on hover, and a line on the side it lands.",
    ],
  },
  {
    version: "1.147.0",
    date: "2026-12-07",
    title: "Your own Strategy fields, and project types set your way",
    changes: [
      "Workspace Settings → Knowledge → Strategy Fields: add fields of your own to every client's monthly Strategy, after Objective to Notes. Frank follows them when drafting, as it does the rest.",
      "A Strategy month's boxes are twice as tall.",
      "A project type's Columns now just lists its columns: reorder, rename, add your own, or remove any, Frank's included. What's set there is the type's default.",
      "A new project starts with every one of its type's columns ticked, and you choose there which it shows.",
    ],
  },
  {
    version: "1.146.0",
    date: "2026-12-07",
    title: "Project types",
    changes: [
      "Workspace Settings → General → Project Types: add, rename, reorder and remove the types a new project can be, under Content Planner and Project.",
      "Each type has its default columns: their order, which show, their names, and columns of its own of any kind. A new project of that type starts with them, and they can still be changed as it's made.",
      "Projects already made keep their own columns. Renaming a type renames it on its projects too.",
      "In a post's window, the fields a project's type gave it sit under Details, and every custom field follows the table's column order.",
    ],
  },
  {
    version: "1.145.12",
    date: "2026-12-06",
    title: "Swipe through carousels",
    changes: [
      "On a phone, swipe a carousel left or right to move between its slides, on a post's page and on review links.",
    ],
  },
  {
    version: "1.145.11",
    date: "2026-12-06",
    title: "A tidier phone header",
    changes: [
      "On a phone, Mark All Read sits on the same row as the All and Mentions pills.",
      "On a phone, the menu icon is a little bigger, with more room before Frank's logo.",
    ],
  },
  {
    version: "1.145.10",
    date: "2026-12-06",
    title: "Simpler Notifications",
    changes: [
      "Notifications has two pills, All and Mentions, each counting what you haven't read. Both list unread first, then read.",
      "To delete read notifications, press Select on the Read heading.",
    ],
  },
  {
    version: "1.145.9",
    date: "2026-12-06",
    title: "Filters on a phone",
    changes: [
      "On a phone, a project has the table's Filters button: Status, Language, Platform, Type, Creatives and Copy.",
    ],
  },
  {
    version: "1.145.8",
    date: "2026-12-06",
    title: "No dead ends on a phone",
    changes: [
      "On a phone, Frank no longer offers links or buttons to pages that only open on a computer, such as Settings, My Profile and a client's Knowledge.",
    ],
  },
  {
    version: "1.145.7",
    date: "2026-12-06",
    title: "Quieter updates, simpler settings",
    changes: [
      "The version you're on, and its date, shows under Sign out in your picture's menu. New versions no longer put a dot on your picture.",
      "A project's Settings no longer have the Progress and Statuses sections.",
      "A project's Discussion and Activity Log open flush under the top bar again.",
    ],
  },
  {
    version: "1.145.6",
    date: "2026-12-06",
    title: "Project panels toggle",
    changes: ["A project's Discussion and Activity Log stay highlighted while open, close when you press them again, and open just under the project's header so their icons stay in reach."],
  },
  {
    version: "1.145.5",
    date: "2026-12-05",
    title: "Mentions in Notifications",
    changes: [
      "Notifications has a Mentions pill: every time someone mentioned you, in a post's comments or a project's Discussion.",
      "On a phone, Mark All Read sits under the pills.",
    ],
  },
  {
    version: "1.145.4",
    date: "2026-12-05",
    title: "Top bar, tidied",
    changes: [
      "Notifications is wider, so its row of All, Unread, Read and Mark All Read stays on one line.",
      "The Notifications and Help icons stay highlighted while they're open, and your picture's menu closes when you click your picture again.",
    ],
  },
  {
    version: "1.145.3",
    date: "2026-12-05",
    title: "What's New, and a calmer bell",
    changes: [
      "New versions of Frank are no longer in Notifications: a small dot on your picture shows when there's something new, and What's New in its menu opens Updates.",
      "Notifications has Mark All Read on the same row as All, Unread and Read. On a computer, a filter by client follows it; the filter by person and the settings button are gone (settings are in My Profile → Notifications).",
      "On a phone, Notifications has no title, and each page starts the same distance under the header.",
    ],
  },
  {
    version: "1.145.2",
    date: "2026-12-05",
    title: "Phone bar, refined",
    changes: [
      "On a phone, the first tab is now Clients, and moving to another tab closes Notifications or Search.",
      "Activity's pills are your clients: pick one to see just theirs. Each line names its client and project.",
      "Phone pages no longer repeat their title under the bar's.",
    ],
  },
  {
    version: "1.145.1",
    date: "2026-12-05",
    title: "Bigger header on phones",
    changes: ["On a phone, the menu button, Help and your picture are a little bigger, and the menus they open are larger and easier to tap."],
  },
  {
    version: "1.145.0",
    date: "2026-12-05",
    title: "A bar for your phone, and Activity",
    changes: [
      "On a phone, a bar along the foot of the screen takes you around: Home, Notifications, Activity and Search. Notifications and Search open full screen.",
      "Activity shows everything happening across the projects you're part of, newest first, each line naming its project. All shows them all; tap a project to see just its own.",
      "Clients get Home, Notifications and Search on their phones.",
    ],
  },
  {
    version: "1.144.0",
    date: "2026-12-05",
    title: "Something to build on",
    changes: [
      "New Ideas takes up to 5 images or PDFs to build on, such as a product shot, key visual, moodboard, past ad or brand deck. Frank builds the ideas around them and matches their look, unless your rough idea says otherwise.",
      "Frank now also reads the client's Knowledge files when suggesting ideas.",
      "Frank writes a short note of what the files show, and that note guides writing up, More Ideas and Regenerate. What Frank Was Given, in a request's ⋯ menu, shows the files and the note.",
    ],
  },
  {
    version: "1.143.2",
    date: "2026-12-05",
    title: "Requests and Past Requests",
    changes: [
      "Each time you ask Frank for ideas is now called a request. Once every idea in one has been written up, saved, added or dismissed, it moves to Past Requests at the foot of Ideas, showing where its ideas went.",
      "While Frank is writing an idea up, Write Up Ticked and that idea's buttons wait, so nothing is written up twice.",
      "The concepts lose their blue side edges.",
    ],
  },
  {
    version: "1.143.1",
    date: "2026-12-05",
    title: "Back to the Concept Generator",
    changes: ["A post opened from the Concept Generator's In the Table has Concept Generator as its back link, returning to In the Table."],
  },
  {
    version: "1.143.0",
    date: "2026-12-05",
    title: "Concept Generator by stage",
    changes: [
      "The Concept Generator is laid out by stage: Ideas, then Concepts, then In the Table, with Saved apart, each tab showing how many are waiting.",
      "New Ideas, at the top, asks Frank for more in a window.",
      "Ideas are short cards under the set they came from: Write Up, Save or Dismiss each, or tick several and write them up together. Why This shows Frank's reasoning; a set's ⋯ menu has its dates, Hide and Delete.",
      "Concepts show as a list beside the one you pick in full. Add to Table on a concept, or tick several and add them together. In the Table lists what's been added, with a link to each post.",
      "Save for Later is now Save, and your own folder opens in Saved.",
    ],
  },
  {
    version: "1.142.4",
    date: "2026-12-05",
    title: "A glow when you're mentioned",
    changes: ["With the comments hidden, the count on their tab glows while an open comment mentions you, and stops once it's resolved."],
  },
  {
    version: "1.142.3",
    date: "2026-12-05",
    title: "Speech messages clear themselves",
    changes: ["A message from speaking a comment (such as the iPhone one) now goes after 5 seconds, or as soon as you open the comment box from the bubble over the artwork."],
  },
  {
    version: "1.142.2",
    date: "2026-12-05",
    title: "Fullscreen opens without comments",
    changes: ["Fullscreen now opens with the comments hidden, just the tab with the open count. Show them there with the tab or C; the page keeps its own choice."],
  },
  {
    version: "1.142.1",
    date: "2026-12-05",
    title: "Fullscreen comments",
    changes: [
      "In Fullscreen, the comments hide and show as they do on the page: the icon in their header, then the tab with the open count, or C. Hiding them on the page hides them in Fullscreen too.",
      "Fullscreen's comments no longer touch the panel's edge.",
    ],
  },
  {
    version: "1.142.0",
    date: "2026-12-05",
    title: "Hide the comments",
    changes: [
      "On a computer, the button at the right of the Comments header folds them into a slim tab showing how many are open, so the post has the room. Click the tab, or press C, to bring them back. It stays the way you left it.",
      "A post's comments now open at the newest, by the comment box, with the older ones above.",
    ],
  },
  {
    version: "1.141.6",
    date: "2026-12-05",
    title: "Comments panel lined up",
    changes: ["On a post's page, the comments, the comment box, its pills and buttons line up with the panel's lines, the filter ends where they end, and Pin, Area and Speak sit a little higher."],
  },
  {
    version: "1.141.5",
    date: "2026-12-05",
    title: "Pin, Area and Speak named",
    changes: [
      "Above the comment box on a computer, each tool has its name after its icon: Pin, Area and Speak. Region is now called Area, on comments too.",
      "On a phone, the button beside Post shows the mic and Speak, and Stop while it listens.",
      "On an iPhone, Chrome can't turn speech into text for websites (only Safari can). Frank now says so, and suggests the keyboard's mic or Safari, rather than staying stuck on the red dot.",
      "Messages from speaking a comment sit under the buttons, so the buttons keep their size.",
    ],
  },
  {
    version: "1.141.4",
    date: "2026-12-04",
    title: "Comments panel tidied",
    changes: [
      "On a post's page, the first comment lines up with the Creative version dropdown, and the line above the comment box matches the one under Comments.",
      "The Private, Slack and On behalf pills are 10% bigger.",
    ],
  },
  {
    version: "1.141.3",
    date: "2026-12-04",
    title: "Phone comment box and carousel count",
    changes: [
      "On a phone, the comment box that opens from the bubble over the artwork has its Comment title and close button above the box again.",
      "On a phone, a carousel's count (such as 1 / 7) sits beside the comment bubble rather than under it.",
    ],
  },
  {
    version: "1.141.2",
    date: "2026-12-04",
    title: "Roomier comment box on phones",
    changes: ["On a phone, the comment box is taller with larger words, Post, Approve and the mic are bigger, and the Private, Slack and On behalf pills are easier to tap."],
  },
  {
    version: "1.141.1",
    date: "2026-12-04",
    title: "Mic beside Pin and Region",
    changes: [
      "Speak is now a mic icon beside Pin and Region, above the comment box. On a phone, and in a reply, it sits after Post.",
      "Post now comes before Approve.",
    ],
  },
  {
    version: "1.141.0",
    date: "2026-12-04",
    title: "Speak a comment",
    changes: [
      "Every comment and reply box has a Speak button: tap it, speak, and your words appear as you talk. Tap Stop when you're done, check it, then Post.",
      "For your team, Frank then tidies the words (punctuation, capitals, the ums and repeats) without changing what you said, using one of your monthly AI requests. Undo puts back exactly what was heard.",
      "Clients and review-link visitors can speak comments too, kept as heard. It works in Chrome and Safari, not Firefox.",
    ],
  },
  {
    version: "1.140.1",
    date: "2026-12-04",
    title: "Paid Campaign fields in Details",
    changes: ["In a Paid Campaign post's window, Product, Principles, TG, Objective, Funnel and Headline are now part of Details, after Ad Name, rather than Other Fields."],
  },
  {
    version: "1.140.0",
    date: "2026-12-04",
    title: "Paid Campaign planners",
    changes: [
      "A new planner of type Paid Campaign starts with its own columns: Product, Ad Name, Principles, TG, Objective, Funnel, Headline and Ad Copy among them. You can still change them before creating it.",
      "A post's window uses the planner's names for its name and copy, such as Ad Name and Ad Copy.",
      "Paused is now a Live status.",
    ],
  },
  {
    version: "1.139.1",
    date: "2026-12-04",
    title: "Added columns easier to spot",
    changes: ["In the Columns list, a column added for the project has a blue Added tag, and its remove button is a small square with the cross centred."],
  },
  {
    version: "1.139.0",
    date: "2026-12-04",
    title: "Instagram privacy and client connecting",
    changes: [
      "A client who sees the Feed Preview without their Instagram connected is told their agency will connect it, rather than pointed at a Settings page they can't open.",
      "When someone removes Frank from their Instagram, or asks Meta to delete their data, Frank also deletes the links and times of their posts it had matched to planned posts. The privacy policy now says what Frank keeps of those posts.",
    ],
  },
  {
    version: "1.138.1",
    date: "2026-12-04",
    title: "Instagram stays connected",
    changes: ["A connected Instagram account is now renewed before its access runs out, even for a client with nothing scheduled, so it no longer needs reconnecting after 60 days."],
  },
  {
    version: "1.138.0",
    date: "2026-12-03",
    title: "Table and Calendar views",
    changes: [
      "A project's views are now Table (a month at a time, as Month was) and Calendar; Week has gone.",
      "Table and Calendar stay put when you switch between them, and Today sits after them, once you've moved off the current month.",
    ],
  },
  {
    version: "1.137.2",
    date: "2026-12-03",
    title: "Reel buttons placed as on the page",
    changes: ["On a phone, an expanded Reel's Collapse and Comment buttons sit as far in from the video's corner as they do on the page."],
  },
  {
    version: "1.137.1",
    date: "2026-12-03",
    title: "Calendar statuses at the foot, and Today when needed",
    changes: [
      "On the Calendar view, a post's status sits at the bottom of its day.",
      "Today shows only once you've moved off the current month or week, where it brings you back.",
    ],
  },
  {
    version: "1.137.0",
    date: "2026-12-03",
    title: "Statuses on the calendar",
    changes: [
      "The Calendar view shows each post's status at its foot, and no longer its time.",
      "The calendar's days stay seven equal columns under their names, however long a post's formats; two formats sit one under the other.",
    ],
  },
  {
    version: "1.136.1",
    date: "2026-12-03",
    title: "Tidier buttons and notice on a phone",
    changes: [
      "On a phone, an expanded Reel's Collapse and Comment buttons sit one under the other, as on the page, further in from the screen's edge, on a half-black background that shows on any artwork.",
      "The update notice's words fit on one line on a phone, its buttons beneath.",
    ],
  },
  {
    version: "1.136.0",
    date: "2026-12-03",
    title: "Comment from the top on a phone",
    changes: [
      "On a phone, a comment bubble on the artwork brings the comment box to the top of the screen, beside the Reel or image, with a Close. Posting puts it back. On a post's page and on a review link.",
      "An expanded Reel's Collapse button now sits at the top right of a phone's screen.",
    ],
  },
  {
    version: "1.135.0",
    date: "2026-12-03",
    title: "Posts, Creatives and Copy filters",
    changes: [
      "In the Filters menu, Posts picks All, Active or Archived (Active at first), in place of the Active and Archived buttons. With All, archived posts show faded among the rest, and a selection of both can Archive or Restore each.",
      "Creatives and Copy filters show the posts with or without artwork, or copy. A saved view keeps them.",
    ],
  },
  {
    version: "1.134.3",
    date: "2026-12-03",
    title: "Bigger Approve and Post on a phone",
    changes: [
      "On a phone, a post's Approve and Post buttons are bigger, the comment box has room under the line above it, and the update notice no longer cuts its Reload button short.",
    ],
  },
  {
    version: "1.134.2",
    date: "2026-12-03",
    title: "Easier sign-in on a phone",
    changes: [
      "On a phone, the sign-in screens and a review link's passcode screen have slightly larger text and bigger buttons.",
    ],
  },
  {
    version: "1.134.1",
    date: "2026-12-03",
    title: "Format pills sized to fit",
    changes: [
      "Format pills are now the same size as the Status pills, and the Format column widens to fit the longest format on a project. A width you set yourself still wins.",
    ],
  },
  {
    version: "1.134.0",
    date: "2026-12-03",
    title: "Coloured formats and a Video or Static filter",
    changes: [
      "A post's formats are coloured in the tables and on the calendar: green for video, rust for static, orange for a Story, which can be either.",
      "A new Type filter shows Video or Static posts; a Story shows under both. A saved view keeps it with its other filters.",
      "The filters are now always in the one Filters button, at every window width, so the toolbar stays uncluttered.",
    ],
  },
  {
    version: "1.133.0",
    date: "2026-12-03",
    title: "Check Creative and Check Design read videos",
    changes: [
      "On a video post, Check Creative reads a frame every 2 seconds (frames where nothing changed are left out) and the thumbnail, checks the words on screen against the Text on Image, and gives Frank's view of the video: the hook, story flow, pacing, sound off, safe zones, brand and call to action. It goes by the VO script, as it can't hear the sound.",
      "Check Design reads the video's frames and thumbnail too. Each is still one AI request.",
    ],
  },
  {
    version: "1.132.1",
    date: "2026-12-03",
    title: "Added columns marked",
    changes: ["In a table's Columns list, and the New Project window's, a small Added tag marks the columns added for that project, as against Frank's own."],
  },
  {
    version: "1.132.0",
    date: "2026-12-03",
    title: "Starred languages",
    changes: [
      "Star a client's most used languages in the Languages filter: they come first there and in every language picker on its projects. English starts starred; the rest are A to Z.",
    ],
  },
  {
    version: "1.131.0",
    date: "2026-12-02",
    title: "Client Users, Missed Deadlines and mention counts",
    changes: [
      "The Clients table shows each client's people under Client Users, in full.",
      "A red number beside a client's name counts your unread mentions there; click it to see them again at the bottom right.",
      "A client's projects table shows each project's Missed Deadlines, in red: posts whose date has passed and aren't live.",
      "Status is gone from both tables; the Active and Archived filters above them stay.",
    ],
  },
  {
    version: "1.130.1",
    date: "2026-12-02",
    title: "Shorter Target Audience and Tone of Voice",
    changes: [
      "On a client's page, Target Audience now lists its groups, Primary, Secondary and so on, a line each, and Tone of Voice is a few short, punchy lines. Each client's two boxes are rewritten the next time someone on the team opens it.",
    ],
  },
  {
    version: "1.130.0",
    date: "2026-12-02",
    title: "Client Users on a client's projects",
    changes: ["A client's page shows, for Owners and Admins, a Client Users column with the client's people on each project. Anyone who hasn't signed up yet is marked on hover."],
  },
  {
    version: "1.129.1",
    date: "2026-12-02",
    title: "Languages filled in for every post",
    changes: ["Every existing post with copy now has its language filled in. Those requests are a one-off, shown in Credit Usage but not counted towards your monthly AI limit."],
  },
  {
    version: "1.129.0",
    date: "2026-12-02",
    title: "Languages detected, and views that keep their filters",
    changes: [
      "Frank fills in a post's language from its copy, Text on Image or VO once they're saved, Hinglish included, while it's blank; one you've picked is never changed. One small AI request a post.",
      "Changing the statuses, languages or platform shown now asks to save the view, and a saved view keeps its filters. Cancel beside Save puts the view back.",
      "The Language column is only as wide as it needs to be.",
    ],
  },
  {
    version: "1.128.0",
    date: "2026-12-02",
    title: "Duplicate posts, and languages",
    changes: [
      "Tick posts in the table and Duplicate: each copy is named \"(Copy)\" and keeps the status, dates, team, brief and language, without the artwork, caption, Text on Image or VO.",
      "A post's language (English, the other EU languages, Hindi or Hinglish): under Team on its Brief, and in a new Language column after Time that your team can change from the table.",
      "A Languages filter beside Statuses. On screens narrower than 1,600px the filters sit in one Filters button, so the toolbar stays on one line.",
    ],
  },
  {
    version: "1.127.0",
    date: "2026-12-02",
    title: "Frank on a narrower window",
    changes: [
      "On a narrower window (a laptop with a side panel open), nothing wraps: a project's title and the breadcrumbs stay on one line, shortened with \"…\" (in full on hover).",
      "Week, Publish Date and Day become one compact column, the day and week under the date, giving the rest of the table more room.",
      "Status, Platform and Active/Archived sit in one Filters button, with a dot while any is changed; Concept Generator and + New show as their icons.",
      "A post's comments column is a little narrower, so the post keeps its room.",
    ],
  },
  {
    version: "1.126.10",
    date: "2026-12-02",
    title: "A clearer account line on review links",
    changes: ["On a review link, Optional reads in black, Create Account (was Create an account) and Log In go bold on hover, and Pick your name sits a little further in."],
  },
  {
    version: "1.126.9",
    date: "2026-12-02",
    title: "Post and Approve side by side",
    changes: [
      "On a review link, Post and Approve sit side by side, Approve in Frank's green.",
      "A clearer \"i\" beside \"Pick your name\", saying how to comment on part of the image or video.",
    ],
  },
  {
    version: "1.126.8",
    date: "2026-12-02",
    title: "Review link touches",
    changes: [
      "On a computer, a review link shows the client's round logo before their name.",
      "The line above the name list reads \"Pick your name. Comment + Post or Approve.\", with an \"i\" that says how to pin a spot or box an area.",
      "Pin and Area sit closer to the comment box.",
    ],
  },
  {
    version: "1.126.7",
    date: "2026-12-01",
    title: "Help on review links",
    changes: ["A review link has its own Help, the \"?\" at the top right: how to review, pin, approve, and see all your posts in one place, written for whoever opens the link."],
  },
  {
    version: "1.126.6",
    date: "2026-12-01",
    title: "Truer Feed labels, and revoked invites tidied",
    changes: [
      "In a Feed, a post at Live whose date is ahead says Scheduled; Live means it's really out; a post that's due but not on the client's connected Instagram says Not found on Instagram and stays in the grid.",
      "With Instagram connected, Frank's tile gives way to the real post once Frank has found it there, not just because its date passed.",
      "Revoking a client's invite also takes their name off review links.",
    ],
  },
  {
    version: "1.126.5",
    date: "2026-12-01",
    title: "Review links laid out like a post",
    changes: [
      "On a computer, a review link's Brief, Content and Feed are icons in a bar above the phone, as on a post's page (hover for their names).",
      "Its comments look as they do on a post's page.",
    ],
  },
  {
    version: "1.126.4",
    date: "2026-12-01",
    title: "Save as New View only when something changed",
    changes: ["A column added and then deleted no longer leaves Save as New View showing; a view counts as changed only by what you can see."],
  },
  {
    version: "1.126.3",
    date: "2026-12-01",
    title: "A cleaner post header",
    changes: [
      "On a post, one Status dropdown, as on the table, in place of the six stage pills, with Brief, Content and Feed as icons beside it (hover for their names).",
      "\"Scroll to read the caption\" follows your pointer over the phone, and only when there's more to scroll to.",
      "Share and + New are two buttons again on a post, and the header buttons on posts and tables match the Status dropdown's size.",
    ],
  },
  {
    version: "1.126.2",
    date: "2026-12-01",
    title: "Columns and a tidier post header",
    changes: [
      "Adding a column to a table asks you to save it as a new view (or Save, on a saved view).",
      "Columns your team added can be deleted from the Columns menu by Owners and Admins; the standard columns can still only be hidden.",
      "On a post, Share and + New are one button: Share, with New Post in the menu beside it.",
    ],
  },
  {
    version: "1.126.1",
    date: "2026-12-01",
    title: "Quieter \"is editing\"",
    changes: ["Someone editing a post shows as a pulsing green dot on their picture instead of a line of text; hover any picture for the name, or \"Hardik is editing\"."],
  },
  {
    version: "1.126.0",
    date: "2026-12-01",
    title: "Pins and areas on review links",
    changes: [
      "On a review link, the client's people and your team can place a pin or draw an area on the artwork, then comment on it, as on the post's page.",
      "Pins and areas show numbered on the link's artwork; a comment's \"Pin 2\" picks its own out. Your team's Private ones are never shown to the client.",
    ],
  },
  {
    version: "1.125.7",
    date: "2026-12-01",
    title: "Inviting with the sample client ticked",
    changes: ["Inviting a User with the sample client ticked among their clients no longer fails; they're given it once, with the rest."],
  },
  {
    version: "1.125.6",
    date: "2026-12-01",
    title: "Faster planners and posts",
    changes: ["Planners and posts load much faster, especially on projects with many posts: production versions, designer notes, proofreads and final links are read in a fraction of the time."],
  },
  {
    version: "1.125.5",
    date: "2026-11-30",
    title: "Tidier Discovery headers",
    changes: [
      "Each Discovery area's line on what it holds now sits under its title, in the header.",
      "More room above the Concept Generator's \"Before Frank can suggest concepts\" box.",
    ],
  },
  {
    version: "1.125.4",
    date: "2026-11-30",
    title: "Finished sets stay folded",
    changes: ["On the Concept Generator, a set of ideas with nothing left to decide stays folded when you come back, and says \"No ideas left\"."],
  },
  {
    version: "1.125.3",
    date: "2026-11-30",
    title: "What each Discovery area is for",
    changes: ["Every Discovery area has a line under its title saying what goes in it and what Frank uses it for."],
  },
  {
    version: "1.125.2",
    date: "2026-11-30",
    title: "Tidier Saved Ideas",
    changes: ["Saved Ideas lists each person's folder by name beside its heading; a folder's ideas show only once you pick it."],
  },
  {
    version: "1.125.1",
    date: "2026-11-30",
    title: "Knowledge from the Concept Generator",
    changes: ["The Concept Generator page is titled as such, with a Knowledge link straight to the client's Discovery."],
  },
  {
    version: "1.125.0",
    date: "2026-11-30",
    title: "Saved Ideas",
    changes: [
      "Save for Later puts any idea in your own folder under Saved Ideas, out of its set and not in the Table. Everyone on the project can open everyone's folder.",
      "Write ideas up, or add them to the Table, from a folder when their time comes; they stay even if their set is deleted.",
      "Ideas are now ideas until they're in the Table: Add Selected to Table.",
    ],
  },
  {
    version: "1.124.3",
    date: "2026-11-29",
    title: "Hide or delete a set of ideas",
    changes: [
      "Hide a set of ideas to put it out of sight; Show hidden sets brings it back, and it still teaches Frank.",
      "Owners and Admins can Delete a set for good; posts already in the planner stay.",
    ],
  },
  {
    version: "1.124.2",
    date: "2026-11-29",
    title: "Who did what on concepts",
    changes: [
      "Each set of ideas says who asked for it, and each idea or concept who last decided on it, edited it or added it to the planner.",
      "What folds on the Concept Generator page shows a plus or a minus.",
    ],
  },
  {
    version: "1.124.1",
    date: "2026-11-29",
    title: "Concept Generator button",
    changes: [
      "The planner's Concepts button is now Concept Generator, with a lightbulb.",
      "A project's Active and Archived sit after the table's Columns pill.",
    ],
  },
  {
    version: "1.124.0",
    date: "2026-11-29",
    title: "Ideas before concepts",
    changes: [
      "Suggest now gives short ideas first, in about half a minute: OK, Hold or Dismiss each.",
      "Write Up OK'd turns the OK'd ideas into full concepts; More Ideas replaces the ones you dismissed.",
    ],
  },
  {
    version: "1.123.1",
    date: "2026-11-29",
    title: "Clearer prompts on Concepts",
    changes: ["The Rough Idea and note boxes on Concepts give general examples rather than one client's."],
  },
  {
    version: "1.123.0",
    date: "2026-11-29",
    title: "Review and add concepts",
    changes: [
      "On each concept: thumbs up or down with reasons and a note, pick the Text on Image and caption, edit it, or Regenerate a new one with your feedback.",
      "Tick concepts and Add Selected to Planner: each becomes a post at Concept, ready for the client to approve.",
      "Frank learns from what your team liked and disliked for each client.",
    ],
  },
  {
    version: "1.122.1",
    date: "2026-11-29",
    title: "Concepts in the planner; your own levers",
    changes: [
      "Concepts now sit in each Content Planner: a Concepts button in the planner's header opens its own concepts.",
      "Levers are your workspace's own, in Workspace Settings → Knowledge → Levers: Owners and Admins add, edit or switch them off.",
    ],
  },
  {
    version: "1.122.0",
    date: "2026-11-29",
    title: "Concepts",
    changes: [
      "On the Agency and Enterprise plans, a client's Concepts page asks Frank for post concepts: how many, for a month or a date, on which platforms, with an optional rough idea.",
      "Frank plans each concept through the brand's features, WIIFM, levers and dates, writes three Text on Image and three caption options, and a critic scores it, flagging any claim not in the Proof Bank.",
      "Concepts are kept for the client, chosen or not. Rating them and adding them to a planner come next.",
    ],
  },
  {
    version: "1.121.0",
    date: "2026-11-29",
    title: "Concept generator foundations",
    changes: [
      "Discovery has six new areas: Vision and Mission, Markets, Competitors, Weaknesses, Online Presence and Proof Bank (one claim a note, with its source).",
      "On the Agency and Enterprise plans, Discovery says what the coming concept generator still needs written.",
      "Workspace Settings → Knowledge → House Style: how your workspace writes, under each client's own voice, starting from Frank's default.",
    ],
  },
  {
    version: "1.120.1",
    date: "2026-11-28",
    title: "Industry dates in Discovery",
    changes: [
      "Discovery has a new area, Industry Dates, Events and Special Occasions, for the awards, festivals and special days that matter in a client's industry. Frank reads it when drafting and checking, and Check the Month points out any in its month that no post marks.",
    ],
  },
  {
    version: "1.120.0",
    date: "2026-11-28",
    title: "Save and share checks",
    changes: [
      "Check Brand can be saved: it shows again with the copy version it checked, and says when the copy has changed since.",
      "Check the Month keeps its saved review until someone presses Save, so Run Again never writes over it by itself.",
      "Share to Slack on both posts the saved check to the project's channel, naming the post, with a button that opens it in Frank.",
    ],
  },
  {
    version: "1.119.1",
    date: "2026-11-28",
    title: "Search finds posts",
    changes: ["The search in the header finds posts by name too, each with its client and project, and opens the post."],
  },
  {
    version: "1.119.0",
    date: "2026-11-28",
    title: "Check the Month",
    changes: [
      "Check the Month, on a post's Checks tab: Frank reviews the direction of that month's posts in the project against the client's Knowledge and strategy, with a verdict, what's carried and missed, the mix, risks and suggestions.",
      "The last review is kept for your team and says when the posts have changed since; Run Again writes a new one.",
    ],
  },
  {
    version: "1.118.1",
    date: "2026-11-28",
    title: "One Pending in Discovery",
    changes: [
      "An empty Discovery area says Pending, the same as a note still to write, where it said Content pending.",
      "Discovery's areas filled no longer counts an area with only Pending notes.",
    ],
  },
  {
    version: "1.118.0",
    date: "2026-11-28",
    title: "Client Rules and default notes",
    changes: [
      "Discovery's Protected Terms is now Client Rules.",
      "Every client starts with Copy Do's, Copy Don'ts, Creative Do's and Creative Don'ts under Client Rules, and Primary TG and Secondary TG under Target Audience, each Pending until written. Frank leaves out a note while it's Pending.",
      "On a client's page, the Strategy box opens on the latest month with a strategy, with arrows to step through the others.",
    ],
  },
  {
    version: "1.117.0",
    date: "2026-11-28",
    title: "Help for what clients see",
    changes: [
      "Help → Your Team has What Your Clients See When They Sign In: every difference between a client's view of Frank and your team's.",
      "Your clients' Help has Signed In or Using a Review Link, on what changes when they sign in.",
    ],
  },
  {
    version: "1.116.2",
    date: "2026-11-28",
    title: "Agency approves, in Frank too",
    changes: [
      "When a client's Preferences say the agency approves, the client's people no longer see Approve on a post in Client Review in Frank, as on review links.",
      "In a project's table, a client sees only the latest copy and Text on Image, as on a post's page.",
    ],
  },
  {
    version: "1.116.1",
    date: "2026-11-27",
    title: "Prioritised Features as a list",
    changes: [
      "A client's Prioritised Features, in its Strategy Overview, is now a short numbered list, the most important first. Each client's is rewritten as a list the next time your team opens it.",
    ],
  },
  {
    version: "1.116.0",
    date: "2026-11-27",
    title: "Facebook Carousel, Video Carousel and Reel",
    changes: [
      "Three new post formats: Facebook Carousel (up to 10 images), Facebook Video Carousel (up to 10 videos) and Facebook Reel, each shown as a Facebook post.",
    ],
  },
  {
    version: "1.115.2",
    date: "2026-11-27",
    title: "New Client for Owners and Admins",
    changes: ["New Client shows only for Owners and Admins, who can add clients. A User saw it and got an error when creating one."],
  },
  {
    version: "1.115.1",
    date: "2026-11-27",
    title: "Scheduled posts on the Feed",
    changes: ["A post at Live that's scheduled for a later date stays on the Feed until its day, where it went missing once the client's Instagram was connected."],
  },
  {
    version: "1.115.0",
    date: "2026-11-27",
    title: "Approve at Client",
    changes: [
      "While a post is at Client, a green Approve sits beside Post in its comments, for the client and your team. It moves the post to Approved and leaves an Approved comment (Client Approved from the client).",
      "Your team picking Approved as a post's stage leaves the same Approved comment.",
    ],
  },
  {
    version: "1.114.1",
    date: "2026-11-27",
    title: "Client profile photos",
    changes: ["A client's people can upload a profile photo on My Profile, which failed with an error before."],
  },
  {
    version: "1.114.0",
    date: "2026-11-27",
    title: "Invite from Client Settings",
    changes: [
      "Client Settings → People's + Add or Invite People invites someone new by email, as a User or one of the client's own people, as a project's Settings does.",
      "From the client, the invite can be limited to some of its projects.",
    ],
  },
  {
    version: "1.113.2",
    date: "2026-11-27",
    title: "Text on Image named",
    changes: ["A post with no artwork yet names its Text on Image above the words, on its page and on the review link, as the VO already was."],
  },
  {
    version: "1.113.1",
    date: "2026-11-26",
    title: "Clearer Share messages",
    changes: ["The Table's Share messages give the two ways to comment one step each: in the table's Client Feedback column, or on the post."],
  },
  {
    version: "1.113.0",
    date: "2026-11-26",
    title: "Share messages say what's shared",
    changes: [
      "The Table's Link + Instructions and Link + Review messages name the month and whether it's concepts or posts, worded for one or several.",
      "The instructions point to commenting in the Client Feedback column, or opening a post.",
    ],
  },
  {
    version: "1.112.0",
    date: "2026-11-26",
    title: "Clients write feedback in the Table",
    changes: ["A client can type feedback straight into the Table's Client Feedback cell, on posts in Concept or Client Review. It's added as a comment on the post."],
  },
  {
    version: "1.111.2",
    date: "2026-11-26",
    title: "Tidier comment box options",
    changes: [
      "Private, Slack and On behalf under the comment box are the size of the table's small buttons, and no longer shift when ticked.",
      "On behalf has a row of its own, with its Source beside it; Approve Concept and Post sit together at the left.",
    ],
  },
  {
    version: "1.111.1",
    date: "2026-11-26",
    title: "Share's months count the statuses picked",
    changes: ["In the Table's Share window, each month counts only the posts on the statuses picked, and months with none drop out."],
  },
  {
    version: "1.111.0",
    date: "2026-11-26",
    title: "Share a Table on a chosen month",
    changes: ["The Table's Share window picks the month the Table opens on, from the months with posts, on a computer or a phone."],
  },
  {
    version: "1.110.0",
    date: "2026-11-26",
    title: "Add Feedback for clients",
    changes: [
      "On the Table, Add Feedback is for clients only, with Approve Concept beside it while a concept waits.",
      "On a phone, a client's cards have Add Feedback and no Copy Caption, as on the Table.",
      "On a post, Approve Concept sits beside Post, and its hover matches the other buttons.",
    ],
  },
  {
    version: "1.109.0",
    date: "2026-11-26",
    title: "Add Client Feedback from the Table",
    changes: [
      "The Table's Client Feedback column has Add Client Feedback: it opens the post with the comment box ready.",
      "For your team it starts On behalf of the client, to log what they said elsewhere. A client gets it on posts in Concept or Client Review.",
      "A client's Table has no Copy buttons, as it has no Add or Update.",
    ],
  },
  {
    version: "1.108.0",
    date: "2026-11-26",
    title: "Share a Table on chosen statuses",
    changes: [
      "The Table's Share window picks which statuses the Table shows when the link opens.",
      "Signing in from a link now lands on the whole address it was for.",
    ],
  },
  {
    version: "1.107.0",
    date: "2026-11-26",
    title: "Clients comment and approve in Concept",
    changes: [
      "Signed in to Frank, a client comments on a post in Concept as well as in Client Review.",
      "A client can approve a concept again, from the post or the Table. It's the only stage they change.",
    ],
  },
  {
    version: "1.106.1",
    date: "2026-11-26",
    title: "Fullscreen comments line up",
    changes: ["In Fullscreen, the comments panel's heading and filter sit level with the buttons beside them."],
  },
  {
    version: "1.106.0",
    date: "2026-11-26",
    title: "Clients comment in Client Review only",
    changes: [
      "Signed in to Frank, a client comments on a post only while it's in Client Review, not in Concept.",
      "Approve Concept is your team's only: a client changes no stage or status.",
      "A client no longer sees Checks on a post, or its version pickers: they see the latest artwork and copy.",
    ],
  },
  {
    version: "1.105.1",
    date: "2026-11-26",
    title: "Share window names the project",
    changes: ["The Table's Share window is titled Share and the project's name, in place of Share Table."],
  },
  {
    version: "1.105.0",
    date: "2026-11-26",
    title: "Share a Table with your client",
    changes: [
      "A project's Table has Share beside + New: its link, for clients who sign in to Frank, copied as Link + Instructions, Link + Review or Just Link.",
      "Owners and Admins see in the same window who at the client is on the project and can open it.",
      "Someone signed out who opens the link signs in, then lands on the Table. Someone not on the project is told the Table isn't available, instead of an empty page.",
    ],
  },
  {
    version: "1.104.6",
    date: "2026-11-26",
    title: "Workspace search sits evenly",
    changes: ["The search box in Admin › Users' Workspace filter sits as far from the top of its list as from the sides."],
  },
  {
    version: "1.104.5",
    date: "2026-11-25",
    title: "Find a workspace in Admin Users",
    changes: [
      "Admin › Users' Workspace filter has a search box, with All Found to tick what it finds.",
      "Every option in the Admin › Users filters has an Only on hover, to pick just that one.",
    ],
  },
  {
    version: "1.104.4",
    date: "2026-11-25",
    title: "Admin Users: role in its own column",
    changes: ["Admin › Users shows each person's workspaces and their role there in separate columns, side by side."],
  },
  {
    version: "1.104.3",
    date: "2026-11-25",
    title: "Admin Users filters",
    changes: [
      "Admin › Users has filters under the search: Workspace, Role, Status and Last signed in, each a list to tick any combination of, with Clear Filters to reset.",
    ],
  },
  {
    version: "1.104.2",
    date: "2026-11-25",
    title: "Share window newest first",
    changes: [
      "The posts in the share window now run newest first, as in the Feed Preview.",
      "A review link for several posts now always carries the project's name in its address; one made quickly could leave it out.",
    ],
  },
  {
    version: "1.104.1",
    date: "2026-11-25",
    title: "Clearer review messages, fuller review Feed",
    changes: [
      "Link + Request and Link + Instructions now name the post: The post \"Name\" is ready for review, or for several, The post \"Name\", and others are ready for review. They used to name the project.",
      "In the share window the copy buttons now read Link + Request, Link + Instructions, Link Only.",
      "On a review link's Feed, Approved and Live posts now show their artwork, name and date, rather than their stage alone. They don't open. Once the client's Instagram is connected, posts that have gone live show as the real Instagram posts instead.",
    ],
  },
  {
    version: "1.104.0",
    date: "2026-11-25",
    title: "Comments in Fullscreen",
    changes: [
      "Fullscreen now has the comments at the right, so you can read and write them while looking at the post full size. Hide Comments at the top gives the phone the whole window, and Show Comments brings them back.",
      "Pins and areas on the artwork are still added outside Fullscreen.",
    ],
  },
  {
    version: "1.103.6",
    date: "2026-11-25",
    title: "New posts open on Production",
    changes: [
      "After Create Post, the window now goes to Production rather than Content, so you can write the Text on Image before adding the artwork.",
    ],
  },
  {
    version: "1.103.5",
    date: "2026-11-25",
    title: "Lighter logo edge",
    changes: ["The line round client logos is a touch lighter."],
  },
  {
    version: "1.103.4",
    date: "2026-11-25",
    title: "Logo edges and zoom",
    changes: [
      "Every client logo now has a fine grey line round it, so a white logo still has an edge, in the client list, client settings, the post page, the Feed Preview and review links.",
      "When positioning a client's image or the workspace logo, you can zoom out a little past filling the circle, so a logo that runs to its edges fits inside it. The space round it takes the logo's background colour, or white if it has none.",
    ],
  },
  {
    version: "1.103.3",
    date: "2026-11-25",
    title: "Add Reference, Asset or Link",
    changes: [
      "In the post window's Brief, the button under References, Assets, Links now reads + Add Reference, Asset or Link, to match the field.",
    ],
  },
  {
    version: "1.103.2",
    date: "2026-11-25",
    title: "Clearer field notes",
    changes: [
      "In the post window's Brief, References is now References, Assets, Links.",
      "Every note after a field's name is now in brackets and the same size, across Frank: (optional), and the longer ones, such as Format's (optional for now: tick every format this goes out as). Some optional notes were larger than the rest.",
    ],
  },
  {
    version: "1.103.1",
    date: "2026-11-25",
    title: "Review message previews, and a steadier review link",
    changes: [
      "In the share window, hovering Link Only, Link + Instructions or Link + Request shows the whole message it copies, laid out as it will paste.",
      "Invite links now stay open for 3 months (they lasted 48 hours), for your team and your clients alike, and so do the activation emails from Create an account on a review link.",
      "On a client's People page, a Client who hasn't made an account is marked No account yet (it said Invited), and the page says every Client there can pick their name on review links to comment or approve, account or not.",
      "On a review link on a computer, the phone stays the same size and in the same place between Content and Feed, its Posts bar has the arrow back to the feed as on the post's page, Brief, Content and Feed are spaced as on the post's page, and the Brief sits lower, clear of the top.",
    ],
  },
  {
    version: "1.103.0",
    date: "2026-11-25",
    title: "The brief and the planner on review links",
    changes: [
      "Review links now have Brief before Content and Feed: at the top right on a phone, in the menu beside the post on a computer. It shows the post's brief as a Client reads it in Frank (name, content type, format, dates, team, concept, references and text on image). Notes for Designer stay the team's.",
      "Someone signed in on a review link now sees who they're signed in as and Open Your Content Planner, in place of Create an account and Log In.",
    ],
  },
  {
    version: "1.102.1",
    date: "2026-11-24",
    title: "Review links offer a reload",
    changes: [
      "Create an account asks for the password once, with Show to check it, and can send its email again after a minute (it was 10).",
      "A review link left open while Frank updates now says so at the top, \"This page has been updated. Reload to see the latest.\", with Reload and Later, so a client never works on the old version.",
    ],
  },
  {
    version: "1.102.0",
    date: "2026-11-24",
    title: "Clients create an account on the review link",
    changes: [
      "Create an account on a review link now opens a window: the client's email is filled in, they choose a password, and Frank emails them a link to activate it. The link opens a log-in with their email filled in; logging in with that password activates the account and takes them back to the review link, signed in, with a link to their content planner.",
      "Both the email and the password are needed, so someone else picking their name on the link can't switch on their account. Someone who already uses Frank keeps their own password and just gets the link.",
    ],
  },
  {
    version: "1.101.1",
    date: "2026-11-24",
    title: "Review links: what to do first",
    changes: [
      "A review link now leads with what to do: Pick your name, then comment or approve. The account comes last, under Optional, after the comment box and Approve, and says the client doesn't need one to give feedback.",
      "On a post that isn't ready for review yet, Create an account asks for the client's name itself, as there's no name list there.",
      "Sharing a link now has three copy buttons: Link Only, Link + Instructions and Link + Request. Both messages now name the post in quotes, with the link on a line of its own.",
      "Close is gone from review links. Browsers don't let a page close a tab it didn't open, so it did nothing when the link was opened from an email or a message.",
    ],
  },
  {
    version: "1.101.0",
    date: "2026-11-24",
    title: "Review links copy with a message",
    changes: [
      "After Create link, copy it with a message ready to send: Link + Instructions (no account needed, how to open it, pick their name, comment and approve, and that a login is optional) or Link + Request (a short ask to comment or approve). Both are always there; pick whichever suits the client.",
      "When a link can't approve, the message leaves Approve out.",
    ],
  },
  {
    version: "1.100.0",
    date: "2026-11-24",
    title: "Client accounts, from a review link",
    changes: [
      "Review links now say an account is optional and doesn't change how the client gives feedback, with Create an account beside Log in. It emails the name they chose a fresh invite to their own address, so they can see all their posts in one place. Pressed again within 10 minutes, it isn't sent twice.",
      "A Client who has accepted their invite can now be removed, from the Client tag on Workspace Settings → Team → Users. They lose access straight away and come off their client's review links. Their name stays on comments they've already made.",
    ],
  },
  {
    version: "1.99.0",
    date: "2026-11-24",
    title: "Safe zones and sizes from the Instagram guide",
    changes: [
      "Safe Zones in Fullscreen now follow the Instagram guide. Reels: 220px top, 35px sides, 450px foot, an L round the buttons. Stories: 250px top and foot, with the good zones inside them shaded lighter. Meta Stories and Reels ads: 220px top, 450px foot.",
      "Safe Zones for Instagram Posts (50px sides, 180px top and foot) and Carousels (120px down the right, for the count and the buttons).",
      "Feed Crop, for a Reel in Fullscreen: what a follower sees of it in the feed, its middle 1080×1440, the rest darkened. On with Safe Zones or on its own.",
      "New Instagram Posts and Carousels start at 1080×1440 (3:4), and Meta Feed and Carousel Ads at 1080×1350 (4:5), as the guide recommends. The other sizes are still there to pick, and posts already made keep theirs.",
    ],
  },
  {
    version: "1.98.2",
    date: "2026-11-24",
    title: "Thumbnails from Fullscreen",
    changes: [
      "Use as Thumbnail has moved to Fullscreen, between Safe Zones and the close button. It's ready once the video is paused (dimmed while it plays), and the arrow keys still step a frame at a time.",
      "Picking a frame now opens a window in the middle of the screen with the frame shown large, then Save. The post window's \"pick a frame from the video\" uses the same window.",
    ],
  },
  {
    version: "1.98.1",
    date: "2026-11-24",
    title: "Stories off the grid",
    changes: [
      "Stories (Instagram, Facebook, WhatsApp Status and Meta Stories ads) no longer appear in the Feed grid, on a post's page or a review link, as they're never on the feed. A post made for the feed and a Story still shows, and Stories are still there to review.",
    ],
  },
  {
    version: "1.98.0",
    date: "2026-11-24",
    title: "Thumbnails from the video",
    changes: [
      "Pause a video post on its page and an image button appears in the bar: Use as Thumbnail shows the frame, and Save saves it as the next thumbnail version. While paused, the arrow keys step a frame at a time. It works in Fullscreen too.",
      "In the post window's Thumbnail, \"pick a frame from the video\" opens the video right there; Use This Frame puts it in the slot, to save as any image.",
      "Uploading a thumbnail image works as before, and is the way to a full-resolution cover: a frame is as sharp as the uploaded video (up to 720p).",
    ],
  },
  {
    version: "1.97.2",
    date: "2026-11-23",
    title: "Safe Zones on an expanded video",
    changes: [
      "In Fullscreen, Safe Zones now stays on when the video is expanded to fill the phone, laid exactly over it.",
    ],
  },
  {
    version: "1.97.1",
    date: "2026-11-23",
    title: "Safe Zones in Fullscreen",
    changes: [
      "Reels are back as they were, with the caption under the video to read and comment on.",
      "Safe Zones now sits in Fullscreen, beside its close button: open a Reel, Story or Short full size, then turn it on.",
      "A Reel's zones are re-measured from Instagram on a phone: the top bar, the buttons down the right from halfway, and the name and caption in the last fifth. A paid Stories / Reels ad keeps Meta's larger ad zones.",
    ],
  },
  {
    version: "1.97.0",
    date: "2026-11-23",
    title: "Safe Zones for Reels, Stories and Shorts",
    changes: [
      "On a Reel, Story or Short's page, Safe Zones (under Fullscreen, for the team) shades the areas Instagram or YouTube cover with their own buttons and words, and outlines where text is safe. It stays over the video while it plays, so text can be checked all the way through.",
      "Instagram Reels now show full screen, as the app does: the buttons down the right and the caption over the foot of the video.",
      "Play and the timeline on a full-screen video (a Story, a Short, now a Reel) take clicks again; a drawing layer was covering them.",
      "An expanded video Story or Reel now fills the whole phone screen, not the area under its top bar.",
      "If Frank finishes proofreading while the Still Proofreading message is open, it now offers Close Post, rather than needing Save and Close again.",
    ],
  },
  {
    version: "1.96.2",
    date: "2026-11-23",
    title: "Frank at work, in red",
    changes: [
      "While Frank proofreads, the post window can't be closed. Closing it, or Save and Close, says Frank is still proofreading, and it closes as usual once the suggestions are in.",
      "Whenever Frank is working with AI, the words say so in red: proofreading, checking, thinking, writing, reading the references and writing a client's overview.",
    ],
  },
  {
    version: "1.96.1",
    date: "2026-11-23",
    title: "A clearer PDF upload",
    changes: [
      "A carousel's slides take images as before. Uploading a PDF is now its own option under them, Or upload a PDF, with an Upload PDF button and how many pages the carousel takes.",
    ],
  },
  {
    version: "1.96.0",
    date: "2026-11-23",
    title: "Carousels from a PDF",
    changes: [
      "Drop a PDF on a carousel's slides and each page becomes a slide, in order. The post's slide count changes to match the pages when you save. Works for LinkedIn Carousel, Instagram Carousel, Meta Carousel Ad and Listing Image Set.",
      "A PDF with more pages than the carousel takes (20, or 10 for a Meta Carousel Ad) is refused, saying how many pages it has.",
    ],
  },
  {
    version: "1.95.0",
    date: "2026-11-23",
    title: "LinkedIn Text Post",
    changes: [
      "A new format, LinkedIn Text Post, for a post that's words only. It has a caption and nothing to upload: the post window has no Creative or Text on Image, and the table shows a dash for them rather than asking.",
      "On the post page and review links it shows as LinkedIn shows a text post, just the words. SMS, Push Notification and Google Search Ad posts no longer ask for a Creative or Text on Image either.",
    ],
  },
  {
    version: "1.94.3",
    date: "2026-11-23",
    title: "Tables stay on their view",
    changes: [
      "Back in a project from a post, the table is on the saved view you had open, not Main Table. Each project remembers its own view while the browser tab is open.",
    ],
  },
  {
    version: "1.94.2",
    date: "2026-11-23",
    title: "Single stories save",
    changes: [
      "A new Instagram Story, Facebook Story or WhatsApp Status post of a single story now saves. It was refused with a \"slide count\" error, and so was bringing a set of stories down to one.",
    ],
  },
  {
    version: "1.94.1",
    date: "2026-11-23",
    title: "A share count that matches the link",
    changes: [
      "The Share for Review window's \"It also shows the project's other posts\" now counts only the posts the client will see under Also waiting for your review, leaving out ones whose feedback your team hasn't worked on yet.",
    ],
  },
  {
    version: "1.94.0",
    date: "2026-11-23",
    title: "Clearer review links",
    changes: [
      "A review link's Also waiting for your review now leaves out posts the client has already given feedback on, until your team adds a new version. Then they're back, to review again.",
      "A post the client commented on that has a new version since is no longer marked Commented. It's theirs to review again.",
      "New review links are named for the client and the post, or the project when they're for several, such as /review/hapi-dental/sweet-tooth/…. Links already sent keep working.",
    ],
  },
  {
    version: "1.93.1",
    date: "2026-11-23",
    title: "Final Asset in line",
    changes: [
      "In the table's Creative column, the green Final Asset button now lines up with the buttons above it instead of sitting slightly in.",
    ],
  },
  {
    version: "1.93.0",
    date: "2026-11-20",
    title: "Admins manage Users and Clients",
    changes: [
      "Every Admin can now invite Users and Clients, with no need for an Owner to let them first, and deactivate, reactivate, change and remove them from Workspace Settings → Team, as an Owner can.",
      "Inviting or managing an Admin or an Owner stays with Owners. The Let Them Invite People switch is gone.",
    ],
  },
  {
    version: "1.92.1",
    date: "2026-11-17",
    title: "Boxes that fit their words",
    changes: [
      "In the post window, the VO, Text on Image and Caption boxes are now as tall as their words, from three lines, growing as you type up to the long-text height, past which longer words scroll inside. Short words no longer sit in a big empty box. Each can still be dragged taller.",
    ],
  },
  {
    version: "1.92.0",
    date: "2026-11-16",
    title: "Keep a comment out of Slack",
    changes: [
      "When a project posts to a Slack channel, the comment box and reply boxes have a Slack tick, ticked whenever that comment would go to Slack. Untick it to keep that comment out of Slack.",
      "The comment box's options now sit in one row as matching pills (Private, Slack, On behalf of the client and its Source), with Post at the end.",
      "A comment's version is now shortened to CR (Creative), CO (Copy), TOI (Text on Image) or VO, such as CR V2; pointing at it still names them in full.",
      "A reply's Edit and Delete now sit at its right with room between them, as a comment's own do. While a thread is resolved, its replies have none and the Private or Public labels can't be clicked: only Reopen can.",
    ],
  },
  {
    version: "1.91.3",
    date: "2026-11-16",
    title: "Comment versions say what they're of",
    changes: [
      "A comment's version now says what it's the version of: Creative V2, Copy V1, Text on Image V1 or VO V2, rather than just V2.",
    ],
  },
  {
    version: "1.91.2",
    date: "2026-11-16",
    title: "No list for a stage without statuses",
    changes: [
      "On a post's page, a stage with no statuses of its own no longer opens a list when you point at it: it's a plain pill again, and clicking it moves the post there.",
    ],
  },
  {
    version: "1.91.1",
    date: "2026-11-16",
    title: "Every status from a post's stages",
    changes: [
      "On a post's page, pointing at any of the six stages now opens its statuses, so the team can see and pick any status in any stage there, as the project table's Status pill allows. Clicking another stage still moves the post straight to it.",
    ],
  },
  {
    version: "1.91.0",
    date: "2026-11-16",
    title: "Text on Image and VO versions on a post's page",
    changes: [
      "Before a post has artwork, the team now has Text on Image and VO pickers under Creative and Copy (VO on a video post), to show an earlier version's words where the artwork will go. An earlier one is marked in red, with Old Version above the phone.",
      "A comment records the Text on Image and VO versions showing when it's made. A comment on their words shows that version's V, and a click brings it back up. Comments already made on their words have been given the version newest when they were posted.",
    ],
  },
  {
    version: "1.90.3",
    date: "2026-11-14",
    title: "A version on every comment, old ones too",
    changes: [
      "A comment typed straight into the box now records the artwork and copy versions showing when it's posted, so it gets its V too. Before, only pins, areas, picked-out words and video moments did, so most comments showed none.",
      "Comments made before now have been given the versions that were newest when they were posted.",
      "Point at a comment's V to see both versions it was made on, such as Creative V2 and Copy V1.",
      "A comment's date and time now sit on one line, such as 13 Nov · 11:52, on the post's page and the review link.",
    ],
  },
  {
    version: "1.90.2",
    date: "2026-11-14",
    title: "A clear Reopen on resolved comments",
    changes: [
      "A resolved comment now shows only Reopen at the bottom right, with Reply, Edit and Delete hidden until it's reopened. Reopen is no longer faded with the comment: it's in black, and blue when you point at it.",
    ],
  },
  {
    version: "1.90.1",
    date: "2026-11-14",
    title: "Every comment says its version",
    changes: [
      "Each comment on a post's page now shows the version it was made on, such as V2, beside its Private or Public pill: the copy's version for words picked out of the copy, otherwise the artwork's. It's grey on the newest version and red on an earlier one, which a click still brings up.",
    ],
  },
  {
    version: "1.90.0",
    date: "2026-11-14",
    title: "Draft With Frank from a check",
    changes: [
      "Check Brand and Check WIIFM now have Draft With Frank beside Add To Comments. It opens Draft with Frank with the check's pointers already written in, to edit and Send, and Frank writes better versions of your copy with them.",
      "Check Brand is now the first of the checks.",
      "A little more room between a check's \"Checked against\" line and its buttons.",
    ],
  },
  {
    version: "1.89.0",
    date: "2026-11-14",
    title: "Check VO and Text on Image, and checks to comments",
    changes: [
      "A video post's Checks tab has a new Check VO and Text on Image, under Check WIIFM. It opens the VO and the Text on Image side by side, and Frank says whether they communicate the same thing, with a note on each mismatch: Wording for facts that differ (numbers, names, prices, places) and Meaning for a point one makes that the other misses or changes.",
      "It checks what's written in the window, saved or not. Each check, and each Check Again, uses one AI request from the monthly allowance.",
      "Every check now says Frank is checking while it runs.",
      "Every check's result can go into the comments: Add To Comments opens a comment box under it, already filled in, to edit and then post, Private unless you switch it off. Check Creative and Check Design used to post straight away; they now fill the box too, with what you acknowledged.",
      "A long comment is cut to its first few lines, with Read More to open it and Read Less to close it again.",
    ],
  },
  {
    version: "1.88.3",
    date: "2026-11-14",
    title: "Buttons that say what they do",
    changes: [
      "Upload Artwork now says Upload Video, Upload Creative or Upload Creatives, by the post's format. The table's Add buttons do the same.",
      "The table's Edit buttons now say what they change: Update Video, Update Caption, Update Text on Image, Update VO and so on.",
    ],
  },
  {
    version: "1.88.2",
    date: "2026-11-14",
    title: "Roomier VO, Text on Image and Caption boxes",
    changes: [
      "In the post window, the VO, Text on Image and Caption boxes are now all the same height, half again taller than the VO's was. Longer words scroll inside, and each can still be dragged taller.",
    ],
  },
  {
    version: "1.88.1",
    date: "2026-11-14",
    title: "Delete VO and Text on Image versions, and a simpler Add or Invite",
    changes: [
      "VO, Text on Image and Thumbnail Text on Image versions now have the small × the copy's versions do: point at a tab to delete that version. Deleting the latest puts the one before it back on the post.",
      "Add or Invite People in a project's Settings now shows only that project's client: whoever's added or invited gets it and all its projects, with no other clients or projects to choose.",
    ],
  },
  {
    version: "1.88.0",
    date: "2026-11-14",
    title: "Add people from a project's Settings",
    changes: [
      "Project Settings → People has Add or Invite People: add a teammate who isn't on the project's client yet (they get the whole client, as in Team), or invite someone new by email as a User or a Client.",
    ],
  },
  {
    version: "1.87.1",
    date: "2026-11-13",
    title: "Mentions stack up",
    changes: [
      "With more than one mention waiting, the pop-up shows as a stack with \"1 of 3\" at the top and arrows to go through them. Dismiss puts away the one showing; Dismiss All puts them all away.",
    ],
  },
  {
    version: "1.87.0",
    date: "2026-11-13",
    title: "Earlier versions, clearly marked",
    changes: [
      "A comment made on an earlier version of the artwork or copy now says which, such as Creative V1, after its Public or Private label.",
      "Clicking a comment made on another version brings that version up, and its Creative or Copy picker lights up for a moment.",
      "While an earlier version is showing, Old Version appears in red above the phone, after the format, and the picker shows it in red.",
    ],
  },
  {
    version: "1.86.2",
    date: "2026-11-13",
    title: "Slack updates as their own messages again",
    changes: [
      "Each update for a project is its own message in its Slack channel again, as before, rather than a reply in one thread. Mentions are still tagged.",
    ],
  },
  {
    version: "1.86.1",
    date: "2026-11-13",
    title: "A comment that won't post says why",
    changes: ["When a comment can't be posted, the comment box now gives the reason instead of only \"Couldn't post that comment\"."],
  },
  {
    version: "1.86.0",
    date: "2026-11-13",
    title: "One Slack thread per project",
    changes: [
      "Each project's updates now go in one thread in its Slack channel, so every comment, change request and approval is together. The first update starts the thread.",
      "Start a New Thread in a project's Settings, under Slack, begins a fresh one.",
      "Slack Lists are no longer offered: Slack doesn't let Frank post into a List item's thread, or reach an existing List.",
    ],
  },
  {
    version: "1.85.0",
    date: "2026-11-13",
    title: "Slack mentions and Lists",
    changes: [
      "Anyone @mentioned in a comment posted to a project's Slack channel is now tagged there, so Slack lets them know.",
      "A project can add its client activity and team comments to a Slack List as items: paste the List's link in the project's Settings, under Slack.",
      "To turn these on, an Owner or Admin reconnects Slack once in Settings → Connections → Slack.",
    ],
  },
  {
    version: "1.84.0",
    date: "2026-11-13",
    title: "Projects post to Slack",
    changes: [
      "Connect your Slack once in Settings → Connections → Slack, then choose each project's channel in its Settings.",
      "The client's comments, change requests and approvals, and your team's comments, go to the channel with the words and Open in Frank. Each can be turned off per project, and Private comments too.",
    ],
  },
  {
    version: "1.83.0",
    date: "2026-11-13",
    title: "Mentions pop up, and links you can sign in from",
    changes: [
      "When someone mentions you in a comment, a pop-up says so, with Open Post: at once if Frank is open, or the next time you open it. Dismiss puts it away; your bell keeps it.",
      "Every review link now has Log in, whatever the post's status, and brings you back to the link once you're signed in. Your team then comments there as themselves.",
      "Resolving a comment, or adding or editing one, now shows straight away for your team on a review link and in a project's Client Feedback column.",
      "Your bell updates the moment something arrives, rather than within the minute.",
    ],
  },
  {
    version: "1.82.3",
    date: "2026-11-13",
    title: "Long words keep the post's shape",
    changes: [
      "Where the artwork goes, a long Text on Image or VO now scrolls inside the space, so the post keeps its own shape (a square stays square) instead of stretching.",
    ],
  },
  {
    version: "1.82.2",
    date: "2026-11-13",
    title: "The VO where the artwork goes, and comments on it",
    changes: [
      "Until a video post has its artwork, its VO script shows in the artwork's place, under its Text on Image, each named once both are there. Only your team sees the VO; your client still sees the Text on Image alone.",
      "Select words in the VO to comment on them, as with Text on Image. A comment on the VO is always Private, so your client never sees the script quoted.",
    ],
  },
  {
    version: "1.82.1",
    date: "2026-11-12",
    title: "Close Settings with the X",
    changes: [
      "Workspace Settings and Client Settings have an X at the top right. It takes you back to the page you opened them from, however many settings pages you went through.",
    ],
  },
  {
    version: "1.82.0",
    date: "2026-11-12",
    title: "Statuses for every stage, set once",
    changes: [
      "Statuses have moved out of each project's Settings into Settings → General → Statuses, one list your whole workspace uses. Every post kept its status.",
      "Every stage can have statuses now, Concept, Client Review, Approved and Live too. Client Review's are for your team only: the client still sees Client Review.",
      "A client can have its own statuses instead: in its Client Settings → Statuses, Use Its Own starts them as a copy of the workspace's, to change for that client alone. Use the Agency's goes back.",
    ],
  },
  {
    version: "1.81.1",
    date: "2026-11-12",
    title: "No more losing a half-made post",
    changes: [
      "Clicking out of a new post you've started, or pressing Escape or Cancel, now asks first: Keep Editing or Discard.",
      "On a post that's already made, closing with copy, Text on Image, Notes for Designer, References, voiceover or the Concept not saved yet asks too, and says which.",
    ],
  },
  {
    version: "1.81.0",
    date: "2026-11-12",
    title: "Share at any status",
    changes: [
      "Share is on every post now, whatever its status. Whether to send the link to the client is up to you.",
      "Your client comments, asks for changes and approves only while a post is in Client Review. Before that they can read it, under Not ready for review yet.",
      "Signed in to Frank, your team sees the post's own comments on a review link, Private ones too, and comments as themselves, with Private, On behalf of the client and @mentions. No Approve for the team there.",
      "Comments on a review link now look as they do in Frank: initials in each person's colour, which side they're on, and just now.",
    ],
  },
  {
    version: "1.80.0",
    date: "2026-11-11",
    title: "Comments on the client's behalf",
    changes: [
      "Feedback the client gave on the phone, by WhatsApp, by email or in a meeting can now go on the post: tick On behalf of the client under the comment box, and pick where they said it if you like.",
      "It shows as the client's, via you: Lumen Skin via Raj Rana (WhatsApp). It's Public, so the client sees it was heard, unless you make it Private.",
      "It counts as client feedback in Analytics and the Client Feedback column, and the rest of the team hears about it as a client comment.",
      "Dropping a pin, drawing an area or selecting words now goes straight to the comment box, ready to type. The small box over the artwork is gone.",
      "The Private box under the comment box always says Private, with a border: ticked is Private, unticked is Public.",
      "A comment's Public or Private tag now sits at the bottom left, with Reply first of the links on the right.",
    ],
  },
  {
    version: "1.79.1",
    date: "2026-11-11",
    title: "Links all through Ask Frank",
    changes: [
      "Every Ask Frank topic now links the pages it talks about: Clients, a client's settings and knowledge, a project's table, each Workspace Settings page, your AI allowance, and other topics like Draft with Frank. Over 140 links in all.",
      "A link to a client or project goes to the one you're in, or else your sample client's.",
      "Frank's own answers now link every page and section they name, in the steps themselves.",
      "Plan Posts in the Content Planner now explains Columns: showing, hiding, moving, renaming and adding the project's own.",
    ],
  },
  {
    version: "1.79.0",
    date: "2026-11-11",
    title: "Ask Frank",
    changes: [
      "Help is now Ask Frank: the same topics and categories, and a box at the foot of the panel, Ask Frank anything. Frank answers from its own help, with links to the pages and topics it means, and Show Me where there's a walkthrough.",
      "Anyone in the workspace can ask, your clients' people too, and answers fit who's asking. Questions don't count towards your workspace's AI limit.",
      "The conversation stays while you're in Frank; it starts afresh when the page is reloaded.",
    ],
  },
  {
    version: "1.78.0",
    date: "2026-11-10",
    title: "Show Me in Help",
    changes: [
      "Most Help topics now have a Show Me button under their text: a short walkthrough of just that topic, in Frank Tour's look, on your sample client. It starts from Clients or your menu and shows every click on the way, then the thing itself. It opens what it needs to show, like the Share window, and closes it again after.",
      "Help stays open: it steps out of sight while a walkthrough runs and comes back on the same topic, where you were.",
      "Help's text now links to the pages it talks about, like Knowledge → Discovery or Workspace Settings → General → Preferences. A client's page opens for the client you're in, or else your sample client, and Help stays open.",
      "Each Help category has one too, running its topics' walkthroughs one after another.",
      "The sample client has a Project as well now, Launch Assets, for Track a Project.",
    ],
  },
  {
    version: "1.77.0",
    date: "2026-11-10",
    title: "Frank Tour shows the sample client",
    changes: [
      "Frank Tour now always walks through Lumen Skin, the sample client: the carousel for the stages, the post with your client's comments for commenting, and its Launch Month table.",
      "The sample client is never deleted any more. After 7 days, or with Hide Now, it's hidden from your lists, and the tour still uses it. Show it again, or Reset it to how it started, in Workspace Settings → General → Preferences.",
      "Every workspace has one: a workspace made before samples gets it, hidden, the first time someone starts the tour. Everyone on the team can see it.",
      "The sample client is left out of Analytics.",
    ],
  },
  {
    version: "1.76.0",
    date: "2026-11-10",
    title: "Every artwork version in view",
    changes: [
      "In a post's window, the Content tab shows all its artwork versions in a row: an empty Add New Version first, then the newest to the oldest, each with its number and date.",
      "For one image or video, drop the new version straight into Add New Version. For a carousel or stories, each version shows its first slide and how many it has; Add New Version opens the slides under the row, starting from the latest, so you only replace the ones that changed.",
      "Click a version to see it under the row. Hover one to delete it.",
    ],
  },
  {
    version: "1.75.1",
    date: "2026-11-10",
    title: "Keep the sample client",
    changes: [
      "Workspace Settings → General → Preferences has a Sample Client section. Owners and Admins can add Lumen Skin to a workspace that doesn't have it, keep it for as long as they like, or have it removed 7 days from now.",
    ],
  },
  {
    version: "1.75.0",
    date: "2026-11-10",
    title: "A sample client to explore",
    changes: [
      "Every new workspace starts with Lumen Skin, a made-up skincare brand with a Content Planner and six posts at different stages, with artwork, copy and client comments, so there's something real to click around and Frank Tour can show it all.",
      "It's marked Sample, doesn't count towards your plan's clients or storage, and nobody can be invited to it. It's removed 7 days after the workspace's first visit, or sooner with Remove Now on its page (Owners and Admins).",
    ],
  },
  {
    version: "1.74.2",
    date: "2026-11-10",
    title: "Just the asset",
    changes: [
      "Print (Flyer or Poster), Hoarding / OOH, Website Banner, Storefront Tile and Email Header Banner no longer ask for copy: the asset is the whole of it, and any words on it go in Text on Image.",
      "Their page no longer says No copy yet, the table shows a dash for their copy, and the window has no copy to fill in. A+ modules, listings, emails, messages, landing pages and Sponsored Brands banners keep theirs.",
    ],
  },
  {
    version: "1.74.1",
    date: "2026-11-10",
    title: "Assets in a Project",
    changes: [
      "A Project's pieces are now called assets. Its table's first name column is Asset Name, and + New, the window, the quick-add row and the empty table say New Asset and Create Asset.",
      "A Content Planner still has posts. A Project whose column was renamed keeps its own name.",
    ],
  },
  {
    version: "1.74.0",
    date: "2026-11-10",
    title: "Frank Tour",
    changes: [
      "Frank Tour walks new people through the basics, one thing at a time, with the rest of the page dimmed. Owners and Admins see how to set up a client, a project and its posts; the team sees how to work on posts; clients see how to review them.",
      "It starts by itself the first time someone opens Frank on a computer. Anyone can replay it from Frank Tour in their menu, under Workspace Settings.",
    ],
  },
  {
    version: "1.73.1",
    date: "2026-11-10",
    title: "Fullscreen, not Expand",
    changes: [
      "On a post's page, the button under Copy that shows the phone over the whole window is now labelled Fullscreen.",
    ],
  },
  {
    version: "1.73.0",
    date: "2026-11-10",
    title: "Other Content is now Project",
    changes: [
      "The kind of project for one-off pieces (ads, listings, emailers, print) is now called Project, with Content Planner as the kind with a schedule. Existing projects keep everything; only the name changes.",
      "In the New Project window, Project comes first and is selected to start. Pick Content Planner for scheduled posts.",
      "The side rail names these projects \"<name> Project\", beside \"<name> Planner\" for a Content Planner.",
    ],
  },
  {
    version: "1.72.4",
    date: "2026-11-09",
    title: "Arrows beside the phone, details to read",
    changes: [
      "On a post's page, the previous and next arrows now sit the same distance from the phone on both sides. Hovering one shows that post's details out beyond the arrow, not between it and the phone.",
      "Those details are just for reading now. The arrow is what opens the post.",
    ],
  },
  {
    version: "1.72.3",
    date: "2026-11-09",
    title: "Quieter arrows, easier checkboxes",
    changes: [
      "On a post's page, the previous and next arrows beside the phone show just the arrow. Hover one to see that post's date, title and format, which you can still click.",
      "The arrows react from a little outside their circle, so they're easier to hit.",
      "Checkboxes across the app tick from a little outside their box too, and all share the same look as the filter menus' ticks.",
    ],
  },
  {
    version: "1.72.2",
    date: "2026-11-08",
    title: "Comment count on a phone",
    changes: [
      "On a phone, a post's page and the review link show its comment count at the right of the post's header. Tap it to go straight to the comment box, ready to type.",
    ],
  },
  {
    version: "1.72.1",
    date: "2026-11-08",
    title: "Empty artwork stands out",
    changes: [
      "Where a post's artwork goes before there is any, the space is now a shade deeper than the page, so on a phone it no longer merges with the background.",
    ],
  },
  {
    version: "1.72.0",
    date: "2026-11-06",
    title: "Cancelled posts are hidden",
    changes: [
      "A post set to Cancel no longer shows in the tables, the calendar view, the phone list, the post page's feed grid or its previous and next posts, the Share window or the review link's feed. It isn't counted on the dashboard or the client's page either.",
      "To find one again, tick Show Hidden in a table's status filter. Its own page still opens from a link or the bell.",
      "In a project's Settings, any status can be set to hide its posts (Cancel is, to start), so a renamed Cancel or a new \"Dropped\" works the same way.",
    ],
  },
  {
    version: "1.71.2",
    date: "2026-11-06",
    title: "Read-only text keeps its paragraphs",
    changes: [
      "An earlier copy version, the post's Brief and Checks, and the post window's read-only text now keep their line breaks and paragraphs instead of running into one block.",
      "In the table, copy with paragraphs keeps its lines too: it shows Read more when it runs past two lines, and opens laid out as written.",
      "Dates on a post (Uploaded, Copy saved, the Brief's dates, a comment's) are written the same way everywhere, day first.",
    ],
  },
  {
    version: "1.71.1",
    date: "2026-11-06",
    title: "Clean My Draft reads like an editor's notes",
    changes: [
      "Clean My Draft now starts with a short verdict, then numbers the spots that trip the reader: each line quoted, why it doesn't work and a fix in your voice, and which lines to keep. The cleaned version with those fixes still follows, with Use This.",
    ],
  },
  {
    version: "1.71.0",
    date: "2026-11-06",
    title: "Clean My Draft",
    changes: [
      "Draft with Frank has a new Clean My Draft button. Frank keeps what you've written (your words, structure and angle) and just tidies it: grammar, spelling, flow, loose phrasing and your proofreading rules. It offers one cleaned version of the fields you've filled in, with a line on what it changed.",
    ],
  },
  {
    version: "1.70.4",
    date: "2026-11-06",
    title: "Text on Image comments go to their slide",
    changes: [
      "On a carousel, clicking a comment made on a slide's Text on Image moves the post to that slide, with the words marked, as a pinned comment does.",
    ],
  },
  {
    version: "1.70.3",
    date: "2026-11-06",
    title: "Upload Artwork under the Text on Image",
    changes: [
      "Where a post's Text on Image stands in for its artwork, Upload Artwork now sits on the left just under the words, without the picture above it.",
      "Upload Artwork has the table's diagonal arrow, as it opens the post window.",
    ],
  },
  {
    version: "1.70.2",
    date: "2026-11-06",
    title: "Select Text on Image to comment",
    changes: [
      "Until a post has artwork, its Text on Image can be selected with the mouse to comment on, as a caption can. Its words also start a little lower, clear of a carousel's 1 / 4.",
      "Selecting words to comment on now works even if you let go past the last word, on captions as well as Text on Image.",
    ],
  },
  {
    version: "1.70.1",
    date: "2026-11-05",
    title: "Slides hidden by default",
    changes: [
      "A Content Planner's table hides the Slides column by default, as it does Alt Text and Team. Turn it back on from the table's columns.",
      "Upload Artwork, where a post's artwork goes, has room under it, even on a wide LinkedIn image.",
      "In the table, a cell's Copy and Edit buttons now come last, under Read less.",
    ],
  },
  {
    version: "1.70.0",
    date: "2026-11-05",
    title: "Comment on Text on Image, and References with the designer's notes",
    changes: [
      "Until a post has artwork, its Text on Image shows where the artwork goes, a slide at a time, from the top, with Upload Artwork below. Select its words to comment, as on a caption. The client can too, and the review link shows the words.",
      "The caption reads larger in the phone, at the same size as Text on Image, on the post page and the review link.",
      "In the table, the Creative column shows its version (V1, V2) above the artwork and an Edit button under it, and every cell's Copy and Edit buttons now sit just under its content.",
      "References now sit under Notes for Designer, in the post window (with their own Save References) and in the table's Notes for Designer column. The Concept & Reference column is now just Concept. Clients still see the reference links, under the Concept.",
    ],
  },
  {
    version: "1.69.1",
    date: "2026-11-04",
    title: "Shorter months, and a comments filter",
    changes: [
      "Months are written short everywhere: a table's month reads \"Nov 2026\", and so do the date picker, the monthly strategy, credit usage and the Updates list.",
      "A post's comments are filtered from a dropdown beside \"Comments\" instead of a row of pills, so the comments get the room.",
      "The side rail names the project you're in: \"Test5 Planner\" for a Content Planner, \"Test5 Content\" for Other Content.",
    ],
  },
  {
    version: "1.69.0",
    date: "2026-11-04",
    title: "Due and Publish Dates, and a tidier table",
    changes: [
      "Other Content posts now have a Due Date, when the work is due, and a Publish Date, when it goes live. The Due Date sorts the table into weeks and places posts on the calendar. Live, late and artwork removal count from the Publish Date. Existing posts start with both dates set to their old Live Date.",
      "Every project's table starts in a new default order. Content Planner: Week, Publish Date, Day, Time, Post Name, Format, Slides, Status, Caption/Copy, Text on Image, Creative, Concept & Reference, VO, Notes for Designer, WIIFM Direction and the two Feedbacks, with Alt Text and Team hidden. Other Content: Due Date, Publish Date, Post Name, Format, Creative, Status, Team and Concept & Reference, with the rest hidden. Any hidden column can be turned back on from Columns.",
    ],
  },
  {
    version: "1.68.0",
    date: "2026-11-04",
    title: "Posts that look like their platform",
    changes: [
      "Posts on the review screen and the review link now look as they will on their platform: Facebook, LinkedIn, YouTube and Pinterest as those apps show them, Meta, LinkedIn and Google ads with their call to action, and WhatsApp, SMS and push notifications as the phone shows them.",
      "Other Content is shown on an iPad: Amazon listings and A+ modules on a product page, emails in a mail app, web formats in a browser, and print, slides and packaging on a plain board.",
      "A post with several formats can be viewed as each one: pick a format under the post's name.",
      "Every format now has a default size, such as 1080 × 1350 for an Instagram Post. Change it in the post window under Format, picking from the platform's common sizes or typing a custom width and height. The post is shown at the size chosen.",
      "A Content Planner now offers social and performance formats, and Other Content projects offer Amazon, email and messaging, and web and print. Other Creative is in both. A post already in a format its project no longer offers keeps it.",
    ],
  },
  {
    version: "1.67.0",
    date: "2026-11-03",
    title: "Mention your team in comments",
    changes: [
      "Type @ in a post's comment box, or a reply, to mention someone on the project's team. They get a notice in the bell that opens the post at that comment.",
      "Edit a comment to add someone, and only the newly added person is told.",
    ],
  },
  {
    version: "1.66.0",
    date: "2026-11-02",
    title: "Faster everywhere",
    changes: [
      "Pages open quicker and moving between them is snappier: Frank asks for less, asks once instead of several times, and remembers what it has just shown you.",
      "Project tables and feeds load lighter, smaller images. Images uploaded from now on also get a small copy for these views.",
      "The post editor and Share open straight away, and a page shows it's working the moment you click.",
      "The dashboard's counts are now right however many posts a workspace has.",
    ],
  },
  {
    version: "1.65.0",
    date: "2026-11-02",
    title: "Credit Usage, and billing inside Frank",
    changes: [
      "Settings → AI Governance → Credit Usage shows how much of this month's AI allowance has been used, what's left and when it resets, day by day, by feature and by person. For Owners and Admins.",
      "Billing now happens inside Frank. Invoices lists every invoice with its amount and whether it's paid, and each downloads as a PDF. Invoice Settings sets the name, company, GST or VAT number and address on your invoices. Payment Methods shows the card you pay with and changes it.",
      "Plans is now part of Billing, straight after Overview, and Billing is last in the Settings menu, with Knowledge after Team.",
      "On Plans, Monthly and Annual sit on the right.",
    ],
  },
  {
    version: "1.64.0",
    date: "2026-11-02",
    title: "Newer AI models, and an allowance per plan",
    changes: [
      "Frank's AI now uses Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5. Workspaces on an earlier Claude model have moved to its newer version; nothing needs doing.",
      "Each plan has its own monthly AI allowance: 30 requests on the free trial, 150 on Starter, 400 on Growth and 1,000 on Agency. The Plans page lists it with each plan.",
    ],
  },
  {
    version: "1.63.1",
    date: "2026-11-01",
    title: "A lighter backdrop for Expand",
    changes: [
      "The dark backdrop behind the expanded phone is lighter, so more of the page shows through.",
      "The project's name and back arrow on a post's page are blue, as a link.",
    ],
  },
  {
    version: "1.63.0",
    date: "2026-11-01",
    title: "Back to the row, and the phone full size",
    changes: [
      "On a post's page, the project's name above the section icons takes you back to the table on that post's row, brought into view and lit for a moment. On a phone, the name at the top of the post does the same.",
      "Expand, on the right under Copy, shows the phone over the whole window, as large as it fits, for videos and artwork that are small on a laptop. Esc or a click outside closes it.",
    ],
  },
  {
    version: "1.62.1",
    date: "2026-11-01",
    title: "Comments keep their line breaks",
    changes: [
      "Comments now show the line breaks they were written with, on a computer, a phone and the review link, rather than one block of text.",
      "On a phone, a post's artwork and a carousel's count, dots and arrows scroll under the post's header instead of showing over or above it.",
      "Buttons, pills, dropdowns, fields and the menu's links now have the same letter spacing as the text around them.",
    ],
  },
  {
    version: "1.62.0",
    date: "2026-11-01",
    title: "Check Design",
    changes: [
      "A new Check Design on a post's Checks tab compares the latest artwork with the client's last 10 Approved or Live posts: whether the logo is about the usual size and in the usual place, and whether the fonts match.",
      "Fonts are checked against the brand's own when they're written in the client's Knowledge. It also checks the visual hierarchy: alignment, size, proximity and spacing.",
      "Acknowledge what needs fixing, Ignore the rest, and Add To Comments posts it for your team, as Check Creative does. It uses one AI request and needs a Claude model.",
    ],
  },
  {
    version: "1.61.0",
    date: "2026-10-30",
    title: "Check Creative into the comments",
    changes: [
      "Check Creative's results now look like the Content tab's proofread: each slide that differs from its Text on Image, with Acknowledge and Ignore.",
      "Add To Comments, under them, posts what you've acknowledged as one comment from you on the post, for your team only.",
    ],
  },
  {
    version: "1.60.2",
    date: "2026-10-30",
    title: "Today and stages on a phone",
    changes: [
      "On a phone, a project's months show as Nov 2026, with a Today link beside them that goes to today's posts, or the latest day before with one.",
      "Your team can change a post's stage from its card on a phone, with the same list as the table.",
    ],
  },
  {
    version: "1.60.1",
    date: "2026-10-30",
    title: "Tidier on a phone",
    changes: [
      "On a phone the menu slides out from the left, with the same motion as the rest of Frank.",
      "A project's cards show one line of the caption, with See more for the rest, and a See Post button to open the post. Comments are on the post itself.",
    ],
  },
  {
    version: "1.60.0",
    date: "2026-10-29",
    title: "Check Creative reads the artwork",
    changes: [
      "Check Creative, on a post's Checks tab, now reads each slide of the latest artwork and compares it with that slide's Text on Image: it says slide by slide whether the words match, or what's missing, changed or misspelt.",
      "It uses one AI request from your monthly allowance and needs a Claude model, chosen in Settings → AI Governance → Drafting Model.",
    ],
  },
  {
    version: "1.59.0",
    date: "2026-10-29",
    title: "Frank on your phone",
    changes: [
      "A project on a phone shows its posts as cards, a month at a time: each with its caption and Copy Caption, Final Asset for your team, and Approve Concept while a concept waits.",
      "A post's page now fits a phone: the post in one column, as on Instagram, with Copy Caption and, for your team, Final Asset under it.",
      "Its comments are underneath, to read, reply to and add to. Editing and sharing stay on a computer.",
      "On a phone the left-hand links open from a menu button at the top, and your clients and a client's projects are simple lists. Settings, Analytics and the other pages made for a computer say so.",
    ],
  },
  {
    version: "1.58.1",
    date: "2026-10-29",
    title: "Final Asset, tidied",
    changes: [
      "In a post's Content tab, Final Asset now comes straight after the Creative. Once saved, the link under the field opens it.",
      "The green button in the table and on the post now reads Final Asset, and on the post it stands on its own under the versions.",
    ],
  },
  {
    version: "1.58.0",
    date: "2026-10-29",
    title: "A link to the final asset",
    changes: [
      "A post's Content tab has a Final Asset link at the end, for where the finished creative is, such as its Google Drive folder.",
      "Once it's in, the table's Creative column shows a green Open Asset, and so does the post, under its Creative and Copy versions. Each opens the link in a new tab.",
      "For your team only: clients never see the link. Changing or removing it is in the project's Activity Log.",
    ],
  },
  {
    version: "1.57.1",
    date: "2026-10-29",
    title: "A client's Settings on its page",
    changes: [
      "A client's Settings now open from the settings icon at the top right of the client's page, as a project's do, and no longer from the left rail.",
    ],
  },
  {
    version: "1.57.0",
    date: "2026-10-26",
    title: "Move a post to any stage from the table",
    changes: [
      "For your team, a post's Status pill in the table now lists every stage, each followed by its statuses (3. Internal Review, 3a. Internal QC (Copy)…), and moves the post to whichever you pick, back to Concept or Production included.",
      "A post still in Concept is moved on once its Concept is approved: a window says so, with Approve Concept, which records it in your name and then moves it.",
      "The list opens below the pill, on the post and in the table, and the table's pill is the same height as the others.",
    ],
  },
  {
    version: "1.56.1",
    date: "2026-10-26",
    title: "The status in the stage pill",
    changes: [
      "A post's status is now its stage pill, lettered within the stage: 2a. In Progress (Content), 3b. Internal QC (Creative) and so on. For your team, the pill is the dropdown, on the post and in the table, offering that stage's statuses.",
      "The dropdown starts with the stage itself, 2. Production or 3. Internal, for a post that's in the stage with no status in particular.",
      "The table's Status column is a little wider, so the status reads in full.",
      "Opening a post's Edit window before its copy had loaded left the caption empty. It now fills in when the copy arrives, unless you've started typing.",
    ],
  },
  {
    version: "1.56.0",
    date: "2026-10-26",
    title: "Statuses within Production and Internal",
    changes: [
      "In Production and Internal Review now have statuses of their own, for your team: In Progress (Content) and In Progress (Creative); Internal QC (Copy), Internal QC (Creative), Hold and Cancel. Every project starts with these.",
      "A post takes its stage's first status when it gets there. Pick another from the dropdown beside the stage pills on the post; the table shows it under the Status pill.",
      "Owners and Admins add, rename, reorder and remove a project's statuses in its Settings, under Statuses. Removing one moves its posts to the first left in that stage. Clients never see them.",
    ],
  },
  {
    version: "1.55.2",
    date: "2026-10-25",
    title: "Proofreading that catches more",
    changes: [
      "A new Capital letters rule: a capital to start each sentence and line. It's on to begin with, and can be switched off for a brand that writes in lowercase.",
      "A space before a full stop is now listed even when the word beside it has a typo too.",
      "Spacing, paragraphs, capitals and Preferred Words are checked again as you fix things, so fixing one word never loses the paragraph break beside it, and Fix All leaves the copy right.",
      "A fix that only adds to a word, like a question mark, now goes from the list once it's made.",
      "While Frank proofreads, its note has Draft with Frank's moving dots and sits closer under the field.",
    ],
  },
  {
    version: "1.55.1",
    date: "2026-10-25",
    title: "Escape cancels a column's new name",
    changes: [
      "In a project's Columns picker, pressing Escape while renaming a column now puts its name back and keeps it. Before, the name you were discarding was saved anyway.",
    ],
  },
  {
    version: "1.55.0",
    date: "2026-10-25",
    title: "Your own proofreading rules",
    changes: [
      "Settings → Knowledge → Proofreading lists the rules Frank proofreads by, each with a switch: spelling, grammar and punctuation, British or American spelling, names as the brand writes them, paragraph spacing, spaces, repeated words, hashtags, no em dashes, no colons, and no AI-sounding phrases, with a list of phrases you can edit. They all start on. Owners and Admins change them.",
      "Add rules in your own words for Frank to follow, such as Never use & in a sentence, and Preferred Words that are always written one way, such as ecommerce rather than e-commerce. Your rules go in the same AI request, so they don't use any more.",
      "Spaces, repeated words, repeated hashtags, paragraph spacing and preferred words are checked exactly, without AI. With every AI rule off, a save uses no AI request at all.",
      "Draft with Frank now writes by the same rules, on the Content and Production tabs, so its drafts start clean. Reviewing your draft, it points out where the copy breaks one.",
      "Reset to Frank's List puts the original AI-sounding phrases back, after a warning that shows your list with Copy List, so you can keep it first.",
    ],
  },
  {
    version: "1.54.6",
    date: "2026-10-24",
    title: "Concepts laid out for reading",
    changes: ["A post's Concept on its Brief, and in the table once opened with Read more, is laid out for reading rather than one block: your own line breaks kept, each Slide 1:, Slide 2: on its own line with its label in bold, and a long run of sentences split into short paragraphs. What's saved doesn't change."],
  },
  {
    version: "1.54.5",
    date: "2026-10-24",
    title: "Feedback headers, named",
    changes: [
      "The Internal Feedback and Client Feedback headers are back on the table's dark background, in white, with whose under each: your workspace's team feedback, and the client's feedback.",
      "Every column header's small line underneath is now white and easier to read.",
      "In the Creative column's hover preview, the open comments' icon and count sit on one line.",
      "Under the copy's save buttons, a red note says Frank proofreads what you save, and its suggestions now sit straight under the caption.",
    ],
  },
  {
    version: "1.54.4",
    date: "2026-10-24",
    title: "The scroll note on every review",
    changes: [
      "Under the phone, on the post's page and on review links, a post whose format takes a caption always says to scroll inside the phone to read it, written yet or not. A video post's says to read the caption or play the video.",
    ],
  },
  {
    version: "1.54.3",
    date: "2026-10-24",
    title: "The thumbnail in the feeds",
    changes: ["A video post's tile in the Feed, on the post's page, on review links and in the Share window, shows its thumbnail when it has one, as the platform's grid does."],
  },
  {
    version: "1.54.2",
    date: "2026-10-24",
    title: "Feedback headers in Frank's orange",
    changes: ["The table's Internal Feedback and Client Feedback headers are in Frank's orange, so the two feedback columns stand together."],
  },
  {
    version: "1.54.1",
    date: "2026-10-24",
    title: "Feedback with dates, Show All, and slides spaced out",
    changes: [
      "Internal Feedback and Client Feedback show when each comment was made, after the name.",
      "Show All, under each, lists every comment from that side on hover, newest first, with who and when, the resolved ones marked; a long one scrolls. The latest keeps its Read more.",
      "A carousel's Text on Image in the table has a clear gap before each slide.",
    ],
  },
  {
    version: "1.54.0",
    date: "2026-10-24",
    title: "Proofreading after every save",
    changes: [
      "Straight after copy, a VO, Text on Image or Thumbnail Text on Image is saved, Frank proofreads it: spelling, punctuation and grammar, following the client's Tone of Voice, and paragraphs that start on the next line rather than after a blank one.",
      "Suggestions are listed under the field, each with Fix and Ignore, and Fix All. Nothing changes until you choose; a Fix goes into the editor, to save as usual, and an Ignore stays ignored on that version.",
    ],
  },
  {
    version: "1.53.1",
    date: "2026-10-24",
    title: "An Internal Feedback column",
    changes: ["The planner table has an Internal Feedback column before Client Feedback: your team's latest open comment on each post, private or public, with who said it above, two lines with Read more. For your team only."],
  },
  {
    version: "1.53.0",
    date: "2026-10-24",
    title: "Versions for the Production tab",
    changes: [
      "The VO, Text on Image and Thumbnail Text on Image each have their own versions, like the copy: Save to V1 to change the current one, or Save as V2 to start a new one. Earlier versions stay in their tabs, read only.",
      "The table's VO and Text on Image show the latest with its V, and the earlier ones on hover of +N earlier, as the Caption does.",
      "Each post's words as they were are its V1.",
    ],
  },
  {
    version: "1.52.4",
    date: "2026-10-24",
    title: "The thumbnail on review links, as the cover",
    changes: ["On a review link, a video's thumbnail is its cover in the phone until it plays, as the platform shows it, and isn't shown anywhere else on the page."],
  },
  {
    version: "1.52.3",
    date: "2026-10-24",
    title: "The thumbnail on the phone",
    changes: [
      "On a video post's page, the thumbnail is the video's cover in the phone until it plays, as the platform shows it, rather than a small card beside the phone.",
      "Its versions are picked on the right, between Creative and Copy: Creative, Thumbnail, Copy.",
    ],
  },
  {
    version: "1.52.2",
    date: "2026-10-24",
    title: "Add Thumbnail where the other buttons are, and deleted feedback gone",
    changes: [
      "In the table's Creative column, Add Thumbnail now sits at the bottom left of the cell, under the artwork and its name, as the other columns' buttons do.",
      "A deleted comment no longer shows in the table's Client Feedback, and adding, editing, resolving or deleting a comment updates the column straight away.",
      "Analytics' repeat issues no longer count deleted comments.",
    ],
  },
  {
    version: "1.52.1",
    date: "2026-10-24",
    title: "Add Thumbnail in the table",
    changes: ["A video post with no thumbnail shows a small Add Thumbnail button in the table's Creative column, beside its artwork or under Add Creative, opening the post at the Thumbnail slot. For your team only."],
  },
  {
    version: "1.52.0",
    date: "2026-10-23",
    title: "A Production tab",
    changes: [
      "The post window has a Production tab between Brief and Content, for the words that go into making the creative: a video's Thumbnail Text on Image and VO, then the Text on Image. Content keeps the files and the copy.",
      "Production shows the Notes for Designer as last saved on the Brief, read only, with Edit on the Brief.",
      "Each of the two tabs has its own Draft with Frank: Content's drafts the copy, Production's the VO, Text on Image and Thumbnail Text on Image, each with its own conversations. Earlier conversations are Content's.",
    ],
  },
  {
    version: "1.51.1",
    date: "2026-10-23",
    title: "A clearer Creative column and Text on Image",
    changes: [
      "The table's Creative column shows the artwork itself in its small phone, a video's first frame included, at half the row's height, still without making any row taller.",
      "On a post with several slides, the table's Text on Image puts each slide's words under its own heading: Slide 1, Slide 2 and so on.",
    ],
  },
  {
    version: "1.51.0",
    date: "2026-10-23",
    title: "Thumbnails for video posts",
    changes: [
      "A video post's Content tab has a Thumbnail section after Creative: drop in the cover image and save it as V1, V2 and so on, with Thumbnail Text on Image under it for the words on it. Saving a thumbnail doesn't move the post's stage.",
      "The table's Creative column shows the artwork in a small phone with the file name under it, a video's thumbnail when it has one, without making the row any taller. Hovering shows it larger, the thumbnail in place of the video.",
      "Your client sees a video's thumbnail and its words beside the phone on the post, and after the caption on review links.",
      "Thumbnails are removed with the artwork after a post goes live, as each client is set.",
    ],
  },
  {
    version: "1.50.1",
    date: "2026-10-23",
    title: "Read more on every Notes for Designer",
    changes: ["In the table, a post's Notes for Designer show two lines with Read more, each slide's note included, rather than every slide's note in full."],
  },
  {
    version: "1.50.0",
    date: "2026-10-23",
    title: "Notes for Designer, neater and in versions",
    changes: [
      "Notes for Designer show their headings: a line starting with a label and a colon (Layout:, Style:, Guardrails:) shows the label as a small heading, and lines starting with - as a list, in the post window, on the post's Brief and in the table. Click them in the window to type.",
      "They're now kept as versions, like the copy: Save to V1 to change the current version, or Save as V2 to start a new one. Earlier versions stay in their tabs, read only, and the table shows the latest with its V and the earlier ones on hover.",
      "Notes save on their own, under the notes. Save Concept and References saves those two, and Update asks for any unsaved notes to be saved first.",
      "Each post's notes as they were are its V1.",
    ],
  },
  {
    version: "1.49.1",
    date: "2026-10-22",
    title: "My Profile, laid out like Settings",
    changes: [
      "My Profile now has Settings' menu on the left, with Profile and, for your team, Notifications on pages of their own. The cog in the bell opens Notifications.",
    ],
  },
  {
    version: "1.49.0",
    date: "2026-10-22",
    title: "Tips",
    changes: [
      "A tip now slides in at the top right for 5 seconds, about something in Frank worth knowing. It waits while your pointer is on it.",
      "See it in Action takes you to it and lights it up: Design with Frank in a new post, say. Read More opens its Help article.",
      "Choose how often in My Profile, under Notifications (or the cog in the bell): once a day, the first time you open Frank, by default; every 1, 2, 3 or 4 hours; or off. Tips are for your team only.",
      "Help can now open straight at an article.",
    ],
  },
  {
    version: "1.48.1",
    date: "2026-10-22",
    title: "Help, brought up to date",
    changes: [
      "New Help articles: Design with Frank, and Sign In and Sign Up.",
      "How Frank Works, Plan Posts, Comments, Draft with Frank, Other Content, Roles and Workspace Settings now cover concept approval, Ideas, Notes for Designer, pasted reference images, the Brief's sections, Speak It, saving copy into the current version, adding a post by row, and the table's Edit and Add buttons.",
    ],
  },
  {
    version: "1.48.0",
    date: "2026-10-22",
    title: "Speak It on a post already made",
    changes: [
      "Speak It is now on every post's Brief, not just a new one. Say what to change, its date, format, who's on it or what to add to the concept, and Frank fills in just those fields for you to check before Update.",
      "The post keeps its name unless you rename it, and what you say about the concept is worked into what's already there.",
    ],
  },
  {
    version: "1.47.1",
    date: "2026-10-22",
    title: "Client Feedback is the client's",
    changes: [
      "The table's Client Feedback column now shows only what the client has said. The team's comments, their Approved Concept included, stay on the post's page.",
      "Each piece of feedback has the client's name above it in small text, so a client's approval reads as just Approved Concept there.",
    ],
  },
  {
    version: "1.47.0",
    date: "2026-10-22",
    title: "Concept approval",
    changes: [
      "A post now stays in Concept until its concept is approved. Writing the concept no longer moves it to In Production by itself.",
      "Approve Concept sits beside Post in the post's comments, and as a small green button in the table's Concept & Reference column. Anyone working on the post can press it, the client included.",
      "Approving moves the post to In Production and records a comment in the approver's name, \"Approved Concept\" from the team or \"Client Approved Concept\" from the client, which the Client Feedback column shows.",
      "A client can now see and add comments on a post in Concept, as well as in Client Review.",
      "A post in Concept with no artwork or copy yet opens on its Brief.",
    ],
  },
  {
    version: "1.46.1",
    date: "2026-10-22",
    title: "More to fill in when adding a post by row",
    changes: [
      "Adding a post as a row in the table now takes Slides, VO, Text on Image, Caption, Alt Text and Notes for Designer too (and Principles on Other Content), as the post window does.",
      "Its Status shows the pill the post will get, from 0. Idea to Internal Review, as you type.",
    ],
  },
  {
    version: "1.46.0",
    date: "2026-10-21",
    title: "Ideas and concepts without a format",
    changes: [
      "A post can be made without choosing a format, in the New Post window or straight in the table, so an idea or concept can be noted down first.",
      "The table's Format column shows Add Format until one's chosen, opening the post at the format picker. The Content tab asks for a format first, as the copy fields and artwork shape come from it.",
    ],
  },
  {
    version: "1.45.0",
    date: "2026-10-21",
    title: "Save copy changes without a new version",
    changes: [
      "Changing a post's copy now gives you the choice: Save to V2 corrects the current version, or Save as V3 keeps it and adds a new one.",
      "Once a version has comments, changes always go in a new version, so every comment stays on the words it was about.",
    ],
  },
  {
    version: "1.44.3",
    date: "2026-10-21",
    title: "Every sign-in screen in the new look",
    changes: [
      "Signing in to your workspace, resetting a password, accepting an invite and the other sign-in screens now share the new look, with Frank's logo at the top.",
      "The sign-in heading now reads \"Sign in to\" your workspace.",
    ],
  },
  {
    version: "1.44.2",
    date: "2026-10-21",
    title: "A new look for sign-up and sign-in",
    changes: [
      "Frank's sign-up and sign-in page now matches the website: its header, and a simpler card with clear headings. What it asks for, and how it works, are the same.",
    ],
  },
  {
    version: "1.44.1",
    date: "2026-10-21",
    title: "Getting ready for the website",
    changes: [
      "Frank's sign-up and sign-in page also answers at app.beingfrank.app, ready for the website to take beingfrank.app. Agencies' own addresses don't change.",
      "A link ending ?signin opens that page on Sign in.",
    ],
  },
  {
    version: "1.44.0",
    date: "2026-10-20",
    title: "Talk it through with Design with Frank",
    changes: [
      "Design with Frank is now a conversation, as Draft with Frank is: ask for changes and Frank revises the direction, saying what changed; ask why and it explains. Each reply has its own Use This.",
      "Frank's directions are broader and shorter: an idea, a feeling and what must hold, leaving the execution to the designer. Two directions, a few words on each slide's role, and only the essential guardrails.",
    ],
  },
  {
    version: "1.43.1",
    date: "2026-10-20",
    title: "A clearer Brief, and the two Franks in step",
    changes: [
      "The Brief is in clear sections: Details, Concept (with References), Design (Notes for Designer and its save) and Other Fields (Principles and your own columns).",
      "Save Concept, References and Notes saves the reference links too.",
      "Draft with Frank now reads Notes for Designer, so the copy, Text on Image and VO fit the visual plan. Design with Frank reads the copy and VO once they're written, for a rework.",
      "In Design with Frank's directions, where the words sit is now called Type and placement, so it's not mistaken for the Text on Image itself.",
    ],
  },
  {
    version: "1.43.0",
    date: "2026-10-20",
    title: "Design with Frank, two ways in",
    changes: [
      "Design with Frank now opens with two choices, as Draft with Frank does: Direction from the Concept, for fresh directions, or Rework My Notes, which keeps what you've written in Notes for Designer and sharpens it.",
      "A Save Concept and Notes button under Notes for Designer saves both. Design with Frank is ready once the Concept is saved.",
      "On a new post, Design with Frank works before the post is made: save the Concept, ask Frank, and Create Post keeps its directions with the post.",
      "The Brief no longer carries notes about Design with Frank; just its button.",
    ],
  },
  {
    version: "1.42.1",
    date: "2026-10-20",
    title: "Design with Frank's note moves",
    changes: ["The note on what Design with Frank does, or when it last suggested a direction, now sits under the Brief's notes instead of in the footer beside the button."],
  },
  {
    version: "1.42.0",
    date: "2026-10-20",
    title: "Notes for Designer, for the team",
    changes: [
      "Notes for Designer is now the team's only: clients no longer see it in the tables or on the post. It's on every post's Brief, Social too, and in the Social Media table after VO.",
      "Design with Frank's Use This puts the direction and its guardrails into Notes for Designer, and a line into each slide's note. Its button is now in the Brief's footer, beside a note on when Frank last suggested a direction.",
      "Frank's direction now appears as it's written, instead of all at once at the end.",
      "References take images: click the box under the links and paste, drop one in, or choose a file. Each shows straight away while it's added, and Frank reads them too.",
      "No table cell is edited in place any more: Notes for Designer, Principles and your own columns show an Edit or Add button that opens the post at that field, and a saved note shows in the table straight away.",
    ],
  },
  {
    version: "1.41.0",
    date: "2026-10-20",
    title: "Design with Frank",
    changes: [
      "A Design with Frank button on the post window's Brief: Frank reads the concept and each reference link, picture included, and suggests how to design the post.",
      "You get what each reference does well, what has worked (using a public Instagram post's likes and comments), two or three directions with a line for each slide or the Reel's opening, shots and end frame, and guardrails from the client's brand and their past feedback.",
      "Use This puts a direction into Notes for Designer, and the chosen one shows on the post's Brief. The team only; clients never see it. Each direction uses one AI request.",
      "Previews of Pinterest pins, which had stopped showing, are back.",
    ],
  },
  {
    version: "1.40.1",
    date: "2026-10-20",
    title: "Notes for Designer on the Brief",
    changes: ["Notes for Designer for each slide are now on the post window's Brief, under the overall note, opening as you choose more slides, and saved with the brief."],
  },
  {
    version: "1.40.0",
    date: "2026-10-20",
    title: "A simpler Other Content table",
    changes: [
      "Destination, Funnel, TG and Final Creative are gone from Other Content's table and from the post window; nothing asks for a destination any more.",
      "The table's columns now follow the Social Media table's order, with Notes for Designer before Creative.",
    ],
  },
  {
    version: "1.39.2",
    date: "2026-10-19",
    title: "0. Idea",
    changes: ["Idea is numbered like the stages, 0. Idea, in Concept and In Production's red, and the statuses under the table read 0. Idea, 1. Concept and so on."],
  },
  {
    version: "1.39.1",
    date: "2026-10-19",
    title: "Clearing a date",
    changes: ["Clearing a post's date in the table and saving now takes the date off, making it an Idea; Save no longer stays greyed out."],
  },
  {
    version: "1.39.0",
    date: "2026-10-19",
    title: "Notes for Designer, image by image",
    changes: [
      "A post with several images (a Listing Image Set, carousel or Story) has a Notes for Designer box for each image on its Content tab, with its own Save.",
      "The post's overall Notes for Designer stays for direction that covers the whole set. Both show on the post's Brief and in the table's Notes for Designer column, which now wraps.",
    ],
  },
  {
    version: "1.38.0",
    date: "2026-10-19",
    title: "Amazon listing image sets",
    changes: [
      "A new Amazon format, Listing Image Set: a product page's gallery of up to 9 square images in one post, each with its own Text on Image, reviewed like a carousel.",
      "It carries the listing's text too, Title, Bullet Points and Description, shown under the images on the post and on review links, so images and words are approved together.",
      "Any post without a caption now shows its other copy under the image instead of saying there's no caption.",
      "Text in the table always wraps: a long Post Name, file name or team name runs onto more lines instead of being cut off.",
      "Review My Draft now reviews and suggests only the fields you've written, not the empty ones.",
    ],
  },
  {
    version: "1.37.3",
    date: "2026-10-19",
    title: "A post's team is the project's",
    changes: ["A post's Team now offers only the project's team: its Owners and Admins, and the Users added to it, as its People list shows. The same in the table's quick-add row and when you make a post by speaking."],
  },
  {
    version: "1.37.2",
    date: "2026-10-19",
    title: "An Idea's Day",
    changes: ["An Idea's Day shows a dash, as its Week and Time do."],
  },
  {
    version: "1.37.1",
    date: "2026-10-19",
    title: "Add Date's arrow",
    changes: ["An Idea's Add Date button has the small arrow the other Add buttons have."],
  },
  {
    version: "1.37.0",
    date: "2026-10-19",
    title: "Ideas",
    changes: [
      "A post with no date yet is an Idea, in bright mango. Ideas sit in their own section under the table, No Scheduled Date, whatever month you're looking at.",
      "Create a post without a date to start it as an Idea; Add Date gives it one, and it carries on at its own stage.",
      "Ideas are your team's only: clients don't see them, and they're left out of the post page's next and previous, its feed and review links. Clicking one opens its Edit window.",
      "The status filter now takes any combination of statuses, Idea included.",
      "The Formats list in the New Post window keeps its Done button in view; the list scrolls instead.",
    ],
  },
  {
    version: "1.36.2",
    date: "2026-10-17",
    title: "The calendar opens by its date",
    changes: ["Changing a date from the table, the calendar now opens against the date field, not at the top of the page."],
  },
  {
    version: "1.36.1",
    date: "2026-10-17",
    title: "Dates, captions and editing from the table",
    changes: [
      "In a project's table, click a post's date or time to change it there: the date and time pickers open under it. Save, or Cancel to leave it.",
      "In the New Post window, the date and time fields open the same pickers when clicked, in place of the separate calendar icon, and both read in the same type.",
      "Frank's own calendar and time pickers, in the app's font, wherever a date or time is picked: the month with arrows, the days, Clear and Today; or hour and minute columns. A date or time can still be typed straight in.",
      "The table's Copy column is now called Caption/Copy, and a caption added from it shows in the table straight away, without reloading the page.",
      "The Caption/Copy column shows a post's copy without field names (no \"Primary Text:\" before a LinkedIn post's copy), each field on its own line, with a Copy button for every post.",
      "Post Name, Concept, VO, Text on Image, Caption/Copy and Alt Text have an Edit button once filled in, which opens the post's Edit window at that field. The Copy buttons in the table now just say Copy.",
      "Opening a post from the table shows it's on its way straight away, and resting the pointer on a row starts loading that post, so its Edit window opens quicker.",
    ],
  },
  {
    version: "1.36.0",
    date: "2026-10-17",
    title: "Make a post by speaking",
    changes: [
      "In the New Post window, press Speak It and say what the post is: its format, when it goes out, how many slides, who's on it, any links. Frank fills in the fields from what you said, for you to check before Create Post. It uses one of your monthly AI requests.",
      "Works in Chrome and Safari, on a computer or a phone. Firefox, and some apps' built-in browsers, can't turn speech into text.",
    ],
  },
  {
    version: "1.35.7",
    date: "2026-10-17",
    title: "+ New",
    changes: [
      "A project's New Post button now reads + New; in its menu, Row is a Quick add in row.",
      "On a post's page, + New takes you to its project's table with the New Post window open.",
    ],
  },
  {
    version: "1.35.6",
    date: "2026-10-16",
    title: "Stories fill the preview",
    changes: ["Hovering a Story in a project's table, the story now runs right to the bottom of the phone, whole."],
  },
  {
    version: "1.35.5",
    date: "2026-10-16",
    title: "Reel previews at full size at once",
    changes: ["Hovering a Reel in a project's table shows it at its full shape straight away, rather than small until its video loads."],
  },
  {
    version: "1.35.4",
    date: "2026-10-16",
    title: "Previews as the post page draws them",
    changes: [
      "Hovering a post's Creative in a project's table shows it as its own page does: a Story fills the phone, all of it, with the account over the top; a post or Reel shows its artwork whole, in its own shape, the copy below.",
    ],
  },
  {
    version: "1.35.3",
    date: "2026-10-16",
    title: "Room for Add Slides",
    changes: ["In a project's table, the Slides column starts wide enough for its Add Slides button."],
  },
  {
    version: "1.35.2",
    date: "2026-10-16",
    title: "Better spaced Users list",
    changes: ["Workspace Settings, Users' columns are evenly spaced: the same gap between each, more room for a User's clients (two lines for six), and Date Added, Role and Status sharing the width rather than bunched at the right."],
  },
  {
    version: "1.35.1",
    date: "2026-10-16",
    title: "Oldest first",
    changes: ["Workspace Settings, Users lists everyone oldest first to begin with. Team first (your team by role, then each client's people) is still in the sort."],
  },
  {
    version: "1.35.0",
    date: "2026-10-16",
    title: "One list of everyone",
    changes: [
      "Workspace Settings, Users is now titled with your workspace (No Fluff Team Members) and shows one list: your team and each client's own people, with pills for All, your workspace and Client.",
      "A Date Added column shows when each person was invited (or joined).",
      "Sort the list by name or by date added.",
    ],
  },
  {
    version: "1.34.4",
    date: "2026-10-16",
    title: "An arrow on the Add buttons",
    changes: ["In a project's table, each Add button ends in a small diagonal arrow, as it opens the post's Edit window."],
  },
  {
    version: "1.34.3",
    date: "2026-10-16",
    title: "Client people on Users",
    changes: [
      "Workspace Settings, Users now lists each client's own people under your team, in Client Members: joined or invited, with their client linked. An invite's Resend and Revoke are in its Client dropdown.",
      "In Team Members, the Clients column sits further left, with more room before Role.",
    ],
  },
  {
    version: "1.34.2",
    date: "2026-10-16",
    title: "Clients comment in Client Review",
    changes: ["Signed in, a client sees a post's comments only while it's in Client Review: before it's sent to them, and once it's Approved or Live, the comments are hidden and the post fills the page. Your team always sees them."],
  },
  {
    version: "1.34.1",
    date: "2026-10-16",
    title: "Pending buttons say what they add",
    changes: ["In a project's table, each Pending button now says what it adds: Add Team, Add Concept, Add Creative, Add Text on Image, Add Copy, Add Alt Text and so on."],
  },
  {
    version: "1.34.0",
    date: "2026-10-16",
    title: "Fill in what's Pending from the table",
    changes: [
      "In a project's table, Pending is a small blue button for your team. Clicking it opens the post's Edit window right there, with the cursor in that field: its Team, Concept, Slides, VO, Creative, Text on Image, Copy or Alt Text. WIIFM Direction's opens at the Copy, which it's written from.",
      "A post past its Publish Date (or Live Date) that hasn't gone live has its date in red.",
      "Clients still see Pending as red words.",
    ],
  },
  {
    version: "1.33.9",
    date: "2026-10-16",
    title: "Faster pages",
    changes: [
      "Posts, their versions, copy, comments, projects, clients and files load much faster: the checks on who can see them now run once for each page, not once for every item on it.",
      "Fewer pages half-loading or failing on a busy moment.",
    ],
  },
  {
    version: "1.33.8",
    date: "2026-10-16",
    title: "Long PDFs in Knowledge",
    changes: [
      "Draft with Frank and Checks no longer fail when Knowledge holds very long PDFs: Frank reads up to 550 pages of them per message, the shortest first, and names any it had to leave out.",
    ],
  },
  {
    version: "1.33.7",
    date: "2026-10-16",
    title: "A User's clients in the Users list",
    changes: [
      "In Workspace Settings, Users, each of a User's clients opens that client's page.",
      "+ Add Clients under them gives or takes away clients, with All Clients to pick every one; it saves when you press Done or click away.",
      "Edit has gone from the role dropdown; choosing User there now happens straight away.",
      "On the Clients page, the columns are Internal Members, Client Members and Total Members, a little more spaced, and each client's name opens its page.",
    ],
  },
  {
    version: "1.33.6",
    date: "2026-10-16",
    title: "Bigger Content and Feed icons",
    changes: ["On a phone's review link, the Content and Feed icons by the logos are 15% bigger."],
  },
  {
    version: "1.33.5",
    date: "2026-10-16",
    title: "A Reel's expand button",
    changes: [
      "A Reel's expand button is a little larger.",
      "Expanded, it sits near the top of the video, where it is before expanding, rather than lower down.",
    ],
  },
  {
    version: "1.33.4",
    date: "2026-10-16",
    title: "The client's name leads",
    changes: ["On a phone's review link, the client's name under the logos is a little bigger, above the post's name and format."],
  },
  {
    version: "1.33.3",
    date: "2026-10-16",
    title: "More room on a phone's review link",
    changes: [
      "On a phone, Content and Feed are icons in the top right, beside the logos, as on the post page.",
      "Under the logos: the client, then the post's name, then its format, so the post itself starts higher up.",
      "The previous and next arrows are a little bigger.",
    ],
  },
  {
    version: "1.33.2",
    date: "2026-10-15",
    title: "Invited after the name",
    changes: ["In a project's Settings, Invited now follows the person's name rather than coming before it."],
  },
  {
    version: "1.33.1",
    date: "2026-10-15",
    title: "A tidier project Settings",
    changes: [
      "A project's Settings window is titled with its client, then the project.",
      "Delivery and Due Date are gone from it; Details is just the name and description.",
      "Someone invited but not yet joined shows Invited before their name, on the same line.",
      "Its sections are evenly spaced, with the same room around each dividing line.",
    ],
  },
  {
    version: "1.33.0",
    date: "2026-10-15",
    title: "2. In Production",
    changes: [
      "A new stage between Concept and Internal Review: In Production, in Concept's red. A post moves to it by itself once its Concept is written, and on to Internal Review when its first creative or copy is saved.",
      "The stages are now numbered 1 to 6: Concept, In Production, Internal Review, Client Review, Approved, Live. Every post kept its stage; only the numbers moved.",
      "Posts already in Concept stay there until their content is added.",
      "The client page and project settings count In Production posts too.",
      "On a post, the stage buttons use short words so all six fit beside Share, + and Edit: Concept, Production, Internal, Client, Approved, Live.",
    ],
  },
  {
    version: "1.32.0",
    date: "2026-10-15",
    title: "What's still to come, in the post table",
    changes: [
      "A new Creative column, between VO and Text on Image, shows the name of the post's latest uploaded file. Hover it to see the post; Post Name no longer opens the preview.",
      "Where a post is still missing something its format needs, such as its creative or copy, the cell says Pending in red. A dash now means the format doesn't take it, like Slides on a single image.",
      "The Live status is now the same green as Approved.",
      "Clearer column headings: Concept & Reference, and new descriptions under Post Name, Format, Slides, Concept & Reference, Text on Image, Copy and WIIFM Direction, all in sentence case.",
    ],
  },
  {
    version: "1.31.8",
    date: "2026-10-15",
    title: "Choosing a post's formats",
    changes: [
      "A new post starts with no format chosen; Create Post asks for one if none is.",
      "The formats list has a Done button at its foot.",
      "Instagram Feed is now Instagram Post, and Facebook Feed Post is Facebook Post.",
    ],
  },
  {
    version: "1.31.7",
    date: "2026-10-15",
    title: "An expanded Reel fills the screen",
    changes: ["Expanded, a Reel fills as much of the screen as it can without being cropped, its timeline laid over the foot of the video, as on Instagram."],
  },
  {
    version: "1.31.6",
    date: "2026-10-15",
    title: "Reels full width on a phone",
    changes: ["On a phone's review link, a Reel fills the post's width, as on Instagram, with no black bars either side."],
  },
  {
    version: "1.31.5",
    date: "2026-10-15",
    title: "Reels on a phone's review link",
    changes: [
      "On a phone, a Reel's expand button stays inside the video as you scroll, just below the post's header.",
      "Expanded, a Reel fits the screen you can see, its timeline always showing at the foot.",
    ],
  },
  {
    version: "1.31.4",
    date: "2026-10-15",
    title: "More room in a post's top bar",
    changes: [
      "On a post's page, the Creative and Copy versions sit stacked in the top-right corner of the middle panel, opposite Brief, Content, Checks and Feed.",
      "New Post beside Edit now reads + Post (just + on narrower screens), so the bar fits on one line.",
      "Share is a button beside + Post, reading just Share, shown while the post is in Client Review.",
    ],
  },
  {
    version: "1.31.3",
    date: "2026-10-15",
    title: "Share as a pill",
    changes: [
      "On a post in Client Review, Share is a pill beside the stage pills, the same height, with its name showing, a new link icon, and a line before it.",
      "Saving a project's settings no longer puts back the project's type as it was when the window opened.",
    ],
  },
  {
    version: "1.31.2",
    date: "2026-10-15",
    title: "Project settings in one column",
    changes: [
      "A project's settings window is called after the project (Social Media Planner Settings, say), a quarter narrower, in one column, and counts Live posts in its Progress too.",
      "Its details read Project Name, Description, then Delivery and Due Date side by side. Type is chosen when a project is made and no longer changed here.",
      "People is a table, with Name, Workspace Role, Project Role and Post Default columns. A User's or Client's role is a dropdown, with their invite options under it; Project Role replaces the separate Roles list.",
      "In Workspace Settings, Team, each person's role is a dropdown too, holding their other options in place of the … menu. Picking User opens Edit to choose their clients.",
      "Section headings and Help's titles and categories are in Title Case throughout.",
    ],
  },
  {
    version: "1.31.1",
    date: "2026-10-15",
    title: "Easier help articles",
    changes: [
      "Help articles come in shorter paragraphs with more space between them, and long points are broken up too, so they're quicker to read.",
      "Help now covers the Live stage and the live date, the New posts tick, and the project's three icons.",
    ],
  },
  {
    version: "1.31.0",
    date: "2026-10-15",
    title: "A project's default post team",
    changes: [
      "In a project's settings, tick New posts beside anyone on the team (Owners, Admins and Users) to put them on every new post's Team. A new post starts with them, and its Team can still be changed.",
      "On a project's page, Discussion, Activity Log and Settings are now three icons side by side, in place of the … menu.",
    ],
  },
  {
    version: "1.30.2",
    date: "2026-10-14",
    title: "Late from today on",
    changes: [
      "A post only counts as late if it was planned from 14 Oct 2026 on. Anything planned before then is taken to have gone live on its planned day, so its live date shows in green.",
      "Approved posts planned before 14 Oct 2026 have moved to 5. Live.",
    ],
  },
  {
    version: "1.30.1",
    date: "2026-10-14",
    title: "A tidier view for clients",
    changes: [
      "Clients now see a post's stage pills, so they know where it is, but can't change them.",
      "Clients no longer see Share for review, the Private comment filter, or the planner's controls for adding and saving views.",
      "Analytics is for the team: a client opening it is taken to their dashboard.",
    ],
  },
  {
    version: "1.30.0",
    date: "2026-10-14",
    title: "5. Live",
    changes: [
      "Posts have a fifth stage, 5. Live, in a darker green. Frank moves a post to Live when it finds it on the client's Instagram; the team can also set it by hand for posts Frank can't find (Stories, other platforms, clients without Instagram connected).",
      "On a post's page, the date it really went live shows in brackets after its planned date: green if it went live that day or earlier, red if later.",
      "If Frank finds a post live before it was approved, Owners and Admins are told in the bell.",
      "The planner's status filter and legend include Live.",
    ],
  },
  {
    version: "1.29.0",
    date: "2026-10-14",
    title: "Frank notes when posts really went live",
    changes: [
      "Each night, for clients with Instagram connected, Frank finds scheduled Instagram posts on their account by caption, and notes when each one really went live and how late it was. Only near-exact caption matches count, so no wrong date gets in.",
      "This is collected for Analytics: how often posts go out late, and by how much.",
      "An Approved post's artwork is now kept for its usual time from when it really went live, where Frank has found it, rather than from its planned date.",
    ],
  },
  {
    version: "1.28.2",
    date: "2026-10-14",
    title: "The expand button stays in view",
    changes: [
      "Scrolling a Reel's post in the phone, the expand button stays just below the top bar once the video's edge reaches it.",
    ],
  },
  {
    version: "1.28.1",
    date: "2026-10-14",
    title: "A Reel expands inside the phone",
    changes: [
      "A Reel's expand button now fills the phone's screen with the video, as the app does, instead of your whole screen. Press it again, or Esc, to put it back.",
    ],
  },
  {
    version: "1.28.0",
    date: "2026-10-14",
    title: "Watch a Reel full screen",
    changes: [
      "A Reel, YouTube Short or Meta Stories / Reels Ad has a full-screen button at the top right of its video, on the post's page and on review links.",
      "Full screen shows the video as tall as the screen allows, with its timeline and comment markers underneath. Press the button again, or Esc, to come back.",
      "Adding a post, saving its Brief the first time takes you straight to the Content tab.",
    ],
  },
  {
    version: "1.27.1",
    date: "2026-10-14",
    title: "Stories sit better in the phone",
    changes: [
      "A story's top corners are square, as the phone's screen is there; its bottom corners stay rounded above the reply bar.",
      "With several stories, the account sits clear of the bars above it, as on Instagram, with the back arrow level with it.",
    ],
  },
  {
    version: "1.27.0",
    date: "2026-10-14",
    title: "Several stories in one post",
    changes: [
      "An Instagram Story, Facebook Story or WhatsApp Status post has a number of stories, 1 to 20, chosen in the post window as a carousel's slides are.",
      "Each story gets its own upload and its own Text on Image box. Story posts have no Copy section.",
      "On the post's phone and on review links, several stories show Instagram's bars along the top, with arrows to move between them.",
    ],
  },
  {
    version: "1.26.1",
    date: "2026-10-14",
    title: "A new comment shows once",
    changes: [
      "A comment you post no longer shows twice for a moment while it saves.",
      "A client's comment no longer shows as Private while it posts; a client's comments are always public.",
      "Resolve and Reopen change the comment as soon as you click.",
    ],
  },
  {
    version: "1.26.0",
    date: "2026-10-14",
    title: "Owners can delete comments",
    changes: [
      "The Primary Owner and Owners can delete any comment on a post, from the team or the client. Deleting a comment takes its replies with it; a reply can also be deleted on its own.",
      "You're asked first. A deleted comment is gone for everyone, on the post and on any review link.",
    ],
  },
  {
    version: "1.25.1",
    date: "2026-10-14",
    title: "Clearer section icons on a post",
    changes: [
      "The Brief, Content, Checks and Feed icons on a post's page are 10% larger and dark, lightening as you hover over one.",
      "Checks has a new icon, a box with a tick, matching the others' size and line weight.",
    ],
  },
  {
    version: "1.25.0",
    date: "2026-10-13",
    title: "Choose a project's columns",
    changes: [
      "New Project has a second step, Columns: every column is ticked to start. Untick any the project doesn't need, drag them into order, rename them, and see what each one records. This becomes the project's table.",
      "Add a project's own columns, such as Thumbnail Text, choosing what each records: Single Line Text, Large Text, Number, Date, Dropdown or Checkbox. They're filled in from the post window, when adding a post or editing one.",
      "The table's Columns picker works the same way: drag, rename and add columns there too. Renaming changes the column for the whole project; anything else you change is kept by saving it as a view.",
      "Saved views now belong to their project. Ones saved before this stay shared until you save over them.",
      "Adding, renaming and choosing a project's columns is for Owners and Admins.",
    ],
  },
  {
    version: "1.24.8",
    date: "2026-10-13",
    title: "Filter the planner by stage and platform",
    changes: [
      "The planner's status filter lists the four stages, 1. Concept to 4. Approved, in place of the older In Production, Changes Requested and Rejected.",
      "A new platform filter shows the posts going out on Meta (Instagram, Facebook, WhatsApp), LinkedIn, Pinterest or YouTube. A post on several shows under each.",
    ],
  },
  {
    version: "1.24.7",
    date: "2026-10-13",
    title: "Late posts stand out; Share by the pills",
    changes: [
      "In the Feed, a planned post that's past its date and not yet live shows its date in bold red.",
      "On a post's page, Share sits beside the stage pills and appears only while the post is in Client Review, its name sliding out as you hover.",
    ],
  },
  {
    version: "1.24.6",
    date: "2026-10-13",
    title: "A live post shows once in the Feed",
    changes: ["Looking at a post that has gone live, its Feed no longer shows it twice: with the client's Instagram connected, the real post stands for it."],
  },
  {
    version: "1.24.5",
    date: "2026-10-13",
    title: "A roomier post page",
    changes: [
      "The post page's Brief, Content, Checks and Feed (was Feed Preview) are icons in the top-left corner of the centre, not a column of their own, giving the post more room. The chosen one shows its name; the others show theirs as you hover.",
      "The stage pills sit at the left of the top bar, about a fifth larger.",
    ],
  },
  {
    version: "1.24.4",
    date: "2026-10-13",
    title: "Moving projects is for Owners and Admins",
    changes: ["Only Owners and Admins can move a project to another client; Users no longer see Move to Client."],
  },
  {
    version: "1.24.3",
    date: "2026-10-13",
    title: "What a User can change",
    changes: [
      "Format Directions and Reference Material are Owners' and Admins' to change; Users read them.",
      "Only Owners and Admins can archive or restore a client or a project.",
      "For a User, the Workspace Name shows as text rather than a box they can't type in.",
    ],
  },
  {
    version: "1.24.2",
    date: "2026-10-13",
    title: "Comments at once, and a tidier phone",
    changes: [
      "A comment shows on everyone else's open post page the moment it arrives, rather than after the comments reload.",
      "The comment box on the artwork stays inside the phone, wherever the pin or area is, and no longer slides the post sideways.",
      "The phone's post scrolls without a scroll bar showing.",
      "A Reel, or any video post, fills the phone's width with no gap down the sides.",
    ],
  },
  {
    version: "1.24.1",
    date: "2026-10-13",
    title: "Artwork that loads fast",
    changes: ["Uploaded images also get a light copy sized for the phone, about 30 times smaller, so a post's artwork shows with the page instead of after it. The original is kept for downloads. Artwork already uploaded has its copy made too."],
  },
  {
    version: "1.24.0",
    date: "2026-10-13",
    title: "A true iPhone 15",
    changes: [
      "The phone is drawn as an iPhone 15: its 393 × 852 screen and rounded corners, the Dynamic Island in place of the old notch, and its buttons on the right sides.",
      "A Story sits on it as Instagram lays one out: full width under the status bar, nothing cropped, with Instagram's Send message bar below.",
    ],
  },
  {
    version: "1.23.9",
    date: "2026-10-13",
    title: "No line across a Story",
    changes: ["The thin white line across the top of a Story is gone. It was Instagram's progress bar, but it read as a line on the artwork."],
  },
  {
    version: "1.23.8",
    date: "2026-10-13",
    title: "Stories fill the phone",
    changes: ["A Story's phone is shaped to the story, so its artwork or video fills the screen edge to edge, with nothing cropped and no black below. A video's timeline sits over its foot. Feed posts keep the usual phone."],
  },
  {
    version: "1.23.7",
    date: "2026-10-13",
    title: "Invites from Team only",
    changes: [
      "Invites are sent from Workspace Settings → Team only.",
      "The New Client window has a Team dropdown of Users already on your team, who get the client as it's made, in place of inviting people.",
      "A client's People page has + Add People, for Users already on your team, in place of + Invite People.",
    ],
  },
  {
    version: "1.23.6",
    date: "2026-10-13",
    title: "A cleaner Story",
    changes: ["A Story's artwork now starts at the very top of the phone, whole, with the progress line, back arrow and account over it as on Instagram. The stray line and the upload date are gone."],
  },
  {
    version: "1.23.5",
    date: "2026-10-13",
    title: "Feeds newest first",
    changes: ["The Feed Preview and a review link's Feed put the newest planned post first, as Instagram does, with posts that have no date yet at the very start."],
  },
  {
    version: "1.23.4",
    date: "2026-10-13",
    title: "Live posts in the Feed Preview",
    changes: [
      "Every planned post in the Feed Preview shows its date, with or without artwork.",
      "An Approved post whose date has passed counts as live. With the client's Instagram connected, it leaves the planned posts, as the real one shows from Instagram. Without it, it stays, marked Live.",
    ],
  },
  {
    version: "1.23.3",
    date: "2026-10-13",
    title: "Room for the previous and next titles",
    changes: ["The previous and next post's details are half as wide again, so their titles wrap onto fewer lines, and sit 50px from the phone with their arrow beside them, however short the title."],
  },
  {
    version: "1.23.2",
    date: "2026-10-13",
    title: "Quicker, roomier previous and next",
    changes: [
      "The previous and next post sit further from the phone, a little bigger and wider, and open straight away: they're loaded before you click.",
      "The arrow steps to the previous or next post, and the date, title and format open it too, each with its own hover.",
      "The post's own date, title and format are above the phone, which is a little smaller and lower to make room, so the trail at the top no longer repeats the date. The previous and next post's titles match its size.",
    ],
  },
  {
    version: "1.23.1",
    date: "2026-10-13",
    title: "Previous and next post beside the phone",
    changes: [
      "On a post's page, arrows either side of the phone open the project's previous and next post, in the planner's date order, each with its date, title and format beside it. On a narrower window it's just the arrows, with the details when you hover.",
    ],
  },
  {
    version: "1.23.0",
    date: "2026-10-12",
    title: "Workspace Settings and Preferences",
    changes: [
      "Settings is now Workspace Settings, with Workspace Name and Workspace URL in place of Account Name and Account URL.",
      "Notifications is now Preferences, in two sections: Notifications (how long read ones stay) and Review Links.",
      "Review Links sets how far back a review link lists Approved posts: 7, 14, 21 or 28 days, or Always. It's 14 days unless changed. A link always keeps the posts it was sent for.",
    ],
  },
  {
    version: "1.22.4",
    date: "2026-10-12",
    title: "A clearer review link list",
    changes: [
      "A review link's list has one level of heading, in capitals with a line between: Sent for review (or Waiting for your review, on a link to the whole project), Also waiting for your review, and Approved. A post the client has commented on says Commented beside it.",
      "Approved shows the last 30 days only, so the list stays short. A link always keeps the posts it was sent for.",
      "Each post's date is above its name, in small grey type. The post's name and format no longer sit above the phone, which is a little bigger for it and centred top to bottom.",
    ],
  },
  {
    version: "1.22.3",
    date: "2026-10-12",
    title: "The publish date beside the post's name",
    changes: [
      "On a post's page, the trail at the top gives its date after its name, e.g. Test (16 Oct 26): the Publish Date in a scheduled project, the Live Date in a continuous one. A post with no date yet shows its name alone.",
      "On a review link, Sent for review and Also waiting for your review are in capitals, like Draft with Frank's headings.",
    ],
  },
  {
    version: "1.22.2",
    date: "2026-10-12",
    title: "Review links open on what you sent",
    changes: [
      "A review link made for one post, or a few, opens on them, even after the client has commented. They're listed first under Sent for review, and the project's other posts in Client Review follow under Also waiting for your review. On a phone, the link's posts come first and the others say so.",
    ],
  },
  {
    version: "1.22.1",
    date: "2026-10-12",
    title: "Stories shown as stories",
    changes: [
      "A Story (Instagram, Facebook, Meta or WhatsApp Status) is shown in the phone as Instagram shows one: the whole artwork on black, filling the screen, with the account name over the top and no likes or caption. Nothing at the top or bottom is cut off, at any window size, on the post's page and on the review link.",
    ],
  },
  {
    version: "1.22.0",
    date: "2026-10-12",
    title: "Alt Text, About, and artwork that shows at once",
    changes: [
      "The table has an Alt Text column after Copy, with a Copy Alt Text button, and the post window has Copy Alt Text under the Alt Text.",
      "A post's artwork shows with the page instead of a moment after it.",
      "A client's Discovery has an About box, first.",
    ],
  },
  {
    version: "1.21.5",
    date: "2026-10-12",
    title: "Room beside who's here",
    changes: ["On a project's page, the pictures of who else is there sit a little further from the Active and Archived pills."],
  },
  {
    version: "1.21.4",
    date: "2026-10-12",
    title: "Room around the copy buttons",
    changes: ["Copy Caption and Copy WIIFM on the table have a little more space above and below them."],
  },
  {
    version: "1.21.3",
    date: "2026-10-12",
    title: "A wider bell",
    changes: ["The notifications panel is a quarter wider, so each one reads on fewer lines."],
  },
  {
    version: "1.21.2",
    date: "2026-10-12",
    title: "A plainer message in the bell",
    changes: ["If deleting notifications ever fails, the bell says so in plain words rather than the database's."],
  },
  {
    version: "1.21.1",
    date: "2026-10-12",
    title: "Tick boxes on Read only",
    changes: ["In the bell, read notifications can be ticked on the Read tab only, where the select-all box says All."],
  },
  {
    version: "1.21.0",
    date: "2026-10-12",
    title: "Sort and clear the bell",
    changes: [
      "The bell has All, Unread and Read, each with how many there are.",
      "A filter icon narrows the bell to certain people, clients or both.",
      "Read notifications can be ticked, one by one or all at once, and deleted.",
    ],
  },
  {
    version: "1.20.0",
    date: "2026-10-12",
    title: "A tidier bell",
    changes: [
      "The bell lists Unread and Read separately.",
      "Settings → General → Notifications sets how long a notification stays once read: 30, 60 or 90 days. Unread ones always stay.",
      "Draft with Frank shows the post's name in its header, and names your workspace and the client rather than “your workspace” and “the client”.",
    ],
  },
  {
    version: "1.19.3",
    date: "2026-10-11",
    title: "A narrower WIIFM column",
    changes: ["The table's WIIFM Direction column starts as wide as Copy, now that it's a few short points."],
  },
  {
    version: "1.19.2",
    date: "2026-10-11",
    title: "Copy from the table, and a sharper WIIFM",
    changes: [
      "The table's Copy column has a Copy Caption button at the end of the caption (after Read more, for a long one), and the WIIFM Direction column a Copy WIIFM button.",
      "The Copy column no longer shows Alt Text.",
      "The WIIFM Direction lists only what's working in the copy, in 3 to 5 short points, each naming the psychology principle or bias it uses.",
    ],
  },
  {
    version: "1.19.1",
    date: "2026-10-11",
    title: "A roomier Draft with Frank, a clearer Copy column",
    changes: [
      "Draft with Frank is wider, with a line between its two sides, and “Frank reads” is headed like “Earlier conversations”.",
      "The table's Copy column shows the caption as it is, without a “Caption:” label; any other field follows after a blank line, its name in bold.",
    ],
  },
  {
    version: "1.19.0",
    date: "2026-10-11",
    title: "Choose what Frank reads",
    changes: [
      "Each client's Preferences has a Draft with Frank section: whether Frank reads the client's Approved posts, and from how far back (3, 6 or 12 months, or all time), and the same for the client's comments (30, 90 or 180 days, or all time).",
      "Frank now reads only the client's Approved posts, never drafts the client hasn't signed off.",
      "Draft with Frank lists what Frank reads, with this client's choices, and earlier conversations scroll once there are many.",
    ],
  },
  {
    version: "1.18.5",
    date: "2026-10-11",
    title: "Copy Caption",
    changes: [
      "A Copy Caption button under the caption copies it with its line breaks and paragraphs, ready to paste into Instagram or another platform.",
      "Draft with Frank is in the post window's footer, so it's always in reach while you scroll.",
      "The Save and Copy buttons in the post window all sit the same distance below what's above them.",
    ],
  },
  {
    version: "1.18.4",
    date: "2026-10-11",
    title: "The rail names the client straight away",
    changes: ["Opening a client, project or post page, the left rail shows the client's name as soon as the page appears, with no gap while it loads."],
  },
  {
    version: "1.18.3",
    date: "2026-10-11",
    title: "Column headers that stay put",
    changes: [
      "On a planner or Other Content table, the column headers stay in view as you scroll through the posts, and everything above the table stays where it is.",
      "Each week's label stays at the left as the table scrolls sideways.",
      "The left rail names the client's page as its projects: No Fluff Projects, NuHabit Projects.",
    ],
  },
  {
    version: "1.18.2",
    date: "2026-10-11",
    title: "A clearer post page, and buttons that swipe",
    changes: [
      "On a post's page, the stage pills are a little larger and the dividers in the bar above the post a little taller.",
      "“No artwork yet” in the phone reads at the same size as the comments' “No comments”, with a larger picture above it; the review link's phone matches.",
      "Save Copy is greyed out until there's a change to save.",
      "Blue buttons turn a soft greyed blue on hover, and every button's hover colour now swipes in from the side your pointer comes in.",
      "The left rail names the client's planner: No Fluff Planner, Casa Carigar Planner.",
    ],
  },
  {
    version: "1.18.1",
    date: "2026-10-11",
    title: "Draft with Frank remembers what you used",
    changes: [
      "In Draft with Frank, a suggestion you've used still says Added when you open it again, as long as the editor holds its words; change any of them and it goes back to Use This.",
    ],
  },
  {
    version: "1.18.0",
    date: "2026-10-10",
    title: "A VO for video posts, and Frank knows the client better",
    changes: [
      "A video post (Reels, Stories, YouTube and other video formats) has a VO section after its Creative, for the voiceover script, with its own Save VO.",
      "The project table has a VO column, before Text on Image; only your team sees it.",
      "Draft with Frank writes a VO for a video post too, with its own Use This.",
      "Draft with Frank reads the client's other posts, Approved ones first, to keep to their voice, and follows what the client has asked for in comments over the last 90 days.",
      "Adding a row to the table shows a bar above it, like the one for selected posts: “1 added”, with Cancel and Save.",
      "The new row's date and time fit their columns again; click anywhere in them to pick.",
    ],
  },
  {
    version: "1.17.5",
    date: "2026-10-10",
    title: "Deleted messages go",
    changes: [
      "In a project's Discussion, a deleted message now goes completely, its reply box too. Only a deleted message that others have replied to leaves a line saying so, to keep the replies in place.",
    ],
  },
  {
    version: "1.17.4",
    date: "2026-10-10",
    title: "A chat icon for the Discussion",
    changes: ["A project's Discussion opens from a chat icon after the Active and Archived pills, in the same grey as the “…” beside it."],
  },
  {
    version: "1.17.3",
    date: "2026-10-10",
    title: "Use This, field by field",
    changes: [
      "In Draft with Frank, each part of a draft has its own Use This: Caption, Alt Text and Text on Image go into the editor separately. The button then says Added; press it again to take it back out, or use another draft's to swap it in.",
      "A project's Discussion is a link with a chat icon after the Active and Archived pills, rather than in the “…” menu.",
    ],
  },
  {
    version: "1.17.2",
    date: "2026-10-10",
    title: "A line in a project's title",
    changes: [
      "A project's title has a thin line between the client's name and the project's, in place of the dash.",
    ],
  },
  {
    version: "1.17.1",
    date: "2026-10-10",
    title: "Stage pills everywhere, and a tidier table",
    changes: [
      "A post's stage switch shows Concept too, lit while the post has no artwork or copy yet, and its pills are a little larger.",
      "The post preview on the table, the Feed Preview and a review link's Feed show the same numbered stage pills as the table; the preview no longer repeats the post's name above it.",
      "The Team column is wider, without a picture before each name, and the role after a name is a little smaller.",
      "Week, Publish Date, Time, Status, Format and Slides are as wide as their words need, and no wider.",
    ],
  },
  {
    version: "1.17.0",
    date: "2026-10-10",
    title: "A post's Team, and new colours",
    changes: [
      "A post can have several people on its Team, not just one Lead: pick them in the post's window or the table's quick-add row, and the Team column lists them all with their roles.",
      "When a client's comments and approvals go to the post's Team, everyone on it hears.",
      "Five new colour presets in Brand Colours: Plum, Dusk, Paper, Harbour and Lagoon. Warm studio, Forest, Ink and Slate have gone; a workspace using one keeps its colours.",
      "Paper has a light rail, with Frank's logo and the header in dark.",
      "A project's Settings is wider, with a line between its two halves, and People lists Owners and Admins too.",
      "The Activity Log and Discussion have the Updates page's look: each day of the log is its own card.",
      "On a post's page, the stage switch uses the table's Status pills: grey until picked, then in the stage's colour.",
    ],
  },
  {
    version: "1.16.0",
    date: "2026-10-10",
    title: "A project's Activity Log and Discussion",
    changes: [
      "A project's page has a “…” menu with its Activity Log, its Discussion and its Settings.",
      "The Activity Log shows what happened in the project, by whom and when: posts added, edited, moved, approved or deleted, versions, comments, review links, and changes to the project and its people.",
      "Discussion gives the team a place to talk about a project, with threads and replies; mention someone with @ and they get a notice in their bell.",
      "The Strategy Overview boxes on a client's page are now all one height, with each overview in short paragraphs; hover over a box to read it in full. The month's box is named for it, Oct 2026 Strategy.",
      "Client and project rows no longer have an expand arrow: Client Settings is in the left rail inside a client, and a project's settings are in its “…” menu.",
      "The Client Review stage is now written the same way everywhere.",
      "Projects no longer have pictures; each is shown by its name.",
      "The stages are now in Frank's own colours: Concept red, Internal and Client Review orange, Approved green. On a project's table the Status pill is solid, with white words, and a little smaller.",
      "The Lead column is now called Team and is a little wider; a project's Settings can give each person a role, shown in brackets after their name.",
    ],
  },
  {
    version: "1.15.0",
    date: "2026-10-10",
    title: "Strategy at a glance",
    changes: [
      "Each Strategy box on a client's page is now a short overview Frank writes from everything in it, so you get the whole picture in a few seconds.",
      "Frank rewrites a box when what's in it changes, the next time someone on the team opens the client.",
      "The stage counts at the top of a client's page have made way for taller Strategy boxes; each project's row still counts its posts by stage.",
    ],
  },
  {
    version: "1.14.1",
    date: "2026-10-10",
    title: "Smoother left rail",
    changes: [
      "The left rail's links now slide and fade in and out the same way as the rest of Frank, and a new client's or project's name slides into place.",
    ],
  },
  {
    version: "1.14.0",
    date: "2026-10-10",
    title: "Working on a post together",
    changes: [
      "A project's table and its posts show who else on the team has them open, and who is editing.",
      "If someone saves a post while you're editing it, Frank stops your save and shows what they changed, so you can keep theirs or use yours.",
      "Changes to posts now appear on everyone's open pages without a refresh.",
    ],
  },
  {
    version: "1.13.0",
    date: "2026-10-09",
    title: "Updates",
    changes: [
      "Settings now has an Updates page under General, listing every version of Frank and what changed in it.",
      "A new version puts a notice in the team's bell, which opens its changes.",
      "When a new version goes live while Frank is open, a bar offers to reload so nobody keeps working on the old one.",
    ],
  },
  {
    version: "1.12.0",
    date: "2026-10-09",
    title: "Client notifications and workspaces",
    changes: [
      "When a client comments or approves, the team now hears about it in the bell and by email, and each client's Preferences choose who hears.",
      "Accounts are now called workspaces, one sign-in covers every workspace you belong to, and the profile menu switches between them.",
      "Each client has a monthly strategy in Client Settings that Draft with Frank follows, and old months can be archived to keep the list tidy.",
      "A client's page now opens with its brand and this month's strategy above the projects, which can now be sorted.",
      "Only the people on a client's own list can comment on or approve its review links, and the links open the client, project and post in Frank.",
      "You can edit your own comments, and the video player has an easier bar and a quick way back.",
      "The left rail names the client and its Content Planner on every page inside it, and stays put while the next page loads.",
      "Logos and photos no longer blink when a page reloads, and the Team list shows whether a pending invite still works.",
    ],
  },
  {
    version: "1.11.0",
    date: "2026-10-08",
    title: "Analytics and a review link feed",
    changes: [
      "Owners and Admins have a new Analytics page showing time to approval, posts made ahead against each client's promise, delivery against the contract and what the feedback says.",
      "Review links now have a Feed that shows the posts among the project's other work, and every post in Client Review is included.",
      "On a phone, review links read like Instagram, with swiping between posts and the first frame of each video showing.",
      "Each client now has Preferences for how long approved artwork is kept, whether it can approve, and what new review links start with.",
      "Owners can delete archived clients and projects for good, with every file removed, and Help explains what each role can do.",
      "Uploads now go up in confirmed pieces, carry on after a dropped connection, and can be up to 300MB.",
      "Review links load much faster.",
    ],
  },
  {
    version: "1.10.0",
    date: "2026-10-07",
    title: "Live comments and Frank's new look",
    changes: [
      "New comments and Draft with Frank messages now appear on every open device without a refresh, and your own comment shows the moment you post it.",
      "Comments now say whether they came from the team or the client.",
      "Review links open as a real page on any screen, with the desktop layout on a computer and the phone layout on a phone.",
      "The header carries Frank's logo, your workspace's logo and your profile menu, and the client's logo appears beside the handle in phone views.",
      "A large video that fails partway through saving now retries on its own, and any error shows beside its own Save button.",
      "A person is now either on the team or at a client within a workspace, never both.",
      "Frank now has a public privacy policy, linked from the sign-up page.",
    ],
  },
  {
    version: "1.9.0",
    date: "2026-10-06",
    title: "Client Settings, search and Help",
    changes: [
      "Each client now has its own Client Settings area for its details, Knowledge and People.",
      "The header search finds clients, projects and pages, and matches projects by type.",
      "A Help panel opens from the header with articles on how Frank works.",
      "Long table cells show two lines with a Read more, and hovering a post or reference shows a preview.",
      "Artwork of approved posts is removed 7 days after they go live, with a warning first, and the bell is back to tell you.",
      "A team User can be given a client straight from that client's People, and files can now be up to 200MB.",
    ],
  },
  {
    version: "1.8.1",
    date: "2026-10-05",
    title: "The feed inside a phone",
    changes: [
      "The Feed Preview now sits inside a phone, with Instagram's portrait tiles, the client's profile and their Reels.",
      "Posts still to be scheduled are outlined in red and labelled, so they stand out from live posts.",
      "Live posts open inside the feed, with videos playing and carousels moving between slides.",
      "Text on Image now sits under each image on the post, saved with the post rather than as a copy version.",
      "A post can hold several references, linked wherever they show.",
      "Owners and Admins can give a project an emoticon as its picture.",
    ],
  },
  {
    version: "1.8.0",
    date: "2026-10-04",
    title: "Client invites and the Instagram feed",
    changes: [
      "People at a client can be invited while the client is created, and they become the names offered on its review links.",
      "Users and Clients can be put on chosen projects, managed from new profiles for each project and client.",
      "Each level of the team can manage the people below it, and invites can be resent or removed.",
      "Owners and Admins can connect a client's Instagram so the real feed shows beside the planned posts.",
      "Drafting with Claude is now a conversation that uses the workspace's and the client's knowledge, and stays with the post.",
      "Approving on a review link shows at once and only ever counts once.",
      "When Frank's support team acts on your workspace, they give a reason that Owners can read in Settings.",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-10-03",
    title: "Plans, payments and self sign-up",
    changes: [
      "Settings is now a left menu of sections, each page with its own address and its own save.",
      "Colour presets and interface colours are now one Brand Colours page.",
      "Workspaces can see their plan and usage, and upgrade by card through Paddle.",
      "New teams can sign up on their own and start with a 30-day free trial.",
      "Each plan's limits on people, clients, storage and branding are now enforced.",
      "Uploaded files are private again and only open through Frank.",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-10-02",
    title: "Your own address and lighter videos",
    changes: [
      "Each workspace now has its own web address, and someone in two workspaces only sees the work of the one they are on.",
      "Videos are compressed in the browser before upload, so a 28MB Reel becomes under 2MB.",
      "An uploader shows each step of saving artwork, with its progress and size.",
      "Every sign-in page now has a way to reset a forgotten password.",
      "Member and client limits are now enforced, and a paused workspace is locked on every address.",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-10-01",
    title: "Roles, profiles and carousels",
    changes: [
      "The team now has Owner and Primary Owner roles, Users can be given access to chosen clients, and team members can be invited by email.",
      "Everyone has a profile with a name, designation, bio and a photo cropped to the head automatically.",
      "The rail avatar opens an account menu with sign-out, and the rail follows where you are inside a client.",
      "Projects can be moved between clients, and clients can have an image and a description.",
      "Branding matches the design and its colours now apply across Frank.",
      "A post can have several formats, can be added straight into the table, and keeps copy versions in tabs.",
      "Carousels are supported, with per-slide text and video slides, and Reels can take comments at a moment in the video.",
    ],
  },
  {
    version: "1.4.1",
    date: "2026-09-30",
    title: "Folders and permanent delete",
    changes: [
      "Posts can be deleted permanently as well as archived, and selected with checkboxes.",
      "Each client can have project folders.",
      "Saving a new post twice no longer creates a duplicate, and New Brief is now called New Post.",
      "Share for Review is only offered once a post is in Client Review.",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-09-29",
    title: "A redesigned review screen",
    changes: [
      "The post review screen has a new typeface, a collapsible section menu and a real Feed Preview.",
      "Clients and projects can be renamed and archived from a menu on each row.",
      "A client can have a team of contacts, who pick their name when commenting or approving on a review link.",
      "Every comment is sorted into a type as it arrives, and a new brief warns when the same issue keeps coming up.",
      "The continuous-delivery calendar now matches the scheduled one.",
      "Hover previews, popovers and menus always stay fully on screen.",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-09-25",
    title: "One window for every post",
    changes: [
      "Brief, Content and Checks now live in one Edit window, each with its own save.",
      "Copy can be drafted with AI, and checked against the WIIFM and the brand.",
      "The stages are now Concept, Internal Review, Client Review and Approved, and a post leaves Concept as soon as something is saved.",
      "The team can approve a post directly, or take an approval back.",
      "Share now picks the current post or several posts from a grid.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-09-23",
    title: "Clients, projects and Knowledge",
    changes: [
      "New clients and projects can be created, and each client has its own page.",
      "Scheduled projects have a calendar table with saved column views.",
      "Knowledge holds file uploads, Reference Material and categorised Format Directions.",
      "Error messages now say what actually went wrong instead of failing quietly.",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-09-21",
    title: "New posts and stage changes",
    changes: [
      "New Brief creates a post from a brief, with formats chosen from a full catalogue.",
      "A post can be moved on to its next stage.",
      "The Share window says up front which posts can be shared, rather than failing quietly.",
      "Settings and Visibility now follow each person's real role.",
      "Whoever wrote a comment can now resolve or reopen it.",
      "Calendar, Analytics and Visibility open a page instead of a dead end.",
    ],
  },
  {
    version: "1.0.2",
    date: "2026-09-20",
    title: "Real numbers on the dashboard",
    changes: [
      "The dashboard's stat cards and the client page's project rows now show real counts.",
      "The review link has a Phone and Desktop switch to preview either layout.",
      "Calendar, Analytics and Visibility only show in the rail inside a client.",
    ],
  },
  {
    version: "1.0.1",
    date: "2026-09-19",
    title: "Clearer internal comments",
    changes: [
      "Internal comments are now clearly marked, and the internal toggle shows a lock.",
      "Dropdowns across Frank have a consistent look and focus state.",
      "The login page's fields are the right size again.",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-09-18",
    title: "Frank's first release",
    changes: [
      "A dashboard of clients, each with its projects and their posts.",
      "A review screen for each post, with artwork, copy and comments, including internal ones the client never sees.",
      "Review links let a client comment on and approve posts without signing in.",
      "Settings for branding, the team and Knowledge.",
    ],
  },
];

export const CURRENT_RELEASE = RELEASES[0];
