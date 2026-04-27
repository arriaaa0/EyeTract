export function Button({ children, className = "", variant = "primary", ...props }) {
  const base = "flex items-center justify-center font-medium text-sm px-4 py-2 rounded-lg transition-colors disabled:opacity-50";
  const variants = {
    primary: "bg-[#19475F] hover:bg-[#2A3F54] text-white",
    outline: "border border-[#E0E4E8] text-[#2A2B30] hover:bg-[#F4F6F8] bg-white",
  };

  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}