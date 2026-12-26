import React from 'react';
import { FiClock } from 'react-icons/fi';

// Shown instead of a bare skeleton once a product fetch has taken a while -
// an honest explanation, not a vague spinner, for the owner-reported
// "products load very late" complaint. The backend runs on Render's free
// plan and spins down after 15 minutes idle, so the first request after a
// quiet spell can take up to about a minute while it cold-boots.
const ColdStartNotice = () => (
  <div className="flex items-center gap-2.5 bg-surface border border-gray-200 rounded-lg px-4 py-3 mb-6 text-sm text-ink">
    <FiClock className="text-brand shrink-0" size={16} />
    <p>
      Still loading - our server is waking up after a quiet spell. This can take up to a minute on
      the first visit, then it&rsquo;s fast again.
    </p>
  </div>
);

export default ColdStartNotice;
