import { ICONS, type IconName } from "./icons";

/**
 * One drawn icon. It sizes with the text around it unless given a `size`, and
 * is hidden from screen readers unless given a `label`.
 */
export default function Icon({
  name,
  size = "1.15em",
  label,
  className,
  x,
  y,
}: {
  name: IconName;
  size?: number | string;
  label?: string;
  className?: string;
  /** Position, when the icon is drawn inside another SVG. */
  x?: number;
  y?: number;
}) {
  return (
    <svg
      className={className ? `icon ${className}` : "icon"}
      viewBox="0 0 24 24"
      x={x}
      y={y}
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {ICONS[name].map((d) =>
        d.startsWith("f:")
          ? <path key={d} d={d.slice(2)} fill="currentColor" stroke="none" />
          : <path key={d} d={d} />,
      )}
    </svg>
  );
}
