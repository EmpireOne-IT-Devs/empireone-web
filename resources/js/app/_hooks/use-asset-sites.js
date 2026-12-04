import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { get_app_data_thunk } from "@/app/redux/app-thunk";

export function useAssetSites(enabled) {
    const dispatch = useDispatch();
    const { data, loading } = useSelector((state) => state.app);
    const [reloading, setReloading] = useState(false);
    const [error, setError] = useState(null);
    const retry = useCallback(async () => {
        setReloading(true);
        setError(null);
        try {
            await dispatch(get_app_data_thunk());
        } catch (error) {
            setError(error.response?.data?.message || error.message || "Unable to load locations and sites.");
        } finally {
            setReloading(false);
        }
    }, [dispatch]);

    useEffect(() => {
        if (enabled && !loading && !Array.isArray(data.locations)) retry();
    }, [enabled, loading, data.locations, retry]);

    return {
        locations: data.locations ?? [],
        loading: loading || reloading,
        error,
        retry,
    };
}
