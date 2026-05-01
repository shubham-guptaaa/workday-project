/**
 * Badge — status indicator pill.
 * @param {'green'|'yellow'|'red'|'blue'|'purple'|'gray'} color
 */
export default function Badge({ children, color = 'gray', className = '' }) {
  return (
    <span className={`badge badge-${color} ${className}`.trim()}>
      {children}
    </span>
  );
}
