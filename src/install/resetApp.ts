// "Uygulamayı sıfırla": telefondaki site verisini (kayıtlar, önbellek, eski sürüm) temizleyip baştan yükler.
// Chrome → Site ayarları → Verileri sil ile aynı işi görür; sunucudaki turnuvalar ve skorlar silinmez.

export async function resetApp(): Promise<void> {
  try {
    localStorage.clear()
  } catch {
    // önemli değil
  }
  try {
    sessionStorage.clear()
  } catch {
    // önemli değil
  }
  try {
    if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k)
  } catch {
    // önemli değil
  }
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? []
    for (const r of regs) await r.unregister()
  } catch {
    // önemli değil
  }
  try {
    const dbs = (await indexedDB.databases?.()) ?? []
    for (const d of dbs) if (d.name) indexedDB.deleteDatabase(d.name)
  } catch {
    // önemli değil
  }
  window.location.replace('/')
}
