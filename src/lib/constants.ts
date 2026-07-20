/** Statuts d'une demande / réservation (codes en base, libellés français). */
export const STATUSES = [
  "pending",
  "to_check",
  "validated",
  "rejected",
  "cancelled",
  "completed",
  "archived",
] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  pending: "En attente",
  to_check: "À vérifier",
  validated: "Validée",
  rejected: "Refusée",
  cancelled: "Annulée",
  completed: "Terminée",
  archived: "Archivée",
};

/** Icône textuelle associée (accessibilité : ne jamais reposer que sur la couleur). */
export const STATUS_ICONS: Record<Status, string> = {
  pending: "⏳",
  to_check: "❓",
  validated: "✔",
  rejected: "✖",
  cancelled: "⊘",
  completed: "★",
  archived: "▣",
};

export const EVENT_TYPES = [
  "Mariage",
  "Anniversaire",
  "Entreprise",
  "Association",
  "Collectivité",
  "Baptême",
  "Communion",
  "Soirée privée",
  "Salon",
  "Autre",
] as const;

export const COMPANY = {
  name: "Franck G Photographie",
  address: "23 Avenue Germain Téqui – 81160 SAINT-JUERY",
  phone: "07.57.81.36.40",
  email: "franckgalinie.photo@gmail.com",
  city: "Saint-Juéry",
};
