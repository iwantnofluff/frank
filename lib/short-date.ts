// Months in three letters (direct instruction, 29 Dec 2026): British
// English writes September's as Sept.
export const threeLetterMonth = (date: string) => date.replace("Sept", "Sep");

// "2 Jan 2027".
export const shortDay = (iso: string) => threeLetterMonth(new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
