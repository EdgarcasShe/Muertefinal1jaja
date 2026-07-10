

(function () {
  'use strict';

  function initNav() {
    const buttons = document.querySelectorAll('#mainNav button');
    const modules = document.querySelectorAll('.module');
    const topbarName = document.getElementById('topbarModuleName');

    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        modules.forEach(m => m.classList.toggle('active', m.id === target));
        topbarName.textContent = btn.textContent.replace(/^\d+\s*/, '').trim();

        window.Storage.SS.registerPageView(topbarName.textContent);
        updateSessionStats();

        // refrescamos datos del módulo recién abierto
        if (target === 'mod-cookies') window.CookieManager.renderCookieList();
        if (target === 'mod-storage') { renderLocalStorageUsers(); }
        if (target === 'mod-dashboard') { refreshStats(); renderUserTable(); }
      });
    });
  }

  function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const parent = btn.closest('.module');
        parent.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        parent.querySelectorAll('.tab-panel').forEach(p => {
          p.style.display = (p.id === btn.dataset.tab) ? 'block' : 'none';
        });
      });
    });
  }

  /* =========================================================================
     2. RELOJ EN VIVO + TICKER DE ACTIVIDAD (sessionStorage)
     ======================================================================= */

  function tickClock() {
    const clock = document.getElementById('liveClock');
    if (clock) clock.textContent = new Date().toLocaleTimeString('es-GT');
  }

  function tickFeed() {
    const feed = document.getElementById('tickFeed');
    if (!feed || !window.Storage) return;
    const acciones = window.Storage.SS.getActions();
    if (acciones.length === 0) return;
    const ultima = acciones[acciones.length - 1];
    const seg = window.Storage.SS.getElapsedSeconds();
    feed.textContent = `${ultima.text} · sesión activa hace ${seg}s`;
  }

  function updateSessionStats() {
    const ssTime = document.getElementById('ssTime');
    const ssPages = document.getElementById('ssPages');
    const ssActions = document.getElementById('ssActions');
    if (!window.Storage) return;
    if (ssTime) ssTime.textContent = window.Storage.SS.getElapsedSeconds() + 's';
    if (ssPages) ssPages.textContent = window.Storage.SS.getSession().vistas;
    if (ssActions) ssActions.textContent = window.Storage.SS.getActions().length;
  }

  /* =========================================================================
     3. PREFERENCIAS VISUALES (localStorage) — panel Web Storage
     ======================================================================= */

  const ACCENT_MAP = { gold: '#d4a94a', teal: '#3fc7b0', blue: '#5b8def', red: '#e5555c' };

  function aplicarPreferencias(prefs) {
    document.documentElement.style.setProperty('--gold', ACCENT_MAP[prefs.accent] || ACCENT_MAP.gold);
    document.body.dataset.density = prefs.density;
    const selAccent = document.getElementById('pref-accent');
    const selDensity = document.getElementById('pref-density');
    if (selAccent) selAccent.value = prefs.accent;
    if (selDensity) selDensity.value = prefs.density;
  }

  function initPreferences() {
    const btn = document.getElementById('btnSavePref');
    if (!btn) return;
    aplicarPreferencias(window.Storage.LS.getPreferences());

    btn.addEventListener('click', () => {
      const prefs = {
        accent: document.getElementById('pref-accent').value,
        density: document.getElementById('pref-density').value
      };
      window.Storage.LS.savePreferences(prefs);
      aplicarPreferencias(prefs);
      window.Storage.SS.logAction('Actualizó sus preferencias visuales');
    });
  }

  /* =========================================================================
     4. PANEL DE USUARIOS EN LOCALSTORAGE (Módulo VI)
     ======================================================================= */

  function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderLocalStorageUsers(filtro = '') {
    const list = document.getElementById('lsUserList');
    const counter = document.getElementById('lsUserCount');
    if (!list || !window.Storage) return;

    let users = window.Storage.LS.getUsers();
    counter.textContent = users.length;

    if (filtro) {
      users = users.filter(u => u.usuario.toLowerCase().includes(filtro.toLowerCase()));
    }

    if (users.length === 0) {
      list.innerHTML = '<p class="text-faint small">No hay usuarios que coincidan.</p>';
      return;
    }

    list.innerHTML = users.map(u => `
      <div class="list-item" data-user="${escapeHtml(u.usuario)}">
        <div class="li-main">
          <span class="li-key">${escapeHtml(u.usuario)}</span>
          <span class="li-val">${escapeHtml(u.correo)} · registrado ${new Date(u.fechaRegistro).toLocaleDateString('es-GT')}</span>
        </div>
        <div class="li-actions">
          <button class="btn btn-ghost btn-sm" data-action="edit">Editar</button>
          <button class="btn btn-danger btn-sm" data-action="delete">Eliminar</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-action="delete"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const usuario = e.target.closest('.list-item').dataset.user;
        if (!confirm(`¿Eliminar al usuario "${usuario}"?`)) return;
        window.Storage.LS.deleteUser(usuario);
        window.Storage.SS.logAction(`Eliminó al usuario "${usuario}" desde el panel`);
        renderLocalStorageUsers(document.getElementById('lsSearch').value);
        refreshStats();
        renderUserTable();
      });
    });

    list.querySelectorAll('[data-action="edit"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const usuario = e.target.closest('.list-item').dataset.user;
        const user = window.Storage.LS.searchUser(usuario);
        const nuevoCorreo = prompt(`Nuevo correo para "${usuario}":`, user.correo);
        if (nuevoCorreo === null) return;
        if (!window.Validaciones.validarCorreo(nuevoCorreo)) {
          alert('Correo inválido según las reglas del Módulo I.');
          return;
        }
        window.Storage.LS.editUser(usuario, { correo: nuevoCorreo.trim().toLowerCase() });
        window.Storage.SS.logAction(`Editó el correo de "${usuario}"`);
        renderLocalStorageUsers(document.getElementById('lsSearch').value);
      });
    });
  }

  function initStoragePanel() {
    const search = document.getElementById('lsSearch');
    const btnExport = document.getElementById('btnLsExport');
    if (search) {
      search.addEventListener('input', () => renderLocalStorageUsers(search.value));
    }
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        window.Storage.LS.exportUsersJSON();
        window.Storage.SS.logAction('Exportó los usuarios a JSON');
      });
    }
    renderLocalStorageUsers();
    initPreferences();
  }

  /* =========================================================================
     5. DASHBOARD / ESTADÍSTICAS GLOBALES (Módulo VII)
     ======================================================================= */

  function refreshStats() {
    if (!window.Storage) return;
    const users = window.Storage.LS.getUsers();
    const cookies = window.CookieManager ? window.CookieManager.getAllCookies() : [];
    const cryptoCount = window.Storage.LS.countCryptoHistory();

    setText('dashUsers', users.length);
    setText('dashCookies', cookies.length);
    setText('dashCrypto', cryptoCount);
    setText('dashLS', window.Storage.LS.countKeys());
    setText('dashSS', window.Storage.SS.countKeys());
    setText('dashActions', window.Storage.SS.getActions().length);

    setText('lsUserCount', users.length);
    setText('ckCount', cookies.length);
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function renderUserTable() {
    const body = document.getElementById('dashTableBody');
    if (!body || !window.Storage) return;
    const users = window.Storage.LS.getUsers();

    if (users.length === 0) {
      body.innerHTML = '<tr class="empty-row"><td colspan="3">Sin usuarios registrados todavía.</td></tr>';
      return;
    }

    body.innerHTML = users.map(u => `
      <tr>
        <td class="mono-cell">${escapeHtml(u.usuario)}</td>
        <td>${new Date(u.fechaRegistro).toLocaleString('es-GT')}</td>
        <td>${u.ultimoAcceso ? new Date(u.ultimoAcceso).toLocaleString('es-GT') : '—'}</td>
      </tr>
    `).join('');
  }

  function initDashboardPanel() {
    const btn = document.getElementById('btnRefreshDash');
    if (btn) btn.addEventListener('click', () => { refreshStats(); renderUserTable(); });
    refreshStats();
    renderUserTable();
  }

  /* =========================================================================
     6. ARRANQUE GENERAL DE LA APLICACIÓN
     ======================================================================= */

  function init() {
    window.Storage.SS.initSession();

    initNav();
    initTabs();

    // Módulos de negocio (definidos en sus respectivos archivos)
    window.Validaciones.initRegistro();
    window.Validaciones.initLogin();
    window.Validaciones.initRegexEngine();
    window.Security.initCryptoPanel();
    window.CookieManager.initCookiePanel();

    initStoragePanel();
    initDashboardPanel();

    tickClock();
    setInterval(tickClock, 1000);
    setInterval(() => { tickFeed(); updateSessionStats(); }, 2000);
    updateSessionStats();

    window.Storage.SS.logAction('Aplicación iniciada');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.Dashboard = { refreshStats, renderUserTable, renderLocalStorageUsers };
})();


/* =========================================================================
   seguridad.js — Módulo IV: Encriptación personalizada
   + Desafío Extra: función hash propia para no guardar contraseñas
     en texto plano dentro de localStorage.
   Expone: window.Security
   ========================================================================= */

(function () {
  'use strict';

  /* =========================================================================
     1. ALGORITMO DE ENCRIPTACIÓN PROPIO (sustitución de vocales)
     A → @1   E → #2   I → &3   O → *4   U → %5
     Reversible en ambas direcciones.
     ======================================================================= */

  const ENCRYPT_MAP = { A: '@1', E: '#2', I: '&3', O: '*4', U: '%5' };
  const DECRYPT_MAP = Object.fromEntries(
    Object.entries(ENCRYPT_MAP).map(([letter, code]) => [code, letter])
  );

  // Patrón que reconoce cualquiera de los tokens cifrados: @1, #2, &3, *4, %5
  const DECRYPT_PATTERN = /@1|#2|&3|\*4|%5/g;

  function encryptText(text) {
    let result = '';
    for (const ch of text) {
      result += ENCRYPT_MAP[ch] !== undefined ? ENCRYPT_MAP[ch] : ch;
    }
    return result;
  }

  function decryptText(text) {
    return text.replace(DECRYPT_PATTERN, (token) => DECRYPT_MAP[token]);
  }

  /* =========================================================================
     2. FUNCIÓN HASH PROPIA (Desafío Extra +10 pts)
     No es un algoritmo criptográfico de nivel productivo, pero cumple el
     requisito de NO almacenar contraseñas en texto plano: aplica múltiples
     rondas de mezcla bit a bit (rotaciones + XOR + primos) sobre una sal
     aleatoria única por usuario.
     ======================================================================= */

  function generateSalt(length = 12) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let salt = '';
    const rand = new Uint32Array(length);
    (window.crypto || window.msCrypto).getRandomValues(rand);
    for (let i = 0; i < length; i++) salt += chars[rand[i] % chars.length];
    return salt;
  }

  function rotl(x, n) {
    return ((x << n) | (x >>> (32 - n))) >>> 0;
  }

  /**
   * customHash: algoritmo propio de mezcla (estilo FNV/DJB2 extendido).
   * Ejecuta varias rondas para dificultar ataques de fuerza bruta simples.
   */
  function customHash(input, rounds = 5) {
    let h1 = 0x811c9dc5; // semilla prima (base FNV)
    let h2 = 0x1000193;

    for (let round = 0; round < rounds; round++) {
      for (let i = 0; i < input.length; i++) {
        const code = input.charCodeAt(i) + round * 31;
        h1 ^= code;
        h1 = Math.imul(h1, 16777619) >>> 0;
        h1 = rotl(h1, (i % 13) + 1);

        h2 = (h2 + code * (i + 1 + round)) >>> 0;
        h2 = Math.imul(h2, 2654435761) >>> 0;
        h2 ^= rotl(h2, (i % 7) + 3);
      }
    }
    // combinamos ambos estados en un hex de 16 caracteres
    const combined = (BigInt(h1 >>> 0) << 32n) | BigInt(h2 >>> 0);
    return combined.toString(16).padStart(16, '0');
  }

  function hashPassword(plainPassword) {
    const salt = generateSalt();
    const hash = customHash(salt + plainPassword);
    return { salt, hash };
  }

  function verifyPassword(plainPassword, salt, expectedHash) {
    return customHash(salt + plainPassword) === expectedHash;
  }

  /* =========================================================================
     3. INTERFAZ — panel de encriptación
     ======================================================================= */

  function renderCryptoHistory() {
    const container = document.getElementById('cryptoHistList');
    const counter = document.getElementById('cryptoHistCount');
    if (!container || !window.Storage) return;

    const hist = window.Storage.LS.getCryptoHistory();
    counter.textContent = hist.length;

    if (hist.length === 0) {
      container.innerHTML = '<p class="text-faint small">Todavía no hay operaciones registradas.</p>';
      return;
    }

    container.innerHTML = hist.slice(0, 8).map(entry => `
      <div class="list-item">
        <div class="li-main">
          <span class="li-key">${entry.modo === 'encriptar' ? 'ENCRIPTAR' : 'DESENCRIPTAR'}</span>
          <span class="li-val">${escapeHtml(entry.entrada)} → ${escapeHtml(entry.salida)}</span>
          <span class="li-val text-faint">${entry.charsAntes} → ${entry.charsDespues} caracteres · ${new Date(entry.timestamp).toLocaleString('es-GT')}</span>
        </div>
      </div>
    `).join('');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function registerOperation(modo, entrada, salida) {
    const entry = {
      modo,
      entrada,
      salida,
      charsAntes: entrada.length,
      charsDespues: salida.length,
      timestamp: new Date().toISOString()
    };
    window.Storage.LS.addCryptoHistory(entry);
    return entry;
  }

  function initCryptoPanel() {
    const input = document.getElementById('crypto-input');
    const output = document.getElementById('crypto-output');
    const before = document.getElementById('cryptoBefore');
    const after = document.getElementById('cryptoAfter');
    const when = document.getElementById('cryptoWhen');
    const btnEncrypt = document.getElementById('btnEncrypt');
    const btnDecrypt = document.getElementById('btnDecrypt');
    const btnClear = document.getElementById('btnCryptoClear');
    const btnClearHist = document.getElementById('btnClearCryptoHist');

    if (btnEncrypt) {
      btnEncrypt.addEventListener('click', () => {
        const text = input.value;
        const result = encryptText(text);
        output.value = result;
        before.textContent = text.length;
        after.textContent = result.length;
        when.textContent = new Date().toLocaleTimeString('es-GT');
        registerOperation('encriptar', text, result);
        renderCryptoHistory();
        if (window.Storage) window.Storage.SS.logAction('Encriptó un texto');
        if (window.Dashboard) window.Dashboard.refreshStats();
      });
    }

    if (btnDecrypt) {
      btnDecrypt.addEventListener('click', () => {
        const text = input.value;
        const result = decryptText(text);
        output.value = result;
        before.textContent = text.length;
        after.textContent = result.length;
        when.textContent = new Date().toLocaleTimeString('es-GT');
        registerOperation('desencriptar', text, result);
        renderCryptoHistory();
        if (window.Storage) window.Storage.SS.logAction('Desencriptó un texto');
        if (window.Dashboard) window.Dashboard.refreshStats();
      });
    }

    if (btnClear) {
      btnClear.addEventListener('click', () => {
        input.value = '';
        output.value = '';
        before.textContent = '0';
        after.textContent = '0';
        when.textContent = '—';
      });
    }

    if (btnClearHist) {
      btnClearHist.addEventListener('click', () => {
        if (!confirm('¿Vaciar el historial de encriptación?')) return;
        window.Storage.LS.clearCryptoHistory();
        renderCryptoHistory();
        if (window.Dashboard) window.Dashboard.refreshStats();
      });
    }

    renderCryptoHistory();
  }

  window.Security = {
    encryptText,
    decryptText,
    hashPassword,
    verifyPassword,
    customHash,
    initCryptoPanel,
    renderCryptoHistory
  };
})();

/* =========================================================================
   storage.js — Módulo VI: Web Storage
   Responsable de TODA la persistencia en localStorage (permanente) y
   sessionStorage (efímera, se borra al cerrar el navegador).
   Expone un único objeto global: window.Storage = { LS, SS }
   ========================================================================= */

(function () {
  'use strict';

  /* ----------------------------------------------------------- constantes */
  const LS_KEYS = {
    USERS: 'swm_users',            // array de usuarios registrados
    PREFS: 'swm_preferences',      // preferencias visuales
    CRYPTO_HISTORY: 'swm_crypto_history' // historial de textos encriptados
  };

  const SS_KEYS = {
    SESSION: 'swm_session' // objeto con inicio, páginas vistas y acciones
  };

  /* ------------------------------------------------------------- helpers */
  function readJSON(store, key, fallback) {
    try {
      const raw = store.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.error(`[storage.js] Error leyendo "${key}":`, e);
      return fallback;
    }
  }

  function writeJSON(store, key, value) {
    try {
      store.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error(`[storage.js] Error escribiendo "${key}":`, e);
      return false;
    }
  }

  /* ========================================================================
     LOCAL STORAGE — persistencia permanente
     ======================================================================== */
  const LS = {

    /* ---------- USUARIOS ---------- */
    getUsers() {
      return readJSON(localStorage, LS_KEYS.USERS, []);
    },

    /**
     * Agrega un nuevo usuario. Devuelve { ok, error }.
     * El objeto `user` ya debe traer la contraseña hasheada (seguridad.js).
     */
    addUser(user) {
      const users = LS.getUsers();
      if (users.some(u => u.usuario.toLowerCase() === user.usuario.toLowerCase())) {
        return { ok: false, error: 'Ya existe un usuario con ese nombre.' };
      }
      if (users.some(u => u.correo.toLowerCase() === user.correo.toLowerCase())) {
        return { ok: false, error: 'Ya existe una cuenta con ese correo.' };
      }
      const now = new Date().toISOString();
      users.push({
        ...user,
        fechaRegistro: now,
        ultimoAcceso: null,
        accesos: 0
      });
      writeJSON(localStorage, LS_KEYS.USERS, users);
      return { ok: true };
    },

    editUser(usuario, updates) {
      const users = LS.getUsers();
      const idx = users.findIndex(u => u.usuario === usuario);
      if (idx === -1) return { ok: false, error: 'Usuario no encontrado.' };
      users[idx] = { ...users[idx], ...updates };
      writeJSON(localStorage, LS_KEYS.USERS, users);
      return { ok: true, user: users[idx] };
    },

    deleteUser(usuario) {
      const users = LS.getUsers().filter(u => u.usuario !== usuario);
      writeJSON(localStorage, LS_KEYS.USERS, users);
      return { ok: true };
    },

    searchUser(usuario) {
      return LS.getUsers().find(
        u => u.usuario.toLowerCase() === String(usuario).toLowerCase()
      ) || null;
    },

    /** Registra un acceso exitoso: incrementa contador y marca fecha. */
    registerAccess(usuario) {
      const users = LS.getUsers();
      const idx = users.findIndex(u => u.usuario === usuario);
      if (idx === -1) return null;
      users[idx].accesos = (users[idx].accesos || 0) + 1;
      users[idx].ultimoAcceso = new Date().toISOString();
      writeJSON(localStorage, LS_KEYS.USERS, users);
      return users[idx];
    },

    exportUsersJSON() {
      // Nunca exportamos el hash de contraseña en texto plano de más,
      // pero al ser un hash unidireccional (seguridad.js) es seguro incluirlo.
      const json = JSON.stringify(LS.getUsers(), null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'usuarios_secureweb.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return json;
    },

    /* ---------- PREFERENCIAS VISUALES ---------- */
    savePreferences(prefs) {
      writeJSON(localStorage, LS_KEYS.PREFS, prefs);
    },
    getPreferences() {
      return readJSON(localStorage, LS_KEYS.PREFS, { accent: 'gold', density: 'cómoda' });
    },

    /* ---------- HISTORIAL DE ENCRIPTACIÓN ---------- */
    addCryptoHistory(entry) {
      const hist = LS.getCryptoHistory();
      hist.unshift(entry); // más reciente primero
      writeJSON(localStorage, LS_KEYS.CRYPTO_HISTORY, hist.slice(0, 50));
    },
    getCryptoHistory() {
      return readJSON(localStorage, LS_KEYS.CRYPTO_HISTORY, []);
    },
    clearCryptoHistory() {
      localStorage.removeItem(LS_KEYS.CRYPTO_HISTORY);
    },
    countCryptoHistory() {
      return LS.getCryptoHistory().length;
    },

    /* ---------- utilitario genérico ---------- */
    countKeys() {
      return Object.keys(localStorage).length;
    }
  };

  /* ========================================================================
     SESSION STORAGE — datos efímeros de la sesión actual
     ======================================================================== */
  const SS = {

    /** Debe llamarse una sola vez al cargar la aplicación. */
    initSession() {
      let session = readJSON(sessionStorage, SS_KEYS.SESSION, null);
      if (!session) {
        session = {
          inicio: Date.now(),
          vistas: 0,
          acciones: []
        };
        writeJSON(sessionStorage, SS_KEYS.SESSION, session);
      }
      return session;
    },

    getSession() {
      return readJSON(sessionStorage, SS_KEYS.SESSION, { inicio: Date.now(), vistas: 0, acciones: [] });
    },

    saveSession(session) {
      writeJSON(sessionStorage, SS_KEYS.SESSION, session);
    },

    /** Cuenta una "vista" cada vez que el usuario navega a un módulo distinto. */
    registerPageView(moduleLabel) {
      const session = SS.getSession();
      session.vistas += 1;
      SS.saveSession(session);
      SS.logAction(`Navegó a "${moduleLabel}"`);
      return session.vistas;
    },

    /** Guarda una acción relevante realizada por el usuario durante la sesión. */
    logAction(text) {
      const session = SS.getSession();
      session.acciones.push({ text, ts: Date.now() });
      // limitamos a las últimas 200 para no saturar sessionStorage
      if (session.acciones.length > 200) session.acciones = session.acciones.slice(-200);
      SS.saveSession(session);
      return session.acciones;
    },

    getActions() {
      return SS.getSession().acciones;
    },

    getElapsedSeconds() {
      const session = SS.getSession();
      return Math.floor((Date.now() - session.inicio) / 1000);
    },

    countKeys() {
      return Object.keys(sessionStorage).length;
    }
  };

  window.Storage = { LS, SS };
})();

/* =========================================================================
   validaciones.js
   Módulo I   — Registro inteligente de usuarios (expresiones regulares)
   Módulo II  — Analizador de seguridad de contraseñas
   Módulo III — Motor de expresiones regulares (RegExp, exec, test, replace)
   También controla el flujo de inicio de sesión del Módulo V (cookies).
   ========================================================================= */

(function () {
  'use strict';

  /* =========================================================================
     1. PATRONES DE VALIDACIÓN (Módulo I)
     ======================================================================= */

  const PATTERNS = {
    // Dos o más palabras, solo letras/acentos y espacios, longitud mínima 10.
    nombreCompleto: /^[A-Za-zÁÉÍÓÚÑÜáéíóúñü]+(?:\s[A-Za-zÁÉÍÓÚÑÜáéíóúñü]+)+$/,
    // Dominios institucionales permitidos.
    correo: /^[a-zA-Z0-9._%+-]+@(gmail\.com|outlook\.com|yahoo\.com|edu\.gt)$/,
    // Formato guatemalteco: 8 dígitos.
    telefono: /^[0-9]{8}$/,
    // 8-15 caracteres, inicia con letra, incluye al menos un número.
    usuario: /^(?=[A-Za-z0-9_]{8,15}$)[A-Za-z][A-Za-z0-9_]*\d[A-Za-z0-9_]*$/,
    // Min 10, mayúscula, minúscula, número y carácter especial.
    password: /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,}$/
  };

  function validarNombre(v) {
    return PATTERNS.nombreCompleto.test(v.trim()) && v.trim().length >= 10;
  }
  function validarCorreo(v) {
    return PATTERNS.correo.test(v.trim().toLowerCase());
  }
  function validarTelefono(v) {
    return PATTERNS.telefono.test(v.trim());
  }
  function validarFechaNacimiento(v) {
    if (!v) return false;
    const fecha = new Date(v);
    if (isNaN(fecha.getTime())) return false;
    const hoy = new Date();
    if (fecha > hoy) return false;
    const edad = (hoy - fecha) / (1000 * 60 * 60 * 24 * 365.25);
    return edad >= 13;
  }
  function validarUsuario(v) {
    return PATTERNS.usuario.test(v.trim());
  }
  function validarPassword(v) {
    return PATTERNS.password.test(v);
  }

  /* =========================================================================
     2. ANALIZADOR DE FORTALEZA DE CONTRASEÑA (Módulo II)
     ======================================================================= */

  function evaluarFortaleza(password) {
    const criterios = {
      len: password.length >= 10,
      upper: /[A-Z]/.test(password),
      lower: /[a-z]/.test(password),
      num: /\d/.test(password),
      special: /[^A-Za-z0-9]/.test(password)
    };
    const puntos = Object.values(criterios).filter(Boolean).length;

    let nivel, color;
    if (password.length === 0) {
      nivel = 'Sin evaluar'; color = 'var(--text-faint)';
    } else if (puntos <= 2) {
      nivel = 'Débil'; color = 'var(--red)';
    } else if (puntos <= 4) {
      nivel = 'Media'; color = 'var(--gold)';
    } else {
      nivel = 'Fuerte'; color = 'var(--teal)';
    }
    const porcentaje = password.length === 0 ? 0 : Math.round((puntos / 5) * 100);
    return { criterios, puntos, nivel, color, porcentaje };
  }

  function pintarFortaleza(password) {
    const { criterios, nivel, color, porcentaje } = evaluarFortaleza(password);

    [['strengthFill', 'strengthLabel'], ['strengthFillBig', 'strengthLabelBig']].forEach(
      ([fillId, labelId]) => {
        const fill = document.getElementById(fillId);
        const label = document.getElementById(labelId);
        if (fill) { fill.style.width = porcentaje + '%'; fill.style.background = color; }
        if (label) { label.textContent = password.length ? `${nivel} (${porcentaje}%)` : 'Escribe una contraseña en el formulario para comenzar'; label.style.color = color; }
      }
    );

    const marks = {
      'crit-len': criterios.len, 'crit-upper': criterios.upper, 'crit-lower': criterios.lower,
      'crit-num': criterios.num, 'crit-special': criterios.special
    };
    Object.entries(marks).forEach(([id, ok]) => {
      const el = document.getElementById(id);
      if (el) el.style.color = ok ? 'var(--teal)' : 'var(--text-faint)';
    });
  }

  /* =========================================================================
     3. VALIDACIÓN EN VIVO + ENVÍO DEL FORMULARIO DE REGISTRO (Módulo I)
     ======================================================================= */

  function marcarCampo(fieldId, esValido) {
    const field = document.getElementById(fieldId);
    if (!field) return;
    field.classList.toggle('invalid', !esValido);
    field.classList.toggle('valid', esValido);
  }

  function showAlert(elId, type, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = `alert show alert-${type}`;
    el.textContent = message;
  }
  function hideAlert(elId) {
    const el = document.getElementById(elId);
    if (el) el.className = 'alert';
  }

  function initRegistro() {
    const nombre = document.getElementById('in-nombre');
    const correo = document.getElementById('in-correo');
    const telefono = document.getElementById('in-telefono');
    const nacimiento = document.getElementById('in-nacimiento');
    const usuario = document.getElementById('in-usuario');
    const password = document.getElementById('in-password');
    const password2 = document.getElementById('in-password2');
    const form = document.getElementById('formRegistro');

    if (!form) return;

    nombre.addEventListener('input', () => marcarCampo('f-nombre', validarNombre(nombre.value)));
    correo.addEventListener('input', () => marcarCampo('f-correo', validarCorreo(correo.value)));
    telefono.addEventListener('input', () => {
      telefono.value = telefono.value.replace(/[^0-9]/g, '').slice(0, 8);
      marcarCampo('f-telefono', validarTelefono(telefono.value));
    });
    nacimiento.addEventListener('change', () => marcarCampo('f-nacimiento', validarFechaNacimiento(nacimiento.value)));
    usuario.addEventListener('input', () => marcarCampo('f-usuario', validarUsuario(usuario.value)));
    password.addEventListener('input', () => {
      marcarCampo('f-password', validarPassword(password.value));
      pintarFortaleza(password.value);
      if (password2.value) marcarCampo('f-password2', password.value === password2.value);
    });
    password2.addEventListener('input', () => marcarCampo('f-password2', password.value === password2.value && password2.value.length > 0));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      hideAlert('registroAlert');

      const valNombre = validarNombre(nombre.value);
      const valCorreo = validarCorreo(correo.value);
      const valTelefono = validarTelefono(telefono.value);
      const valNacimiento = validarFechaNacimiento(nacimiento.value);
      const valUsuario = validarUsuario(usuario.value);
      const valPassword = validarPassword(password.value);
      const valPassword2 = password.value === password2.value && password2.value.length > 0;

      marcarCampo('f-nombre', valNombre);
      marcarCampo('f-correo', valCorreo);
      marcarCampo('f-telefono', valTelefono);
      marcarCampo('f-nacimiento', valNacimiento);
      marcarCampo('f-usuario', valUsuario);
      marcarCampo('f-password', valPassword);
      marcarCampo('f-password2', valPassword2);

      const todoValido = valNombre && valCorreo && valTelefono && valNacimiento &&
        valUsuario && valPassword && valPassword2;

      if (!todoValido) {
        showAlert('registroAlert', 'err', 'Revisa los campos marcados en rojo antes de continuar.');
        return;
      }

      // Módulo IV + Desafío Extra: la contraseña NUNCA se guarda en texto plano.
      const { salt, hash } = window.Security.hashPassword(password.value);

      const resultado = window.Storage.LS.addUser({
        nombre: nombre.value.trim(),
        correo: correo.value.trim().toLowerCase(),
        telefono: telefono.value.trim(),
        nacimiento: nacimiento.value,
        usuario: usuario.value.trim(),
        passwordSalt: salt,
        passwordHash: hash
      });

      if (!resultado.ok) {
        showAlert('registroAlert', 'err', resultado.error);
        return;
      }

      showAlert('registroAlert', 'ok', `Usuario "${usuario.value.trim()}" registrado correctamente.`);
      window.Storage.SS.logAction(`Registró la cuenta "${usuario.value.trim()}"`);
      form.reset();
      pintarFortaleza('');
      ['f-nombre', 'f-correo', 'f-telefono', 'f-nacimiento', 'f-usuario', 'f-password', 'f-password2']
        .forEach(id => document.getElementById(id).classList.remove('valid', 'invalid'));

      if (window.Dashboard) window.Dashboard.refreshStats();
      if (window.Dashboard) window.Dashboard.renderUserTable();
    });

    pintarFortaleza('');
  }

  /* =========================================================================
     4. INICIO DE SESIÓN → dispara cookies del Módulo V
     ======================================================================= */

  function pintarBienvenida(usuario, cookieInfo) {
    const box = document.getElementById('welcomeBox');
    if (!box) return;
    const fecha = cookieInfo.ultimoAccesoAnterior
      ? new Date(cookieInfo.ultimoAccesoAnterior).toLocaleString('es-GT')
      : '—';
    box.innerHTML = `
      <div class="alert alert-ok show">Bienvenido nuevamente, <strong>${usuario}</strong>.</div>
      <table class="data-table">
        <tr><td>Último acceso</td><td class="mono-cell">${fecha}</td></tr>
        <tr><td>Número de visitas</td><td class="mono-cell">${cookieInfo.visitas}</td></tr>
      </table>
    `;
  }

  function actualizarSessionPill() {
    const estado = window.CookieManager.getLoginState();
    const pill = document.getElementById('sessionPill');
    const label = document.getElementById('sessionUserLabel');
    if (!pill || !label) return;
    if (estado) {
      pill.classList.add('online');
      label.textContent = `Sesión: ${estado.usuario}`;
    } else {
      pill.classList.remove('online');
      label.textContent = 'Sin sesión activa';
    }
  }

  function initLogin() {
    const form = document.getElementById('formLogin');
    const btnLogout = document.getElementById('btnLogout');
    if (!form) return;

    // Si ya existe una sesión (cookie) al cargar, mostramos la bienvenida.
    const estadoPrevio = window.CookieManager.getLoginState();
    if (estadoPrevio) {
      pintarBienvenida(estadoPrevio.usuario, {
        ultimoAccesoAnterior: estadoPrevio.ultimoAcceso,
        visitas: estadoPrevio.visitas
      });
    }
    actualizarSessionPill();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      hideAlert('loginAlert');
      const usuarioVal = document.getElementById('li-usuario').value.trim();
      const passwordVal = document.getElementById('li-password').value;

      const user = window.Storage.LS.searchUser(usuarioVal);
      if (!user) {
        showAlert('loginAlert', 'err', 'Usuario no encontrado.');
        return;
      }
      const passOk = window.Security.verifyPassword(passwordVal, user.passwordSalt, user.passwordHash);
      if (!passOk) {
        showAlert('loginAlert', 'err', 'Contraseña incorrecta.');
        window.Storage.SS.logAction(`Intento de acceso fallido para "${usuarioVal}"`);
        return;
      }

      window.Storage.LS.registerAccess(user.usuario);
      const cookieInfo = window.CookieManager.createLoginCookies(user.usuario);
      pintarBienvenida(user.usuario, cookieInfo);
      actualizarSessionPill();
      showAlert('loginAlert', 'ok', 'Sesión iniciada correctamente.');
      window.Storage.SS.logAction(`Inició sesión como "${user.usuario}"`);
      window.CookieManager.renderCookieList();
      if (window.Dashboard) { window.Dashboard.refreshStats(); window.Dashboard.renderUserTable(); }
    });

    if (btnLogout) {
      btnLogout.addEventListener('click', () => {
        const estado = window.CookieManager.getLoginState();
        window.CookieManager.clearLoginCookies();
        actualizarSessionPill();
        document.getElementById('welcomeBox').innerHTML =
          '<p class="text-faint small">Sesión cerrada. Inicia sesión nuevamente para ver tus estadísticas de acceso.</p>';
        if (estado) window.Storage.SS.logAction(`Cerró sesión ("${estado.usuario}")`);
        window.CookieManager.renderCookieList();
      });
    }
  }

  /* =========================================================================
     5. MOTOR DE EXPRESIONES REGULARES (Módulo III)
     ======================================================================= */

  function parseFlags(raw) {
    // admite "g i m" o "gim"
    return raw.replace(/[^dgimsuy]/g, '');
  }

  function initRegexEngine() {
    const patternInput = document.getElementById('rx-pattern');
    const flagsInput = document.getElementById('rx-flags');
    const replaceInput = document.getElementById('rx-replace');
    const textArea = document.getElementById('rx-text');
    const resultBox = document.getElementById('rxResult');
    const btnTest = document.getElementById('btnRxTest');
    const btnExec = document.getElementById('btnRxExec');
    const btnReplace = document.getElementById('btnRxReplace');

    if (!btnTest) return;

    function buildRegex() {
      const pattern = patternInput.value;
      const flags = parseFlags(flagsInput.value);
      return new RegExp(pattern, flags);
    }

    function escapeHtml(str) {
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    btnTest.addEventListener('click', () => {
      hideAlert('rxAlert');
      try {
        const regex = buildRegex();
        const texto = textArea.value;
        const coincide = regex.test(texto);
        resultBox.innerHTML = `
          <p><strong>RegExp.test()</strong> devolvió:</p>
          <span class="badge ${coincide ? 'badge-teal' : ''}">${coincide ? 'true — hay coincidencia' : 'false — sin coincidencia'}</span>
        `;
        window.Storage.SS.logAction(`Ejecutó test() con /${patternInput.value}/`);
      } catch (err) {
        showAlert('rxAlert', 'err', 'Expresión regular inválida: ' + err.message);
      }
    });

    btnExec.addEventListener('click', () => {
      hideAlert('rxAlert');
      try {
        const flags = parseFlags(flagsInput.value).includes('g')
          ? parseFlags(flagsInput.value)
          : parseFlags(flagsInput.value) + 'g'; // forzamos global para recorrer todas
        const regex = new RegExp(patternInput.value, flags);
        const texto = textArea.value;
        const coincidencias = [];
        let match;
        let highlighted = escapeHtml(texto);
        while ((match = regex.exec(texto)) !== null) {
          coincidencias.push({ texto: match[0], indice: match.index, grupos: match.slice(1) });
          if (match.index === regex.lastIndex) regex.lastIndex++; // evita bucle infinito con patrones vacíos
        }
        // resaltado visual simple usando el mismo patrón con flag g
        const regexHi = new RegExp(patternInput.value, flags);
        highlighted = escapeHtml(texto).replace(regexHi, (m) => `<mark>${escapeHtml(m)}</mark>`);

        resultBox.innerHTML = `
          <p><strong>RegExp.exec()</strong> encontró ${coincidencias.length} coincidencia(s):</p>
          <div class="highlighted" style="margin-bottom:10px; line-height:1.8;">${highlighted}</div>
          ${coincidencias.map(c => `<span class="match-chip">"${escapeHtml(c.texto)}" @ ${c.indice}</span>`).join('') || '<p class="text-faint small">Sin coincidencias.</p>'}
        `;
        window.Storage.SS.logAction(`Ejecutó exec() con /${patternInput.value}/ (${coincidencias.length} match)`);
      } catch (err) {
        showAlert('rxAlert', 'err', 'Expresión regular inválida: ' + err.message);
      }
    });

    btnReplace.addEventListener('click', () => {
      hideAlert('rxAlert');
      try {
        const regex = buildRegex();
        const texto = textArea.value;
        const reemplazo = replaceInput.value;
        const resultado = texto.replace(regex, reemplazo);
        resultBox.innerHTML = `
          <p><strong>String.replace()</strong> resultado:</p>
          <textarea class="mono" rows="5" readonly>${escapeHtml(resultado)}</textarea>
        `;
        window.Storage.SS.logAction(`Ejecutó replace() con /${patternInput.value}/`);
      } catch (err) {
        showAlert('rxAlert', 'err', 'Expresión regular inválida: ' + err.message);
      }
    });
  }

  /* =========================================================================
     6. INICIALIZACIÓN
     ======================================================================= */

  window.Validaciones = {
    validarNombre, validarCorreo, validarTelefono, validarFechaNacimiento,
    validarUsuario, validarPassword, evaluarFortaleza,
    initRegistro, initLogin, initRegexEngine, actualizarSessionPill
  };
})();


