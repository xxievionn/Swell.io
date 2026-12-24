// The part of the online account that talks to Google. It is a file of its own (signin.js, next to the game), fetched only by those who
// use an online account: the game itself doesn't carry it. window.SwellSignIn(config) hands back what src/net/cloud.ts needs.
import {initializeApp} from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  deleteUser,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';

(window as any).SwellSignIn = (config: any) => {
  const auth = initializeAuth(initializeApp(config), {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  return {
    /** who is still signed in from last time, if anybody */
    ready: async () => (await auth.authStateReady(), auth.currentUser?.uid ?? null),
    signIn: async () => {
      const p = new GoogleAuthProvider();
      p.setCustomParameters({prompt: 'select_account'}); // a computer is often shared
      return (await signInWithPopup(auth, p)).user.uid;
    },
    signOut: () => signOut(auth),
    token: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
    remove: async () => {
      if (auth.currentUser) await deleteUser(auth.currentUser);
    },
  };
};
