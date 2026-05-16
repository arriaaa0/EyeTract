import { createContext, useContext, useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { db } from "../firebase";
import { auth } from "../firebase";

const themeMap = {
  default: { sidebar: "#19475F", active: "#2E9E8F" },
  coral: { sidebar: "#7B2D2D", active: "#FF6B6B" },
  purple: { sidebar: "#4A235A", active: "#9B59B6" },
};

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(themeMap.default);
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [logo, setLogo] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        const fetchTheme = async () => {
          try {
            const docSnap = await getDoc(doc(db, "settings", "branding"));
            if (docSnap.exists()) {
              const data = docSnap.data();
              if (data.theme && themeMap[data.theme]) {
                setTheme(themeMap[data.theme]);
              }
              if (data.logo) {
                setLogo(data.logo);
              }
            }
          } catch (err) {
            console.error("Failed to load theme:", err);
          } finally {
            setThemeLoaded(true);
          }
        };
        fetchTheme();
      } else {
        setThemeLoaded(true);
      }
    });
    return () => unsubscribe();
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themeMap, themeLoaded, logo, setLogo }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}