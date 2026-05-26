import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../context/ThemeContext";
import { useIdleTimeout } from "../hooks/useIdleTimeout";
import ConnectionStatus from "./ConnectionStatus";
import {
  LayoutDashboard,
  GitCompare,
  Users,
  Settings,
  LogOut,
  Eye,
  Menu,
  X,
} from "lucide-react";

export default function Layout({ children }) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const { userRole, userName } = useAuth();
  const { theme, logo } = useTheme();

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/");
  };

  // Auto logout after 30 minutes of inactivity — R.A. 10173 compliance
  useIdleTimeout(async () => {
    await signOut(auth);
    navigate("/");
  }, 30);

  const navItems = [
    { to: "/sessions", icon: LayoutDashboard, label: "Sessions" },
    { to: "/comparison", icon: GitCompare, label: "Comparison" },
    ...(["Super Admin", "IT Admin"].includes(userRole)
      ? [
          { to: "/accounts", icon: Users, label: "Accounts" },
          { to: "/content", icon: Settings, label: "Content" },
        ]
      : []),
  ];

  const SidebarContent = ({ onNavClick }) => (
    <>
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-5 border-b border-white/10">
        {logo ? (
          <img src={logo} alt="EyeTract Logo" className="w-6 h-6 object-contain flex-shrink-0" />
        ) : (
          <Eye className="w-6 h-6 flex-shrink-0" style={{ color: theme.active }} />
        )}
        {!collapsed && (
          <span className="text-lg font-bold tracking-wide">EyeTract</span>
        )}
      </div>

      {/* User profile */}
      {!collapsed && (
        <div className="px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
              style={{ backgroundColor: theme.active }}
            >
              {userName ? userName.charAt(0).toUpperCase() : "?"}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-white truncate leading-tight">
                {userName || "User"}
              </p>
              <p className="text-xs text-white/50 truncate leading-tight">
                {userRole || "Regular User"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Nav links */}
      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavClick}
            style={({ isActive }) =>
              isActive ? { backgroundColor: theme.active } : {}
            }
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive
                  ? "text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <Icon className="w-5 h-5 flex-shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Collapse toggle + Logout */}
      <div className="px-2 pb-4 space-y-1 border-t border-white/10 pt-3">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden md:flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white w-full transition-colors"
        >
          {collapsed ? (
            <Menu className="w-5 h-5 flex-shrink-0" />
          ) : (
            <>
              <X className="w-5 h-5 flex-shrink-0" />
              <span>Collapse</span>
            </>
          )}
        </button>
        <button
          onClick={() => setShowLogoutConfirm(true)}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white w-full transition-colors"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span>Log out</span>}
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-gray-50">

      {/* Desktop sidebar */}
      <aside
        style={{ backgroundColor: theme.sidebar }}
        className={`hidden md:flex flex-col text-white transition-all duration-300 ${
          collapsed ? "w-16" : "w-56"
        }`}
      >
        <SidebarContent onNavClick={undefined} />
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            style={{ backgroundColor: theme.sidebar }}
            className="absolute left-0 top-0 bottom-0 w-64 flex flex-col text-white z-50"
          >
            <SidebarContent onNavClick={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Mobile top bar */}
        <div
          className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-gray-200"
          style={{ backgroundColor: theme.sidebar }}
        >
          <button
            onClick={() => setMobileOpen(true)}
            className="text-white p-1"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2">
            {logo ? (
              <img src={logo} alt="EyeTract" className="w-5 h-5 object-contain" />
            ) : (
              <Eye className="w-5 h-5" style={{ color: theme.active }} />
            )}
            <span className="text-white font-bold text-sm">EyeTract</span>
          </div>
        </div>

        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>

      {/* Logout confirmation modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm mx-4">
            <h2 className="text-lg font-semibold text-[#2A2B30] mb-2">
              Log out of EyeTract?
            </h2>
            <p className="text-sm text-[#6B7280] mb-6">
              You will be returned to the login screen.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleLogout}
                className="flex-1 py-2 bg-[#EF4444] text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors"
              >
                Log out
              </button>
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-2 border border-[#E0E4E8] text-[#2A2B30] rounded-lg text-sm font-medium hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
            </button>
            </div>
          </div>
        </div>
      )}

      {/* Connection status */}
      <ConnectionStatus />
    </div>
  );
}