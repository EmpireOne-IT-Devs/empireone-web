import { useEffect } from "react";
import { useForm } from "react-hook-form";

export default function useAssetForm({
    apiErrors,
    apiToForm = {},
    defaultValues,
    isOpen,
    onClose,
    record,
    toFormValues,
}) {
    const form = useForm({ defaultValues });
    const { reset, setError } = form;
    const apiErrorsKey = JSON.stringify(apiErrors ?? {});
    useEffect(() => {
        if (isOpen) reset(record ? toFormValues(record) : defaultValues);
    }, [defaultValues, isOpen, record, reset, toFormValues]);

    useEffect(() => {
        if (!apiErrorsKey || apiErrorsKey === "{}") return;
        Object.entries(JSON.parse(apiErrorsKey)).forEach(([field, messages]) => {
            const message = Array.isArray(messages) ? messages[0] : String(messages);
            setError(apiToForm[field] ?? field, { type: "server", message });
        });
    }, [apiErrorsKey, apiToForm, setError]);

    const handleClose = () => {
        reset(defaultValues);
        onClose?.();
    };

    return { ...form, editing: Boolean(record), handleClose };
}
