export function Button({ children, className = "", ...props }) {
  return (
    <button
      className={`bg-[#1A2C3D] hover:bg-[#2A3F54] text-white font-medium py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}