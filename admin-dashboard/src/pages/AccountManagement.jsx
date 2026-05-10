import { useState, useEffect } from "react";
import { Plus, ChevronDown, Search } from "lucide-react";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { db } from "../firebase";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { Alert } from "../components/Alert";

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

const secondaryApp = initializeApp(firebaseConfig, "secondary");
const secondaryAuth = getAuth(secondaryApp);

export default function AccountManagement() {
  const [accounts, setAccounts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showRoleMenu, setShowRoleMenu] = useState(null);
  const [newAccount, setNewAccount] = useState({ name: "", email: "", role: "Regular User" });
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest(".role-menu-container")) {
        setShowRoleMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const showSuccess = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 4000);
  };

  const showError = (msg) => {
    setError(msg);
    setTimeout(() => setError(""), 5000);
  };

  const fetchAccounts = async () => {
    setFetchLoading(true);
    try {
      const snapshot = await getDocs(collection(db, "users"));
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setAccounts(data);
    } catch (err) {
      showError("Failed to load accounts. Please refresh the page.");
    } finally {
      setFetchLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const tempPassword = "EyeTract@2026!";
      const userCredential = await createUserWithEmailAndPassword(
        secondaryAuth,
        newAccount.email,
        tempPassword
      );
      const uid = userCredential.user.uid;
      await secondaryAuth.signOut();
      await setDoc(doc(db, "users", uid), {
        name: newAccount.name,
        email: newAccount.email,
        role: newAccount.role,
        status: "Active",
        lastLogin: "Never",
        createdAt: new Date().toISOString(),
      });
      await sendPasswordResetEmail(secondaryAuth, newAccount.email);
      showSuccess(`Account created! A password setup email was sent to ${newAccount.email}.`);
      setNewAccount({ name: "", email: "", role: "Regular User" });
      setShowModal(false);
      fetchAccounts();
    } catch (err) {
      if (err.code === "auth/email-already-in-use") {
        setError("An account with this email already exists.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err.code === "auth/weak-password") {
        setError("Password is too weak. Please contact your IT Admin.");
      } else {
        setError("Failed to create account. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (account) => {
    const newStatus = account.status === "Active" ? "Inactive" : "Active";
    try {
      await updateDoc(doc(db, "users", account.id), { status: newStatus });
      setAccounts(accounts.map((a) =>
        a.id === account.id ? { ...a, status: newStatus } : a
      ));
      showSuccess(
        newStatus === "Inactive"
          ? `${account.name}'s account has been deactivated.`
          : `${account.name}'s account has been reactivated.`
      );
    } catch (err) {
      showError("Failed to update account status. Please try again.");
    }
  };

  const updateRole = async (account, newRole) => {
    if (account.role === newRole) {
      setShowRoleMenu(null);
      return;
    }
    try {
      await updateDoc(doc(db, "users", account.id), { role: newRole });
      setAccounts(accounts.map((a) =>
        a.id === account.id ? { ...a, role: newRole } : a
      ));
      setShowRoleMenu(null);
      showSuccess(`${account.name}'s role updated to ${newRole}.`);
    } catch (err) {
      showError("Failed to update role. Please try again.");
    }
  };

  const filteredAccounts = accounts.filter(
    (a) =>
      a.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#2A2B30] mb-1">Account Management</h1>
          <p className="text-[#6B7280]">Manage researcher accounts and role assignments</p>
        </div>
        <Button onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Account
        </Button>
      </div>

      <Alert type="info">
        Accounts are deactivated only — never deleted. This preserves all session records tied to each researcher per data integrity requirements.
      </Alert>

      {error && <Alert type="error">{error}</Alert>}
      {success && <Alert type="success">{success}</Alert>}

      {/* Search bar */}
      <div className="relative mt-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
        <input
          type="text"
          placeholder="Search by name or email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-sm border border-[#E0E4E8] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#42B4E6]"
        />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-[#E0E4E8] mt-4">
        {fetchLoading ? (
          <div className="p-10 text-center">
            <div className="w-8 h-8 border-4 border-[#2E9E8F] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
            <p className="text-sm text-[#6B7280]">Loading accounts...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#F4F6F8] border-b border-[#E0E4E8]">
                <tr>
                  {["Name", "Email", "Role", "Status", "Last Login", "Actions"].map((h) => (
                    <th key={h} className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E4E8]">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-[#6B7280] text-sm">
                      {accounts.length === 0
                        ? "No accounts found. Add your first account above."
                        : "No accounts match your search."}
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((account) => (
                    <tr key={account.id} className={account.status === "Inactive" ? "bg-[#F9FAFB]" : ""}>
                      <td className={`px-6 py-4 text-sm ${account.status === "Inactive" ? "text-[#D1D5DB]" : "text-[#2A2B30]"}`}>
                        {account.name}
                      </td>
                      <td className={`px-6 py-4 text-sm ${account.status === "Inactive" ? "text-[#D1D5DB]" : "text-[#2A2B30]"}`}>
                        {account.email}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge role={account.role} />
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={account.status} />
                      </td>
                      <td className={`px-6 py-4 text-sm ${account.status === "Inactive" ? "text-[#D1D5DB]" : "text-[#6B7280]"}`}>
                        {account.lastLogin}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 relative">
                          <div className="relative role-menu-container">
                            <button
                              onClick={() => setShowRoleMenu(showRoleMenu === account.id ? null : account.id)}
                              className="text-[#2E9E8F] hover:text-[#267f72] flex items-center gap-1 text-sm"
                            >
                              Edit Role <ChevronDown className="w-4 h-4" />
                            </button>
                            {showRoleMenu === account.id && (
                              <div className="absolute left-0 top-7 bg-white border border-[#E0E4E8] rounded-lg shadow-lg z-10 w-36">
                                {["Regular User", "Super Admin", "IT Admin"].map((role) => (
                                  <button
                                    key={role}
                                    onClick={() => updateRole(account, role)}
                                    className={`w-full text-left px-4 py-2 text-sm hover:bg-[#F4F6F8] ${
                                      account.role === role ? "text-[#2E9E8F] font-medium" : "text-[#2A2B30]"
                                    }`}
                                  >
                                    {role}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            onClick={() => toggleStatus(account)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                              account.status === "Active" ? "bg-[#22C55E]" : "bg-[#D1D5DB]"
                            }`}
                            title={account.status === "Active" ? "Deactivate account" : "Reactivate account"}
                          >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              account.status === "Active" ? "translate-x-6" : "translate-x-1"
                            }`} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md mx-4">
            <h2 className="text-xl font-semibold text-[#2A2B30] mb-4">Add New Account</h2>
            {error && <Alert type="error">{error}</Alert>}
            <form onSubmit={handleAdd} className="space-y-4 mt-4">
              <div>
                <label className="block text-sm font-medium text-[#2A2B30] mb-2">Full Name</label>
                <input
                  type="text"
                  value={newAccount.name}
                  onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2A2B30] mb-2">Email</label>
                <input
                  type="email"
                  value={newAccount.email}
                  onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2A2B30] mb-2">Assign Role</label>
                <select
                  value={newAccount.role}
                  onChange={(e) => setNewAccount({ ...newAccount, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E0E4E8] focus:outline-none focus:ring-2 focus:ring-[#42B4E6] bg-[#F4F6F8] text-sm"
                >
                  <option>Regular User</option>
                  <option>Super Admin</option>
                  <option>IT Admin</option>
                </select>
              </div>
              <p className="text-xs text-[#6B7280]">
                A temporary password will be assigned and a password reset email will be sent automatically. The link expires in 1 hour — ask the new user to check their inbox immediately.
              </p>
              <div className="flex gap-3 pt-2">
                <Button type="submit" className="flex-1" disabled={loading}>
                  {loading ? "Creating..." : "Create Account"}
                </Button>
                <Button type="button" variant="outline" onClick={() => { setShowModal(false); setError(""); }} className="flex-1">
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}