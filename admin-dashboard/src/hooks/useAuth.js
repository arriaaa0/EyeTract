import { useEffect, useState } from "react";
import { onIdTokenChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export function useAuth() {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [userStatus, setUserStatus] = useState(null);
  const [userName, setUserName] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const unsub = onIdTokenChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          const docSnap = await getDoc(doc(db, "users", firebaseUser.uid));
          if (docSnap.exists()) {
            const data = docSnap.data();
            setUserRole(data.role || "Regular User");
            setUserStatus(data.status || "Active");
            setUserName(data.name || firebaseUser.email);

            if (data.status === "Inactive") {
              await auth.signOut();
              return;
            }
          } else {
            setUserRole("Regular User");
            setUserStatus("Active");
            setUserName(firebaseUser.email);
          }
          setError(null);
        } catch (err) {
          console.error("Error fetching user data:", err);
          setError("Failed to load user permissions. Some features may be unavailable.");
          setUserRole("Regular User");
          setUserStatus("Active");
          setUserName(firebaseUser.email);
        }
      } else {
        setUser(null);
        setUserRole(null);
        setUserStatus(null);
        setUserName(null);
        setError(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  return { user, userRole, userStatus, userName, loading, error };
}