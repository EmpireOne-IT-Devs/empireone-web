import React, { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { FiAlertTriangle, FiCheckCircle } from "react-icons/fi";
import Button from "@/app/_components/button";
import Confirmation from "@/app/_components/confirmation";
import Select from "@/app/_components/select";
import TextArea from "@/app/_components/textarea";

const DEFAULT_VALUES = {
    disposition: "",
    inspectionNotes: "",
};

const DISPOSITION_OPTIONS = [
    { label: "Restock — return to available inventory", value: "restock" },
    { label: "Flag for disposal review", value: "dispose" },
];

export default function InspectReturnSection({
    assetReturn,
    onClose,
    onSubmit,
    submitting = false,
}) {
    const {
        control,
        handleSubmit,
        register,
        reset,
        setError,
        clearErrors,
        watch,
        formState: { errors, isSubmitting },
    } = useForm({ defaultValues: DEFAULT_VALUES, mode: "onChange" });
    const [submitError, setSubmitError] = useState("");
    const disposition = watch("disposition");
    const damaged = assetReturn?.condition === "Damaged";
    const dispositionOptions = damaged
        ? DISPOSITION_OPTIONS.filter((option) => option.value === "dispose")
        : DISPOSITION_OPTIONS;
    const isOpen = Boolean(assetReturn);

    useEffect(() => {
        if (!isOpen) return;
        reset(DEFAULT_VALUES);
        setSubmitError("");
    }, [isOpen, assetReturn?.uuid, reset]);

    const close = () => {
        reset(DEFAULT_VALUES);
        setSubmitError("");
        onClose?.();
    };

    const submit = async (values) => {
        setSubmitError("");
        clearErrors();
        try {
            await onSubmit?.({
                uuid: assetReturn.uuid,
                disposition: values.disposition,
                inspectionNotes: values.inspectionNotes.trim() || null,
            });
            close();
        } catch (error) {
            const apiErrors = error?.errors ?? {};
            let mappedError = false;
            Object.entries(apiErrors).forEach(([field, messages]) => {
                if (["disposition", "inspectionNotes"].includes(field)) {
                    setError(field, {
                        type: "server",
                        message: Array.isArray(messages) ? messages[0] : messages,
                    });
                    mappedError = true;
                }
            });
            if (!mappedError) {
                setSubmitError(error?.message || "Unable to complete this inspection. Try again.");
            }
        }
    };

    const busy = submitting || isSubmitting;

    return (
        <Confirmation
            isOpen={isOpen}
            onClose={close}
            title="Inspect returned asset"
            width="sm:max-w-xl"
        >
            {assetReturn && (
                <form onSubmit={handleSubmit(submit)} className="space-y-5 pb-2" noValidate>
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                        <p className="font-semibold text-gray-900">
                            {assetReturn.assetTag || "Unlabeled asset"}
                        </p>
                        <p className="mt-1 text-sm text-gray-600">
                            {assetReturn.employeeName || "Unknown employee"}
                            {assetReturn.employeeNumber ? ` · ${assetReturn.employeeNumber}` : ""}
                        </p>
                        <p className="mt-1 text-sm text-gray-600">
                            {assetReturn.reason} · Reported condition: {assetReturn.condition}
                        </p>
                        {assetReturn.notes && (
                            <p className="mt-3 border-t border-gray-200 pt-3 text-sm text-gray-600">
                                Return notes: {assetReturn.notes}
                            </p>
                        )}
                    </div>

                    <Controller
                        name="disposition"
                        control={control}
                        rules={{ required: "Select an inspection outcome." }}
                        render={({ field }) => (
                            <Select
                                label="Inspection outcome *"
                                name="disposition"
                                options={dispositionOptions}
                                value={field.value}
                                onChange={field.onChange}
                                keyboardNavigation
                                error={errors.disposition}
                            />
                        )}
                    />

                    {damaged && (
                        <div className="flex gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                            <FiAlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                            <p>
                                This asset was reported as damaged. It cannot be restocked without an approved resolution.
                                Flagging it for disposal review does not complete disposal or remove company ownership.
                            </p>
                        </div>
                    )}

                    {disposition === "dispose" && !damaged && (
                        <div className="flex gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                            <FiAlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                            <p>
                                This flags the asset for formal disposal review. The inventory record remains visible and company-owned.
                            </p>
                        </div>
                    )}

                    {disposition === "restock" && (
                        <div className="flex gap-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                            <FiCheckCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                            <p>
                                Restocking returns supported assets to available inventory after this inspection.
                            </p>
                        </div>
                    )}

                    <TextArea
                        label="Inspection notes"
                        name="inspectionNotes"
                        rows={3}
                        error={errors.inspectionNotes?.message}
                        {...register("inspectionNotes")}
                    />

                    {submitError && (
                        <p className="text-sm text-red-600" role="alert">{submitError}</p>
                    )}

                    <div className="flex flex-col justify-end gap-2 border-t border-gray-100 pt-4 sm:flex-row">
                        <Button
                            type="button"
                            variant="secondary"
                            outlined
                            disabled={busy}
                            onClick={close}
                            className="w-full sm:w-auto"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant={disposition === "dispose" ? "danger" : "success"}
                            loading={busy}
                            disabled={busy}
                            className="w-full sm:w-auto"
                        >
                            {disposition === "dispose" ? "Flag for disposal review" : "Complete inspection"}
                        </Button>
                    </div>
                </form>
            )}
        </Confirmation>
    );
}
