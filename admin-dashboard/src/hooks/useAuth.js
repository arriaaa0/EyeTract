import { useEffect, useState } from "react";
import { onAuthStateChanged, onIdTokenChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export function useAuth() {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [userStatus, setUserStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // onIdTokenChanged handles both auth state and token refresh
    const unsub = onIdTokenChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          const docSnap = await getDoc(doc(db, "users", firebaseUser.uid));
          if (docSnap.exists()) {
            const data = docSnap.data();
            setUserRole(data.role || "Regular User");
            setUserStatus(data.status || "Active");

            // If account was deactivated while logged in, sign them out
            if (data.status === "Inactive") {
              await auth.signOut();
              return;
            }
          } else {
            setUserRole("Regular User");
            setUserStatus("Active");
          }
          setError(null);
        } catch (err) {
          console.error("Error fetching user data:", err);
          // Don't block the user — just default to Regular User
          setError("Failed to load user permissions. Some features may be unavailable.");
          setUserRole("Regular User");
          setUserStatus("Active");
        }
      } else {
        setUser(null);
        setUserRole(null);
        setUserStatus(null);
        setError(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return { user, userRole, userStatus, loading, error };
}