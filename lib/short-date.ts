// Months in three letters (direct instruction, 29 Dec 2026): British
// English writes September's as Sept.
export const threeLetterMonth = (date: string) => date.replace("Sept", "Sep");
