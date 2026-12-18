import React from "react";
import Input from "@/app/_components/input";
import useAssetForm from "@/app/_hooks/use-asset-form";
import {
    AVAILABILITY,
    DEVICE_STATUSES,
    DEVICE_TYPES,
} from "./device-helpers";
import { ASSET_FIELD_LABELS } from "../../_lib/asset-helpers";
import AssetFormModal from "../../_components/asset-form-modal";
import {
    AssetConditionFields,
    AssetFormSection,
    AssetNotesField,
    AssetPurchaseFields,
    AssetSelectField,
    isAssetFieldLocked,
} from "../../_components/asset-form-fields";
import AssetSiteField from "../../_components/asset-site-field";

const DEFAULT_VALUES = {
    assetTag: "",
    serialNumber: "",
    deviceType: "Laptop",
    brand: "",
    model: "",
    status: "New",
    availability: "Available",
    condition: "Brandnew",
    nature: "Dedicated",
    price: "",
    purchaseDate: "",
    account: "",
    issuedTo: "",
    receivedBy: "",
    siteId: "",
    notes: "",
};

const toFormValues = (record) => ({
    assetTag: record.assetTag ?? "",
    serialNumber: record.serialNumber ?? "",
    deviceType: record.deviceType ?? "",
    brand: record.brand ?? "",
    model: record.model ?? "",
    status: record.status ?? "",
    availability: record.availability ?? "",
    condition: record.condition ?? "",
    nature: record.nature ?? "",
    price: record.price ?? "",
    purchaseDate: record.purchaseDate ?? "",
    account: record.account ?? "",
    issuedTo: record.issuedTo ?? "",
    receivedBy: record.receivedBy ?? "",
    siteId: record.siteId == null ? "" : String(record.siteId),
    notes: record.notes ?? "",
});

// Maps API field names (snake_case) to form field names (camelCase).
const API_TO_FORM = {
    asset_tag: "assetTag",
    serial_number: "serialNumber",
    device_type: "deviceType",
    purchase_date: "purchaseDate",
    issued_to: "issuedTo",
    received_by: "receivedBy",
};

export default function CreateDeviceSection({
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

    return (
        <AssetFormModal
            isOpen={isOpen}
            handleClose={handleClose}
            handleSubmit={handleSubmit}
            onSubmit={onSubmit}
            editing={editing}
            formLocked={formLocked}
            lockMessage={record?.lifecycleLock?.message}
            submitting={submitting}
            isSubmitting={isSubmitting}
            saveError={saveError}
            title={editing ? `Edit Device ${record.assetTag || "Untagged"}` : "Add Device"}
            ariaLabel={editing ? `Edit Device ${record.assetTag || "Untagged"}` : "Add Device"}
            subtitle={editing ? "Update this device's record." : "Register a new device in the inventory."}
            saveLabel="Save Device"
        >
            <AssetFormSection title="Device information">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                        label={ASSET_FIELD_LABELS.assetTag}
                        name="assetTag"
                        disabled={isAssetFieldLocked(record, "asset_tag")}
                        error={errors.assetTag}
                        {...register("assetTag")}
                    />
                    <Input
                        label={ASSET_FIELD_LABELS.serialNumber}
                        name="serialNumber"
                        disabled={isAssetFieldLocked(record, "serial_number")}
                        error={errors.serialNumber}
                        {...register("serialNumber")}
                    />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <AssetSelectField control={control} errors={errors} name="deviceType" label="Device type *" options={DEVICE_TYPES} currentValue={record?.deviceType} rules={{ required: "Select a device type." }} />
                    <Input
                        label="Brand *"
                        name="brand"
                        error={errors.brand}
                        {...register("brand", {
                            required: "Brand is required.",
                        })}
                    />
                </div>

                <Input label="Model" name="model" error={errors.model} {...register("model")} />
            </AssetFormSection>
            <AssetFormSection title="Status and condition">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <AssetSelectField control={control} errors={errors} name="status" label="Status *" options={DEVICE_STATUSES} currentValue={record?.status} disabled={isAssetFieldLocked(record, "status")} rules={{ required: "Select a status." }} />
                    <AssetSelectField control={control} errors={errors} name="availability" label="Availability *" options={AVAILABILITY} currentValue={record?.availability} disabled={isAssetFieldLocked(record, "availability")} rules={{ required: "Select availability." }} />
                </div>
                <AssetConditionFields control={control} errors={errors} record={record} conditionDisabled={isAssetFieldLocked(record, "condition")} />
            </AssetFormSection>
            <AssetFormSection title="Purchase information">
                <AssetPurchaseFields register={register} errors={errors} accountDisabled={isAssetFieldLocked(record, "account")} />
            </AssetFormSection>
            <AssetFormSection title="Location and assignment">
                <AssetSiteField control={control} lookup={siteLookup} record={record} error={errors.siteId} disabled={isAssetFieldLocked(record, "siteId", "site_id")} />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                        label={ASSET_FIELD_LABELS.issuedTo}
                        name="issuedTo"
                        disabled={isAssetFieldLocked(record, "issued_to")}
                        error={errors.issuedTo}
                        {...register("issuedTo")}
                    />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                        label={ASSET_FIELD_LABELS.receivedBy}
                        name="receivedBy"
                        disabled={isAssetFieldLocked(record, "received_by")}
                        error={errors.receivedBy}
                        {...register("receivedBy")}
                    />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Notes">
                <AssetNotesField register={register} errors={errors} />
            </AssetFormSection>
        </AssetFormModal>
    );
}