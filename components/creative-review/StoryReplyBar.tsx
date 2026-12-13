import { IgHeart, IgSend } from "./ig-icons";

// Instagram's reply bar under a Story (direct instruction: the phone is a
// true iPhone 15, and a 9:16 story sits on it as Instagram lays it out,
// full width under the status bar with this bar below). Drawn only; the
// review's own comments are where replies go.
export function StoryReplyBar() {
  return (
    <div className="ig-reply" aria-hidden="true">
      <span className="ig-reply-msg">Send message</span>
      <IgHeart />
      <IgSend />
    </div>
  );
}
