/** @param {string} value */
export function foldSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** @param {{title: string, district: string, city: string, state: string, address?: string | null, showAddress?: boolean}} property */
export function searchText({ title, district, city, state, address, showAddress }) {
  return foldSearch(
    [title, district, city, state, showAddress ? address : null].filter(Boolean).join(" "),
  );
}
