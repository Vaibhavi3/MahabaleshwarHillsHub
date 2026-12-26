import React, { useEffect, useRef, useState } from 'react';
import { FiShare2, FiLink, FiCopy, FiCheck } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { getProductShareUrl } from '../api/axiosConfig';

/**
 * Share a product the way Myntra/Nykaa/Ajio's PDP share icon does - via
 * the device's native share sheet where available, or a small WhatsApp /
 * copy-link menu otherwise. Always shares the API's /share/products/{id}
 * link (never the plain SPA URL), so the preview a friend actually sees
 * in WhatsApp/Facebook carries this product's real name, price and photo
 * instead of the site's generic title.
 */
const ShareProductButton = ({ productId, productName, className = '' }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [menuOpen]);

  const shareUrl = getProductShareUrl(productId);

  const handleShareClick = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: productName, url: shareUrl });
      } catch {
        // User cancelled the native share sheet - not an error.
      }
      return;
    }
    setMenuOpen((v) => !v);
  };

  const shareOnWhatsApp = () => {
    const text = `Check out ${productName} on Mahabaleshwar Hills Hub: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    setMenuOpen(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Link copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy link - please copy it manually');
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={handleShareClick}
        aria-label="Share this product"
        className="h-full flex items-center justify-center gap-2 text-sm font-semibold text-ink hover:text-brand border border-gray-300 rounded px-4 py-3.5 transition-colors"
      >
        <FiShare2 size={16} />
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-gray-200 rounded shadow-lg z-20 overflow-hidden">
          <button
            type="button"
            onClick={shareOnWhatsApp}
            className="flex items-center gap-2 w-full text-left px-4 py-2.5 text-sm text-ink hover:bg-surface"
          >
            <FaWhatsapp size={15} className="text-emerald-600" />
            Share on WhatsApp
          </button>
          <button
            type="button"
            onClick={copyLink}
            className="flex items-center gap-2 w-full text-left px-4 py-2.5 text-sm text-ink hover:bg-surface border-t border-gray-100"
          >
            {copied ? <FiCheck size={15} className="text-emerald-600" /> : <FiCopy size={15} />}
            {copied ? 'Copied!' : 'Copy Link'}
          </button>
          <div className="flex items-center gap-2 px-4 py-2 text-[11px] text-muted border-t border-gray-100">
            <FiLink size={12} className="shrink-0" />
            <span className="truncate">{shareUrl}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShareProductButton;
