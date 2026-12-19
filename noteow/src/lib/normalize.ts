// Makes Arabic and Latin text comparable for search: removes Arabic marks (tashkeel, tatweel),
// folds alef/yaa/taa-marbuta variants, lowercases.
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .toLowerCase();
}
