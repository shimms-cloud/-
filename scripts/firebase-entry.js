export { initializeApp } from 'firebase/app';
export {
  getAuth, connectAuthEmulator, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, signInWithCredential, signOut,
} from 'firebase/auth';
export {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager, terminate,
  clearIndexedDbPersistence, waitForPendingWrites, collection, doc, query, where, onSnapshot, getDoc, getDocFromServer,
  writeBatch, setDoc, updateDoc, arrayUnion, serverTimestamp, Timestamp,
} from 'firebase/firestore';
