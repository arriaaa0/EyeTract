import { useState, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { db } from "../firebase";
import { useAuth } from "../hooks/useAuth";
import { doc, getDoc } from "firebase/firestore";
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

const themeMap = {
  default: { sidebar: "#1A237E", active: "#2E9E8F" },
  coral: { sidebar: "#7B2D2D", active: "#FF6B6B" },
  purple: { sidebar: "#4A235A", active: "#9B59B6" },
};

export default function Layout({ children }) {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const { userRole } = useAuth();
  const [theme, setTheme] = useState(themeMap.default);

  useEffect(() => {
    const fetchTheme = async () => {
      try {
        const docSnap = await getDoc(doc(db, "settings", "branding"));
        if (docSnap.exists()) {
          const saved = docSnap.data().theme;
          if (saved && themeMap[saved]) {
            setTheme(themeMap[saved]);
          }
        }
      } catch (err) {
        console.error("Failed to load theme:", err);
      }
    };
    fetchTheme();
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/");
  };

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

  return (
    <div className="min-h-screen flex bg-gray-50">

      {/* Sidebar */}
      <aside
        style={{ backgroundColor: theme.sidebar }}
        className={`flex flex-col text-white transition-all duration-300 ${
          collapsed ? "w-16" : "w-56"
        }`}
      >
        {/* Logo */}
        <div className="flex items-center gap-2 px-4 py-5 border-b border-white/10">
          <Eye className="w-6 h-6 flex-shrink-0" style={{ color: theme.active }} />
          {!collapsed && (
            <span className="text-lg font-bold tracking-wide">EyeTract</span>
          )}
        </div>

        {/* Nav links */}
        <nav className="flex-1 py-4 space-y-1 px-2">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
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
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white w-full transition-colors"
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
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white w-full transition-colors"
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}