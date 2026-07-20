import { STATUS_ICONS, STATUS_LABELS, type Status } from "../lib/constants";

export default function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`badge ${status}`}>
      <span aria-hidden="true">{STATUS_ICONS[status]}</span>
      {STATUS_LABELS[status]}
    </span>
  );
}
