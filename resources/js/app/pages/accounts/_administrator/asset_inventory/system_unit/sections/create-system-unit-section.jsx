import React, { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { FiSave, FiMonitor } from "react-icons/fi";
import Modal from "@/app/_components/modal";
import Input from "@/app/_components/input";
import Select from "@/app/_components/select";
import Button from "@/app/_components/button";
import {
    LOCATIONS,
    SYSTEM_STATUSES,
    SYSTEM_TYPES,
} from "./system-unit-helpers";
import { optionsWith } from "../../_lib/asset-helpers";

const DEFAULT_VALUES = {
    name: "",
    type: "Desktop",
    cpu: "",
    ram: "",
    storage: "",
    os: "",
    status: "Available",
    location: "Main office",
    station: "",
};

const toFormValues = (record) => ({
    name: record.name ?? "",
    type: record.type ?? "",
    cpu: record.cpu ?? "",
    ram: record.ram ?? "",
    storage: record.storage ?? "",
    os: record.os ?? "",
    status: record.status ?? "",
    location: record.location ?? "",
    station: record.station ?? "",
});

function SectionHeading({ children }) {
    return (
        <h3 className="text-sm font-semibold text-gray-900">{children}</h3>
    );
}

export default function CreateSystemUnitSection({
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
    const hasFieldErrors = Object.keys(apiErrors).length > 0;
    // Imported units have no specs or location, so an edit does not insist on them.
    const editing = Boolean(record);
    const requiredOnAdd = (message) => (editing ? false : message);
    const mark = (label) => (editing ? label : `${label} *`);

    // Start from the record being edited, or from a clean form when adding.
    useEffect(() => {
        if (isOpen) reset(record ? toFormValues(record) : DEFAULT_VALUES);
    }, [isOpen, record, reset]);

    // Show the server's validation messages under the matching fields.
    useEffect(() => {
        Object.entries(apiErrors).forEach(([field, messages]) => {
            const message = Array.isArray(messages) ? messages[0] : String(messages);
            setError(field, { type: "server", message });
        });
    }, [apiErrors, setError]);

    const handleClose = () => {
        reset(DEFAULT_VALUES);
        onClose?.();
    };

    const submit = async (values) => {
        const saved = await onSubmit?.({
            ...values,
            name: values.name.trim(),
            cpu: values.cpu.trim(),
            ram: values.ram.trim(),
            storage: values.storage.trim(),
            os: values.os.trim(),
            station: values.station.trim(),
        });
        // Keep the form open with its values when the save failed.
        if (saved) handleClose();
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            trapFocus
            ariaLabel={editing ? `Edit System Unit ${record.id}` : "Add System Unit"}
            width="max-w-xl"
            title={
                <div>
                    <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-snug text-neutral-800">
                        <FiMonitor className="h-4 w-4 text-purple-600" />
                        {editing ? `Edit System Unit ${record.id}` : "Add System Unit"}
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-400">
                        {editing
                            ? "Update the configuration and availability of this computer system."
                            : "Capture the configuration and availability of a computer system."}
                    </p>
                </div>
            }
        >
            <form
                onSubmit={handleSubmit(submit)}
                className="mt-4 flex flex-col gap-5 p-2"
                noValidate
            >
                {/* System information */}
                <div className="space-y-4">
                    <SectionHeading>System information</SectionHeading>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                            label="System name *"
                            name="name"
                            placeholder="e.g. Dell OptiPlex 7010"
                            error={errors.name}
                            {...register("name", {
                                required: "System name is required.",
                                minLength: { value: 2, message: "System name is too short." },
                            })}
                        />
                        <Controller
                            name="type"
                            control={control}
                            rules={{ required: "Select a type." }}
                            render={({ field }) => (
                                <Select
                                    keyboardNavigation
                                    label="Type *"
                                    name="type"
                                    options={optionsWith(SYSTEM_TYPES, record?.type)}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.type}
                                />
                            )}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                            label={mark("CPU")}
                            name="cpu"
                            placeholder="e.g. Intel Core i5"
                            error={errors.cpu}
                            {...register("cpu", {
                                required: requiredOnAdd("CPU is required."),
                            })}
                        />
                        <Input
                            label={mark("RAM")}
                            name="ram"
                            placeholder="e.g. 16 GB"
                            error={errors.ram}
                            {...register("ram", {
                                required: requiredOnAdd("RAM is required."),
                            })}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                            label={mark("Storage")}
                            name="storage"
                            placeholder="e.g. 512 GB SSD"
                            error={errors.storage}
                            {...register("storage", {
                                required: requiredOnAdd("Storage is required."),
                            })}
                        />
                        <Input
                            label={mark("Operating system")}
                            name="os"
                            placeholder="e.g. Windows 11 Pro"
                            error={errors.os}
                            {...register("os", {
                                required: requiredOnAdd("Operating system is required."),
                            })}
                        />
                    </div>
                </div>

                {/* Assignment */}
                <div className="space-y-4">
                    <SectionHeading>Assignment</SectionHeading>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Controller
                            name="status"
                            control={control}
                            rules={{ required: "Select a status." }}
                            render={({ field }) => (
                                <Select
                                    keyboardNavigation
                                    label="Status"
                                    name="status"
                                    options={optionsWith(SYSTEM_STATUSES, record?.status)}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.status}
                                />
                            )}
                        />
                        <Controller
                            name="location"
                            control={control}
                            rules={{ required: requiredOnAdd("Select a location.") }}
                            render={({ field }) => (
                                <Select
                                    keyboardNavigation
                                    label="Location"
                                    name="location"
                                    options={optionsWith(LOCATIONS, record?.location)}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.location}
                                />
                            )}
                        />
                        <Input
                            label="Station"
                            name="station"
                            placeholder="e.g. Station 04"
                            error={errors.station}
                            {...register("station")}
                        />
                    </div>
                </div>

                {saveError && !hasFieldErrors && (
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
                        {editing ? "Save changes" : "Save System Unit"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
