import React, { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/axiosConfig';
import { signInWithGoogle, googleAuthErrorMessage } from '../utils/googleAuth';

// Myntra/Nykaa/Ajio-style "Continue with Google" button, shown next to
// password/OTP login. One tap: Google's own popup confirms the shopper's
// identity, then the backend logs them in (or creates an account on their
// first visit) - see POST /auth/google.
const GoogleLoginButton = ({ onLoggedIn, referralCode = '' }) => {
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    try {
      const idToken = await signInWithGoogle();
      const { data } = await api.googleAuth(idToken, referralCode);
      onLoggedIn(data.user, data.access_token, data.new_user);
    } catch (error) {
      const message = googleAuthErrorMessage(error);
      if (message) toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className="w-full flex items-center justify-center gap-3 border border-gray-300 rounded-lg px-4 py-2.5 font-semibold text-ink hover:bg-surface transition-colors disabled:opacity-50"
    >
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
        <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
        <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
        <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l6.19 5.238C41.206 35.023 44 29.879 44 24c0-1.341-.138-2.65-.389-3.917z" />
      </svg>
      {busy ? 'Signing in...' : 'Continue with Google'}
    </button>
  );
};

export default GoogleLoginButton;
