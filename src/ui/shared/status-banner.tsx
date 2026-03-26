type StatusTone = "success" | "warning" | "danger";

export function StatusBanner({
  title,
  description,
  tone,
}: {
  title: string;
  description: string;
  tone: StatusTone;
}) {
  return (
    <div className={`status-banner status-banner--${tone}`}>
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}
