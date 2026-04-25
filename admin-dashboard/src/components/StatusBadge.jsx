export function StatusBadge({ status, role }) {
  if (role) {
    const roleStyles = {
      "Super Admin": "bg-purple-100 text-purple-700",
      "IT Admin": "bg-blue-100 text-blue-700",
      "Regular User": "bg-gray-100 text-gray-600",
    };
    return (
      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${roleStyles[role] || "bg-gray-100 text-gray-600"}`}>
        {role}
      </span>
    );
  }

  const statusStyles = {
    Completed: "bg-green-100 text-green-700",
    Pending: "bg-yellow-100 text-yellow-700",
    Failed: "bg-red-100 text-red-700",
    Active: "bg-green-100 text-green-700",
    Inactive: "bg-gray-100 text-gray-500",
    Archived: "bg-orange-100 text-orange-600",
  };

  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusStyles[status] || "bg-gray-100 text-gray-600"}`}>
      {status}
    </span>
  );
}