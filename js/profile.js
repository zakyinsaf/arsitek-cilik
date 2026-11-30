/* ======================================
   PROFIL SISWA & PENGATURAN PERANGKAT
   Beberapa siswa bisa memakai satu perangkat (mis. tablet sekolah).
   Setiap profil punya progres, lencana, rekor, dan rapor sendiri.
   ====================================== */
const Profile = (() => {
  const KEY = 'arsitekCilik_profiles';
  const SETTINGS_KEY = 'arsitekCilik_settings';
  let data = { active: 'default', list: [{ id: 'default', name: 'Arsitek' }] };
  let settings = { structured: false, largeText: false };

  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.list) && d.list.length) data = d;
    }
    const rs = localStorage.getItem(SETTINGS_KEY);
    if (rs) settings = Object.assign(settings, JSON.parse(rs));
  } catch (e) { /* abaikan */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* abaikan */ }
  }

  /** Kunci penyimpanan khusus profil aktif (profil "default" memakai kunci lama agar progres lama tetap ada) */
  function key(base) {
    return data.active === 'default' ? base : `${base}__${data.active}`;
  }
  function active() {
    return data.list.find(p => p.id === data.active) || data.list[0];
  }
  function list() { return data.list.slice(); }
  function add(name) {
    const id = 'p' + Date.now().toString(36);
    data.list.push({ id, name: (name || 'Siswa').slice(0, 24) });
    save();
    return id;
  }
  function switchTo(id) {
    if (!data.list.some(p => p.id === id)) return;
    data.active = id;
    save();
  }
  function rename(id, name) {
    const p = data.list.find(x => x.id === id);
    if (p && name) { p.name = name.slice(0, 24); save(); }
  }
  function remove(id) {
    if (id === 'default') return;
    data.list = data.list.filter(p => p.id !== id);
    if (data.active === id) data.active = 'default';
    try {
      Object.keys(localStorage).filter(k => k.endsWith(`__${id}`)).forEach(k => localStorage.removeItem(k));
    } catch (e) { /* abaikan */ }
    save();
  }

  function getSetting(k) { return settings[k]; }
  function setSetting(k, v) {
    settings[k] = v;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* abaikan */ }
  }

  return { key, active, list, add, switchTo, rename, remove, getSetting, setSetting };
})();
