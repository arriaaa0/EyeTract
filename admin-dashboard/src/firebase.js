import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAabgUKhXFPJ9emUsZEKrgrCm7OY-pEo8k",
  authDomain: "eyetract.firebaseapp.com",
  projectId: "eyetract",
  storageBucket: "eyetract.firebasestorage.app",
  messagingSenderId: "90438602581",
  appId: "1:90438602581:web:1a43cffe7e00751e53e9dc"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);