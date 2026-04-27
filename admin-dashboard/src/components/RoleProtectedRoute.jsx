import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function RoleProtectedRoute({ children, allowedRoles }) {
  const { userRole, loading } = useAuth();

  if (loading) return <div className="p-8 text-center text-[#6B7280] text-sm">Loading...</div>;
  if (!allowedRoles.includes(userRole)) return <Navigate to="/sessions" replace />;
  return children;
}