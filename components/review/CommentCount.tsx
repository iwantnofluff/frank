import { IgComment } from "@/components/creative-review/ig-icons";

// How many comments a post has, as a small bubble (direct instruction:
// mark what's been commented on). Nothing at all when there are none.
export function CommentCount({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="cmtcount" title={`${n} comment${n === 1 ? "" : "s"}`} aria-label={`${n} comment${n === 1 ? "" : "s"}`}>
      <IgComment />
      {n}
    </span>
  );
}
