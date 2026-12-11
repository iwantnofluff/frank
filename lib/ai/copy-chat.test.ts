// Run with: node --experimental-strip-types --test lib/ai/copy-chat.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { applySlideDraft, checkPointersMessage, pointersOpening, buildCopyChatPrompt, chatFields, cleanReplyBody, openingMessage, parseCopyChatReply, slideTextAsFields, slideTextFields, VO_FIELD, type CopyChatContext, THUMB_TEXT_FIELD, buildCopyChatPromptParts } from "./copy-chat.ts";

const fields = [
  { key: "caption", label: "Caption" },
  { key: "alt", label: "Alt text" },
];

const context: CopyChatContext = {
  postName: "Gummy launch",
  concept: "Gummies that taste like dessert",
  approachNotes: ["Health without the chore"],
  formatLabel: "Instagram Post",
  formatDirection: "Up to 150 characters.",
  agencyNotes: [{ title: "Voice", body: "Plain, warm, no exclamation marks" }],
  clientNotes: [{ title: "Audience", body: "Women 25 to 40" }],
  fileTitles: ["Brand book"],
  fields,
};

test("the prompt carries all four sources, the editor's copy and the conversation", () => {
  const prompt = buildCopyChatPrompt(context, [{ role: "user", body: "Make it shorter" }], { caption: "Tasty and good" });
  for (const part of [
    "Gummies that taste like dessert",
    "Up to 150 characters.",
    "Voice: Plain, warm",
    "Audience: Women 25 to 40",
    "Brand book",
    "Caption: Tasty and good",
    'Colleague: Make it shorter',
    '"caption" (Caption), "alt" (Alt text)',
  ]) {
    assert.ok(prompt.includes(part), `missing: ${part}`);
  }
  assert.ok(prompt.trimEnd().endsWith("You:"));
});

test("reviewing quotes the person's own draft; drafting asks plainly", () => {
  assert.equal(openingMessage("draft", {}, fields), "Draft some copy for this post from the concept.");
  const review = openingMessage("review", { caption: "Tasty and good", alt: "" }, fields);
  assert.ok(review.includes("Caption:\nTasty and good"));
  assert.ok(!review.includes("Alt text"));
});

test("drafts come out of the JSON block, limited to the post's own fields", () => {
  const reply =
    'Two angles to try.\n\n```json\n{"drafts":[{"label":"Playful","fields":{"caption":"Dessert, but make it daily","headline":"nope"}},{"fields":{"caption":"  "}}]}\n```';
  const { body, drafts } = parseCopyChatReply(reply, fields);
  assert.equal(body, "Two angles to try.");
  assert.deepEqual(drafts, [{ label: "Playful", fields: { caption: "Dessert, but make it daily" } }]);
});

test("a reply with no drafts reads whole; broken JSON is never shown", () => {
  assert.deepEqual(parseCopyChatReply("The hook is strong.", fields), { body: "The hook is strong.", drafts: [] });
  const broken = "Try this.\n```json\n{not json}\n```";
  assert.deepEqual(parseCopyChatReply(broken, fields), { body: "Try this.", drafts: [] });
});

test("a reply cut off mid-draft keeps the finished drafts, and no JSON or markdown shows", () => {
  const cut =
    'Here is **where I landed**.\n\n```json\n{"drafts":[{"label":"Mugshot","fields":{"caption":"We lined everyone up {and} read the \\"charges\\"."}},{"label":"Warmer","fields":{"caption":"IG: None of us would';
  const reply = parseCopyChatReply(cut, fields);
  assert.equal(reply.body, "Here is where I landed.");
  assert.deepEqual(reply.drafts, [{ label: "Mugshot", fields: { caption: 'We lined everyone up {and} read the "charges".' } }]);
  assert.equal(cleanReplyBody(cut), "Here is where I landed.");
});

test("a post with several formats is told to write one version of each field", () => {
  const prompt = buildCopyChatPrompt({ ...context, formatLabel: "Instagram Carousel + LinkedIn Carousel (Document)" }, [], {});
  assert.match(prompt, /write one version of each field that works for all of them/);
  assert.match(prompt, /no markdown/);
});

test("Text on Image is one field per slide for a carousel, one otherwise", () => {
  assert.deepEqual(slideTextFields(null), [{ key: "slide_1", label: "Text on Image" }]);
  assert.deepEqual(
    slideTextFields(3).map((f) => f.label),
    ["Text on Image, Slide 1", "Text on Image, Slide 2", "Text on Image, Slide 3"],
  );
  assert.deepEqual(slideTextAsFields(["One", "", "Three"]), { slide_1: "One", slide_2: "", slide_3: "Three" });
});

test("a draft's slides land in place, and slides it leaves out are kept", () => {
  assert.deepEqual(applySlideDraft(["a", "b", "c"], { caption: "x", slide_1: "One", slide_3: "Three" }), ["One", "b", "Three"]);
  assert.deepEqual(applySlideDraft([], { slide_2: "Two" }), ["", "Two"]);
});

test("slide drafts come back through the reply, and the prompt explains them", () => {
  const fields = [{ key: "caption", label: "Caption" }, ...slideTextFields(2)];
  const reply = parseCopyChatReply(
    'Here.\n```json\n{"drafts":[{"label":"A","fields":{"caption":"Hi","slide_1":"Hook","slide_2":"Payoff","slide_9":"no"}}]}\n```',
    fields,
  );
  assert.deepEqual(reply.drafts[0].fields, { caption: "Hi", slide_1: "Hook", slide_2: "Payoff" });
  const prompt = buildCopyChatPrompt({ ...context, fields }, [{ role: "user", body: "Draft" }], {});
  assert.match(prompt, /Text on Image is the words set on the artwork itself/);
  assert.match(prompt, /"slide_2" \(Text on Image, Slide 2\)/);
});

test("a video post's VO is its own field, explained in the prompt and kept from the reply", () => {
  const fields = [{ key: "caption", label: "Caption" }, VO_FIELD];
  const reply = parseCopyChatReply('Here.\n```json\n{"drafts":[{"label":"A","fields":{"caption":"Hi","voiceover":"Say this."}}]}\n```', fields);
  assert.deepEqual(reply.drafts[0].fields, { caption: "Hi", voiceover: "Say this." });
  const prompt = buildCopyChatPrompt({ ...context, fields }, [{ role: "user", body: "Draft" }], {});
  assert.match(prompt, /VO is the voiceover script, spoken over the video/);
  assert.match(prompt, /"voiceover" \(VO\)/);
  // Without it, nothing about VO.
  assert.doesNotMatch(buildCopyChatPrompt(context, [{ role: "user", body: "Draft" }], {}), /voiceover/);
});

test("chatFields: reviewing a draft covers only the fields written; drafting covers them all", () => {
  const all = [...fields, VO_FIELD, ...slideTextFields(2)];
  const written = { caption: "Hello there", alt: "  ", slide_2: "Second slide" };
  assert.deepEqual(chatFields("review", all, written).map((f) => f.key), ["caption", "slide_2"]);
  assert.deepEqual(chatFields("draft", all, written).map((f) => f.key), all.map((f) => f.key));
  assert.deepEqual(chatFields("review", all, {}), []);
  // A reply can't then propose copy for an empty field.
  const reply = parseCopyChatReply(
    'Tightened it.\n```json\n{"drafts":[{"label":"Shorter","fields":{"caption":"Hi","alt":"A bottle","voiceover":"Hello","slide_2":"Two"}}]}\n```',
    chatFields("review", all, written),
  );
  assert.deepEqual(reply.drafts[0].fields, { caption: "Hi", slide_2: "Two" });
});

test("the Notes for Designer go in as the visual plan the copy fits, and only when there are some", () => {
  const prompt = buildCopyChatPrompt({ ...context, designerNotes: { overall: "Big jar, pink ground", slides: ["", "Close-up"] } }, [], {});
  assert.match(prompt, /The Notes for Designer: the visual plan this copy goes with/);
  assert.match(prompt, /Big jar, pink ground/);
  assert.match(prompt, /By slide:\n- Slide 2: Close-up/);
  assert.doesNotMatch(buildCopyChatPrompt({ ...context, designerNotes: { overall: " ", slides: [""] } }, [], {}), /Notes for Designer/);
  assert.doesNotMatch(buildCopyChatPrompt(context, [], {}), /Notes for Designer/);
});

test("Production's Draft with Frank writes the words for making the creative, not the caption", () => {
  const fields = [THUMB_TEXT_FIELD, VO_FIELD, ...slideTextFields(2)];
  const [stable] = buildCopyChatPromptParts({ ...context, fields, scope: "production" }, [], {});
  assert.match(stable, /words that go into making one post's creative/);
  assert.match(stable, /The caption is written separately/);
  assert.match(stable, /Thumbnail Text on Image is the few words on the video's cover/);
  assert.match(stable, /VO is the voiceover script/);
  assert.equal(
    openingMessage("draft", {}, fields, "production"),
    "Draft the Thumbnail Text on Image, VO and Text on Image for this post from the concept.",
  );
  // Content's stays as it was.
  assert.match(buildCopyChatPromptParts(context, [], {})[0], /working with a colleague on the copy for one post/);
});

test("the workspace's proofreading rules go in as house rules, in the part kept between messages", () => {
  const [stable] = buildCopyChatPromptParts({ ...context, writingRules: ["No colons, except in times (10:30), ratios and links."] }, [], {});
  assert.match(stable, /house rules[^\n]*\n- No colons/);
  assert.doesNotMatch(buildCopyChatPrompt(context, [], {}), /house rules/);
});

test("Clean My Draft: only the written fields, the draft quoted, and one tidied version asked for", () => {
  const written = { caption: "Tasty and good", alt: "" };
  assert.deepEqual(chatFields("clean", fields, written).map((f) => f.key), ["caption"]);
  assert.deepEqual(chatFields("clean", fields, {}), []);
  const opening = openingMessage("clean", written, fields);
  assert.match(opening, /^Clean up my draft: keep what I've written, just tidy and refine it\./);
  assert.match(opening, /Caption:\nTasty and good/);
  assert.doesNotMatch(opening, /Alt text/);
  const clean = buildCopyChatPrompt({ ...context, mode: "clean", fields: [fields[0]] }, [{ role: "user", body: opening }], written);
  assert.match(clean, /clean up their draft, not rewrite it/);
  // An editor's notes: a verdict, the spots quoted with why and a fix,
  // then the draft with them in (direct instruction).
  assert.match(clean, /Start with a verdict/);
  assert.match(clean, /numbered list of those spots/);
  assert.match(clean, /why they trip the reader/);
  assert.match(clean, /say so and to keep it/);
  assert.match(clean, /add no new ideas/);
  assert.match(clean, /the cleaned version goes in the drafts/);
  assert.doesNotMatch(clean, /Keep it to a few sentences/);
  assert.match(clean, /Offer exactly one draft: the cleaned version/);
  assert.doesNotMatch(clean, /Offer up to three drafts|Offer one or two drafts/);
  // Drafting and reviewing are told nothing about it.
  const draft = buildCopyChatPrompt(context, [], {});
  assert.doesNotMatch(draft, /clean up their draft|exactly one|Start with a verdict/);
  assert.match(draft, /Keep it to a few sentences/);
  assert.match(draft, /Offer up to three drafts, each different\./);
});

test("a check's pointers open Draft with Frank, and the draft follows the person's own words", () => {
  const msg = checkPointersMessage("Check Brand", [{ title: "Vague close", body: "Name a brand. " }]);
  assert.equal(msg, "Write a better version of my copy using these pointers from Check Brand, keeping what already works:\n- Vague close: Name a brand.");
  const two = [
    { key: "caption", label: "Caption" },
    { key: "headline", label: "Headline" },
  ];
  assert.equal(pointersOpening(" Fix this. ", { caption: " Hi ", headline: "" }, two), "Fix this.\n\nMy draft:\n\nCaption:\nHi");
  assert.equal(pointersOpening("Fix this.", {}, two), "Fix this.");
});

test("a Meta ad's variants: Frank is told they're alternatives, each its own angle, every one in every draft", () => {
  const meta = {
    ...context,
    formatLabel: "Meta Feed Ad",
    fields: [
      { key: "primary", label: "Caption A" },
      { key: "primary_b", label: "Caption B" },
      { key: "headline", label: "Headline A" },
      { key: "headline_b", label: "Headline B" },
    ],
  };
  const prompt = buildCopyChatPrompt(meta, [], {});
  assert.match(prompt, /alternative versions of the ad's primary text/);
  assert.match(prompt, /clearly different angle or hook/);
  assert.match(prompt, /Write every one of them in every draft/);
  assert.match(prompt, /"primary_b" \(Caption B\)/);
  // Not for any other post.
  assert.doesNotMatch(buildCopyChatPrompt(context, [], {}), /alternative versions/);
});
