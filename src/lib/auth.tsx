"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  type User,
} from "firebase/auth";
import { auth, db as getDb } from "./firebase";
import { ref, get, set } from "firebase/database";
import type { UserProfile, AdminRecord } from "./types";

interface AuthCtx {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  adminRecord: AdminRecord | null;
  hasAnyAdmin: boolean | null; // null = loading
  loading: boolean;
  registerUser: (name: string, email: string, password: string) => Promise<User>;
  loginUser: (email: string, password: string) => Promise<User>;
  loginWithGoogle: () => Promise<User>;
  logoutUser: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  registerFirstAdmin: (name: string, email: string, password: string) => Promise<User>;
  adminLogin: (email: string, password: string) => Promise<User>;
  refreshAdminState: () => Promise<void>;
  saveProfile: (data: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);
  const [hasAnyAdmin, setHasAnyAdmin] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const checkAdmins = useCallback(async () => {
    try {
      const snap = await get(ref(getDb(), "admins"));
      const val = snap.val();
      const exists = val !== null && typeof val === "object" && Object.keys(val).length > 0;
      setHasAnyAdmin(exists);
      return exists;
    } catch {
      setHasAnyAdmin(false);
      return false;
    }
  }, []);

  const checkUserAdmin = useCallback(async (u: User | null) => {
    if (!u) {
      setIsAdmin(false);
      setAdminRecord(null);
      return false;
    }
    try {
      const snap = await get(ref(getDb(), `admins/${u.uid}`));
      if (snap.exists()) {
        const rec = snap.val() as AdminRecord;
        setAdminRecord({ ...rec, uid: u.uid });
        setIsAdmin(true);
        return true;
      }
    } catch {}
    setIsAdmin(false);
    setAdminRecord(null);
    return false;
  }, []);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      return;
    }
    try {
      const snap = await get(ref(getDb(), `users/${u.uid}`));
      if (snap.exists()) {
        setProfile({ ...(snap.val() as UserProfile), uid: u.uid });
        return;
      }
    } catch {}
    setProfile({
      uid: u.uid,
      name: u.displayName || (u.email ? u.email.split("@")[0] : "User"),
      email: u.email || "",
      photoURL: u.photoURL || "",
    });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth(), async (u) => {
      setUser(u);
      await Promise.all([loadProfile(u), checkUserAdmin(u), checkAdmins()]);
      setLoading(false);
    });
    checkAdmins();
    return () => unsub();
  }, [loadProfile, checkUserAdmin, checkAdmins]);

  const registerUser = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth(), email, password);
    await updateProfile(cred.user, { displayName: name });
    const prof: UserProfile = {
      uid: cred.user.uid,
      name,
      email,
      createdAt: Date.now(),
    };
    await set(ref(getDb(), `users/${cred.user.uid}`), prof);
    await cred.user.reload();
    setProfile(prof);
    return cred.user;
  }, []);

  const loginUser = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth(), email, password);
    return cred.user;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth(), provider);
    const u = cred.user;
    // ensure a profile node exists for Google users
    try {
      const snap = await get(ref(getDb(), `users/${u.uid}`));
      if (!snap.exists()) {
        await set(ref(getDb(), `users/${u.uid}`), {
          uid: u.uid,
          name: u.displayName || u.email?.split("@")[0] || "User",
          email: u.email || "",
          photoURL: u.photoURL || "",
          createdAt: Date.now(),
        } as UserProfile);
      }
    } catch {}
    return u;
  }, []);

  const logoutUser = useCallback(async () => {
    await signOut(auth());
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth(), email);
  }, []);

  /** First-admin registration — allowed only when `admins` node is empty. */
  const registerFirstAdmin = useCallback(
    async (name: string, email: string, password: string) => {
      const exists = await checkAdmins();
      if (exists) {
        throw new Error("An admin already exists. Please use the admin login.");
      }
      const cred = await createUserWithEmailAndPassword(auth(), email, password);
      await updateProfile(cred.user, { displayName: name });
      const rec: AdminRecord = {
        uid: cred.user.uid,
        name,
        email,
        role: "default",
        createdAt: Date.now(),
      };
      await set(ref(getDb(), `admins/${cred.user.uid}`), rec);
      await set(ref(getDb(), `users/${cred.user.uid}`), {
        uid: cred.user.uid,
        name,
        email,
        createdAt: Date.now(),
        role: "default-admin",
      } as UserProfile);
      setAdminRecord(rec);
      setIsAdmin(true);
      setHasAnyAdmin(true);
      return cred.user;
    },
    [checkAdmins]
  );

  /** Admin login — verifies the UID exists inside `admins`. */
  const adminLogin = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth(), email, password);
      const ok = await checkUserAdmin(cred.user);
      if (!ok) {
        await signOut(auth());
        throw new Error("This account is not an administrator.");
      }
      return cred.user;
    },
    [checkUserAdmin]
  );

  const refreshAdminState = useCallback(async () => {
    await checkAdmins();
    await checkUserAdmin(auth().currentUser);
  }, [checkAdmins, checkUserAdmin]);

  const saveProfile = useCallback(
    async (data: Partial<UserProfile>) => {
      const u = auth().currentUser;
      if (!u) throw new Error("Not signed in");
      const next = { ...(profile || { uid: u.uid, name: "", email: u.email || "" }), ...data, uid: u.uid };
      await set(ref(getDb(), `users/${u.uid}`), next);
      if (data.name && data.name !== u.displayName) {
        await updateProfile(u, { displayName: data.name, photoURL: data.photoURL || u.photoURL });
      }
      setProfile(next as UserProfile);
    },
    [profile]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        adminRecord,
        hasAnyAdmin,
        loading,
        registerUser,
        loginUser,
        loginWithGoogle,
        logoutUser,
        resetPassword,
        registerFirstAdmin,
        adminLogin,
        refreshAdminState,
        saveProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
