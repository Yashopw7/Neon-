import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../lib/firebase';
import { checkIsAdminDocument, ensureUserProfile } from '../services/firestoreService';
import type { UserProfile } from '../types';

interface RegisterInput {
  displayName: string;
  email: string;
  password: string;
  phone: string;
  agencyName: string;
  city: string;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isEmailVerified: boolean;
  authLoading: boolean;
  profileError: string | null;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [pendingExtraProfile, setPendingExtraProfile] = useState<{
    displayName?: string;
    phone?: string;
    agencyName?: string;
    city?: string;
  } | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setFirebaseUser(user);
      setProfileError(null);

      if (!user) {
        setUserProfile(null);
        setIsAdmin(false);
        setAuthLoading(false);
        return;
      }

      // Hardened rules enforce email_verified == true for Firestore profile reads/writes
      if (!user.emailVerified) {
        setUserProfile(null);
        setIsAdmin(false);
        setAuthLoading(false);
        return;
      }

      try {
        await ensureUserProfile(user, pendingExtraProfile || undefined);
        setPendingExtraProfile(null);

        const isBootstrap =
          user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && user.emailVerified;
        const hasAdminDoc = isBootstrap ? true : await checkIsAdminDocument(user.uid);
        setIsAdmin(isBootstrap || hasAdminDoc);

        const userDocPath = `users/${user.uid}`;
        unsubscribeProfile = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (snap.exists()) {
              setUserProfile(snap.data() as UserProfile);
            }
            setAuthLoading(false);
          },
          (err) => {
            setAuthLoading(false);
            setProfileError('Unable to load your profile from Firestore.');
            handleFirestoreError(err, OperationType.GET, userDocPath);
          }
        );
      } catch (err) {
        setProfileError(err instanceof Error ? err.message : 'Unable to initialize agent profile.');
        setAuthLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, [pendingExtraProfile]);

  async function loginWithGoogle() {
    await signInWithPopup(auth, googleProvider);
  }

  async function loginWithEmail(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }

  async function registerWithEmail(input: RegisterInput) {
    setPendingExtraProfile({
      displayName: input.displayName.trim(),
      phone: input.phone.trim(),
      agencyName: input.agencyName.trim(),
      city: input.city.trim(),
    });
    const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
    await updateProfile(cred.user, { displayName: input.displayName.trim() });
    await sendEmailVerification(cred.user);
  }

  async function logout() {
    await signOut(auth);
  }

  async function sendPasswordReset(email: string) {
    await sendPasswordResetEmail(auth, email.trim());
  }

  async function resendVerificationEmail() {
    if (!auth.currentUser) throw new Error('No active account session found.');
    await sendEmailVerification(auth.currentUser);
  }

  async function refreshVerificationStatus(): Promise<boolean> {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      await ensureUserProfile(updatedUser, pendingExtraProfile || undefined);
      setPendingExtraProfile(null);
      window.location.reload();
      return true;
    }
    return false;
  }

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        isAdmin,
        isEmailVerified: Boolean(firebaseUser?.emailVerified),
        authLoading,
        profileError,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        sendPasswordReset,
        resendVerificationEmail,
        refreshVerificationStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
