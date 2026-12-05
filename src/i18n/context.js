import { createContext } from 'react';

/**
 * Kept in its own module so LanguageContext.jsx exports only the provider
 * component, which is what react-refresh needs for Fast Refresh to work.
 * Named context.js, not languageContext.js: on a case-insensitive filesystem
 * the latter shadows LanguageContext.jsx when resolving './LanguageContext'.
 */
export const LanguageContext = createContext(null);
