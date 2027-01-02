"use client";

import { useDisplayScale } from "@/components/app-shell/DisplaySize";
import { scaled } from "@/lib/display-size";
import { SortMenu } from "@/components/project/SortMenu";
import { DEFAULT_SORT, pressed, sameSort, sortOf, sortPosts, type SortKey, type TableSort } from "@/lib/table-sort";
import { useProjectTypes } from "@/hooks/use-project-types";
import { usePeopleNames } from "@/hooks/use-people-names";
import { usePostLiveDates } from "@/hooks/use-post-live-date";
import { columnHint, columnMaker, hiddenWithOptIn } from "@/lib/project-type-columns";
import { useSetColumnSection } from "@/hooks/use-custom-columns";
import { fieldSectionOf } from "@/lib/field-sections";

import { GripIcon } from "@/components/project/ColumnEditor";
import { useRenameColumn } from "@/hooks/use-rename-column";
import { columnTypeLabel } from "@/lib/column-types";
import { AddColumnForm } from "@/components/project/AddColumnForm";
import { useCreateCustomColumn } from "@/hooks/use-create-custom-column";
import { useCollections, useSetCollection } from "@/hooks/use-collections";
import { collectionsToShow } from "@/lib/collections";
import { CollectionFilter } from "@/components/project/CollectionFilter";
import { CollectionPicker, CollectionPill } from "@/components/project/CollectionPicker";
import { useDuplicateCreatives, useSetCreativeLanguage } from "@/hooks/use-duplicate-creatives";
import { useNarrowScreen } from "@/hooks/use-phone-screen";
import { ALL_LANGUAGE_KEYS, type LanguageKey } from "@/lib/languages";
import { LanguageOptions } from "@/components/project/LanguageOptions";
import { LanguageFilterMenu } from "@/components/project/LanguageFilterMenu";
import { useDeleteCustomColumn } from "@/hooks/use-delete-custom-column";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ALL_STATUSES, PLATFORM_OPTIONS, samePicked, savedPlatforms, savedShapes, SHAPE_OPTIONS, greyedPlatforms, greyedShapes, matchesFilter, HAS_FILTERS, TYPE_FILTERS, type HasFilter, type PlatformKey, type PostFilter, type PostsShown, type StatusKey, type TypeFilter, type ShapeKey } from "@/lib/post-filters";
import { FiltersMenu } from "@/components/project/FiltersMenu";
import { FormatChips, useFormatColumnWidth } from "@/components/project/FormatChips";
import { StatusFilterMenu } from "@/components/project/StatusFilterMenu";
import { TickFilterMenu } from "@/components/project/TickFilterMenu";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useFocusRow } from "@/components/project/use-focus-row";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { useRouter } from "next/navigation";
import { useProjectRoles } from "@/hooks/use-project-roles";
import type { CreativeListRow } from "@/hooks/use-creatives";
import type { CustomColumnRow } from "@/hooks/use-custom-columns";
import { useArchiveCreatives } from "@/hooks/use-archive-creatives";
import { useDeleteCreativesPermanently } from "@/hooks/use-delete-creatives-permanently";
import { CxValueCell } from "@/components/project/CxValueCell";
import { useICanApprove } from "@/hooks/use-approval-rights";
import { useViewTabDrag } from "@/components/project/use-view-tab-drag";
import { useLabelColumnWidths } from "@/components/project/use-label-column-widths";
import { ApproveConceptButton } from "@/components/project/ApproveConceptButton";
import { canApproveConcept } from "@/hooks/use-approve-concept";
import { useProjectDesignerNotes } from "@/hooks/use-designer-notes";
import { NotesCell } from "@/components/project/NotesCell";
import { ReferenceLinks } from "@/components/project/ReferenceLinks";
import { SortArrow } from "@/components/ui/SortArrow";
import { ClampText } from "@/components/project/ClampText";
import { ProjectCalendarGrid } from "@/components/project/ProjectCalendarGrid";
import { ColumnsPopover, type ToggleableColumn } from "@/components/project/ColumnsPopover";
import { CreativePreviewPopover } from "@/components/project/CreativePreviewPopover";
import { CopyVersionHistoryPopover } from "@/components/project/CopyVersionHistoryPopover";
import { SaveViewModal } from "@/components/project/SaveViewModal";
import { PermanentDeleteConfirm } from "@/components/project/PermanentDeleteConfirm";
import { bandOf, exceptionLabel, IDEA, isIdea, STAGE, STAGE_COUNT, stageColor, stageLabel } from "@/lib/stage-labels";
import { errorMessage } from "@/lib/errors";
import { artworkNoun, copyNoun, copySummary, expectedContent, postFormats, hasVideoFormat, hasCopyVariants, CAPTION_VARIANTS, HEADLINE_VARIANTS, VARIANT_LETTERS, variantCountsOf } from "@/lib/formats";
import { EditContent, MissingContent } from "@/components/project/MissingContent";
import { isOverdue } from "@/lib/post-live";
import { EditPostWindow } from "@/components/project/EditPostWindow";
import { usePrefetchPost } from "@/hooks/use-prefetch-post";
import { DatePopover } from "@/components/project/DatePopover";
import type { FocusTarget } from "@/components/creative-review/CreativeModal";

import { CopySummaryText } from "@/components/project/CopySummaryText";
import { CopyCaptionChip } from "@/components/project/CopyCaptionChip";
import { getMonthWeeks, isoWeekNumber, dateKey, timeOf } from "@/lib/calendar-weeks";
import { atVersion, useArtworkByCreative } from "@/hooks/use-artwork-by-creative";
import { useThumbnailsByCreative } from "@/hooks/use-thumbnails";
import { ArtworkCell, EmptyArtworkCell } from "@/components/project/ArtworkCell";
import { SlideTextCell } from "@/components/project/SlideTextCell";
import { ConceptText } from "@/components/creative-review/ConceptText";
import { EarlierVersions } from "@/components/project/EarlierVersions";
import { FeedbackCell } from "@/components/project/FeedbackCell";
import { useProjectProductionVersions } from "@/hooks/use-production-versions";
import { isCancelled } from "@/lib/client-report";
import { useHiddenStatusIds, useProjectStatuses } from "@/hooks/use-stage-statuses";
import { useAssetLinksByCreative } from "@/hooks/use-asset-links";
import { FinalLinkCell, FinalThumbnail, OpenAsset } from "@/components/project/OpenAsset";
import { ProjectBoard } from "@/components/project/ProjectBoard";
import { ProjectTimeline, type TimelineHover } from "@/components/project/ProjectTimeline";
import { StagePillMenu } from "@/components/project/StagePillMenu";
import { useQueryClient } from "@tanstack/react-query";
import { prefetchArtwork } from "@/hooks/use-asset-signed-url";
import { useCopyVersionsByCreative, type CopyVersionSummary } from "@/hooks/use-copy-versions-by-creative";
import { useLatestFeedbackByCreative } from "@/hooks/use-latest-feedback-by-creative";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isOwnerOrAbove } from "@/lib/roles";
import { useProject } from "@/hooks/use-project";
import { DraftEditBar, DraftField, useDraftPost, type DraftFieldKey } from "@/components/project/draft-post";

// A new row's cells, by column (the Social Media table's keys).
const DRAFT_FIELDS: Record<string, DraftFieldKey> = {
  time: "time",
  type: "format",
  lead: "lead",
  creative: "name",
  concept: "concept",
  status: "status",
  slides: "slides",
  voiceover: "voiceover",
  imageOnText: "imageOnText",
  postCopy: "caption",
  altText: "alt",
  notes: "notes",
};
const WIDE_DRAFT = new Set<DraftFieldKey>(["concept", "voiceover", "imageOnText", "caption", "alt", "notes"]);
import {
  useCalendarViews,
  useCreateCalendarView,
  useUpdateCalendarView,
  useRenameCalendarView,
  useDeleteCalendarView,
  useMyViews,
  useAddViewToProjects,
  useSetViewPrivate,
  useRemoveViewFromProject,
  type CalendarViewRow,
  useReorderViews,
} from "@/hooks/use-calendar-views";
import { usePinnedView, useSetPinnedView } from "@/hooks/use-pinned-view";
import { useProjectViewStore, type ProjectMode } from "@/store/project-view-store";

// What a Pending button says it adds (direct instruction): "Add Creative".
const ADD_LABELS: Partial<Record<FocusTarget, string>> = {
  name: "Post Name",
  liveDate: "Live Date",
  team: "Team",
  concept: "Concept",
  slides: "Slides",
  voiceover: "VO",
  artwork: "Creative",
  thumbnail: "Thumbnail",
  finalAsset: "Final Asset",
  finalThumbnail: "Final Thumbnail",
  imageOnText: "Text on Image",
  thumbnailText: "Thumbnail Text",
  copy: "Caption",
  alt: "Alt Text",
  format: "Format",
  notes: "Notes",
  principles: "Principles",
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_ABBR = MONTH_NAMES.map((m) => m.slice(0, 3));
const DAY_ABBR = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// The table (a month of posts as rows) or the calendar (direct instruction,
// 3 Dec 2026: Week went; Table is the old Month).
// Board: the team's (decided directly, 12 Dec 2026).
type ViewMode = ProjectMode;

// Week/Date/Day are frozen — always shown, always sticky (left offsets
// below match their fixed widths) — not offered in the Columns picker.
// Columns whose words never run long are as wide as their longest words
// and no wider, the way Day fits "Of week" (direct instruction): its
// widest text plus 21px of padding and rule. Week, Planned Date, Time,
// Status, Format and Slides. Planned Date has room for its sort arrow
// too, shown by default (direct instruction, 15 Dec 2026).
const WEEK_W = 56;
const DATE_W = 115;
const FROZEN_COLUMNS = [
  { key: "week", label: "Week", sub: "No.", width: WEEK_W, stickyClass: "sk1", left: 0 },
  { key: "date", label: "Planned Date", sub: "Of post", width: DATE_W, stickyClass: "sk2", left: WEEK_W },
  { key: "day", label: "Day", sub: "Of week", width: 64, stickyClass: "sk3", left: WEEK_W + DATE_W },
] as const;
// On a narrower window (direct instruction, 2 Dec 2026), the three as one
// compact frozen column, the day and week under the date, giving the rest
// of the table their room. Counted as the three still (Columns 17/20).
const COMPACT_DATE_W = 118;
const COMPACT_FROZEN = [
  { key: "date", label: "Planned Date", sub: "Day · Week", width: COMPACT_DATE_W, stickyClass: "sk2 skfirst", left: 0 },
] as const;

// Staff-only checkbox column, sticky ahead of Week/Date/Day when shown —
// not one of FROZEN_COLUMNS: it's a selection affordance, not a data
// column, so it's excluded from the Columns picker's counts and rendered
// by hand rather than through the `columns` array below.
const CHECKBOX_COL_WIDTH = 36;

// Sub-labels from the real content-planner template used on live client
// work (Hapi Dental's Sep '26 planner). The names match the New Post
// window's own (direct instruction), so a field reads the same in both:
// Post Name, Format, Slides, Concept and Reference, Text on Image, Copy,
// WIIFM Direction; the table's is just Concept, its references under
// Notes for Designer (direct instruction). Sub-labels in sentence case (direct instruction). Keys
// stay as they were, so saved views keep their columns.
//
// The default order (decided directly, 4 Nov 2026): after Week, Publish
// Date and Day, Time, Post Name, Format, Slides, Status, Caption/Copy, Text
// on Image, Creative, Concept, VO, Notes for Designer, WIIFM
// Direction and the two Feedbacks; Slides, Alt Text and Team hidden by
// default (DEFAULT_HIDDEN_COLUMNS, Slides from 5 Nov 2026).
export const TOGGLABLE_COLUMNS = [
  // When it went live (phase208, decided directly 11 Dec 2026): entered by
  // the team for what Frank can't find itself, Meta and YouTube ads. Paid
  // Campaign's; any other project only if added (OPT_IN_COLUMNS).
  { key: "liveDate", label: "Live Date", sub: "When it went live", width: 132 },
  { key: "time", label: "Time", sub: "Time of post", width: 84 },
  // Its language (phase187, decided directly: after Time), as wide as it
  // needs and no wider (direct instruction): its select at its widest
  // (78px, whichever language) and the cell's padding and rule.
  { key: "language", label: "Language", sub: "Of the post", width: 102 },
  // Its collection (decided directly, 2 Jan 2027: hidden to begin with,
  // OPT_IN_COLUMNS).
  { key: "collection", label: "Collection", sub: "Posts that go together", width: 156 },
  { key: "creative", label: "Post Name", sub: "Post identifier", width: 196 },
  { key: "type", label: "Format", sub: "Platform and type", width: 141 },
  // Wide enough for its "Add Slides" button (direct instruction).
  { key: "slides", label: "Slides", sub: "#", width: 108 },
  { key: "status", label: "Status", sub: "Status of post", width: 184 },
  // The copy before the visual it goes with (direct instruction).
  { key: "postCopy", label: "Caption/Copy", sub: "Post copy checked by Frank", width: 330 },
  // A Meta ad's caption and headline variants (decided directly, 11 Dec
  // 2026): Paid Campaign's, any other project's only if added. Caption A
  // is its Primary Text, Headline A its Headline.
  { key: "captionA", label: "Caption A", sub: "Meta ad caption", width: 300 },
  { key: "captionB", label: "Caption B", sub: "Meta ad caption", width: 300 },
  { key: "captionC", label: "Caption C", sub: "Meta ad caption", width: 300 },
  { key: "headlineA", label: "Headline A", sub: "Meta ad headline", width: 200 },
  { key: "headlineB", label: "Headline B", sub: "Meta ad headline", width: 200 },
  { key: "headlineC", label: "Headline C", sub: "Meta ad headline", width: 200 },
  { key: "headlineD", label: "Headline D", sub: "Meta ad headline", width: 200 },
  { key: "headlineE", label: "Headline E", sub: "Meta ad headline", width: 200 },
  { key: "imageOnText", label: "Text on Image", sub: "Image text checked by Frank", width: 220 },
  // A video's words on its cover (direct instruction, 9 Dec 2026: every
  // field in the post's window is in the table).
  { key: "thumbnailText", label: "Thumbnail Text", sub: "Words on a video's thumbnail", width: 200 },
  // The latest creative version's file name, with its preview on hover
  // (direct instruction; the preview moved here off Post Name).
  { key: "artwork", label: "Creative", sub: "Latest post visual", width: 200 },
  // Where the finished work is (direct instruction, 26 Dec 2026: every
  // field in the post's window has its column); the team's only. Unticked
  // till chosen (OPT_IN_COLUMNS), when it's a button under Creative.
  { key: "finalAsset", label: "Final Asset", sub: "Link to the finished work", width: 200 },
  { key: "finalThumbnail", label: "Final Thumbnail", sub: "Link to a video's thumbnail", width: 200 },
  { key: "concept", label: "Concept", sub: "Directions for creative and copy", width: 236 },
  // One column each, not three (1/2/3) — the cell shows the latest
  // copy_versions row; older ones show on hover instead of their own
  // columns (CopyVersionHistoryPopover), per explicit direction.
  // A video post's VO script (phase88).
  { key: "voiceover", label: "VO", sub: "Voiceover script", width: 220 },
  // Notes for Designer, as on Other Content's table, as wide as Caption
  // (direct instruction).
  { key: "notes", label: "Notes for Designer", sub: "Design feedback", width: 330 },
  // As wide as Copy (direct instruction), now that it's a few short points.
  { key: "approach", label: "WIIFM Direction", sub: "WIIFM of latest copy", width: 330 },
  // The team's own latest open comment, before the client's (direct
  // instruction); the team only.
  { key: "internalFeedback", label: "Internal Feedback", sub: "", width: 220 },
  { key: "clientFeedback", label: "Client Feedback", sub: "", width: 220 },
  // The latest copy's Alt Text (direct instruction), hidden by default.
  { key: "altText", label: "Alt Text", sub: "For screen readers", width: 220 },
  // Renamed Team, then wider twice (direct instruction), for a role after
  // the name; hidden by default.
  { key: "lead", label: "Team", sub: "Person and role", width: 154 },
] as const;

// The columns whose heading sorts the table, and by what (direct
// instruction, 15 Dec 2026).
const SORTABLE: Record<string, SortKey | undefined> = { date: "date", creative: "name", status: "status", internalFeedback: "internalFeedback", clientFeedback: "clientFeedback" };

// Hidden in a new project's Main Table until turned on (decided directly);
// phase140 set every existing project's to the same, and phase141 added
// Slides to them (direct instruction).
export const DEFAULT_HIDDEN_COLUMNS: string[] = ["slides", "altText", "lead"];

const CUSTOM_COLUMN_WIDTH = 140;
// Room for an address, as the Final Asset column has.
const LINKS_COLUMN_WIDTH = 200;
const DEFAULT_COLUMN_ORDER = TOGGLABLE_COLUMNS.map((c) => c.key);

// Each variant column's copy field, Caption A–J and Headline A–J.
const VARIANT_FIELDS: Record<string, string> = Object.fromEntries([
  ...CAPTION_VARIANTS.map((f, i) => [`caption${VARIANT_LETTERS[i]}`, f]),
  ...HEADLINE_VARIANTS.map((f, i) => [`headline${VARIANT_LETTERS[i]}`, f]),
]);
// Past the three captions and five headlines every Paid Campaign has as
// columns: shown only while an ad in the project has that many (phase224,
// decided directly, 17 Dec 2026), after the last caption or headline
// column shown, in order; not in Columns, and not moved by hand.
const EXTRA_CAPTION_COLUMNS = VARIANT_LETTERS.slice(3).map((l) => ({ key: `caption${l}`, label: `Caption ${l}`, sub: "Meta ad caption", width: 300 }));
const EXTRA_HEADLINE_COLUMNS = VARIANT_LETTERS.slice(5).map((l) => ({ key: `headline${l}`, label: `Headline ${l}`, sub: "Meta ad headline", width: 200 }));
const EXTRA_VARIANT_KEYS = new Set([...EXTRA_CAPTION_COLUMNS, ...EXTRA_HEADLINE_COLUMNS].map((c) => c.key));

// A live date as Planned Date reads ("12 Dec 26").
function liveDay(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTH_ABBR[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
}

// A saved (or default) order can be missing a key that exists right now —
// a custom column added since the view was saved, say — and can carry a
// key that no longer exists (a custom column since deleted, or a project
// with no custom columns using a view saved on one that has some). Known
// keys keep the saved order; anything missing is appended at the end, so
// the raw stored/default order can stay exactly what was saved/is-default
// without a sync effect reconciling it.
function resolveOrder(order: string[], allKeys: string[]): string[] {
  const known = new Set(allKeys);
  const resolved = order.filter((k) => known.has(k));
  // A built-in column a saved order doesn't know yet (VO, phase88) goes
  // where it sits by default, after the column before it; custom columns
  // still go at the end.
  for (const k of DEFAULT_COLUMN_ORDER as readonly string[]) {
    if (!known.has(k) || resolved.includes(k)) continue;
    const at = (DEFAULT_COLUMN_ORDER as readonly string[]).indexOf(k);
    const before = (DEFAULT_COLUMN_ORDER as readonly string[]).slice(0, at).reverse().find((p) => resolved.includes(p));
    resolved.splice(before ? resolved.indexOf(before) + 1 : 0, 0, k);
  }
  const missing = allKeys.filter((k) => !resolved.includes(k));
  return [...resolved, ...missing];
}

function hiddenListFromVisibility(visibility: Record<string, boolean>): string[] {
  return Object.keys(visibility)
    .filter((k) => visibility[k] === false)
    .sort();
}

function sameStringArray(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function sameWidths(a: Record<string, number>, b: Record<string, number>): boolean {
  const aKeys = Object.keys(a).sort();
  const bKeys = Object.keys(b).sort();
  if (!sameStringArray(aKeys, bKeys)) return false;
  return aKeys.every((k) => a[k] === b[k]);
}

// Ports frank-prototype.html's v-calendar toolbar and Week/Month table
// views (renderList()/renderWeek()/tableRows()); "Calendar" mode delegates
// to ProjectCalendarGrid. Scoped to one project (no cross-project
// selector), no saved/named views, no column drag-reorder or resize, no
// inline cell editing — see docs/parity-gaps.md.
export function ProjectCalendarTable({
  projectId,
  projectName,
  creatives,
  archiveMode,
  archiveSwitch,
  customColumns,
  defaultHidden: savedHidden = [],
  defaultOrder = null,
  columnLabels = {},
  canAddColumns = false,
  isStaff,
  onMonth,
  initialFocusDate,
  homeMonth,
  focusPostId,
  draftRow,
  initialStatuses,
}: {
  projectId: string;
  projectName: string;
  creatives: CreativeListRow[];
  // Which half of the page's own Active/Archived toggle `creatives` was
  // already filtered to — drives the checkbox bar's label and which way
  // the archive mutation writes (delete vs. restore), same rows either
  // way.
  archiveMode: PostsShown;
  // The page's Active and Archived, after Columns (direct instruction).
  archiveSwitch?: React.ReactNode;
  customColumns: CustomColumnRow[];
  // The Main Table\'s hidden columns (projects.default_hidden_columns).
  defaultHidden?: string[];
  // Its Main Table's order and renamed columns (phase96).
  defaultOrder?: string[] | null;
  columnLabels?: Record<string, string>;
  // Owners and Admins: + Add Column in the Columns picker (phase96).
  canAddColumns?: boolean;
  isStaff: boolean;
  // The month shown, for the project's header (its health, decided
  // directly, 14 Dec 2026).
  onMonth?: (month: Date) => void;
  // The date to open on — defaults to homeMonth. The caller passes the
  // scheduled_at of a just-created brief (with a remount, via `key`) so a
  // post briefed for a different month doesn't land invisible outside
  // whatever period this view happened to already be showing.
  initialFocusDate?: string | null;
  // The month it opens on otherwise, and Today goes to (openingMonth).
  homeMonth: Date;
  // Set while New Post → Row is open: a draft row at the top of the table,
  // saved from the floating bar (components/project/draft-post.tsx).
  draftRow?: { onClose: () => void; onCreated: (focusDate: string | null) => void } | null;
  // The post just come back from (?post=), its row brought into view.
  focusPostId?: string | null;
  // The statuses a shared link opens on (?statuses=, direct instruction);
  // the filter is the viewer's to change from there.
  initialStatuses?: StatusKey[] | null;
}) {
  const router = useRouter();
  const prefetchPost = usePrefetchPost();
  // Each person's role here, after their name in the Team column (phase85).
  const { data: roles } = useProjectRoles(projectId);
  const draft = useDraftPost({
    projectId,
    delivery: "scheduled",
    onCreated: (d) => draftRow?.onCreated(d),
  });
  const today = useMemo(() => new Date(), []);
  const [anchor, setAnchor] = useState(() => (initialFocusDate ? new Date(initialFocusDate) : homeMonth));
  useFocusRow(focusPostId);
  // Back on Table, Calendar or Board as this tab left it (the table is
  // drawn in the browser only, once its posts are in, so reading the tab's
  // store here can't differ from a server's drawing).
  const rememberMode = useProjectViewStore((s) => s.rememberMode);
  const [viewMode, setViewModeState] = useState<ViewMode>(() => useProjectViewStore.getState().modes[projectId] ?? "table");
  const setViewMode = (mode: ViewMode) => {
    setViewModeState(mode);
    rememberMode(projectId, mode);
  };
  // The draft row lives in the table, so opening one from the Calendar grid
  // switches to the Month table (the prototype refuses instead).
  if (draftRow && viewMode !== "table") setViewModeState("table");
  // Status and platform (lib/post-filters.ts; direct instruction).
  const [statusFilter, setStatusFilter] = useState<StatusKey[]>(() => initialStatuses ?? ALL_STATUSES);
  // Its order (direct instruction, 15 Dec 2026): saved with a view. A
  // heading sorts by its own, and flips it when it's already that.
  const [sort, setSort] = useState<TableSort>(DEFAULT_SORT);
  // A view kept by Internal Feedback is by date for a client, who never sees
  // it.
  const order = !isStaff && sort.key === "internalFeedback" ? DEFAULT_SORT : sort;
  const sortBy = (key: SortKey) => setSort(pressed(order, key));
  // On the Board, Idea is left out to start with (direct instruction, 12
  // Dec 2026), ticked back in its Status menu: the Board's own, so the
  // view's filter, the Table and Save are untouched by it.
  const [boardIdeas, setBoardIdeas] = useState(false);
  const boardStatuses = statusFilter.filter((k) => k !== "idea" || boardIdeas);
  const pickBoardStatuses = (next: StatusKey[]) => {
    setBoardIdeas(next.includes("idea"));
    // Idea stays in the view's filter as it was, unless ticked here.
    const keep = new Set<StatusKey>([...next, ...(statusFilter.includes("idea") ? (["idea"] as const) : [])]);
    setStatusFilter(ALL_STATUSES.filter((k) => keep.has(k)));
  };
  const [platformFilter, setPlatformFilter] = useState<PlatformKey[] | null>(null);
  // Video or Static (direct instruction, 3 Dec 2026).
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [formatFilter, setFormatFilter] = useState<ShapeKey[] | null>(null);
  // With or without artwork, and copy (direct instruction, 3 Dec 2026).
  const [creativeFilter, setCreativeFilter] = useState<HasFilter>("all");
  const [copyFilter, setCopyFilter] = useState<HasFilter>("all");
  // The feedback columns' headers say whose (direct instruction): the
  // workspace's team, and the client.
  const { data: thisProject } = useProject(projectId);
  // The Languages filter (phase187), as Statuses: every language at first.
  const [languageFilter, setLanguageFilter] = useState<LanguageKey[]>(ALL_LANGUAGE_KEYS);
  // Its collections (phase262), by id: null is all of them.
  const [collectionFilter, setCollectionFilter] = useState<string[] | null>(null);
  const { data: clientCollections } = useCollections(thisProject?.client_id);
  const collectionsShown = useMemo(() => collectionsToShow(collectionFilter, clientCollections), [collectionFilter, clientCollections]);
  // Posts on a status that hides them (phase143) are left out unless
  // Show Hidden is ticked.
  const [showHidden, setShowHidden] = useState(false);
  const { data: hiddenStatuses } = useHiddenStatusIds();
  const filter = useMemo<PostFilter>(
    () => ({ statuses: statusFilter, platforms: platformFilter, hidden: showHidden ? undefined : hiddenStatuses, languages: languageFilter, collections: collectionsShown, type: typeFilter, formats: formatFilter }),
    [statusFilter, platformFilter, showHidden, hiddenStatuses, languageFilter, collectionsShown, typeFilter, formatFilter],
  )

  // Checkbox multi-select — the Table view only, not the
  // Calendar grid. Cleared whenever the underlying row set changes (the
  // page's own Active/Archived toggle, or a successful archive/restore),
  // so a stale selection never lingers pointing at rows no longer shown.
  // Adjusted during render rather than in an effect (react.dev, "Adjusting
  // some state when a prop changes") — an effect here would set state one
  // render late, briefly showing the stale selection against new rows.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [prevCreatives, setPrevCreatives] = useState(creatives);
  if (prevCreatives !== creatives) {
    setPrevCreatives(creatives);
    setSelected(new Set());
  }
  const archiveCreatives = useArchiveCreatives(projectId);
  const duplicateCreatives = useDuplicateCreatives(projectId);
  const setCollection = useSetCollection(projectId);
  const setLanguage = useSetCreativeLanguage(projectId);
  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  // With All showing (direct instruction, 3 Dec 2026), a selection can
  // hold both: Archive takes the active among it, Restore the archived.
  const selectedRows = creatives.filter((c) => selected.has(c.id));
  const anyActive = selectedRows.some((c) => !c.archived_at);
  const anyArchived = selectedRows.some((c) => !!c.archived_at);
  async function handleBulkArchive(archive: boolean) {
    await archiveCreatives.mutateAsync({
      creativeIds: selectedRows.filter((c) => !c.archived_at === archive).map((c) => c.id),
      archived: archive,
    });
    setSelected(new Set());
  }
  const deleteCreatives = useDeleteCreativesPermanently(projectId);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  async function handlePermanentDelete() {
    await deleteCreatives.mutateAsync(Array.from(selected));
    setConfirmDeleteOpen(false);
    setSelected(new Set());
  }

  // No entry for a key means "visible" everywhere this is read (`!== false`)
  // — a new custom column needs no sync effect to default it to shown.
  const createColumn = useCreateCustomColumn(projectId);
  const deleteColumn = useDeleteCustomColumn(projectId);
  // An added column, asked about before it's deleted for everyone.
  const [deletingColumn, setDeletingColumn] = useState<{ key: string; label: string } | null>(null);
  // Columns added since the view was loaded or saved: a change to save
  // (direct instruction), until saved, discarded or deleted again. On the
  // Main Table, closing the Columns menu after adding one asks to save it as
  // a new view.
  const [addedColumns, setAddedColumns] = useState<string[]>([]);
  // A column only some projects have (Live Date) is hidden until this one
  // has chosen it: it's in its saved order once it has.
  // A saved view's own order says it for the view.
  const withOptIn = (hidden: string[], order: string[] | null | undefined) => hiddenWithOptIn(hidden, order, DEFAULT_COLUMN_ORDER);
  const defaultHidden = withOptIn(savedHidden, defaultOrder);
  // The Main Table starts from the project's own defaults (phase96).
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(defaultHidden.map((k) => [k, false])),
  );
  // The Main Table's order: the project's own, else the planner's.
  const projectOrder = defaultOrder?.length ? defaultOrder : (DEFAULT_COLUMN_ORDER as unknown as string[]);
  const [columnOrder, setColumnOrder] = useState<string[]>(projectOrder);
  const renameColumn = useRenameColumn(projectId, columnLabels);
  // Columns are that much wider when Frank is larger (phase260).
  const scale = useDisplayScale();
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});

  // Saved Views — agency-wide (hooks/use-calendar-views.ts), not stored
  // per-project. null activeViewId means "Main Table", the built-in
  // default that can be dirtied but never itself saved over.
  const { data: agency } = useMyAgency();
  const { data: me } = useCurrentUser();
  // Renaming, deleting or taking a view off a project: its maker or an
  // Owner (phase201, decided directly 7 Dec 2026).
  const canManageView = (v: { created_by: string }) => v.created_by === me?.id || isOwnerOrAbove(agency?.membership.role);
  // Saving over it: its maker only, Owners included (phase202, decided
  // directly 7 Dec 2026); anyone else saves their changes as a new view.
  const ownView = (v: { created_by: string } | null | undefined): v is NonNullable<typeof v> => !!v && v.created_by === me?.id;
  // Its type's own columns, whose place in a post's window reaches this
  // project unless placed here (phase206).
  const { data: projectTypes } = useProjectTypes();
  const typeAdded = projectTypes?.find((t) => t.delivery === thisProject?.delivery && t.name === thisProject?.type)?.columns?.added;
  // Who added each of its own columns, read once Columns is opened.
  const [columnsOpened, setColumnsOpened] = useState(false);
  const makers = usePeopleNames(columnsOpened ? customColumns.map((c) => columnMaker(c, typeAdded).id) : []);
  const setColumnSection = useSetColumnSection(projectId);
  const possessive = (n: string | null | undefined) => (n ? `${n}\u2019s` : null);
  const feedbackSub = (key: string) =>
    key === "internalFeedback"
      ? possessive(agency?.name) && `${possessive(agency?.name)} team feedback`
      : key === "clientFeedback"
        ? possessive(thisProject?.clients?.name) && `${possessive(thisProject?.clients?.name)} feedback`
        : null;
  const { data: savedViews } = useCalendarViews("scheduled", projectId);
  // Approve Concept only for someone with approval rights here (phase232).
  const { data: iApprove } = useICanApprove(projectId);
  // Its tabs dragged into the team's order (phase231).
  const reorderViews = useReorderViews("scheduled", projectId);
  const viewDrag = useViewTabDrag(
    (savedViews ?? []).map((v) => v.id),
    (ids) => reorderViews.mutate(ids),
    isStaff,
  );
  const createView = useCreateCalendarView();
  const updateView = useUpdateCalendarView();
  const renameView = useRenameCalendarView();
  const deleteView = useDeleteCalendarView();
  // Sharing (phase199): my views to add here from Views +, and a view on
  // other projects too taken off just this one.
  const { data: myViews } = useMyViews(isStaff);
  const addViewHere = useAddViewToProjects();
  const setViewPrivate = useSetViewPrivate();
  const removeViewHere = useRemoveViewFromProject();
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  // The view this project's table was on, kept for the tab (direct
  // instruction: back from a post, not Main Table again).
  // Undefined when this tab hasn't been on the table yet: then the pinned
  // view, if any (phase216).
  const rememberedRaw = useProjectViewStore((s) => s.byProject[projectId]);
  const rememberedViewId = rememberedRaw ?? null;
  // My pinned view here (phase216, decided directly 12 Dec 2026): after
  // Main in the tabs, with a pin, and where the table opens.
  const { data: pinnedViewId, isFetched: pinFetched } = usePinnedView(projectId, isStaff);
  const setPinnedView = useSetPinnedView(projectId);
  const rememberView = useProjectViewStore((s) => s.remember);
  const [viewRestored, setViewRestored] = useState(false);
  // From Views +, it also offers my own views to add (offerMine).
  const [saveModal, setSaveModal] = useState<{ mode: "create" | "rename"; initialName: string; offerMine?: boolean } | null>(null);
  const [viewMenuAnchor, setViewMenuAnchor] = useState<DOMRect | null>(null);
  const [saveDropdownAnchor, setSaveDropdownAnchor] = useState<DOMRect | null>(null);
  const saveDropdownBtnRef = useRef<HTMLButtonElement>(null);
  const viewMenuRef = useRef<HTMLDivElement>(null);
  const saveDropdownRef = useRef<HTMLDivElement>(null);
  // Each menu opens and closes with motion (hooks/use-presence.ts).
  const viewMenu = usePresence(viewMenuAnchor);
  const saveDropdown = usePresence(saveDropdownAnchor);
  useViewportFit(viewMenuRef, viewMenu.shown, { side: "below", gap: 4 });
  useViewportFit(saveDropdownRef, saveDropdown.shown, { side: "below", align: "end", gap: 4 });

  // Subscribing to an external event source while these popovers are open
  // — not a derived-state effect, so setState here is fine.
  useEffect(() => {
    if (!viewMenuAnchor && !saveDropdownAnchor) return;
    function onMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest(".colpop") && !target.closest(".vdots") && !target.closest(".split")) {
        setViewMenuAnchor(null);
        setSaveDropdownAnchor(null);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [viewMenuAnchor, saveDropdownAnchor]);

  const activeView = activeViewId ? (savedViews?.find((v) => v.id === activeViewId) ?? null) : null;
  const baselineOrder = activeView?.column_order ?? projectOrder;
  const baselineHidden = activeView ? withOptIn(activeView.hidden_columns, activeView.column_order) : defaultHidden;
  const baselineWidths = activeView?.column_widths ?? {};
  const currentHidden = hiddenListFromVisibility(columnVisibility);

  // A view's filters (phase189, direct instruction: changing them is a
  // change to the view, saved with it): its own, or the Main Table's (every
  // status, or a shared link's own, every language and platform).
  const filtersOf = (view: CalendarViewRow | null) => ({
    statuses: (view ? ((view.filters?.statuses as StatusKey[] | undefined) ?? ALL_STATUSES) : (initialStatuses ?? ALL_STATUSES)),
    languages: (view?.filters?.languages as LanguageKey[] | undefined) ?? ALL_LANGUAGE_KEYS,
    collections: view?.filters?.collections ?? null,
    platforms: savedPlatforms(view?.filters),
    type: ((view?.filters?.type as TypeFilter | undefined) ?? "all"),
    formats: savedShapes(view?.filters),
    creative: ((view?.filters?.creative as HasFilter | undefined) ?? "all"),
    copy: ((view?.filters?.copy as HasFilter | undefined) ?? "all"),
    sort: sortOf(view?.filters?.sort),
  });
  // What's saved: each left out when it's everything.
  const filtersToSave = () => ({
    ...(statusFilter.length !== ALL_STATUSES.length ? { statuses: statusFilter } : {}),
    ...(languageFilter.length !== ALL_LANGUAGE_KEYS.length ? { languages: languageFilter } : {}),
    ...(collectionFilter !== null ? { collections: collectionFilter } : {}),
    ...(platformFilter !== null ? { platforms: platformFilter } : {}),
    ...(typeFilter !== "all" ? { type: typeFilter } : {}),
    ...(formatFilter !== null ? { formats: formatFilter } : {}),
    ...(creativeFilter !== "all" ? { creative: creativeFilter } : {}),
    ...(copyFilter !== "all" ? { copy: copyFilter } : {}),
    ...(!sameSort(sort, DEFAULT_SORT) ? { sort } : {}),
  });

  function loadView(view: CalendarViewRow | null, keepFilters = false) {
    setActiveViewId(view?.id ?? null);
    setAddedColumns([]);
    if (!keepFilters) {
      const f = filtersOf(view);
      setStatusFilter(f.statuses);
      setLanguageFilter(f.languages);
      setCollectionFilter(f.collections);
      setPlatformFilter(f.platforms);
      setTypeFilter(f.type);
      setFormatFilter(f.formats);
      setCreativeFilter(f.creative);
      setCopyFilter(f.copy);
      setSort(f.sort);
    }
    setColumnOrder(view ? view.column_order : projectOrder);
    setColumnVisibility(Object.fromEntries((view ? withOptIn(view.hidden_columns, view.column_order) : defaultHidden).map((k) => [k, false])));
    setColumnWidths(view ? view.column_widths : {});
    setViewMenuAnchor(null);
  }
  // Back on it once the saved views are in; a view since deleted leaves
  // Main Table. Nothing kept in this tab: the pinned view (phase216). Set
  // while rendering, React's way to adjust state from props.
  if (!viewRestored && savedViews && (!isStaff || pinFetched)) {
    setViewRestored(true);
    const kept =
      rememberedRaw !== undefined
        ? rememberedViewId
          ? savedViews.find((v) => v.id === rememberedViewId)
          : null
        : pinnedViewId
          ? savedViews.find((v) => v.id === pinnedViewId)
          : null;
    // A shared link's own statuses stay as it asked.
    if (kept) loadView(kept, !!initialStatuses);
  }
  // Writing to the tab's store, an outside system; only once restored, so
  // the first render's Main Table doesn't overwrite what was kept.
  // Only a change is written, so opening the table doesn't redraw it.
  useEffect(() => {
    if (viewRestored && activeViewId !== rememberedViewId) rememberView(projectId, activeViewId);
  }, [viewRestored, activeViewId, rememberedViewId, projectId, rememberView]);

  function discardChanges() {
    loadView(activeView);
  }

  async function persistView(name: string, target: "create" | "update", isPrivate = false) {
    if (!agency) return;
    // Errors surface via createView.error/updateView.error (SaveViewModal
    // reads both) — caught here only so a real failure (e.g. this
    // session's calendar_views migration not applied yet) doesn't also
    // throw as an unhandled rejection out of an onClick handler.
    try {
      if (target === "update" && activeView) {
        const updated = await updateView.mutateAsync({
          id: activeView.id,
          // Only a shared view from before phase96 becomes this project's.
          projectId: activeView.project_id ? "" : projectId,
          name,
          columnOrder,
          hiddenColumns: currentHidden,
          columnWidths,
          filters: filtersToSave(),
        });
        setActiveViewId(updated.id);
      } else {
        const created = await createView.mutateAsync({
          agencyId: agency.agencyId,
          tableType: "scheduled",
          projectId,
          name,
          private: isPrivate,
          columnOrder,
          hiddenColumns: currentHidden,
          columnWidths,
          filters: filtersToSave(),
        });
        setActiveViewId(created.id);
      }
      setAddedColumns([]);
      setSaveModal(null);
    } catch {
      // Left open so the error message (and Cancel) stay visible when
      // this came from the modal; no-op otherwise.
    }
  }

  async function handleDeleteView() {
    if (!activeView) return;
    try {
      // On other projects too: taken off this one only (phase199).
      if (activeView.project_ids.length > 1) await removeViewHere.mutateAsync({ viewId: activeView.id, projectId });
      else await deleteView.mutateAsync(activeView.id);
      loadView(null);
    } catch {
      // deleteView.error isn't surfaced anywhere today — the "..." menu
      // has no error slot — but this still must not throw unhandled out
      // of an onClick.
    }
  }

  const [columnsPopoverAnchor, setColumnsPopoverAnchor] = useState<DOMRect | null>(null);
  const columnsPop = usePresence(columnsPopoverAnchor);
  const columnsBtnRef = useRef<HTMLButtonElement>(null);

  // Column drag-to-reorder — plain mouse tracking + elementFromPoint hit
  // testing rather than native HTML5 drag-and-drop, which needs
  // dataTransfer wiring to work at all in Firefox and leaves a default
  // drag-image ghost that's more to fight than to use. Refs (not just
  // state) hold the live drag/drop keys so mouseup reads the latest
  // value instead of a value closed over at drag-start.
  const dragKeyRef = useRef<string | null>(null);
  const dropKeyRef = useRef<string | null>(null);
  // Where the dragged column lands: before the one it's over when moving
  // left, after it when moving right, the line drawn on that side (as the
  // Columns window's rows, decided directly 7 Dec 2026).
  const [dragVisual, setDragVisual] = useState<{ drag: string | null; drop: string | null; side: "before" | "after" }>({
    drag: null,
    drop: null,
    side: "before",
  });

  function startColumnDrag(key: string, e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest(".grip")) return;
    e.preventDefault();
    dragKeyRef.current = key;
    dropKeyRef.current = null;
    setDragVisual({ drag: key, drop: null, side: "before" });
    const from = (e.currentTarget as HTMLElement).getBoundingClientRect().left;

    function onMove(moveEvent: MouseEvent) {
      const el = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);
      const th = (el as HTMLElement | null)?.closest("th[data-col-key]") as HTMLElement | null;
      const overKey = th?.dataset.colKey ?? null;
      dropKeyRef.current = overKey;
      const side = th && th.getBoundingClientRect().left > from ? "after" : "before";
      setDragVisual({ drag: dragKeyRef.current, drop: overKey, side });
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      const from = dragKeyRef.current;
      const to = dropKeyRef.current;
      if (from && to && from !== to) {
        setColumnOrder((prev) => {
          const resolved = resolveOrder(prev, allColumnKeys);
          const fromIdx = resolved.indexOf(from);
          const toIdx = resolved.indexOf(to);
          if (fromIdx === -1 || toIdx === -1) return prev;
          const next = [...resolved];
          next.splice(fromIdx, 1);
          next.splice(toIdx, 0, from);
          return next;
        });
      }
      dragKeyRef.current = null;
      dropKeyRef.current = null;
      setDragVisual({ drag: null, drop: null, side: "before" });
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function startColumnResize(key: string, startWidth: number, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    // The table redrawn at most once a frame while dragging, with the
    // latest width (the whole table re-renders for each).
    let frame = 0;
    let latest = startWidth / scale;
    function onMove(moveEvent: MouseEvent) {
      // Kept as it is at Compact, whatever size it's dragged at.
      latest = Math.max(60, (startWidth + (moveEvent.clientX - startX)) / scale);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setColumnWidths((prev) => ({ ...prev, [key]: latest }));
      });
    }
    function onUp() {
      // A width still waiting for its frame is written now; a click on the
      // handle with no drag changes nothing.
      if (frame) {
        cancelAnimationFrame(frame);
        setColumnWidths((prev) => ({ ...prev, [key]: latest }));
      }
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  // A short hide delay (not an instant clear on mouseleave) plus the
  // popover itself cancelling that delay on its own mouseenter is what
  // lets the preview "hold" while the pointer crosses from the trigger
  // onto the card — an instant hide raced the pointer there and closed it
  // before the card could ever be hovered.
  const queryClient = useQueryClient();
  const [hover, setHover] = useState<{ creative: CreativeListRow; rect: DOMRect; version?: number | null; clear?: boolean } | null>(null);
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  function handleEnter(creative: CreativeListRow, target: HTMLElement) {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    const rect = target.getBoundingClientRect();
    hoverTimeout.current = setTimeout(() => setHover({ creative, rect }), 200);
  }
  function scheduleHide() {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    hoverTimeout.current = setTimeout(() => setHover(null), 200);
  }
  function cancelHide() {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
  }

  const hasAnyScheduled = creatives.some((c) => c.scheduled_at);

  // Batched once for the whole project, not once per row — same shape as
  // useProjectCreativeStats. Image on Text / Post Copy cells show the
  // latest copy_versions row (index 0, newest first); older versions
  // show on hover via CopyVersionHistoryPopover instead of their own
  // columns.
  const creativeIds = useMemo(() => creatives.map((c) => c.id), [creatives]);
  // Their live dates, for Live Date (phase208): the team's only.
  const { data: liveDates } = usePostLiveDates(isStaff && columnOrder.includes("liveDate") ? creativeIds : []);
  // The row whose long cells are expanded (direct instruction): one row at
  // a time; Read more in any of its cells opens all of them.
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const toggleRow = (id: string) => setExpandedRow((r) => (r === id ? null : id));
  const { data: copyVersionsByCreative } = useCopyVersionsByCreative(creativeIds);
  const { data: artworkByCreative } = useArtworkByCreative(creativeIds);
  // The filters with which posts have artwork and copy, once known.
  const withCreative = useMemo(
    () => (artworkByCreative ? new Set(Object.keys(artworkByCreative).filter((id) => artworkByCreative[id])) : undefined),
    [artworkByCreative],
  );
  const withCopy = useMemo(
    () => (copyVersionsByCreative ? new Set(Object.keys(copyVersionsByCreative).filter((id) => copyVersionsByCreative[id]?.length)) : undefined),
    [copyVersionsByCreative],
  );
  const shownFilter = useMemo<PostFilter>(
    () => ({ ...filter, creative: creativeFilter, copy: copyFilter, withCreative, withCopy }),
    [filter, creativeFilter, copyFilter, withCreative, withCopy],
  );
  const { data: thumbnailsByCreative } = useThumbnailsByCreative(creativeIds);
  // A hover's start: its picture fetched while the preview waits to open
  // (direct instruction, 12 Dec 2026: it showed late).
  const enterPreview = (creative: CreativeListRow, target: HTMLElement) => {
    prefetchArtwork(queryClient, (thumbnailsByCreative?.[creative.id] ?? artworkByCreative?.[creative.id]?.first)?.storage_key);
    handleEnter(creative, target);
  };
  // The Timeline's: one version of a post, beside all those slid out.
  const enterVersion: TimelineHover = (creative, version, rect, now) => {
    const art = artworkByCreative?.[creative.id];
    const first = version === null ? (thumbnailsByCreative?.[creative.id] ?? art?.first) : art?.versions.find((v) => v.versionNo === version)?.first;
    prefetchArtwork(queryClient, first?.storage_key);
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    const show = () => setHover({ creative, rect, version, clear: true });
    if (now) show();
    else hoverTimeout.current = setTimeout(show, 200);
  };
  // The VO's and Text on Image's versions (phase120), the team's.
  const { data: productionVersions } = useProjectProductionVersions(projectId, creativeIds, isStaff);
  // Each post's status within its stage (phase123, phase151):
  // for the team, its Status pill opens every stage and status (phase125).
  const { data: projectStatuses } = useProjectStatuses(projectId, isStaff);
  const { data: assetLinks } = useAssetLinksByCreative(creativeIds, isStaff);
  // A video post's final thumbnail's link (phase198), the same way.
  const { data: thumbLinks } = useAssetLinksByCreative(creativeIds, isStaff, "thumbnail");
  // A post's date changed from the table (direct instruction): its date
  // or time a button for the team, opening the pickers right there.
  const [datePick, setDatePick] = useState<{ c: CreativeListRow; rect: DOMRect; focus: "date" | "time" } | null>(null);
  const pickDate = (c: CreativeListRow, focus: "date" | "time") =>
    isStaff
      ? (e: React.MouseEvent<HTMLElement>) => {
          e.stopPropagation();
          setDatePick({ c, rect: e.currentTarget.getBoundingClientRect(), focus });
        }
      : undefined;

  // A Pending cell's button (direct instruction): the post's Edit window,
  // here on the table, at that field. The team only.
  const [editPost, setEditPost] = useState<{ id: string; focus: FocusTarget } | null>(null);
  const fill = (c: CreativeListRow, focus: FocusTarget) => ({
    onFill: isStaff ? () => setEditPost({ id: c.id, focus }) : undefined,
    // What the button says it adds (direct instruction): "Add Creative",
    // the artwork and words named for the post's formats ("Add Video").
    addLabel: focus === "artwork" ? artworkNoun(postFormats(c), c.slide_count) : focus === "copy" ? copyNoun(postFormats(c)) : ADD_LABELS[focus],
  });
  // Notes for Designer (direct instruction: on both tables, and opened in
  // the window, never edited in the cell): the overall note, then each
  // image's own. The team's only (phase112), read for the posts in view.
  const { data: designerNotes } = useProjectDesignerNotes(projectId, creativeIds, isStaff);
  // Notes for Designer, then the post's reference links (direct
  // instruction: moved here from Concept).
  const notesCell = (c: CreativeListRow, key: string) => (
    <td key={key} className="cellw">
      <NotesCell
        notes={designerNotes?.[c.id]}
        slideCount={c.slide_count}
        expanded={expandedRow === c.id}
        onToggle={() => toggleRow(c.id)}
        onFill={fill(c, "notes").onFill}
      />
      {!!c.reference_urls?.length && (
        <span className="notes-refs">
          <ReferenceLinks urls={c.reference_urls} preview />
        </span>
      )}
    </td>
  );
  const { data: latestFeedback } = useLatestFeedbackByCreative(creativeIds);
  const { data: internalFeedback } = useLatestFeedbackByCreative(creativeIds, "team", isStaff);

  // Second, independent hover pair for the copy-history popover — separate
  // from the creative-preview hover above since they show unrelated
  // content and can be triggered from different cells in the same row.
  const [copyHover, setCopyHover] = useState<{
    rect: DOMRect;
    label: string;
    rows: { versionNo: number; text: string }[];
  } | null>(null);
  const copyHoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  function handleCopyEnter(
    label: string,
    rows: { versionNo: number; text: string }[],
    target: HTMLElement,
  ) {
    if (copyHoverTimeout.current) clearTimeout(copyHoverTimeout.current);
    const rect = target.getBoundingClientRect();
    copyHoverTimeout.current = setTimeout(() => setCopyHover({ rect, label, rows }), 200);
  }
  function scheduleCopyHide() {
    if (copyHoverTimeout.current) clearTimeout(copyHoverTimeout.current);
    copyHoverTimeout.current = setTimeout(() => setCopyHover(null), 200);
  }
  function cancelCopyHide() {
    if (copyHoverTimeout.current) clearTimeout(copyHoverTimeout.current);
  }

  function versionRows(
    versions: CopyVersionSummary[] | undefined,
    formatIds: string[],
  ): { versionNo: number; text: string; node: React.ReactNode }[] {
    if (!versions) return [];
    return versions
      .map((v) => ({
        versionNo: v.versionNo,
        text: copySummary(v.fields, formatIds),
        node: <CopySummaryText fields={v.fields} formatIds={formatIds} />,
      }))
      .filter((v) => v.text);
  }

  const filtered = useMemo(() => {
    return creatives
      .filter((c) => c.scheduled_at)
      .filter((c) => matchesFilter(c, shownFilter))
      .map((c) => ({ c, dt: new Date(c.scheduled_at as string) }))
      .sort((a, b) => a.dt.getTime() - b.dt.getTime());
  }, [creatives, shownFilter]);

  const weeks = useMemo(() => {
    const dayChunks = getMonthWeeks(anchor.getFullYear(), anchor.getMonth());
    return dayChunks
      .map((days) => {
        const keys = new Set(days.map(dateKey));
        const items = filtered.filter(({ dt }) => keys.has(dateKey(dt)));
        return { days, items };
      })
      .filter((w) => w.items.length > 0);
  }, [filtered, anchor]);

  // Ideas (direct instruction): posts with no Planned Date yet, in their
  // own section under the weeks whatever the month, while Idea is among
  // the statuses shown. Only the team ever gets them (phase106).
  const ideas = useMemo(() => creatives.filter((c) => isIdea(c) && matchesFilter(c, shownFilter)), [creatives, shownFilter]);
  // By date, its weeks (latest first, flipped); by anything else,
  // the month as one list, no weeks (direct instruction, 15 Dec 2026). Ideas
  // stay under them either way.
  const sections = useMemo(
    () => [
      ...(order.key === "date"
        ? (order.dir === "asc" ? weeks : [...weeks].reverse()).map((w) => ({
            key: dateKey(w.days[0]),
            days: w.days as Date[] | null,
            flat: false,
            items: sortPosts(w.items as { c: CreativeListRow; dt: Date | null }[], order, projectStatuses),
          }))
        : weeks.length
          ? [{ key: "sorted", days: null, flat: true, items: sortPosts(weeks.flatMap((w) => w.items) as { c: CreativeListRow; dt: Date | null }[], order, projectStatuses, { internalFeedback, clientFeedback: latestFeedback }) }]
          : []),
      ...(ideas.length ? [{ key: "ideas", days: null, flat: false, items: ideas.map((c) => ({ c, dt: null })) }] : []),
    ],
    [weeks, ideas, order, projectStatuses, internalFeedback, latestFeedback],
  );

  const totalShown = weeks.reduce((n, w) => n + w.items.length, 0);
  const allVisibleIds = useMemo(
    () => sections.flatMap((w) => w.items.map(({ c }) => c.id)),
    [sections],
  );
  const allVisibleSelected = allVisibleIds.length > 0 && allVisibleIds.every((id) => selected.has(id));
  function toggleSelectAll() {
    setSelected(allVisibleSelected ? new Set() : new Set(allVisibleIds));
  }

  // VO is the team's (phase88, direct instruction: not shown to clients).
  // Renamed for the project (phase96), the rest as they come.
  const shownColumns = TOGGLABLE_COLUMNS.filter(
    (c) => isStaff || (c.key !== "voiceover" && c.key !== "notes" && c.key !== "finalAsset" && c.key !== "finalThumbnail" && c.key !== "internalFeedback"),
  ).map((c) => ({
    ...c,
    label: columnLabels[c.key] ?? c.label,
  }));
  // A project's own columns fit their heading and buttons (direct
  // instruction, 21 Dec 2026).
  const customWidths = useLabelColumnWidths(
    customColumns.map((c) => c.label),
    CUSTOM_COLUMN_WIDTH,
  );
  const toggleableColumns: ToggleableColumn[] = [
    ...shownColumns,
    ...customColumns.map((c) => ({ key: `cx:${c.id}`, label: c.label, sub: columnHint(c.key, typeAdded) })),
  ];
  // One lookup for every reorderable/hideable column's static shape (label,
  // sub, default width), keyed the same way the picker/order/widths state
  // already keys them — custom columns use their `cx:{id}` key throughout.
  const allColumnDefs: Record<string, { label: string; sub: string; width: number }> = {};
  for (const c of shownColumns) allColumnDefs[c.key] = { label: c.label, sub: c.sub, width: c.width };
  for (const c of customColumns) {
    allColumnDefs[`cx:${c.id}`] = { label: c.label, sub: columnHint(c.key, typeAdded), width: Math.max(customWidths[c.label] ?? CUSTOM_COLUMN_WIDTH, c.type === "links" ? LINKS_COLUMN_WIDTH : 0) };
  }
  const allColumnKeys = Object.keys(allColumnDefs);
  const resolvedOrder = resolveOrder(columnOrder, allColumnKeys);
  // Changed from the view as shown, not as stored (direct instruction): a
  // column added then deleted, or an order that comes out the same, leaves
  // nothing to save. Columns no longer there don't count.
  const knownColumn = new Set(allColumnKeys);
  const isDirty =
    !sameStringArray(resolvedOrder, resolveOrder(baselineOrder, allColumnKeys)) ||
    !sameStringArray(
      currentHidden.filter((k) => knownColumn.has(k)),
      [...baselineHidden].filter((k) => knownColumn.has(k)).sort(),
    ) ||
    !sameWidths(
      Object.fromEntries(Object.entries(columnWidths).filter(([k]) => knownColumn.has(k))),
      Object.fromEntries(Object.entries(baselineWidths).filter(([k]) => knownColumn.has(k))),
    ) ||
    addedColumns.some((k) => knownColumn.has(k)) ||
    // The statuses, languages or platform shown (phase189).
    !sameStringArray(statusFilter, filtersOf(activeView).statuses) ||
    !sameStringArray(languageFilter, filtersOf(activeView).languages) ||
    !samePicked(collectionFilter, filtersOf(activeView).collections) ||
    !samePicked(platformFilter, filtersOf(activeView).platforms) ||
    typeFilter !== filtersOf(activeView).type ||
    !samePicked(formatFilter, filtersOf(activeView).formats) ||
    creativeFilter !== filtersOf(activeView).creative ||
    copyFilter !== filtersOf(activeView).copy ||
    !sameSort(sort, filtersOf(activeView).sort);
  const visibleOrderedKeys = resolvedOrder.filter((k) => columnVisibility[k] !== false);
  const columnShown = (key: string) => visibleOrderedKeys.includes(key);
  // As many caption and headline columns as the project's ads have
  // (phase224): Caption D… and Headline F… after the last of their kind
  // shown, while one is shown at all.
  const mostVariants = creatives.reduce(
    (m, c) => (hasCopyVariants(postFormats(c)) ? { captions: Math.max(m.captions, c.caption_count ?? 3), headlines: Math.max(m.headlines, c.headline_count ?? 5) } : m),
    { captions: 0, headlines: 0 },
  );
  for (const [extras, prefix, fixed, most] of [
    [EXTRA_CAPTION_COLUMNS, "caption", 3, mostVariants.captions],
    [EXTRA_HEADLINE_COLUMNS, "headline", 5, mostVariants.headlines],
  ] as const) {
    const wanted = extras.slice(0, Math.max(0, most - fixed));
    const last = visibleOrderedKeys.reduce((at, k, i) => (k.startsWith(prefix) && VARIANT_FIELDS[k] ? i : at), -1);
    if (!wanted.length || last < 0) continue;
    for (const c of wanted) allColumnDefs[c.key] = { label: c.label, sub: c.sub, width: c.width };
    visibleOrderedKeys.splice(last + 1, 0, ...wanted.map((c) => c.key));
  }
  // Frozen columns' left offsets shift right by the checkbox column's own
  // width whenever it's shown, so both keep sitting flush against each
  // other rather than the checkbox overlapping Week.
  // A narrower window: Week, Planned Date and Day as one column.
  const narrow = useNarrowScreen(scale);
  const dateLeft = narrow ? 0 : WEEK_W * scale;
  const skOffset = isStaff ? CHECKBOX_COL_WIDTH * scale : 0;
  // The Format column wide enough for the longest format on the project's
  // posts (direct instruction), unless its width was set by hand.
  const formatWidth = useFormatColumnWidth(creatives.flatMap((c) => postFormats(c)));
  const widthOf = (key: string) =>
    columnWidths[key] ?? (key === "type" ? Math.max(allColumnDefs[key].width, formatWidth) : allColumnDefs[key].width);
  const columns = [
    ...(narrow ? COMPACT_FROZEN : FROZEN_COLUMNS).map((c) => ({ ...c, draggable: false, width: c.width * scale, left: c.left * scale + skOffset })),
    ...visibleOrderedKeys.map((key) => ({
      key,
      label: allColumnDefs[key].label,
      sub: allColumnDefs[key].sub,
      width: widthOf(key) * scale,
      stickyClass: "",
      left: 0,
      draggable: !EXTRA_VARIANT_KEYS.has(key),
    })),
  ];
  const tableWidth = columns.reduce((sum, c) => sum + c.width, 0) + skOffset;
  const visibleColumnCount = FROZEN_COLUMNS.length + visibleOrderedKeys.length;
  const totalColumnCount = FROZEN_COLUMNS.length + allColumnKeys.length;
  const customColumnByKey = new Map(customColumns.map((c) => [`cx:${c.id}`, c]));

  function goPrev() {
    setAnchor((a) => new Date(a.getFullYear(), a.getMonth() - 1, 1));
  }
  function goNext() {
    setAnchor((a) => new Date(a.getFullYear(), a.getMonth() + 1, 1));
  }
  // The Timeline goes to today itself, each time it's asked for.
  const [toToday, setToToday] = useState(0);
  function goToday() {
    setAnchor(homeMonth);
    setToToday((n) => n + 1);
  }
  // Whether the month shown isn't the one Today goes to.
  const awayFromToday = anchor.getFullYear() !== homeMonth.getFullYear() || anchor.getMonth() !== homeMonth.getMonth();

  // The month short, never in full (direct instruction): "Nov 2026".
  const monthLabel = `${MONTH_ABBR[anchor.getMonth()]} ${anchor.getFullYear()}`;
  // The month shown, told to the project's header.
  const anchorKey = anchor.getTime();
  useEffect(() => {
    onMonth?.(new Date(anchorKey));
  }, [anchorKey, onMonth]);

  const todayKey = dateKey(today);

  return (
    <>
      <p className="sub" style={{ marginTop: 14, marginBottom: 14 }}>
        {totalShown} scheduled post{totalShown === 1 ? "" : "s"} in this view
        {ideas.length > 0 && `, and ${ideas.length} idea${ideas.length === 1 ? "" : "s"}`}.
      </p>

      <div className="viewbar">
        {/* My pinned view straight after Main (phase216; direct
            instruction, 1 Jan 2027: it went before). */}
        {[null, ...(savedViews ?? []).filter((v) => v.id === pinnedViewId), ...(savedViews ?? []).filter((v) => v.id !== pinnedViewId)].map((v) =>
          v === null ? (
            <button
              type="button"
              role="tab"
              key="main"
              className="vtab"
              aria-selected={activeViewId === null}
              onClick={() => loadView(null)}
            >
              {/* Main (direct instruction, 12 Dec 2026), was Main Table. */}
              Main
            </button>
          ) : (
          <button
            type="button"
            role="tab"
            key={v.id}
            className="vtab"
            aria-selected={activeViewId === v.id}
            onClick={() => loadView(v)}
            {...viewDrag.tabProps(v.id, v.id !== pinnedViewId)}
          >
            {v.id === pinnedViewId && (
              <svg className="vtab-pin" viewBox="0 0 24 24" aria-label="Pinned" role="img">
                <path d="M5.4 11.3Q7.6 9.9 9.8 10.5L14.7 6.2Q14.4 4.9 15.2 3.7L20.2 8.7Q19 9.4 17.7 9.1L13.3 14.1Q14 16.4 12.7 18.7Z" />
                <path d="M8.7 15.3L3.7 20.3" />
              </svg>
            )}
            {v.name}
            {/* Private (phase200): its maker's only. */}
            {v.private && (
              <svg className="vtab-lock" viewBox="0 0 24 24" aria-label="Private" role="img">
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
            )}
            {activeViewId === v.id && isDirty && <span className="dot2" />}
            {/* Pin View is anyone's on the team; the rest its manager's. */}
            {activeViewId === v.id && isStaff && (
              <span
                className="vdots"
                title="View options"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewMenuAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
                }}
              >
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="6" r="1.5" />
                  <circle cx="12" cy="12" r="1.5" />
                  <circle cx="12" cy="18" r="1.5" />
                </svg>
              </span>
            )}
          </button>
          ),
        )}
        {/* Saving a view is the team's (calendar_views is staff only). */}
        {isStaff && (
          <span
            className="vadd"
            title="Save current layout as a new view, or add one of yours"
            onClick={() => setSaveModal({ mode: "create", initialName: "", offerMine: true })}
          >
            <svg viewBox="0 0 24 24">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
        )}
      </div>

      {viewMenu.shown && activeView && (
        <div
          className={`colpop on motion${viewMenu.isOpen ? " is-open" : ""}`}
          ref={viewMenuRef}
          style={{ width: scaled(180) }}
        >
          <div className="cp-b" style={{ padding: "4px 4px" }}>
            {/* Mine alone (phase216): pinned, it's after Main and where the
                table opens; another pinned here takes its place. */}
            <button
              type="button"
              className="cpr"
              disabled={setPinnedView.isPending}
              onClick={() => {
                setPinnedView.mutate(pinnedViewId === activeView.id ? null : activeView.id);
                setViewMenuAnchor(null);
              }}
            >
              <span className="cn">{pinnedViewId === activeView.id ? "Unpin View" : "Pin View"}</span>
            </button>
            {/* Public or private (phase200): its maker's to say. */}
            {(myViews ?? []).some((v) => v.id === activeView.id) && (
              <button
                type="button"
                className="cpr"
                disabled={setViewPrivate.isPending}
                onClick={() => {
                  setViewPrivate.mutate({ id: activeView.id, private: !activeView.private });
                  setViewMenuAnchor(null);
                }}
              >
                <span className="cn">{activeView.private ? "Make Public" : "Make Private"}</span>
              </button>
            )}
            {canManageView(activeView) && (
              <>
                <button
                  type="button"
                  className="cpr"
                  onClick={() => {
                    setSaveModal({ mode: "rename", initialName: activeView.name });
                    setViewMenuAnchor(null);
                  }}
                >
                  <span className="cn">Rename</span>
                </button>
                <button
                  type="button"
                  className="cpr"
                  onClick={() => {
                    setViewMenuAnchor(null);
                    handleDeleteView();
                  }}
                >
                  <span className="cn" style={{ color: "var(--rose)" }}>
                    {activeView.project_ids.length > 1 ? "Remove from This Project" : "Delete"}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="calbar">
        <div className="calnav">
          <button type="button" onClick={goPrev} title="Previous">
            <svg viewBox="0 0 24 24">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <button type="button" onClick={goNext} title="Next">
            <svg viewBox="0 0 24 24">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </div>
        <div className="calmonth">{monthLabel}</div>
        <div className="tray" role="group" aria-label="View">
          <button type="button" aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")}>
            Table
          </button>
          {/* As a Project's has (direct instruction, 2 Jan 2027). */}
          <button type="button" aria-pressed={viewMode === "timeline"} onClick={() => setViewMode("timeline")}>
            Timeline
          </button>
          {/* Board before Calendar (direct instruction, 13 Dec 2026). */}
          {isStaff && (
            <button type="button" aria-pressed={viewMode === "board"} onClick={() => setViewMode("board")}>
              Board
            </button>
          )}
          <button type="button" aria-pressed={viewMode === "calendar"} onClick={() => setViewMode("calendar")}>
            Calendar
          </button>
        </div>
        {/* After Calendar (direct instruction, 3 Dec 2026), and only once
            moved off the current month: there, it would do nothing. */}
        {awayFromToday && (
          <button className="btn sm" type="button" onClick={goToday}>
            Today
          </button>
        )}
        <div style={{ flex: 1 }} />
        {/* Its order, beside Filters (direct instruction, 15 Dec 2026). */}
        {/* Sort, Filters and Columns in one tray (direct instruction, 18 Dec
            2026). */}
        <div className="tray actions">
        {viewMode === "table" && <SortMenu sort={order} onChange={setSort} feedback={shownColumns} dateLabel="Planned Date" />}
        {/* Status, Language, Platform, Format, Media and Active/Archived in one
            Filters button at every width (direct instruction, 3 Dec 2026:
            less clutter). */}
        <FiltersMenu
            active={statusFilter.length !== ALL_STATUSES.length || languageFilter.length !== ALL_LANGUAGE_KEYS.length || collectionsShown !== null || platformFilter !== null || typeFilter !== "all" || formatFilter !== null || creativeFilter !== "all" || copyFilter !== "all" || showHidden || archiveMode !== "active"}
          >
            <div className="filters-row">
              <span className="filters-k">Status</span>
              <StatusFilterMenu value={viewMode === "board" ? boardStatuses : statusFilter} onChange={viewMode === "board" ? pickBoardStatuses : setStatusFilter} showHidden={showHidden} onShowHidden={isStaff ? setShowHidden : undefined} />
            </div>
            <div className="filters-row">
              <span className="filters-k">Language</span>
              <LanguageFilterMenu value={languageFilter} onChange={setLanguageFilter} clientId={thisProject?.client_id} />
            </div>
            <CollectionFilter posts={creatives} clientId={thisProject?.client_id} value={collectionsShown} onChange={setCollectionFilter} />
            <div className="filters-row">
              <span className="filters-k">Platform</span>
              <TickFilterMenu name="Platform" options={PLATFORM_OPTIONS} value={platformFilter} greyed={greyedPlatforms(formatFilter)} greyedWhy="None of its formats are ticked" onChange={setPlatformFilter} />
            </div>
            <div className="filters-row">
              <span className="filters-k">Format</span>
              <TickFilterMenu name="Format" options={SHAPE_OPTIONS} value={formatFilter} greyed={greyedShapes(platformFilter)} greyedWhy="Not on any platform ticked" onChange={setFormatFilter} />
            </div>
            <div className="filters-row">
              <span className="filters-k">Media</span>
              <select className="sort" value={typeFilter} aria-label="Media" onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}>
                {TYPE_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            {archiveSwitch && (
              <div className="filters-row">
                <span className="filters-k">Show</span>
                {archiveSwitch}
              </div>
            )}
            <div className="filters-row">
              <span className="filters-k">Creatives</span>
              <select className="sort" value={creativeFilter} aria-label="Creatives" onChange={(e) => setCreativeFilter(e.target.value as HasFilter)}>
                {HAS_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="filters-row">
              <span className="filters-k">Copy</span>
              <select className="sort" value={copyFilter} aria-label="Copy" onChange={(e) => setCopyFilter(e.target.value as HasFilter)}>
                {HAS_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </FiltersMenu>
        {viewMode === "table" && (
          <button
            className="btn sm colsbtn"
            type="button"
            ref={columnsBtnRef}
            aria-haspopup="dialog"
            aria-expanded={!!columnsPopoverAnchor}
            title={`Columns ${visibleColumnCount}/${totalColumnCount}`}
            aria-label={`Columns ${visibleColumnCount}/${totalColumnCount}`}
            onClick={() => {
              setColumnsOpened(true);
              setColumnsPopoverAnchor(columnsBtnRef.current!.getBoundingClientRect());
            }}
          >
            {/* Its icon, alone on a narrow window (buttons never wrap). */}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16M15 4v16" />
            </svg>
            <span className="fb-label">
              Columns {visibleColumnCount}/{totalColumnCount}
            </span>
          </button>
        )}
        </div>
        {viewMode !== "calendar" && isStaff && isDirty && (
          <>
          {/* Back as the view was (direct instruction: a way out of
              saving), as Discard Changes in its menu. */}
          <button type="button" className="btn sm" onClick={discardChanges}>
            Cancel
          </button>
          <span className="split">
            <button
              type="button"
              className="btn primary sm"
              onClick={() =>
                ownView(activeView)
                  ? persistView(activeView.name, "update")
                  : setSaveModal({ mode: "create", initialName: "" })
              }
            >
              {ownView(activeView) ? "Save" : "Save View"}
            </button>
            <button
              type="button"
              className="btn primary sm split-t"
              ref={saveDropdownBtnRef}
              onClick={() =>
                setSaveDropdownAnchor((prev) =>
                  prev ? null : saveDropdownBtnRef.current!.getBoundingClientRect(),
                )
              }
            >
              <svg viewBox="0 0 24 24">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {saveDropdown.shown && (
              <div
                className={`colpop on motion${saveDropdown.isOpen ? " is-open" : ""}`}
                ref={saveDropdownRef}
                style={{ width: scaled(210) }}
              >
                <div className="cp-b" style={{ padding: "4px 4px" }}>
                  {ownView(activeView) && (
                    <button
                      type="button"
                      className="cpr"
                      onClick={() => {
                        setSaveDropdownAnchor(null);
                        persistView(activeView.name, "update");
                      }}
                    >
                      <span className="cn">Save to &ldquo;{activeView.name}&rdquo;</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="cpr"
                    onClick={() => {
                      setSaveDropdownAnchor(null);
                      setSaveModal({ mode: "create", initialName: "" });
                    }}
                  >
                    <span className="cn">Save View</span>
                  </button>
                  <button
                    type="button"
                    className="cpr"
                    onClick={() => {
                      setSaveDropdownAnchor(null);
                      discardChanges();
                    }}
                  >
                    <span className="cn" style={{ color: "var(--rose)" }}>
                      Discard Changes
                    </span>
                  </button>
                </div>
              </div>
            )}
          </span>
          </>
        )}
      </div>

      {viewMode === "table" && isStaff && selected.size > 0 && (
        <div className="selectionbar">
          <span>{selected.size} selected</span>
          <div style={{ flex: 1 }} />
          <button type="button" className="btn sm" onClick={() => setSelected(new Set())}>
            Cancel
          </button>
          {/* One collection for every ticked post, or none (phase262, decided
              directly). */}
          <CollectionPicker
            className="btn sm"
            clientId={thisProject?.client_id}
            value={null}
            clearable
            disabled={setCollection.isPending}
            onChange={async (next) => {
              try {
                await setCollection.mutateAsync({ creativeIds: [...selected], collectionId: next?.id ?? null });
                setSelected(new Set());
              } catch {
                // Shown under the bar (setCollection.error).
              }
            }}
          >
            {setCollection.isPending ? "Saving…" : "Collection"}
          </CollectionPicker>
          {/* Duplicate (phase187, decided directly): each ticked post copied,
              "(Copy)" on its name, nothing made for it carried over. */}
          {!anyArchived && (
            <button
              type="button"
              className="btn sm"
              disabled={duplicateCreatives.isPending}
              onClick={async () => {
                try {
                  await duplicateCreatives.mutateAsync([...selected]);
                  setSelected(new Set());
                } catch {
                  // Shown under the bar (duplicateCreatives.error).
                }
              }}
            >
              {duplicateCreatives.isPending ? "Duplicating…" : "Duplicate"}
            </button>
          )}
          {anyActive && (
            <button type="button" className="btn sm" disabled={archiveCreatives.isPending} onClick={() => handleBulkArchive(true)}>
              {archiveCreatives.isPending && archiveCreatives.variables?.archived ? "Archiving…" : "Archive"}
            </button>
          )}
          {anyArchived && (
            <button type="button" className="btn sm" disabled={archiveCreatives.isPending} onClick={() => handleBulkArchive(false)}>
              {archiveCreatives.isPending && archiveCreatives.variables?.archived === false ? "Restoring…" : "Restore"}
            </button>
          )}
          <button
            type="button"
            className="btn sm danger"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            Permanently Delete
          </button>
        </div>
      )}
      {setCollection.error && <p className="autherr">{errorMessage(setCollection.error, "Couldn't save the collection")}</p>}
      {duplicateCreatives.error && (
        <p className="autherr">{errorMessage(duplicateCreatives.error, "Couldn't duplicate these posts")}</p>
      )}
      {archiveCreatives.error && (
        <p className="autherr">{errorMessage(archiveCreatives.error, "Couldn't update these posts")}</p>
      )}
      {confirmDeleteOpen && (
        <PermanentDeleteConfirm
          count={selected.size}
          isPending={deleteCreatives.isPending}
          error={deleteCreatives.error}
          onConfirm={handlePermanentDelete}
          onClose={() => setConfirmDeleteOpen(false)}
        />
      )}

      {draftRow && (
        <DraftEditBar
          blocked={
            visibleOrderedKeys.includes("creative")
              ? null
              : "Show the Post Name column to name the post"
          }
          problem={draft.problem}
          saving={draft.saving}
          onCancel={draftRow.onClose}
          onSave={draft.save}
        />
      )}

      {viewMode === "calendar" ? (
        <div key="calendar" className="inplace calbox">
          <ProjectCalendarGrid
            year={anchor.getFullYear()}
            month={anchor.getMonth()}
            creatives={creatives}
            filter={shownFilter}
            statuses={projectStatuses}
            artwork={artworkByCreative}
            thumbnails={thumbnailsByCreative}
          />
        </div>
      ) : viewMode === "board" ? (
        <ProjectBoard
          items={sections.flatMap((s) => s.items)}
          statuses={projectStatuses}
          delivery="scheduled"
          artwork={artworkByCreative}
          thumbnails={thumbnailsByCreative}
          onHover={enterPreview}
          onHoverEnd={scheduleHide}
          shown={boardStatuses}
          hidden={shownFilter.hidden}
          onOpen={({ c, dt }) => (dt ? router.push(`/creatives/${c.id}`) : setEditPost({ id: c.id, focus: "name" }))}
        />
      ) : weeks.length === 0 && ideas.length === 0 && !draftRow ? (
        <div className="empty">
          <b>Nothing scheduled</b>
          <span>
            {!hasAnyScheduled
              ? `Nothing scheduled in ${projectName} yet.${isStaff ? " Use New Post to write the first one." : ""}`
              : `No posts match these filters in ${monthLabel}.`}
          </span>
        </div>
      ) : viewMode === "timeline" ? (
        <div key="timeline" className="inplace">
          <ProjectTimeline
            // In date order whatever the Table's sort.
            items={[...weeks.flatMap((w) => w.items), ...ideas.map((c) => ({ c, dt: null }))]}
            posts={creatives}
            delivery="scheduled"
            month={anchor}
            statuses={projectStatuses}
            artwork={artworkByCreative}
            thumbnails={thumbnailsByCreative}
            previewing={hover?.creative.id ?? null}
            team={isStaff}
            toToday={focusPostId && !toToday ? null : toToday}
            onHover={enterVersion}
            onHoverEnd={scheduleHide}
            onOpen={({ c, dt }) => (dt ? router.push(`/creatives/${c.id}`) : setEditPost({ id: c.id, focus: "name" }))}
          />
        </div>
      ) : (
        <div className="tblwrap">
          <table className="tbl" style={{ width: tableWidth }}>
            <colgroup>
              {isStaff && <col style={{ width: CHECKBOX_COL_WIDTH * scale }} />}
              {columns.map((c) => (
                <col key={c.key} style={{ width: c.width }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {isStaff && (
                  <th className="skchk" style={{ left: 0 }}>
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                    />
                  </th>
                )}
                {columns.map((c) => {
                  const classes = [
                    c.key === "clientFeedback" || c.key === "internalFeedback" ? "feedback" : c.stickyClass,
                    c.draggable ? "dragcol" : "",
                    dragVisual.drag === c.key ? "dragging" : "",
                    c.draggable && dragVisual.drop === c.key && dragVisual.drag !== c.key ? `drop-${dragVisual.side}` : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <th
                      key={c.key}
                      data-col-key={c.key}
                      className={classes}
                      style={c.stickyClass ? { left: c.left } : undefined}
                      onMouseDown={c.draggable ? (e) => startColumnDrag(c.key, e) : undefined}
                    >
                      {/* The Columns window's grip (decided directly, 7 Dec 2026), on hover. */}
                      {c.draggable && <GripIcon className="th-grip" />}
                      {/* Planned Date, Post Name, Status and the feedback
                          columns sort the table
                          (direct instruction, 15 Dec 2026): the label, not
                          the heading, so it still drags. */}
                      {SORTABLE[c.key] ? (
                        <button
                          type="button"
                          className={`th-sort${order.key === SORTABLE[c.key] ? " on" : ""}`}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={() => sortBy(SORTABLE[c.key]!)}
                          title={`Sort by ${c.label}`}
                          aria-label={`Sort by ${c.label}`}
                        >
                          {c.label}
                          <SortArrow dir={order.key === SORTABLE[c.key] ? order.dir : null} />
                        </button>
                      ) : (
                        c.label
                      )}
                      {(feedbackSub(c.key) ?? c.sub) && <small>{feedbackSub(c.key) ?? c.sub}</small>}
                      {c.draggable && (
                        <span
                          className="grip"
                          onMouseDown={(e) => startColumnResize(c.key, c.width, e)}
                        />
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {draftRow && (
                <tr className="draft" data-draft="">
                  {isStaff && <td className="skchk" style={{ left: 0 }} />}
                  {!narrow && (
                    <td className="sk1" style={{ left: skOffset }}>
                      <span className="tdim">—</span>
                    </td>
                  )}
                  <td className={narrow ? "sk2 skfirst" : "sk2"} style={{ left: dateLeft + skOffset }}>
                    <DraftField draft={draft} field="date" />
                  </td>
                  {!narrow && (
                    <td className="sk3" style={{ left: (WEEK_W + DATE_W) * scale + skOffset }}>
                      <span className="tdim">—</span>
                    </td>
                  )}
                  {visibleOrderedKeys.map((key) => {
                    // Every column the window's Brief and Content can fill
                    // (direct instruction: Slides, VO, Text on Image,
                    // Caption/Copy and Alt Text too), and the pill it'll get.
                    const field = DRAFT_FIELDS[key] ?? null;
                    return (
                      <td key={key} className={field && WIDE_DRAFT.has(field) ? "cellw" : undefined}>
                        {field ? <DraftField draft={draft} field={field} /> : null}
                      </td>
                    );
                  })}
                </tr>
              )}
              {sections.map(({ key: sectionKey, days, flat, items }) => (
                <Fragment key={sectionKey}>
                  {flat ? null : !days ? (
                    <tr className="wkband ideaband">
                      <td colSpan={columns.length + (isStaff ? 1 : 0)}>
                        <span className="bandin">
                          No Scheduled Date
                          <span className="cnt">
                            {items.length} Idea{items.length === 1 ? "" : "s"}
                          </span>
                        </span>
                      </td>
                    </tr>
                  ) : (
                    <tr className="wkband">
                      <td colSpan={columns.length + (isStaff ? 1 : 0)}>
                        <span className="bandin">
                          Week {isoWeekNumber(days[0])}
                          <span className="rng">
                            {days[0].getDate()} {MONTH_ABBR[days[0].getMonth()]} –{" "}
                            {days[6].getDate()} {MONTH_ABBR[days[6].getMonth()]}
                          </span>
                          <span className="cnt">{items.length} scheduled</span>
                        </span>
                      </td>
                    </tr>
                  )}
                  {items.map(({ c, dt }) => {
                    const color = stageColor(c.stage, c.exception);
                    const status = projectStatuses?.find((s) => s.id === c.status_id);
                    const rowClasses = [
                      // Not going ahead, in any stage; else signed off.
                      isCancelled(c.stage, status) || (c.status_id && hiddenStatuses?.has(c.status_id))
                        ? "is-cancelled"
                        : bandOf(c.stage, c.exception) === "approved"
                          ? "is-done"
                          : "",
                      dt && dateKey(dt) === todayKey ? "istoday" : "",
                      // Marked among the active, with All showing.
                      archiveMode === "all" && c.archived_at ? "is-archived" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <tr
                        data-row=""
                        data-post={c.id}
                        className={rowClasses}
                        key={c.id}
                        // An Idea isn't on the Review page (direct instruction):
                        // its Edit window opens here instead.
                        onClick={() => (dt ? router.push(`/creatives/${c.id}`) : setEditPost({ id: c.id, focus: "name" }))}
                        // Warmed while the pointer rests here, so its page
                        // and Edit window open quicker.
                        onMouseEnter={() => prefetchPost.start(c.id)}
                        onMouseLeave={prefetchPost.stop}
                      >
                        {isStaff && (
                          <td className="skchk" style={{ left: 0 }} onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`Select ${c.name}`}
                              checked={selected.has(c.id)}
                              onChange={() => toggleSelected(c.id)}
                            />
                          </td>
                        )}
                        {!narrow && (
                          <td className="sk1" style={{ left: skOffset }}>
                            {dt ? isoWeekNumber(dt) : <span className="tdim">—</span>}
                          </td>
                        )}
                        {/* Past its date and not live: red (direct instruction). */}
                        <td className={`sk2${narrow ? " skfirst" : ""}${isOverdue(c) ? " tlate" : ""}`} style={{ left: dateLeft + skOffset }}>
                          {!dt ? (
                            isStaff && (
                              <button type="button" className="tpending-btn" title="Give it a Planned Date" onClick={pickDate(c, "date")}>
                                Add Date
                                {/* The Add buttons' small diagonal arrow (direct instruction). */}
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <path d="M7 17L17 7M9 7h8v8" />
                                </svg>
                              </button>
                            )
                          ) : isStaff ? (
                            <button type="button" className="tdate-btn" title="Change the date" onClick={pickDate(c, "date")}>
                              {dt.getDate()} {MONTH_ABBR[dt.getMonth()]} {String(dt.getFullYear()).slice(2)}
                            </button>
                          ) : (
                            <>
                              {dt.getDate()} {MONTH_ABBR[dt.getMonth()]} {String(dt.getFullYear()).slice(2)}
                            </>
                          )}
                          {/* The day and week under it, on a narrower window. */}
                          {narrow && dt && (
                            <small className="tdatesub">
                              {DAY_ABBR[(dt.getDay() + 6) % 7]} · W{isoWeekNumber(dt)}
                            </small>
                          )}
                        </td>
                        {!narrow && (
                          <td className="sk3" style={{ left: (WEEK_W + DATE_W) * scale + skOffset }}>
                            {dt ? DAY_ABBR[(dt.getDay() + 6) % 7] : <span className="tdim">—</span>}
                          </td>
                        )}
                        {visibleOrderedKeys.map((key) => {
                          const exp = expectedContent(postFormats(c));
                          switch (key) {
                            // Its collection (phase262, decided directly): the same.
                            case "collection":
                              return (
                                <td key={key}>
                                  {isStaff ? (
                                    <CollectionPicker
                                      className={`colncell${c.collection ? "" : " none"}`}
                                      label={c.collection ? `Collection of ${c.name}: ${c.collection.name}` : `Collection of ${c.name}`}
                                      clientId={thisProject?.client_id}
                                      value={c.collection}
                                      disabled={setCollection.isPending}
                                      onChange={(next) => setCollection.mutate({ creativeIds: [c.id], collectionId: next?.id ?? null })}
                                    >
                                      {c.collection ? <CollectionPill name={c.collection.name} /> : "+ Add"}
                                    </CollectionPicker>
                                  ) : c.collection ? (
                                    <CollectionPill name={c.collection.name} />
                                  ) : (
                                    <span className="tdim">—</span>
                                  )}
                                </td>
                              );
                            // Its language (phase187, decided directly): the team picks it
                            // here as on its Brief; a client reads it.
                            case "language":
                              return (
                                <td key={key}>
                                  {isStaff ? (
                                    <select
                                      className="tlang"
                                      aria-label={`Language of ${c.name}`}
                                      value={c.language ?? ""}
                                      disabled={setLanguage.isPending}
                                      onClick={(e) => e.stopPropagation()}
                                      onChange={(e) => setLanguage.mutate({ creativeId: c.id, language: e.target.value || null })}
                                    >
                                      <LanguageOptions clientId={thisProject?.client_id} />
                                    </select>
                                  ) : c.language ? (
                                    c.language
                                  ) : (
                                    <span className="tdim">—</span>
                                  )}
                                </td>
                              );
                            case "liveDate": {
                              // Its live date (phase208): entered by the team in
                              // the post's window, or found on Instagram. Asked
                              // for once the post's Approved.
                              const live = liveDates?.get(c.id);
                              return (
                                <td key={key}>
                                  {live ? (
                                    isStaff && live.source !== "instagram" ? (
                                      <button
                                        type="button"
                                        className="tdate-btn"
                                        title="Change the Live Date"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          fill(c, "liveDate").onFill?.();
                                        }}
                                      >
                                        {liveDay(live.live_at)}
                                      </button>
                                    ) : (
                                      <span title={live.source === "instagram" ? "Found on the client's Instagram" : undefined}>{liveDay(live.live_at)}</span>
                                    )
                                  ) : (
                                    <MissingContent expected={c.stage >= STAGE.review && c.stage !== STAGE.cancelled} {...fill(c, "liveDate")} />
                                  )}
                                </td>
                              );
                            }
                            case "time":
                              return (
                                <td key={key}>
                                  {!dt ? (
                                    <span className="tdim">—</span>
                                  ) : isStaff ? (
                                    <button type="button" className="tdate-btn tdim" title="Change the time" onClick={pickDate(c, "time")}>
                                      {timeOf(dt)}
                                    </button>
                                  ) : (
                                    <span className="tdim">{timeOf(dt)}</span>
                                  )}
                                </td>
                              );
                            case "status":
                              return (
                                <td key={key}>
                                  {!dt ? (
                                    <span className="stg idea">
                                      <span className="no">0.</span>
                                      {IDEA.label}
                                    </span>
                                  ) : (
                                    isStaff ? (
                                      <StagePillMenu post={c} statuses={projectStatuses} delivery="scheduled" color={color} />
                                    ) : (
                                      <span className="stg" style={{ background: color }}>
                                        {c.exception ? (
                                          exceptionLabel(c.exception)
                                        ) : (
                                          <>
                                            <span className="no">{c.stage}.</span>
                                            {stageLabel(c.stage, "scheduled")}
                                          </>
                                        )}
                                      </span>
                                    )
                                  )}
                                </td>
                              );
                            case "type":
                              return (
                                <td key={key}>
                                  {/* None yet (phase114): Add Format for the
                                      team, opening the post at the picker. */}
                                  {postFormats(c).length ? (
                                    <FormatChips ids={postFormats(c)} sizes={c.sizes} />
                                  ) : (
                                    <MissingContent expected {...fill(c, "format")} />
                                  )}
                                </td>
                              );
                            case "slides":
                              return (
                                <td key={key}>
                                  {c.slide_count ? c.slide_count : <MissingContent expected={exp.slides} {...fill(c, "slides")} />}
                                </td>
                              );
                            case "lead":
                              return (
                                <td key={key}>
                                  {/* Everyone on the post (phase87), one a line, each with
                                      their role on the project if set. */}
                                  {c.team.length ? (
                                    <>
                                      <span className="teamcell">
                                        {c.team.map((t) => (
                                          <span className="lead" key={t.id}>
                                            {t.name}
                                            {roles?.[t.id] && <span className="lead-role">({roles[t.id]})</span>}
                                          </span>
                                        ))}
                                      </span>
                                      {/* As the Post Name's (direct instruction, 8 Dec 2026). */}
                                      {isStaff && (
                                        <span className="cc-after">
                                          <EditContent onFill={fill(c, "team").onFill} label="Team" />
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <MissingContent expected={true} {...fill(c, "team")} />
                                  )}
                                </td>
                              );
                            case "creative":
                              return (
                                <td key={key}>
                                  <button
                                    type="button"
                                    className="pname"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (dt) router.push(`/creatives/${c.id}`);
                                      else setEditPost({ id: c.id, focus: "name" });
                                    }}
                                  >
                                    {c.name}
                                  </button>
                                  {isStaff && (
                                    <span className="cc-after">
                                      <EditContent onFill={fill(c, "name").onFill} label="Post Name" />
                                    </span>
                                  )}
                                </td>
                              );
                            case "concept":
                              return (
                                <td key={key} className="cellw">
                                  {/* The references are under Notes for Designer
                                      for the team (direct instruction); a client,
                                      who has no Notes column, still reads them here. */}
                                  {c.concept || (!isStaff && c.reference_urls?.length) ? (
                                    <span className="copyc">
                                      {c.concept && (
                                        <ClampText expanded={expandedRow === c.id} onToggle={() => toggleRow(c.id)}>
                                          {/* Laid out for reading when opened (direct instruction). */}
                                          {expandedRow === c.id ? <ConceptText text={c.concept} /> : c.concept}
                                        </ClampText>
                                      )}
                                      {!isStaff && <ReferenceLinks urls={c.reference_urls ?? []} preview />}
                                      {/* After the references, so a long concept's
                                          Read more stays with it. */}
                                      {(isStaff || (iApprove && canApproveConcept(c))) && (
                                        <span className="cc-after">
                                          {isStaff && <EditContent onFill={fill(c, "concept").onFill} label="Concept" />}
                                          {/* Approve Concept (phase115): anyone, the
                                              client too, while it's in Concept. */}
                                          {iApprove && canApproveConcept(c) && <ApproveConceptButton creativeId={c.id} />}
                                        </span>
                                      )}
                                    </span>
                                  ) : (
                                    <MissingContent expected={true} {...fill(c, "concept")} />
                                  )}
                                </td>
                              );
                            case "approach":
                              return (
                                <td key={key} className="cellw">
                                  {c.approach_notes?.length ? (
                                    <span className="copyc">
                                      <ClampText
                                        expanded={expandedRow === c.id}
                                        onToggle={() => toggleRow(c.id)}
                                        after={
                                          // Copying is the team's (direct instruction: a client has no Copy).
                                          isStaff && (
                                            <CopyCaptionChip
                                              caption={c.approach_notes.map((a) => `• ${a}`).join("\n")}
                                              title="Copy the WIIFM Direction, one point a line"
                                            />
                                          )
                                        }
                                      >
                                        {c.approach_notes.map((a) => `• ${a}`).join("\n")}
                                      </ClampText>
                                    </span>
                                  ) : (
                                    <MissingContent expected={true} {...fill(c, "copy")} />
                                  )}
                                </td>
                              );
                            case "notes":
                              return notesCell(c, key);
                            case "voiceover": {
                              // A video post's VO script (phase88), on the post itself.
                              const vo = c.voiceover?.trim();
                              const voVersions = productionVersions?.[c.id]?.voiceover ?? [];
                              return (
                                <td key={key} className="cellw">
                                  {vo ? (
                                    <span className="copyc">
                                      {/* Its version (phase120), as the Caption's. */}
                                      {voVersions[0] && <span className="cc-v">V{voVersions[0].versionNo}</span>}
                                      <ClampText
                                        expanded={expandedRow === c.id}
                                        onToggle={() => toggleRow(c.id)}
                                        after={<EditContent onFill={fill(c, "voiceover").onFill} label="VO" />}
                                      >
                                        {vo}
                                      </ClampText>
                                      <EarlierVersions label="VO" rows={voVersions.map((v) => ({ versionNo: v.versionNo, text: v.body }))} />
                                    </span>
                                  ) : (
                                    <MissingContent expected={exp.voiceover} {...fill(c, "voiceover")} />
                                  )}
                                </td>
                              );
                            }
                            case "artwork": {
                              // The latest version in a small phone, the thumbnail
                              // first (phase118), its file name under it. A video
                              // with no thumbnail yet: Add Thumbnail, for the team
                              // (direct instruction).
                              const art = artworkByCreative?.[c.id];
                              const addThumb =
                                isStaff && hasVideoFormat(postFormats(c)) && !thumbnailsByCreative?.[c.id] && !c.artwork_removed_at ? (
                                  <MissingContent expected {...fill(c, "thumbnail")} />
                                ) : null;
                              // Its final asset's link, once added (phase126): Open
                              // Asset, for the team; in its own column while
                              // that shows, as its thumbnail's is.
                              const asset = isStaff && !columnShown("finalAsset") && assetLinks?.[c.id] ? <OpenAsset url={assetLinks[c.id]} /> : null;
                              // And its final thumbnail's (phase198): the two
                              // stacked after Update (decided directly, 7 Dec 2026).
                              // With no link, Frank's own latest thumbnail to
                              // download (decided directly, 7 Dec 2026).
                              const thumbLink =
                                isStaff && !columnShown("finalThumbnail") && (thumbLinks?.[c.id] || (hasVideoFormat(postFormats(c)) && thumbnailsByCreative?.[c.id])) ? (
                                  <FinalThumbnail url={thumbLinks?.[c.id]} asset={thumbnailsByCreative?.[c.id]} />
                                ) : null;
                              const finals =
                                asset || thumbLink ? (
                                  <span className="cc-finals">
                                    {asset}
                                    {thumbLink}
                                  </span>
                                ) : null;
                              // Under it, with the other cells' buttons: Edit for
                              // the team (direct instruction), opening the post at
                              // its artwork, then Add Thumbnail, then Final Asset and Final
                              // Thumbnail stacked.
                              const after =
                                isStaff || finals ? (
                                  <span className="cc-after">
                                    {isStaff && <EditContent onFill={fill(c, "artwork").onFill} label={artworkNoun(postFormats(c), c.slide_count)} />}
                                    {addThumb}
                                    {finals}
                                  </span>
                                ) : null;
                              return (
                                <td
                                  key={key}
                                  // Its preview on hover with or without artwork, the
                                  // empty phone for none (13 Dec 2026).
                                  className="artcell-td"
                                  onMouseEnter={(e) => enterPreview(c, e.currentTarget)}
                                  onMouseLeave={scheduleHide}
                                >
                                  {art ? (
                                    <ArtworkCell artwork={art} thumbnail={thumbnailsByCreative?.[c.id]} after={after} format={c.format} sizes={c.sizes} />
                                  ) : (
                                    // None yet: the small device, empty, above its
                                    // Add (13 Dec 2026); a words-only post has none.
                                    exp.artwork ? (
                                      <EmptyArtworkCell format={c.format} sizes={c.sizes} removed={!!c.artwork_removed_at}>
                                        <span className="artadds">
                                          <MissingContent expected={!c.artwork_removed_at} {...fill(c, "artwork")} />
                                          {addThumb}
                                          {finals}
                                        </span>
                                      </EmptyArtworkCell>
                                    ) : (
                                      <span className="artadds">
                                        <MissingContent expected={false} {...fill(c, "artwork")} />
                                        {addThumb}
                                        {finals}
                                      </span>
                                    )
                                  )}
                                </td>
                              );
                            }
                            case "finalAsset":
                              return (
                                <td key={key} className="cellw">
                                  <FinalLinkCell url={assetLinks?.[c.id]} label="Final Asset" onFill={fill(c, "finalAsset").onFill} />
                                </td>
                              );
                            case "finalThumbnail": {
                              const video = hasVideoFormat(postFormats(c));
                              return (
                                <td key={key} className="cellw">
                                  <FinalLinkCell
                                    url={thumbLinks?.[c.id]}
                                    label="Final Thumbnail"
                                    onFill={fill(c, "finalThumbnail").onFill}
                                    expected={video}
                                    asset={video ? thumbnailsByCreative?.[c.id] : null}
                                  />
                                </td>
                              );
                            }
                            case "thumbnailText": {
                              // A video's words on its thumbnail (phase118), in
                              // the table as in the window (direct instruction,
                              // 9 Dec 2026). A dash for anything not video.
                              if (!hasVideoFormat(postFormats(c))) return <td key={key}><span className="tdim">—</span></td>;
                              const thumbVersions = productionVersions?.[c.id]?.thumbnail_text ?? [];
                              return (
                                <td key={key} className="cellw">
                                  {c.thumbnail_text?.trim() ? (
                                    <span className="copyc">
                                      {thumbVersions[0] && <span className="cc-v">V{thumbVersions[0].versionNo}</span>}
                                      <ClampText
                                        expanded={expandedRow === c.id}
                                        onToggle={() => toggleRow(c.id)}
                                        after={<EditContent onFill={fill(c, "thumbnailText").onFill} label="Thumbnail Text" />}
                                      >
                                        {c.thumbnail_text}
                                      </ClampText>
                                      <EarlierVersions
                                        label="Thumbnail Text"
                                        rows={(isStaff ? thumbVersions : []).map((v) => ({ versionNo: v.versionNo, text: v.body, node: v.body }))}
                                      />
                                    </span>
                                  ) : (
                                    <MissingContent expected {...fill(c, "thumbnailText")} />
                                  )}
                                </td>
                              );
                            }
                            case "imageOnText": {
                              // On the post itself (phase57), not versioned.
                              const lines = (c.slide_text ?? []).filter((t) => t.trim());
                              const slideVersions = productionVersions?.[c.id]?.slide_text ?? [];
                              return (
                                <td key={key} className="cellw">
                                  {lines.length ? (
                                    <span className="copyc">
                                      {slideVersions[0] && <span className="cc-v">V{slideVersions[0].versionNo}</span>}
                                      <ClampText
                                        expanded={expandedRow === c.id}
                                        onToggle={() => toggleRow(c.id)}
                                        after={<EditContent onFill={fill(c, "imageOnText").onFill} label="Text on Image" />}
                                      >
                                        <SlideTextCell texts={c.slide_text ?? []} slideCount={c.slide_count} />
                                      </ClampText>
                                      <EarlierVersions

                                        label="Text on Image"

                                        // The team's only, as Caption's (decided directly).
                                        rows={(isStaff ? slideVersions : []).map((v) => ({

                                          versionNo: v.versionNo,

                                          text: v.slides.filter((t) => t.trim()).join(" · "),

                                          node: <SlideTextCell texts={v.slides} slideCount={c.slide_count} />,

                                        }))}

                                      />
                                    </span>
                                  ) : (
                                    <MissingContent expected={exp.imageText} {...fill(c, "imageOnText")} />
                                  )}
                                </td>
                              );
                            }
                            case "altText": {
                              // The latest copy version's Alt Text (direct instruction:
                              // its own column after Copy, with Copy Alt Text).
                              const alt = copyVersionsByCreative?.[c.id]?.[0]?.fields?.alt?.trim();
                              return (
                                <td key={key} className="cellw">
                                  {alt ? (
                                    <span className="copyc">
                                      <ClampText
                                        expanded={expandedRow === c.id}
                                        onToggle={() => toggleRow(c.id)}
                                        after={
                                          <>
                                            {isStaff && <CopyCaptionChip caption={alt} title="Copy the Alt Text" />}
                                            <EditContent onFill={fill(c, "alt").onFill} label="Alt Text" />
                                          </>
                                        }
                                      >
                                        {alt}
                                      </ClampText>
                                    </span>
                                  ) : (
                                    <MissingContent expected={exp.alt} {...fill(c, "alt")} />
                                  )}
                                </td>
                              );
                            }
                            case "captionA":
                            case "captionB":
                            case "captionC":
                            case "headlineA":
                            case "headlineB":
                            case "headlineC":
                            case "headlineD":
                            case "headlineE":
                            case "captionD":
                            case "captionE":
                            case "captionF":
                            case "captionG":
                            case "captionH":
                            case "captionI":
                            case "captionJ":
                            case "headlineF":
                            case "headlineG":
                            case "headlineH":
                            case "headlineI":
                            case "headlineJ": {
                              // One of a Meta ad's variants, from its latest copy:
                              // as Caption/Copy is, its Copy button and its
                              // earlier versions on hover (direct instruction,
                              // 11 Dec 2026).
                              const field = VARIANT_FIELDS[key];
                              const latest = copyVersionsByCreative?.[c.id]?.[0];
                              const text = (latest?.fields?.[field] ?? "").trim();
                              const name = allColumnDefs[key]?.label ?? key;
                              // Past this ad's own number (phase224): a dash.
                              const counts = variantCountsOf(c);
                              const within = key.startsWith("caption")
                                ? CAPTION_VARIANTS.indexOf(field) < counts.captions
                                : HEADLINE_VARIANTS.indexOf(field) < counts.headlines;
                              const variantRows = (copyVersionsByCreative?.[c.id] ?? [])
                                .map((v) => ({ versionNo: v.versionNo, text: (v.fields?.[field] ?? "").trim() }))
                                .filter((v) => v.text);
                              return (
                                <td key={key} className="cellw">
                                  {latest && text && within ? (
                                    <span className="copyc">
                                      <span className="cc-v">V{latest.versionNo}</span>
                                      <ClampText
                                        expanded={expandedRow === c.id}
                                        onToggle={() => toggleRow(c.id)}
                                        after={
                                          <>
                                            {isStaff && <CopyCaptionChip caption={text} title={`Copy ${name}, paragraphs and all`} />}
                                            <EditContent onFill={fill(c, `copy:${field}`).onFill} label={name} />
                                          </>
                                        }
                                      >
                                        {text}
                                      </ClampText>
                                      {isStaff && variantRows.length > 1 && (
                                        <span
                                          className="cc-n"
                                          onMouseEnter={(e) => handleCopyEnter(name, variantRows, e.currentTarget)}
                                          onMouseLeave={scheduleCopyHide}
                                        >
                                          +{variantRows.length - 1} earlier
                                        </span>
                                      )}
                                    </span>
                                  ) : (
                                    <MissingContent expected={hasCopyVariants(postFormats(c)) && within} {...fill(c, `copy:${field}`)} addLabel={name} />
                                  )}
                                </td>
                              );
                            }
                            case "postCopy": {
                              const rows = versionRows(copyVersionsByCreative?.[c.id], postFormats(c));
                              const latest = rows[0];
                              const label = "Caption/Copy";
                              return (
                                <td key={key} className="cellw">
                                  {latest ? (
                                    <span className="copyc">
                                      <span className="cc-v">V{latest.versionNo}</span>
                                      <ClampText
                                        expanded={expandedRow === c.id}
                                        onToggle={() => toggleRow(c.id)}
                                        after={
                                          <>
                                            {isStaff && <CopyCaptionChip caption={latest.text} title="Copy it, paragraphs and all" />}
                                            <EditContent onFill={fill(c, "copy").onFill} label={copyNoun(postFormats(c))} />
                                          </>
                                        }
                                      >
                                        {latest.node}
                                      </ClampText>
                                      {/* Earlier versions on hover, on this label alone, so
                                          reaching for Read more doesn't open them. */}
                                      {/* The team's only: a client sees the latest copy alone,
                                          as on the post's page (decided directly). */}
                                      {isStaff && rows.length > 1 && (
                                        <span
                                          className="cc-n"
                                          onMouseEnter={(e) => handleCopyEnter(label, rows, e.currentTarget)}
                                          onMouseLeave={scheduleCopyHide}
                                        >
                                          +{rows.length - 1} earlier
                                        </span>
                                      )}
                                    </span>
                                  ) : (
                                    <MissingContent expected={exp.copy} {...fill(c, "copy")} />
                                  )}
                                </td>
                              );
                            }
                            case "internalFeedback":
                            case "clientFeedback":
                              // Each with who and when, Read more, and Show All
                              // (direct instruction).
                              return (
                                <td key={key} className="cellw">
                                  <FeedbackCell
                                    feedback={(key === "internalFeedback" ? internalFeedback : latestFeedback)?.[c.id]}
                                    expanded={expandedRow === c.id}
                                    onToggle={() => toggleRow(c.id)}
                                    tone={key === "clientFeedback" ? "client" : undefined}
                                    // Add Feedback (direct instruction): a client's only,
                                    // into the post's comment box, while they can comment
                                    // (Concept or Client Review, phase168).
                                    // Internal Feedback's, the team's, always (direct
                                    // instruction, 8 Dec 2026): straight to the comments.
                                    add={
                                      (key === "clientFeedback" && !isStaff && !c.archived_at && (c.stage === 1 || c.stage === 4)) ||
                                      (key === "internalFeedback" && isStaff && !c.archived_at)
                                        ? { href: `/creatives/${c.id}?compose=1`, label: "Add Feedback" }
                                        : undefined
                                    }
                                    // And written in the cell itself (direct instruction).
                                    writeFor={
                                      key === "clientFeedback" && !isStaff && !c.archived_at && (c.stage === 1 || c.stage === 4) ? c.id : undefined
                                    }
                                    // With the green Approve Concept beside it while a
                                    // concept waits (direct instruction).
                                    beside={
                                      key === "clientFeedback" && !isStaff && iApprove && canApproveConcept(c) ? (
                                        <ApproveConceptButton creativeId={c.id} />
                                      ) : undefined
                                    }
                                  />
                                </td>
                              );
                            default: {
                              const customCol = customColumnByKey.get(key);
                              if (!customCol) return null;
                              return (
                                <td key={key} className="cellw">
                                  <CxValueCell
                                    column={customCol}
                                    value={c.cx?.[customCol.key] ?? null}
                                    expanded={expandedRow === c.id}
                                    onToggle={() => toggleRow(c.id)}
                                    onFill={fill(c, `cx:${customCol.key}`).onFill}
                                  />
                                </td>
                              );
                            }
                          }
                        })}
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Not under the Board (direct instruction, 13 Dec 2026): its columns
          already name the stages. Nor the Timeline, whose posts do. */}
      <div className="callegend" hidden={viewMode === "board" || viewMode === "timeline"}>
        <span>
          <i style={{ background: IDEA.color }} />
          0. {IDEA.label}
        </span>
        {Array.from({ length: STAGE_COUNT }, (_, i) => i + 1).map((stage) => (
          <span key={stage}>
            <i style={{ background: stageColor(stage, null) }} />
            {stage}. {stageLabel(stage, "scheduled")}
          </span>
        ))}
      </div>

      {columnsPop.shown && (
        <ColumnsPopover
          anchorRect={columnsPop.shown}
          isOpen={columnsPop.isOpen}
          columns={resolvedOrder.map((key) => ({
            key,
            label: allColumnDefs[key].label,
            typeLabel: columnTypeLabel(key, customColumnByKey.get(key)),
          }))}
          onReorder={setColumnOrder}
          onRename={canAddColumns ? (key, label) => renameColumn.mutate({ key, label }) : undefined}
          onRemove={
            canAddColumns
              ? (key) => {
                  setColumnsPopoverAnchor(null);
                  setDeletingColumn({ key, label: allColumnDefs[key]?.label ?? "this column" });
                }
              : undefined
          }
          canRemove={(key) => key.startsWith("cx:")}
          madeBy={(key) => {
            const col = customColumnByKey.get(key);
            if (!col) return "Frank";
            const { id, otherwise } = columnMaker(col, typeAdded);
            return (id && makers.data?.get(id)) || (id && makers.isLoading ? "" : otherwise);
          }}
          // Where each of the project's own columns shows in a post's
          // window (phase206, decided directly 9 Dec 2026); its type's
          // place again stores nothing, so the type's later changes reach it.
          sectionOf={
            canAddColumns
              ? (key) => {
                  const col = key.startsWith("cx:") ? customColumnByKey.get(key) : undefined;
                  return col ? fieldSectionOf(col, typeAdded) : null;
                }
              : undefined
          }
          onSection={
            canAddColumns
              ? (key, section) => {
                  const col = customColumnByKey.get(key);
                  if (!col) return;
                  const inherited = fieldSectionOf({ ...col, modal_section: null }, typeAdded);
                  setColumnSection.mutate({ columnId: col.id, section: section === inherited ? null : section });
                }
              : undefined
          }
          visibility={columnVisibility}
          frozenCount={FROZEN_COLUMNS.length}
          footer={
            canAddColumns ? (
              <AddColumnForm
                onAdd={async (column) => {
                  const id = await createColumn.mutateAsync({ ...column, position: customColumns.length });
                  // Into this table's arrangement, so it's a change to
                  // save: Save on a saved view, Save View on the
                  // Main Table (direct instruction).
                  setColumnOrder([...resolvedOrder, `cx:${id}`]);
                  setAddedColumns((keys) => [...keys, `cx:${id}`]);
                }}
              />
            ) : undefined
          }
          onToggle={(key) =>
            setColumnVisibility((prev) => ({ ...prev, [key]: prev[key] === false }))
          }
          onToggleAll={(checked) =>
            setColumnVisibility((prev) => {
              const next = { ...prev };
              for (const col of toggleableColumns) next[col.key] = checked;
              return next;
            })
          }
          onClose={() => {
            setColumnsPopoverAnchor(null);
            if (addedColumns.some((k) => knownColumn.has(k)) && !activeView) setSaveModal({ mode: "create", initialName: "" });
          }}
        />
      )}

      {deletingColumn && (
        <ConfirmDialog
          title="Delete Column?"
          message={`${deletingColumn.label} goes from this project's table for everyone, with what's filled in under it. The standard columns can only be hidden.`}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={deleteColumn.isPending}
          error={deleteColumn.error}
          errorFallback="Couldn't delete the column"
          onConfirm={async () => {
            try {
              await deleteColumn.mutateAsync(deletingColumn.key.slice(3));
              setColumnOrder((order) => order.filter((k) => k !== deletingColumn.key));
              setAddedColumns((keys) => keys.filter((k) => k !== deletingColumn.key));
              setDeletingColumn(null);
            } catch {
              // Shown in the window (deleteColumn.error), which stays open.
            }
          }}
          onClose={() => {
            deleteColumn.reset();
            setDeletingColumn(null);
          }}
        />
      )}

      {datePick && (
        <DatePopover
          creativeId={datePick.c.id}
          name={datePick.c.name}
          anchorRect={datePick.rect}
          delivery="scheduled"
          value={datePick.c.scheduled_at ?? ""}
          focus={datePick.focus}
          onClose={() => setDatePick(null)}
        />
      )}
      {editPost && (
        <EditPostWindow creativeId={editPost.id} focus={editPost.focus} onClose={() => setEditPost(null)} />
      )}

      {hover && (
        <CreativePreviewPopover
          key={`${hover.creative.id}-${hover.version ?? "latest"}`}
          creative={hover.creative}
          anchorRect={hover.rect}
          version={hover.version}
          clear={hover.clear}
          // Once the table's own have loaded; until then the preview asks.
          hint={
            artworkByCreative && thumbnailsByCreative
              ? {
                  artwork: atVersion(artworkByCreative[hover.creative.id], hover.version),
                  thumbnail: thumbnailsByCreative[hover.creative.id],
                  copyFields: copyVersionsByCreative?.[hover.creative.id]?.[0]?.fields,
                }
              : undefined
          }
          onMouseEnter={cancelHide}
          onMouseLeave={scheduleHide}
        />
      )}

      {copyHover && (
        <CopyVersionHistoryPopover
          label={copyHover.label}
          rows={copyHover.rows}
          anchorRect={copyHover.rect}
          onMouseEnter={cancelCopyHide}
          onMouseLeave={scheduleCopyHide}
        />
      )}

      {saveModal && (
        <SaveViewModal
          mode={saveModal.mode}
          initialName={saveModal.initialName}
          existingNames={(savedViews ?? [])
            .filter((v) => v.id !== activeViewId)
            .map((v) => v.name)}
          submitError={
            addViewHere.error
              ? errorMessage(addViewHere.error, "Couldn't add that view")
              : createView.error
              ? errorMessage(createView.error, "Couldn't save this view")
              : updateView.error
                ? errorMessage(updateView.error, "Couldn't save this view")
                : renameView.error
                  ? errorMessage(renameView.error, "Couldn't rename this view")
                  : null
          }
          isSaving={createView.isPending || updateView.isPending || renameView.isPending}
          onCancel={() => setSaveModal(null)}
          onSave={(name, isPrivate) =>
            saveModal.mode === "rename" && activeView
              ? renameView.mutate({ id: activeView.id, name }, { onSuccess: () => setSaveModal(null) })
              : persistView(name, "create", isPrivate)
          }
          myViews={
            saveModal.offerMine
              ? (myViews ?? []).filter((v) => v.table_type === "scheduled" && !v.project_ids.includes(projectId))
              : undefined
          }
          adding={addViewHere.isPending ? (addViewHere.variables?.viewId ?? null) : null}
          onAddExisting={async (viewId) => {
            const view = (myViews ?? []).find((v) => v.id === viewId);
            try {
              await addViewHere.mutateAsync({ viewId, projectIds: [projectId] });
              setSaveModal(null);
              if (view) loadView({ ...view, project_ids: [...view.project_ids, projectId] });
            } catch {
              // Said in the window (submitError).
            }
          }}
        />
      )}
    </>
  );
}
