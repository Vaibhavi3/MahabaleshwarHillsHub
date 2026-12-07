// "Continue with Google": Firebase pops up Google's own sign-in screen,
// checks the user's Google account, and hands back an ID token that the
// backend verifies (same pattern as phone OTP - see phoneAuth.js, which
// this reuses the Firebase app instance from).
import { getAuthModule, phoneAuthEnabled } from './phoneAuth';

export const googleAuthEnabled = phoneAuthEnabled;

export const signInWithGoogle = async () => {
  const { auth, authMod } = await getAuthModule();
  const provider = new authMod.GoogleAuthProvider();
  const credential = await authMod.signInWithPopup(auth, provider);
  return credential.user.getIdToken();
};

export const googleAuthErrorMessage = (error) => {
  const code = error?.code || '';
  if (code.includes('popup-closed-by-user')) return 'Sign-in window was closed before finishing.';
  if (code.includes('popup-blocked')) return 'Your browser blocked the Google sign-in popup. Please allow popups and try again.';
  if (code.includes('cancelled-popup-request')) return '';
  if (code.includes('account-exists-with-different-credential')) {
    return 'This email is already registered a different way - log in with your password or phone number instead.';
  }
  return error?.response?.data?.detail || 'Could not sign in with Google. Please try again.';
};
