import React, { useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import api from '../api/axiosConfig';
import { setUser } from '../features/authSlice';
import PhoneOtpLogin from '../components/PhoneOtpLogin';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { phoneAuthEnabled, googleAuthEnabled } from '../utils/phoneAuth';
import toast from 'react-hot-toast';

const Auth = () => {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get('ref') ? 'register' : 'login');
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone: '',
    referral_code: searchParams.get('ref') || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState(phoneAuthEnabled ? 'otp' : 'password');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const handlePhoneLoggedIn = (user, token, isNew) => {
    dispatch(setUser({ user, token }));
    toast.success(isNew ? 'Account created!' : 'Welcome back!');
    navigate(location.state?.from || '/');
  };

  if (method === 'otp') {
    return (
      <div className="container mx-auto px-4 py-16 max-w-md">
        <div className="bg-white rounded-lg shadow-md p-8">
          <h1 className="text-xl font-extrabold text-ink mb-1">Login or Sign up</h1>
          <p className="text-sm text-muted mb-6">Use your mobile number - no password needed.</p>
          <PhoneOtpLogin onLoggedIn={handlePhoneLoggedIn} referralCode={searchParams.get('ref') || ''} />
          {googleAuthEnabled && (
            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 border-t" />
              <span className="text-xs text-muted uppercase">or</span>
              <div className="flex-1 border-t" />
            </div>
          )}
          {googleAuthEnabled && (
            <GoogleSignInButton onLoggedIn={handlePhoneLoggedIn} referralCode={searchParams.get('ref') || ''} />
          )}
          <div className="border-t mt-6 pt-4 text-center">
            <button type="button" onClick={() => setMethod('password')} className="text-sm text-brand font-bold hover:underline">
              Login with username &amp; password instead
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await api.register({
          username: form.username,
          email: form.email,
          password: form.password,
          first_name: form.first_name,
          last_name: form.last_name,
          phone: form.phone,
          referral_code: form.referral_code.trim() || undefined,
        });
      }
      const loginResponse = await api.login({ username: form.username, password: form.password });
      dispatch(setUser({ user: loginResponse.data.user, token: loginResponse.data.access_token }));
      toast.success(mode === 'login' ? 'Welcome back!' : 'Account created!');
      navigate(location.state?.from || '/');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-md">
      <div className="bg-white rounded-lg shadow-md p-8">
        <div className="flex mb-6 border-b">
          <button
            className={`flex-1 py-2 font-semibold ${mode === 'login' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
            onClick={() => setMode('login')}
          >
            Login
          </button>
          <button
            className={`flex-1 py-2 font-semibold ${mode === 'register' ? 'text-purple-600 border-b-2 border-purple-600' : 'text-gray-500'}`}
            onClick={() => setMode('register')}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Username</label>
            <input
              name="username"
              value={form.username}
              onChange={handleChange}
              required
              className="w-full border rounded-lg px-4 py-2"
            />
          </div>
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  className="w-full border rounded-lg px-4 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">First Name</label>
                  <input
                    name="first_name"
                    value={form.first_name}
                    onChange={handleChange}
                    className="w-full border rounded-lg px-4 py-2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Last Name</label>
                  <input
                    name="last_name"
                    value={form.last_name}
                    onChange={handleChange}
                    className="w-full border rounded-lg px-4 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Phone</label>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-4 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Referral Code (optional)</label>
                <input
                  name="referral_code"
                  value={form.referral_code}
                  onChange={(e) => setForm({ ...form, referral_code: e.target.value.toUpperCase() })}
                  placeholder="Got a code from a friend?"
                  className="w-full border rounded-lg px-4 py-2 uppercase"
                />
                {form.referral_code && (
                  <p className="text-xs text-muted mt-1">
                    You'll get bonus Hills Rewards points right away, and your friend earns extra points once
                    your first order is delivered.
                  </p>
                )}
              </div>
            </>
          )}
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              required
              minLength={8}
              className="w-full border rounded-lg px-4 py-2"
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-50">
            {submitting ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create Account'}
          </button>
        </form>
        {googleAuthEnabled && (
          <>
            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 border-t" />
              <span className="text-xs text-muted uppercase">or</span>
              <div className="flex-1 border-t" />
            </div>
            <GoogleSignInButton onLoggedIn={handlePhoneLoggedIn} referralCode={form.referral_code} />
          </>
        )}
        {phoneAuthEnabled && (
          <div className="border-t mt-6 pt-4 text-center">
            <button type="button" onClick={() => setMethod('otp')} className="text-sm text-brand font-bold hover:underline">
              Login with mobile number &amp; OTP
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Auth;
