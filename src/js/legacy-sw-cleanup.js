/**
 * Removes the service worker and caches that earlier versions of the site installed (the PWA was dropped).
 * Safe to delete once old visitors have had time to pick up the change.
 * @returns {Promise<void>}
 */
export const removeLegacyServiceWorker = async () => {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  }
  if ('caches' in window) {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
  }
};
