import React, { useEffect, useState } from 'react';
import { FiDownload, FiX, FiShare } from 'react-icons/fi';

const DISMISS_KEY = 'hillshub_install_banner_dismissed_until';
const SNOOZE_DAYS = 14;

const isIos = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

const isSnoozed = () => {
  const until = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return Date.now() < until;
};

const snooze = () => {
  localStorage.setItem(DISMISS_KEY, String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000));
};

/**
 * A slim, dismissible "install the app" strip - the mobile-web pattern
 * Flipkart Lite popularised (and SHEIN's PWA mobile site still runs) to
 * turn a one-off browser visit into a home-screen icon shoppers return to
 * directly, skipping the browser chrome and address bar on every reopen.
 * This store has no native app to push, so it offers the next best thing:
 * installing this same site as one, via the browser's own install API -
 * nothing fabricated, no app-store claim, just what the browser can
 * actually do.
 */
const InstallAppBanner = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(isSnoozed() || isStandalone());

  useEffect(() => {
    if (isStandalone()) return;

    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);

    // iOS Safari never fires beforeinstallprompt - there is no programmatic
    // install there, only the manual Share > Add to Home Screen path - so
    // show a short instruction strip instead of a button that would do
    // nothing.
    if (isIos() && !isSnoozed()) setShowIosHint(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleDismiss = () => {
    snooze();
    setDismissed(true);
    setShowIosHint(false);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } finally {
      setDeferredPrompt(null);
      snooze();
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  return (
    <div className="bg-brand text-white">
      <div className="container mx-auto px-4 py-2 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
          <FiDownload size={16} />
        </div>
        <p className="text-xs sm:text-sm flex-1 leading-snug">
          {showIosHint ? (
            <>
              Install Hills Hub: tap <FiShare className="inline -mt-0.5" size={13} /> Share, then{' '}
              <span className="font-semibold">&ldquo;Add to Home Screen&rdquo;</span> for faster, app-like
              browsing.
            </>
          ) : (
            <>
              <span className="font-semibold">Install the Hills Hub app</span> - quicker loading and one tap
              from your home screen, no app store needed.
            </>
          )}
        </p>
        {!showIosHint && (
          <button
            onClick={handleInstall}
            className="shrink-0 bg-white text-brand text-xs font-bold uppercase px-3 py-1.5 rounded-md"
          >
            Install
          </button>
        )}
        <button onClick={handleDismiss} aria-label="Dismiss" className="shrink-0 text-white/80 hover:text-white">
          <FiX size={16} />
        </button>
      </div>
    </div>
  );
};

export default InstallAppBanner;
