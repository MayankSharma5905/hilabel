/** Checks the numbers in a spoken answer, because the model sometimes changes them: it once said 32 for 38. */

/** All numbers in a text, with Indian digits such as ३८ read as 38. */
export function numbersIn(text: string): number[] {
  const ascii = text.replace(/\p{Nd}/gu, (d) => {
    const code = d.codePointAt(0)!;
    // Each script keeps its ten digits together, starting at a code ending in 6 or 0 (hex).
    let zero = code;
    while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && code - zero < 9) zero--;
    return String(code - zero);
  });
  return (ascii.replace(/(\d),(?=\d{2,3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/** Drops the sentences that hold a number not found in the sources. */
export function dropWrongNumbers(answer: string, sources: string): string {
  return answer.split(/(?<=[.!?।])\s+/).filter((sentence) => numbersMatch(sentence, [], sources)).join(" ");
}

/** True when the answer has every needed number and none that was not in its sources. */
export function numbersMatch(answer: string, needed: readonly number[], sources: string): boolean {
  const said = numbersIn(answer);
  const known = new Set(numbersIn(sources));
  return needed.every((n) => said.includes(n)) && said.every((n) => known.has(n));
}
