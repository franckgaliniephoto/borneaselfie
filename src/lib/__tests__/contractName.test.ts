import { describe, expect, it } from "vitest";
import { buildContractFileName, sanitizeFilePart } from "../contractName";

describe("nom du fichier contrat", () => {
  it("translittère accents et caractères spéciaux", () => {
    expect(sanitizeFilePart("Le Guéllec-D'Aubigné")).toBe("LE-GUELLEC-D-AUBIGNE");
  });
  it("construit Contrat-Borne-Selfie-NOM-PRENOM-AAAA-MM-JJ.pdf", () => {
    expect(buildContractFileName("Durand", "Chloé", "2026-09-12")).toBe(
      "Contrat-Borne-Selfie-DURAND-CHLOE-2026-09-12.pdf",
    );
  });
});
