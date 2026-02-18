import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBDgZDx_wwWfUBHYc8KeU7_5bac2kdvZCo",
  authDomain: "chuna-results-portal-2026.firebaseapp.com",
  projectId: "chuna-results-portal-2026",
  storageBucket: "chuna-results-portal-2026.firebasestorage.app",
  messagingSenderId: "548114778247",
  appId: "1:548114778247:web:40081809bcca49f1019022"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
