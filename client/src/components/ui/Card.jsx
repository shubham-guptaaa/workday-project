/**
 * Card — glassmorphism surface container.
 */
export default function Card({ children, className = '', hover = false, ...props }) {
  return (
    <div
      className={`card ${hover ? 'card--hover' : ''} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}
