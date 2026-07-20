/** Translittère les accents et supprime tout caractère incompatible avec un nom de fichier. */
export function sanitizeFilePart(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // retire les diacritiques (é -> e)
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toUpperCase();
}

/** `Contrat-Borne-Selfie-NOM-PRENOM-AAAA-MM-JJ.pdf` */
export function buildContractFileName(
  lastName: string,
  firstName: string,
  isoDate: string,
): string {
  const nom = sanitizeFilePart(lastName) || "CLIENT";
  const prenom = sanitizeFilePart(firstName) || "X";
  const date = /^\d{4}-\d{2}-\d{2}/.test(isoDate) ? isoDate.slice(0, 10) : "0000-00-00";
  return `Contrat-Borne-Selfie-${nom}-${prenom}-${date}.pdf`;
}
