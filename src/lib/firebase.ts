import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  getDatabase,
  type Database,
} from "firebase/database";
import {
  getAuth,
  type Auth,
} from "firebase/auth";
import { isSupported, getAnalytics } from "firebase/analytics";

// Firebase configuration provided by the owner.
// All site data lives in Firebase Realtime Database — no content is stored in code.
export const firebaseConfig = {
  apiKey: "AIzaSyDuKB0w9GeyXPTr9pBlyjjLrgumqqQPePU",
  authDomain: "md-mubarok-hossain.firebaseapp.com",
  databaseURL: "https://md-mubarok-hossain-default-rtdb.firebaseio.com",
  projectId: "md-mubarok-hossain",
  storageBucket: "md-mubarok-hossain.firebasestorage.app",
  messagingSenderId: "399079788020",
  appId: "1:399079788020:web:3121a231a7b432ff6bbda1",
  measurementId: "G-6WZRLRZ89Y",
};

export const DATABASE_URL = firebaseConfig.databaseURL;

function app(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(firebaseConfig);
}

export function db(): Database {
  return getDatabase(app());
}

export function auth(): Auth {
  return getAuth(app());
}

let analyticsRequested = false;
export function initAnalytics() {
  if (analyticsRequested) return;
  analyticsRequested = true;
  isSupported()
    .then((yes) => {
      if (yes) getAnalytics(app());
    })
    .catch(() => {});
}
