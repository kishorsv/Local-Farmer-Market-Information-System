import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocFromServer,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000));
    await Promise.race([
      getDocFromServer(doc(db, 'test', 'connection')),
      timeoutPromise
    ]);
  } catch {
    // Non-fatal background reachability check
  }
}

void testConnection();

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  const cred = await signInWithPopup(auth, googleProvider);
  const fbUser = cred.user;

  const userPath = `users/${fbUser.uid}`;
  try {
    await setDoc(
      doc(db, 'users', fbUser.uid),
      {
        uid: fbUser.uid,
        displayName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Farmer').slice(0, 120),
        email: (fbUser.email || '').slice(0, 160),
        role: fbUser.email === 'kishukishorsv123@gmail.com' ? 'admin' : 'farmer',
        district: 'Mysuru',
        state: 'Karnataka',
        preferredLanguage: 'en',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    // Non-fatal if profile already exists with different role; log structured info
    console.warn('Firestore profile sync skipped:', err instanceof Error ? err.message : err);
  }

  return fbUser;
}

export async function signOutFirebase(): Promise<void> {
  try {
    await firebaseSignOut(auth);
  } catch {
    // Ignore if not signed into Firebase
  }
}

export async function saveScenarioToFirestore(payload: {
  commodity: string;
  originDistrict: string;
  recommendedMandi: string;
  quantityQuintals: number;
  estimatedNetReturn: number;
  transportCost: number;
  notes: string;
}): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const colPath = `users/${uid}/scenarios`;
  try {
    await addDoc(collection(db, 'users', uid, 'scenarios'), {
      uid,
      commodity: payload.commodity.slice(0, 80),
      originDistrict: payload.originDistrict.slice(0, 80),
      recommendedMandi: payload.recommendedMandi.slice(0, 120),
      quantityQuintals: Number(payload.quantityQuintals),
      estimatedNetReturn: Number(payload.estimatedNetReturn),
      transportCost: Math.max(0, Number(payload.transportCost)),
      notes: payload.notes.slice(0, 600),
      createdAt: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, colPath);
  }
}

export async function listSavedScenariosFromFirestore(): Promise<
  Array<{
    id: string;
    commodity: string;
    originDistrict: string;
    recommendedMandi: string;
    quantityQuintals: number;
    estimatedNetReturn: number;
    transportCost: number;
    notes: string;
    createdAt: string;
  }>
> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const colPath = `users/${uid}/scenarios`;
  try {
    const q = query(
      collection(db, 'users', uid, 'scenarios'),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as {
        commodity: string;
        originDistrict: string;
        recommendedMandi: string;
        quantityQuintals: number;
        estimatedNetReturn: number;
        transportCost: number;
        notes: string;
        createdAt: string;
      }),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function saveConversationTurnToFirestore(payload: {
  language: 'en' | 'kn' | 'hi' | 'ta' | 'te';
  modelUsed: string;
  question: string;
  answer: string;
}): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const colPath = `users/${uid}/conversations`;
  try {
    await addDoc(collection(db, 'users', uid, 'conversations'), {
      uid,
      language: payload.language,
      modelUsed: payload.modelUsed.slice(0, 80),
      question: payload.question.slice(0, 2000),
      answer: payload.answer.slice(0, 12000),
      createdAt: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, colPath);
  }
}

export interface AgriculturalListing {
  id?: string;
  uid: string;
  sellerName: string;
  category: string;
  commodity: string;
  variety?: string;
  grade?: string;
  quantity: number;
  quantityUnit: string;
  price: number;
  priceUnit: string;
  state: string;
  district: string;
  imagePath?: string;
  status: 'active' | 'paused' | 'sold';
  createdAt: string;
}

export async function createAgriculturalListing(
  payload: Omit<AgriculturalListing, 'uid' | 'createdAt' | 'status' | 'sellerName'> & {
    status?: 'active' | 'paused' | 'sold';
  }
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Must be signed in as a seller to create a listing.');
  const colPath = 'listings';
  try {
    const docRef = await addDoc(collection(db, 'listings'), {
      ...payload,
      uid: user.uid,
      sellerName: user.displayName || user.email?.split('@')[0] || 'Verified Farmer',
      status: payload.status || 'active',
      createdAt: new Date().toISOString(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, colPath);
  }
}

export async function updateAgriculturalListing(
  listingId: string,
  ownerUid: string,
  payload: Partial<AgriculturalListing>
): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== ownerUid) {
    throw new Error('Unauthorized: only the listing owner may update this listing.');
  }
  const docPath = `listings/${listingId}`;
  try {
    const listingRef = doc(db, 'listings', listingId);
    await updateDoc(listingRef, {
      ...payload,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function deleteAgriculturalListing(listingId: string, ownerUid: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== ownerUid) {
    throw new Error('Unauthorized: only the listing owner may delete this listing.');
  }
  const docPath = `listings/${listingId}`;
  try {
    const listingRef = doc(db, 'listings', listingId);
    await deleteDoc(listingRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export async function searchAgriculturalListings(filters: {
  category?: string;
  commodity?: string;
  state?: string;
  district?: string;
  limitCount?: number;
}): Promise<AgriculturalListing[]> {
  const colPath = 'listings';
  try {
    let q = query(
      collection(db, 'listings'),
      orderBy('createdAt', 'desc'),
      limit(filters.limitCount || 50)
    );

    if (filters.category && filters.category !== 'All') {
      q = query(q, where('category', '==', filters.category));
    }
    if (filters.commodity) {
      q = query(q, where('commodity', '==', filters.commodity));
    }
    if (filters.state && filters.state !== 'All') {
      q = query(q, where('state', '==', filters.state));
    }
    if (filters.district && filters.district !== 'All') {
      q = query(q, where('district', '==', filters.district));
    }

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AgriculturalListing, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

