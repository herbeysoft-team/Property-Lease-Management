import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * useApi — wraps any API call with loading/error/data state.
 *
 * @param {Function} apiFn  — the API function to call, e.g. () => propertyAPI.list()
 * @param {Array}    deps   — re-fetch when these change (like useEffect deps)
 * @param {object}   opts   — { immediate: bool, initialData: any }
 */
export const useApi = (apiFn, deps = [], opts = {}) => {
  const { immediate = true, initialData = null } = opts;
  const [data, setData]       = useState(initialData);
  const [loading, setLoading] = useState(immediate);
  const [error, setError]     = useState(null);
  const mountedRef             = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const execute = useCallback(async (...args) => {
    setLoading(true);
    setError(null);
    try {
      const res = await (args.length ? apiFn(...args) : apiFn());
      if (mountedRef.current) {
        setData(res.data.data ?? res.data);
      }
      return res.data.data ?? res.data;
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Request failed';
      if (mountedRef.current) setError(msg);
      throw err;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [apiFn]); // eslint-disable-line

  useEffect(() => {
    if (immediate) execute();
  }, deps); // eslint-disable-line

  return { data, loading, error, refetch: execute };
};

/**
 * usePaginatedApi — for list endpoints with pagination query params.
 */
export const usePaginatedApi = (apiFn, initialParams = {}) => {
  const [params, setParams]         = useState({ page: 1, limit: 20, ...initialParams });
  const [data, setData]             = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);

  const fetch = useCallback(async (overrideParams) => {
    setLoading(true);
    setError(null);
    try {
      const merged = { ...params, ...overrideParams };
      setParams(merged);
      const res = await apiFn(merged);
      setData(res.data.data ?? []);
      setPagination(res.data.pagination ?? null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  }, [params, apiFn]);

  useEffect(() => { fetch(); }, []); // eslint-disable-line

  const updateParams = (newParams) => fetch({ ...params, ...newParams, page: 1 });
  const changePage   = (page)      => fetch({ ...params, page });

  return { data, pagination, loading, error, refetch: fetch, updateParams, changePage, params };
};