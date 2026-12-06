import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { publicApi } from './lib';

const SiteContext = createContext(null);

export function SiteProvider({ children }) {
  const [site, setSite] = useState(null);
  const [error, setError] = useState(false);
  const [lightbox, setLightbox] = useState(null); // { images: [{src, caption}], index }

  const load = useCallback(() => {
    setError(false);
    publicApi.get('/site')
      .then((r) => setSite(r.data))
      .catch(() => setError(true));
  }, []);

  useEffect(() => { load(); }, [load]);

  const openLightbox = useCallback((images, index = 0) => setLightbox({ images, index }), []);

  const value = {
    loaded: !!site,
    error,
    reload: load,
    settings: site?.settings || {},
    nav: site?.nav || {},
    pages: site?.pages || [],
    lightbox,
    setLightbox,
    openLightbox,
  };
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
