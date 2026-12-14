import React, { useEffect, useId, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { FiCornerUpLeft, FiRotateCcw } from "react-icons/fi";
import Modal from "@/app/_components/modal";
import Input from "@/app/_components/input";
import Select from "@/app/_components/select";
import TextArea from "@/app/_components/textarea";
import Button from "@/app/_components/button";
import {
    RETURN_CONDITIONS,
    RETURN_REASONS,
    toOptions,
} from "./device-return-helpers";

const DEFAULT_VALUES = {
    issuance: null,
    reason: "Resignation",
    condition: "Good",
    notes: "",
};

function issuedAssetLabel(asset) {
    const description = asset.assetName || asset.serialNumber || "Issued asset";
    return asset.assetTag ? `${asset.assetTag} — ${description}` : description;
}

function issuedAssetMeta(asset) {
    return [
        asset.employeeName,
        asset.employeeNumber,
        asset.assetCategory?.replace(/_/g, " "),
    ].filter(Boolean).join(" · ");
}

function errorMessage(value) {
    return Array.isArray(value) ? value[0] : value;
}

export default function ProcessReturnSection({
    isOpen,
    onClose,
    onSubmit,
    onSearchIssued,
    onClearIssued,
    issuedAssets = [],
    issuedTotal = 0,
    issuedLoading = false,
    submitting = false,
}) {
    const {
        register,
        handleSubmit,
        control,
        reset,
        watch,
        setError,
        clearErrors,
        formState: { errors, isSubmitting },
    } = useForm({ defaultValues: DEFAULT_VALUES, mode: "onChange" });
    const [assetQuery, setAssetQuery] = useState("");
    const [isLookupOpen, setIsLookupOpen] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [lookupError, setLookupError] = useState("");
    const [submitError, setSubmitError] = useState("");
    const listId = useId();
    const lookupRef = useRef(null);
    const selectedIssuance = watch("issuance");
    const normalizedQuery = assetQuery.trim();
    const showResults = isOpen && isLookupOpen && !selectedIssuance;
    const searchTerm = normalizedQuery.length >= 2 ? normalizedQuery : "";

    useEffect(() => {
        if (!isOpen) return;
        reset(DEFAULT_VALUES);
        setAssetQuery("");
        setIsLookupOpen(false);
        setHasSearched(false);
        setLookupError("");
        setSubmitError("");
        onClearIssued?.();
    }, [isOpen, onClearIssued, reset]);

    useEffect(() => {
        if (!isOpen || !isLookupOpen || selectedIssuance) {
            return undefined;
        }

        let active = true;
        let request;
        const timer = window.setTimeout(() => {
            setLookupError("");
            request = onSearchIssued?.({
                ...(searchTerm ? { search: searchTerm } : {}),
                page: 1,
                per_page: 50,
            });
            if (!request) return;
            request.unwrap()
                .then(() => {
                    if (active) setHasSearched(true);
                })
                .catch((error) => {
                    if (!active) return;
                    setLookupError(error?.message || "Unable to search issued assets.");
                    setHasSearched(true);
                });
        }, 250);

        return () => {
            active = false;
            window.clearTimeout(timer);
            request?.abort?.();
        };
    }, [isLookupOpen, isOpen, onSearchIssued, searchTerm, selectedIssuance]);

    const clearSelection = (field) => {
        field.onChange(null);
        setAssetQuery("");
        setIsLookupOpen(false);
        setHasSearched(false);
        setLookupError("");
        clearErrors("issuance");
        onClearIssued?.();
    };

    const close = () => {
        reset(DEFAULT_VALUES);
        setAssetQuery("");
        setIsLookupOpen(false);
        onClearIssued?.();
        onClose?.();
    };

    const submit = async (values) => {
        setSubmitError("");
        clearErrors();
        const { issuance, ...fields } = values;
        try {
            await onSubmit?.({
                assetCategory: issuance.assetCategory,
                assetUuid: issuance.assetUuid,
                liabilityFormUuid: issuance.liabilityFormUuid,
                ...fields,
                notes: fields.notes.trim() || null,
            });
            close();
        } catch (error) {
            const apiErrors = error?.errors ?? {};
            const fieldNames = {
                assetCategory: "issuance",
                assetUuid: "issuance",
                liabilityFormUuid: "issuance",
            };
            let mappedError = false;
            Object.entries(apiErrors).forEach(([field, messages]) => {
                const target = fieldNames[field] || field;
                if (["issuance", "reason", "condition", "notes"].includes(target)) {
                    setError(target, { type: "server", message: errorMessage(messages) });
                    mappedError = true;
                }
            });
            if (!mappedError) {
                setSubmitError(error?.message || "Unable to record this return. Try again.");
            }
        }
    };

    const busy = submitting || isSubmitting;

    return (
        <Modal
            isOpen={isOpen}
            onClose={close}
            width="max-w-xl"
            trapFocus
            ariaLabel="Process asset return"
            title={
                <div>
                    <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-snug text-neutral-800">
                        <FiCornerUpLeft className="h-4 w-4 text-purple-600" aria-hidden="true" />
                        Process Asset Return
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        Select an actively issued asset and record its return condition.
                    </p>
                </div>
            }
        >
            <form
                onSubmit={handleSubmit(submit)}
                className="mt-4 flex flex-col gap-5 p-2"
                noValidate
            >
                <Controller
                    name="issuance"
                    control={control}
                    rules={{ required: "Search and select an issued asset." }}
                    render={({ field }) => (
                        <div ref={lookupRef} className="relative">
                            <Input
                                label="Search issued assets *"
                                name="issued_asset_lookup"
                                value={field.value ? issuedAssetLabel(field.value) : assetQuery}
                                placeholder="Search by asset tag, serial, name, or employee"
                                maxLength={150}
                                role="combobox"
                                aria-autocomplete="list"
                                aria-expanded={showResults}
                                aria-controls={showResults ? listId : undefined}
                                aria-invalid={Boolean(errors.issuance)}
                                error={errors.issuance}
                                onChange={(event) => {
                                    if (field.value) field.onChange(null);
                                    onClearIssued?.();
                                    clearErrors("issuance");
                                    setAssetQuery(event.target.value);
                                    setIsLookupOpen(true);
                                    setHasSearched(false);
                                    setLookupError("");
                                }}
                                onFocus={() => {
                                    if (!field.value) {
                                        setIsLookupOpen(true);
                                        setHasSearched(false);
                                    }
                                }}
                                onBlur={(event) => {
                                    if (!lookupRef.current?.contains(event.relatedTarget)) {
                                        setIsLookupOpen(false);
                                    }
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === "Escape") setIsLookupOpen(false);
                                }}
                            />
                            {!field.value && normalizedQuery.length < 2 && (
                                <p className="mt-1 text-xs text-gray-500">
                                    Showing active issued assets. Type at least 2 characters to refine.
                                </p>
                            )}
                            {field.value && (
                                <div className="mt-2 flex items-start justify-between gap-3 rounded-lg border border-purple-100 bg-purple-50/60 p-3">
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">
                                            {issuedAssetLabel(field.value)}
                                        </p>
                                        <p className="mt-0.5 text-xs capitalize text-gray-600">
                                            {issuedAssetMeta(field.value)}
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        outlined
                                        size="xs"
                                        onClick={() => clearSelection(field)}
                                    >
                                        Change
                                    </Button>
                                </div>
                            )}
                            {showResults && (
                                <div
                                    id={listId}
                                    role="listbox"
                                    aria-label="Issued asset search results"
                                    aria-busy={issuedLoading}
                                    className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg"
                                >
                                    {issuedLoading && (
                                        <p role="status" aria-live="polite" className="px-3 py-2 text-sm text-gray-600">
                                            Searching issued assets…
                                        </p>
                                    )}
                                    {!issuedLoading && lookupError && (
                                        <p role="alert" className="px-3 py-2 text-sm text-red-600">
                                            {lookupError}
                                        </p>
                                    )}
                                    {!issuedLoading && !lookupError && issuedAssets.map((asset) => (
                                        <button
                                            key={`${asset.liabilityFormUuid}:${asset.assetUuid}`}
                                            type="button"
                                            role="option"
                                            aria-selected={false}
                                            className="flex w-full flex-col rounded-md px-3 py-2 text-left text-sm hover:bg-purple-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                                            onMouseDown={(event) => event.preventDefault()}
                                            onClick={() => {
                                                field.onChange(asset);
                                                setAssetQuery("");
                                                setIsLookupOpen(false);
                                                setHasSearched(false);
                                                setLookupError("");
                                                onClearIssued?.();
                                            }}
                                        >
                                            <span className="font-medium text-gray-900">
                                                {issuedAssetLabel(asset)}
                                            </span>
                                            <span className="mt-0.5 text-xs capitalize text-gray-600">
                                                {issuedAssetMeta(asset)}
                                            </span>
                                        </button>
                                    ))}
                                    {!issuedLoading && hasSearched && !lookupError && issuedAssets.length === 0 && (
                                        <p role="status" aria-live="polite" className="px-3 py-3 text-sm text-gray-700">
                                            {searchTerm
                                                ? "No active issued assets match this search."
                                                : "No active issued assets available."}
                                        </p>
                                    )}
                                    {!issuedLoading && !hasSearched && !lookupError && (
                                        <p role="status" aria-live="polite" className="px-3 py-3 text-sm text-gray-700">
                                            Loading issued assets…
                                        </p>
                                    )}
                                    {!issuedLoading && issuedAssets.length > 0 && issuedTotal > issuedAssets.length && (
                                        <p className="px-3 py-2 text-xs text-gray-500">
                                            Showing the first {issuedAssets.length} matches. Refine your search for more specific results.
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Controller
                        name="reason"
                        control={control}
                        rules={{ required: "Select a return reason." }}
                        render={({ field }) => (
                            <Select
                                label="Return reason *"
                                name="reason"
                                options={toOptions(RETURN_REASONS)}
                                value={field.value}
                                onChange={field.onChange}
                                keyboardNavigation
                                error={errors.reason}
                            />
                        )}
                    />
                    <Controller
                        name="condition"
                        control={control}
                        rules={{ required: "Select the reported condition." }}
                        render={({ field }) => (
                            <Select
                                label="Reported condition *"
                                name="condition"
                                options={toOptions(RETURN_CONDITIONS)}
                                value={field.value}
                                onChange={field.onChange}
                                keyboardNavigation
                                error={errors.condition}
                            />
                        )}
                    />
                </div>

                <TextArea
                    label="Return notes"
                    name="notes"
                    rows={3}
                    error={errors.notes?.message}
                    {...register("notes")}
                />

                {submitError && (
                    <p className="text-sm text-red-600" role="alert">{submitError}</p>
                )}

                <div className="mt-1 flex flex-col justify-end gap-2 border-t border-gray-100 pt-4 sm:flex-row">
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
                        variant="secondary"
                        disabled={busy}
                        loading={busy}
                        className="w-full sm:w-auto"
                    >
                        <FiRotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                        Process Return
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
