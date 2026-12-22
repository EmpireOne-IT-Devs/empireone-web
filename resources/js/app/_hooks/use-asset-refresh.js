import { useEffect, useState } from "react";

export function useAssetRefresh(loading) {
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        if (loading) return;
        const refresh = () => {
            if (document.visibilityState === "visible") setReloadKey((key) => key + 1);
        };
        const timer = window.setInterval(refresh, 30000);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
        };
    }, [loading]);

    return [reloadKey, setReloadKey];
}
