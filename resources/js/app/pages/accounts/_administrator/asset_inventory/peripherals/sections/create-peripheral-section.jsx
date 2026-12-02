import React, { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { FiSave, FiPackage } from "react-icons/fi";
import Modal from "@/app/_components/modal";
import Input from "@/app/_components/input";
import Select from "@/app/_components/select";
import TextArea from "@/app/_components/textarea";
import Button from "@/app/_components/button";
import {
    LOCATIONS,
    PERIPHERAL_STATUSES,
    PERIPHERAL_TYPES,
} from "./peripheral-helpers";
import { optionsWith } from "../../_lib/asset-helpers";

const DEFAULT_VALUES = {
    assetTag: "",
    type: "Keyboard",
    brand: "",
    model: "",
    price: "",
    quantity: "0",
    lowStockThreshold: "5",
    location: "Main office",
    status: "Active",
    description: "",
};

const toFormValues = (record) => ({
    assetTag: record.assetTag ?? "",
    type: record.peripheralType ?? "",
    brand: record.brand ?? "",
    model: record.model ?? "",
    price: record.price ?? "",
    quantity: String(record.quantity ?? 0),
    lowStockThreshold: String(record.lowStockThreshold ?? 0),
    location: record.location ?? "",
    status: record.status ?? "",
    description: record.description ?? "",
});

function SectionHeading({ children }) {
    return <h3 className="text-sm font-semibold text-gray-900">{children}</h3>;
}

// Maps API field names (snake_case) to form field names (camelCase).
const API_TO_FORM = {
    peripheral_type: "type",
    low_stock_threshold: "lowStockThreshold",
};

export default function CreatePeripheralSection({
    isOpen,
    onClose,
    onSubmit,
    submitting = false,
    apiErrors = {},
    saveError = null,
    record = null,
}) {
    const {
        register,
        handleSubmit,
        control,
        reset,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({ defaultValues: DEFAULT_VALUES });
    // Imported peripherals can lack a brand or model, so an edit does not insist on them.
    const editing = Boolean(record);
    const requiredOnAdd = (message) => (editing ? false : message);
    const mark = (label) => (editing ? label : `${label} *`);

    // Start from the record being edited, or from a clean form when adding.
    useEffect(() => {
        if (isOpen) reset(record ? toFormValues(record) : DEFAULT_VALUES);
    }, [isOpen, record, reset]);

    // Map Laravel 422 errors onto the matching inputs.
    useEffect(() => {
        Object.entries(apiErrors).forEach(([field, messages]) => {
            // The asset tag has its own input only when editing; a new peripheral gets a generated tag.
            const formField = field === "asset_tag" ? (editing ? "assetTag" : "model") : (API_TO_FORM[field] ?? field);
            const message = Array.isArray(messages) ? messages[0] : String(messages);
            setError(formField, { type: "server", message });
        });
    }, [apiErrors, setError, editing]);

    const handleClose = () => {
        reset(DEFAULT_VALUES);
        onClose?.();
    };

    const submit = async (values) => {
        await onSubmit?.({
            ...values,
            assetTag: values.assetTag.trim(),
            brand: values.brand.trim(),
            model: values.model.trim(),
            description: values.description.trim(),
            price: values.price === "" ? null : Number(values.price),
            quantity: Number(values.quantity),
            lowStockThreshold: Number(values.lowStockThreshold),
        });
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            width="max-w-xl"
            title={
                <div>
                    <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-snug text-neutral-800">
                        <FiPackage className="h-4 w-4 text-purple-600" />
                        {editing ? `Edit Peripheral ${record.assetTag}` : "Add Peripheral"}
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-400">
                        {editing
                            ? "Update this stock item's record."
                            : "Create a stock item for your organization."}
                    </p>
                </div>
            }
        >
            <form
                onSubmit={handleSubmit(submit)}
                className="mt-4 flex flex-col gap-5 p-2"
                noValidate
            >
                {/* Item information */}
                <div className="space-y-4">
                    <SectionHeading>Item information</SectionHeading>

                    {editing && (
                        <Input
                            label="Asset tag *"
                            name="assetTag"
                            error={errors.assetTag}
                            {...register("assetTag", {
                                required: "Asset tag is required.",
                            })}
                        />
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Controller
                            name="type"
                            control={control}
                            rules={{ required: "Select a type." }}
                            render={({ field }) => (
                                <Select
                                    label="Type *"
                                    name="type"
                                    options={optionsWith(PERIPHERAL_TYPES, record?.peripheralType)}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.type}
                                />
                            )}
                        />
                        <Input
                            label={mark("Brand")}
                            name="brand"
                            placeholder="e.g. Logitech"
                            error={errors.brand}
                            {...register("brand", {
                                required: requiredOnAdd("Brand is required."),
                            })}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                            label={mark("Model")}
                            name="model"
                            placeholder="e.g. K120"
                            error={errors.model}
                            {...register("model", {
                                required: requiredOnAdd("Model is required."),
                            })}
                        />
                        <Input
                            label="Price"
                            name="price"
                            type="number"
                            min="0"
                            placeholder="e.g. ₱650"
                            error={errors.price}
                            {...register("price", {
                                min: { value: 0, message: "Price cannot be negative." },
                            })}
                        />
                    </div>
                </div>

                {/* Stock and location */}
                <div className="space-y-4">
                    <SectionHeading>Stock and location</SectionHeading>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                            label="Quantity in stock"
                            name="quantity"
                            type="number"
                            min="0"
                            error={errors.quantity}
                            {...register("quantity", {
                                required: "Quantity is required.",
                                min: { value: 0, message: "Quantity cannot be negative." },
                            })}
                        />
                        <Input
                            label="Low-stock threshold"
                            name="lowStockThreshold"
                            type="number"
                            min="0"
                            error={errors.lowStockThreshold}
                            {...register("lowStockThreshold", {
                                required: "Threshold is required.",
                                min: { value: 0, message: "Threshold cannot be negative." },
                            })}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Controller
                            name="location"
                            control={control}
                            render={({ field }) => (
                                <Select
                                    label="Location"
                                    name="location"
                                    options={optionsWith(LOCATIONS, record?.location)}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.location}
                                />
                            )}
                        />
                        <Controller
                            name="status"
                            control={control}
                            render={({ field }) => (
                                <Select
                                    label="Status"
                                    name="status"
                                    options={optionsWith(PERIPHERAL_STATUSES, record?.status)}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.status}
                                />
                            )}
                        />
                    </div>
                </div>

                {/* Description */}
                <TextArea
                    label="Description"
                    name="description"
                    rows={3}
                    error={errors.description?.message}
                    {...register("description")}
                />

                {saveError && (
                    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {saveError}
                    </p>
                )}

                <div className="mt-1 flex flex-col justify-end gap-2 border-t border-gray-100 pt-4 sm:flex-row">
                    <Button
                        type="button"
                        variant="secondary"
                        outlined
                        onClick={handleClose}
                        className="w-full sm:w-auto"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="success"
                        disabled={isSubmitting || submitting}
                        loading={isSubmitting || submitting}
                        className="w-full sm:w-auto"
                    >
                        <FiSave className="mr-2 h-4 w-4" />
                        {editing ? "Save changes" : "Save Peripheral"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
