import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { mapAPI } from '../services/api.js';

// Satu-satunya sumber data direktori mitra (montir, toko, zona) untuk frontend.
const PartnerDirectoryContext = createContext(null);

const FETCH_TIMEOUT_MS = 8000;

export const PartnerDirectoryProvider = ({ children }) => {
  const [mechanics, setMechanics] = useState([]);
  const [stores, setStores] = useState([]);
  const [zones, setZones] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | refreshing | error
  const [error, setError] = useState(null);

  const inFlightRef = useRef(false);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const mechanicsRef = useRef(mechanics);
  const storesRef = useRef(stores);

  useEffect(() => {
    mechanicsRef.current = mechanics;
  }, [mechanics]);

  useEffect(() => {
    storesRef.current = stores;
  }, [stores]);

  const refresh = useCallback(async (options = {}) => {
    const silent = Boolean(options.silent);

    // Anti-overlap: poll/manual refresh tidak boleh menumpuk request.
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, FETCH_TIMEOUT_MS);

    if (!silent) {
      setStatus((prev) => (prev === 'ready' ? 'refreshing' : 'loading'));
    }
    setError(null);

    try {
      const res = await mapAPI.getInitialData({
        signal: controller.signal,
        timeoutMs: FETCH_TIMEOUT_MS,
      });

      if (!mountedRef.current || controller.signal.aborted) return;

      const data = res?.data?.data || {};
      const nextMechanics = Array.isArray(data.mechanics) ? data.mechanics : [];
      const nextStores = Array.isArray(data.stores) ? data.stores : [];
      const nextZones = Array.isArray(data.zones) ? data.zones : [];

      mechanicsRef.current = nextMechanics;
      storesRef.current = nextStores;
      setMechanics(nextMechanics);
      setStores(nextStores);
      setZones(nextZones);
      setStatus('ready');
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;

      const aborted =
        controller.signal.aborted ||
        err?.name === 'AbortError' ||
        err?.name === 'CanceledError' ||
        err?.code === 'ERR_CANCELED';

      if (aborted) {
        if (timedOut) {
          setError('Sinkronisasi direktori mitra melebihi 8 detik.');
          setStatus((prev) => (prev === 'ready' ? 'ready' : 'error'));
        }
        return;
      }

      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal memuat direktori mitra dari server.'
      );
      setStatus((prev) => (prev === 'ready' ? 'ready' : 'error'));
    } finally {
      clearTimeout(timer);
      if (abortRef.current === controller) abortRef.current = null;
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    refresh();
    return () => {
      mountedRef.current = false;
      if (abortRef.current) abortRef.current.abort();
    };
  }, [refresh]);

  const applyMechanicStatus = useCallback(async (id, nextStatus) => {
    const targetId = Number(id);
    if (!Number.isFinite(targetId)) {
      throw new Error('ID posko tidak valid.');
    }

    const previous = mechanicsRef.current;
    const optimistic = previous.map((mechanic) =>
      Number(mechanic.id) === targetId
        ? { ...mechanic, status: nextStatus }
        : mechanic
    );
    mechanicsRef.current = optimistic;
    setMechanics(optimistic);

    try {
      const res = await mapAPI.updateMechanicStatus(targetId, nextStatus);
      return res?.data || { success: true };
    } catch (err) {
      // Rollback optimistic update bila backend menolak / offline.
      mechanicsRef.current = previous;
      setMechanics(previous);
      throw err;
    }
  }, []);

  const applyStoreStatus = useCallback(async (id, isOpen) => {
    const targetId = Number(id);
    if (!Number.isFinite(targetId)) {
      throw new Error('ID toko tidak valid.');
    }

    const nextIsOpen = Boolean(isOpen);
    const previous = storesRef.current;
    const optimistic = previous.map((store) =>
      Number(store.id) === targetId
        ? { ...store, is_open: nextIsOpen }
        : store
    );
    storesRef.current = optimistic;
    setStores(optimistic);

    try {
      const res = await mapAPI.updateStoreStatus(targetId, nextIsOpen);
      return res?.data || { success: true };
    } catch (err) {
      storesRef.current = previous;
      setStores(previous);
      throw err;
    }
  }, []);

  const value = useMemo(
    () => ({
      mechanics,
      stores,
      zones,
      status,
      error,
      refresh,
      applyMechanicStatus,
      applyStoreStatus,
    }),
    [
      mechanics,
      stores,
      zones,
      status,
      error,
      refresh,
      applyMechanicStatus,
      applyStoreStatus,
    ]
  );

  return (
    <PartnerDirectoryContext.Provider value={value}>
      {children}
    </PartnerDirectoryContext.Provider>
  );
};

export const usePartnerDirectory = () => {
  const context = useContext(PartnerDirectoryContext);
  if (!context) {
    throw new Error(
      'usePartnerDirectory harus dipakai di dalam PartnerDirectoryProvider.'
    );
  }
  return context;
};

export default PartnerDirectoryContext;
