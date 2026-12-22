import React from "react";
import { FiMonitor } from "react-icons/fi";
import Input from "@/app/_components/input";
import useAssetForm from "@/app/_hooks/use-asset-form";
import {
    SYSTEM_STATUSES,
    SYSTEM_TYPES,
} from "./system-unit-helpers";
import { ASSET_FIELD_LABELS } from "../../_lib/asset-helpers";
import AssetFormModal from "../../_components/asset-form-modal";
import {
    AssetConditionFields,
    AssetFormSection,
    AssetPurchaseFields,
    AssetSelectField,
    isAssetFieldLocked,
} from "../../_components/asset-form-fields";
import AssetSiteField from "../../_components/asset-site-field";

const DEFAULT_VALUES = {
    assetTag: "",
    serialNumber: "",
    name: "",
    type: "Desktop",
    cpu: "",
    ram: "",
    storage: "",
    os: "",
    status: "Available",
    condition: "",
    nature: "",
    price: "",
    purchaseDate: "",
    account: "",
    siteId: "",
    station: "",
};

const toFormValues = (record) => ({
    assetTag: record.id ?? "",
    serialNumber: record.serialNumber ?? "",
    name: record.name ?? "",
    type: record.type ?? "",
    cpu: record.cpu ?? "",
    ram: record.ram ?? "",
    storage: record.storage ?? "",
    os: record.os ?? "",
    status: record.status ?? "",
    condition: record.condition ?? "",
    nature: record.nature ?? "",
    price: record.price ?? "",
    purchaseDate: record.purchaseDate ?? "",
    account: record.account ?? "",
    siteId: record.siteId == null ? "" : String(record.siteId),
    station: record.station ?? "",
});

const API_TO_FORM = {
    asset_tag: "assetTag",
    serial_number: "serialNumber",
    purchase_date: "purchaseDate",
};

export default function CreateSystemUnitSection({
    isOpen,
    onClose,
    onSubmit,
    submitting = false,
    apiErrors = {},
    saveError = null,
    record = null,
    siteLookup,
}) {
    const {
        register,
        handleSubmit,
        control,
        formState: { errors, isSubmitting },
        editing,
        handleClose,
    } = useAssetForm({
        apiErrors,
        apiToForm: API_TO_FORM,
        defaultValues: DEFAULT_VALUES,
        isOpen,
        onClose,
        record,
        toFormValues,
    });
    const formLocked = editing && record?.lifecycleLock?.canEdit === false;
    // Imported units have no specs or location, so an edit does not insist on them.
    const requiredOnAdd = (message) => (editing ? false : message);
    const mark = (label) => (editing ? label : `${label} *`);
    const submit = async (values) => {
        if (await onSubmit?.(values)) handleClose();
    };

    const title = editing ? `Edit System Unit ${record.id || "Untagged"}` : "Add System Unit";
    return (
        <AssetFormModal
            isOpen={isOpen}
            handleClose={handleClose}
            handleSubmit={handleSubmit}
            onSubmit={submit}
            editing={editing}
            formLocked={formLocked}
            lockMessage={record?.lifecycleLock?.message}
            submitting={submitting}
            isSubmitting={isSubmitting}
            saveError={saveError}
            hasFieldErrors={Object.keys(apiErrors).length > 0}
            icon={FiMonitor}
            title={title}
            ariaLabel={title}
            subtitle={editing ? "Update the configuration and availability of this computer system." : "Capture the configuration and availability of a computer system."}
            saveLabel="Save System Unit"
        >
            <AssetFormSection title="System information">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label={ASSET_FIELD_LABELS.assetTag} name="assetTag" error={errors.assetTag} disabled={isAssetFieldLocked(record, "asset_tag")} {...register("assetTag")} />
                    <Input label={ASSET_FIELD_LABELS.serialNumber} name="serialNumber" error={errors.serialNumber} disabled={isAssetFieldLocked(record, "serial_number")} {...register("serialNumber")} />
                    <Input label="System name *" name="name" error={errors.name} {...register("name", { required: "System name is required.", minLength: { value: 2, message: "System name is too short." } })} />
                    <AssetSelectField control={control} errors={errors} name="type" label="Type *" options={SYSTEM_TYPES} currentValue={record?.type} rules={{ required: "Select a type." }} />
                    <Input label={mark("CPU")} name="cpu" error={errors.cpu} {...register("cpu", { required: requiredOnAdd("CPU is required.") })} />
                    <Input label={mark("RAM")} name="ram" error={errors.ram} {...register("ram", { required: requiredOnAdd("RAM is required.") })} />
                    <Input label={mark("Storage")} name="storage" error={errors.storage} {...register("storage", { required: requiredOnAdd("Storage is required.") })} />
                    <Input label={mark("Operating system")} name="os" error={errors.os} {...register("os", { required: requiredOnAdd("Operating system is required.") })} />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Status and condition">
                <AssetSelectField control={control} errors={errors} name="status" label={`${ASSET_FIELD_LABELS.status} *`} options={SYSTEM_STATUSES} currentValue={record?.status} disabled={isAssetFieldLocked(record, "status")} rules={{ required: "Select a status." }} />
                <AssetConditionFields control={control} errors={errors} record={record} conditionDisabled={isAssetFieldLocked(record, "condition")} />
            </AssetFormSection>
            <AssetFormSection title="Purchase information">
                <AssetPurchaseFields register={register} errors={errors} accountDisabled={isAssetFieldLocked(record, "account")} />
            </AssetFormSection>
            <AssetFormSection title="Location and assignment">
                <AssetSiteField control={control} lookup={siteLookup} record={record} error={errors.siteId} disabled={isAssetFieldLocked(record, "siteId", "site_id")} />
                <Input label={ASSET_FIELD_LABELS.station} name="station" error={errors.station} disabled={isAssetFieldLocked(record, "station")} {...register("station")} />
            </AssetFormSection>
        </AssetFormModal>
    );
}
