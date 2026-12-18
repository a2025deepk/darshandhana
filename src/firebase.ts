import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';

export const OWNER_EMAIL = 'dgope645@gmail.com';

// Uses user's Firebase web config (darshandhana-aa2cb) — Firestore & Auth only (No paid Firebase Storage)
const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyAwqvhE7AHGXjTXSuLQ7HoD7eSLBOxWH7Q',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'darshandhana-aa2cb.firebaseapp.com',
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID || 'darshandhana-aa2cb',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '515047928851',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:515047928851:web:e6203faf35827b55a7bbe6',
};

export const FIREBASE_VAPID_KEY = String(
  import.meta.env.VITE_FIREBASE_VAPID_KEY ||
    'BLDFRU68mlv7C2J8ElrkATdYI4hsRDKLFaz8YjtEYiqxQoZRTGzWu3wFtGPViwmI1KDIqwr1jjZ_uRmYo2TbJAM'
).trim();

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore if storage persistence is restricted in strict WebViews
});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.warn('Firestore Sync Notice: ', JSON.stringify(errInfo));
  return errInfo;
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithGoogleRedirect() {
  return signInWithRedirect(auth, googleProvider);
}

export async function readGoogleRedirectResult() {
  try {
    return await getRedirectResult(auth);
  } catch {
    return null;
  }
}

export async function ensureFirebaseUid(): Promise<string> {
  if (auth.currentUser?.uid) {
    return auth.currentUser.uid;
  }
  try {
    const cred = await signInAnonymously(auth);
    if (cred.user?.uid) {
      return cred.user.uid;
    }
  } catch {
    // Anonymous auth may be disabled in Firebase Console; fall back to guest_creator
  }
  return 'guest_creator';
}

export async function signOutUser() {
  return signOut(auth);
}

// Startup connection check to verify Firestore reachability gracefully
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      msg.includes('the client is offline') ||
      msg.includes('could not reach cloud firestore') ||
      msg.includes('database (default) does not exist')
    ) {
      console.warn(
        'Firestore database is currently offline or not yet created in Firebase Console (darshandhana-aa2cb). Running in local fallback mode.'
      );
      return false;
    }
    // Permission denied on test/connection still confirms Firestore endpoint is reachable
    return true;
  }
}

export const firestoreReadyPromise: Promise<boolean> = testConnection();
