import { whoParts, type Who } from "@/lib/who-from";

// "Aditya Agarwal from No Fluff", the name in bold (lib/who-from.ts).
export function WhoFrom(who: Who) {
  const { name, rest } = whoParts(who);
  return (
    <>
      <b>{name}</b>
      {rest}
    </>
  );
}
