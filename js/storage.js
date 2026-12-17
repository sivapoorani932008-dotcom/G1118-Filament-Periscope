/**
 * Safe browser storage helpers for G1118: Filament Periscope.
 * Guards against SecurityError / QuotaExceededError in restricted contexts.
 */
(function initGameStorage(globalScope) {
  function getItem(key, fallback = null) {
    try {
      const value = globalScope.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function setItem(key, value) {
    try {
      globalScope.localStorage.setItem(key, String(value));
      return true;
    } catch {
      return false;
    }
  }

  function removeItem(key) {
    try {
      globalScope.localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  function getBoolean(key, fallback = false) {
    const raw = getItem(key, null);
    if (raw === null) {
      return fallback;
    }
    if (raw === "true") {
      return true;
    }
    if (raw === "false") {
      return false;
    }
    return fallback;
  }

  function getNumber(key, fallback, min = -Infinity, max = Infinity) {
    const raw = getItem(key, null);
    if (raw === null) {
      return fallback;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.max(min, Math.min(max, parsed));
  }

  globalScope.GameStorage = Object.freeze({
    getItem,
    setItem,
    removeItem,
    getBoolean,
    getNumber
  });
})(window);
