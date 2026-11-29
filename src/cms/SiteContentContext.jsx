import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { defaultPackages, defaultSiteContent } from './defaultContent.js';

const SiteContentContext = createContext({
  content: defaultSiteContent,
  packages: defaultPackages
});

export function SiteContentProvider({ children }) {
  const [siteData, setSiteData] = useState({
    content: defaultSiteContent,
    packages: defaultPackages
  });

  useEffect(() => {
    const controller = new AbortController();
    const loadSiteData = async () => {
      try {
        const response = await fetch('/api/public/site', {
          signal: controller.signal,
          credentials: 'same-origin'
        });
        if (!response.ok) throw new Error(`Public site data request failed with HTTP ${response.status}.`);
        const result = await response.json();
        if (!result?.content || !Array.isArray(result.packages)) {
          throw new Error('Public site data response is invalid.');
        }
        if (!controller.signal.aborted) {
          setSiteData({ content: result.content, packages: result.packages });
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        console.error('Unable to load editable site content; using bundled defaults:', error);
      }
    };

    void loadSiteData();
    return () => controller.abort();
  }, []);

  const value = useMemo(() => siteData, [siteData]);
  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}
