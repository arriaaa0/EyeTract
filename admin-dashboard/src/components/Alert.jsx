export function Alert({ type = "info", children }) {
  const styles = {
    info: "bg-blue-50 border-blue-200 text-blue-800",
    warning: "bg-yellow-50 border-yellow-200 text-yellow-800",
    success: "bg-green-50 border-green-200 text-green-800",
    error: "bg-red-50 border-red-200 text-red-800",
  };

  const icons = {
    info: "ℹ️",
    warning: "⚠️",
    success: "✅",
    error: "❌",
  };

  return (
    <div className={`flex items-start gap-2 px-4 py-3 rounded-lg border text-sm mt-4 ${styles[type]}`}>
      <span>{icons[type]}</span>
      <span>{children}</span>
    </div>
  );
}