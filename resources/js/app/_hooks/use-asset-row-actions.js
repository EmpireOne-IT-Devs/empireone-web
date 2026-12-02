import { useEffect, useRef, useState } from "react";
import { router, usePage } from "@inertiajs/react";
import { useDispatch } from "react-redux";
import { setAlert } from "@/app/redux/app-slice";
import { get_inventory_asset_thunk } from "@/app/redux/asset-device-thunk";

/**
 * State for a delete confirmation. `remove(row)` resolves to null on success or to an error message.
 */
export function useAssetDelete({ remove, onDeleted }) {
    const [target, setTarget] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const open = (row) => {
        setError(null);
        setTarget(row);
    };

    const close = () => {
        if (!busy) setTarget(null);
    };

    const confirm = async () => {
        if (busy || !target) return;
        setBusy(true);
        setError(null);
        const message = await remove(target);
        setBusy(false);
        if (message) {
            setError(message);
            return;
        }
        const deleted = target;
        setTarget(null);
        onDeleted?.(deleted);
    };

    return { target, busy, error, open, close, confirm };
}

/**
 * The combined Devices list links here as `?edit=<uuid>`. Loads that record once and hands it to `onRecord`.
 */
export function useAssetEditFromQuery(category, onRecord) {
    const dispatch = useDispatch();
    const { url } = usePage();
    const handled = useRef(false);

    useEffect(() => {
        const uuid = new URLSearchParams(url.split("?")[1] ?? "").get("edit");
        if (!uuid || handled.current) return;
        handled.current = true;

        // Drop the parameter (in Inertia's own history entry) so a refresh does not reopen the form.
        router.replace({ url: url.split("?")[0], preserveState: true, preserveScroll: true });
        dispatch(get_inventory_asset_thunk({ category, uuid })).then((result) => {
            if (get_inventory_asset_thunk.fulfilled.match(result)) {
                onRecord(result.payload.data);
                return;
            }
            dispatch(
                setAlert({
                    open: true,
                    type: "error",
                    title: "Could not open the asset",
                    message: result.payload?.message ?? "The asset could not be loaded.",
                }),
            );
        });
        // Runs once on arrival; the handler only sets state.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}
