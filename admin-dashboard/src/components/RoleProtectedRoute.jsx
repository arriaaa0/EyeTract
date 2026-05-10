import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function RoleProtectedRoute({ children, allowedRoles }) {
  const { userRole, loading } = useAuth();
  const navigate = useNavigate();
  const [showMessage, setShowMessage] = useState(false);

  useEffect(() => {
    if (!loading && userRole && !allowedRoles.includes(userRole)) {
      setShowMessage(true);
      const timer = setTimeout(() => {
        navigate("/sessions", { replace: true });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [loading, userRole, allowedRoles, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-[#6B7280]">Loading...</p>
        </div>
      </div>
    );
  }

  if (showMessage || !allowedRoles.includes(userRole)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white border border-[#E0E4E8] rounded-xl p-10 max-w-md text-center shadow-sm">
          <div className="text-4xl mb-4">🔒</div>
          <h2 className="text-xl font-semibold text-[#2A2B30] mb-2">
            Access Restricted
          </h2>
          <p className="text-sm text-[#6B7280] mb-2">
            You don't have permission to access this page.
          </p>
          <p className="text-xs text-[#6B7280]">
            Redirecting you to Sessions in a moment...
          </p>
        </div>
      </div>
    );
  }

  return children;
}