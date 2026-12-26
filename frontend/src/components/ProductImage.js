import React, { useEffect, useState } from 'react';
import { getImageUrl, getThumbUrl } from '../api/axiosConfig';

/**
 * Drop-in replacement for <img src={getImageUrl(path)} /> in grid, cart,
 * search and swatch contexts: requests the small compressed thumbnail
 * (see scripts/generate_product_thumbnails.py) instead of the full
 * original product photo, which is what made pages full of product
 * images feel slow to load. If a thumbnail is ever missing (a product
 * photo added after the last thumbnail run) it falls back to the
 * full-resolution original automatically on error, so a missing
 * thumbnail never shows a broken image.
 */
const ProductImage = ({ src, alt = '', thumb = true, placeholder, ...imgProps }) => {
  const initialSrc = (thumb ? getThumbUrl(src) : getImageUrl(src)) || placeholder || null;
  const [current, setCurrent] = useState(initialSrc);

  useEffect(() => {
    setCurrent((thumb ? getThumbUrl(src) : getImageUrl(src)) || placeholder || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, thumb]);

  const handleError = () => {
    const fullSrc = getImageUrl(src);
    if (thumb && fullSrc && current !== fullSrc) {
      setCurrent(fullSrc);
    } else if (placeholder && current !== placeholder) {
      setCurrent(placeholder);
    }
  };

  return <img src={current} alt={alt} onError={handleError} {...imgProps} />;
};

export default ProductImage;
