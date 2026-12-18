import React from "react";
import { FiPackage } from "react-icons/fi";
import Input from "@/app/_components/input";
import useAssetForm from "@/app/_hooks/use-asset-form";
import {
    PART_STATUSES,
    PART_TYPES,
} from "./part-helpers";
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
    status: "New",
    type: "Memory",
    brand: "",
    name: "",
    price: "",
    quantity: "0",
    lowStockThreshold: "5",
    siteId: "",
    condition: "",
    nature: "",
    purchaseDate: "",
    account: "",
    notes: "",
};

const toFormValues = (record) => ({
    assetTag: record.assetTag ?? "",
    serialNumber: record.serialNumber ?? "",
    status: record.status ?? "",
    type: record.partType ?? "",
    brand: record.brand ?? "",
    name: record.name ?? "",
    price: record.price ?? "",
    quantity: String(record.quantity ?? 0),
    lowStockThreshold: String(record.lowStockThreshold ?? 0),
    siteId: record.siteId == null ? "" : String(record.siteId),
    condition: record.condition ?? "",
    nature: record.nature ?? "",
    purchaseDate: record.purchaseDate ?? "",
    account: record.account ?? "",
    notes: record.notes ?? "",
});

// Maps API field names (snake_case) to form field names (camelCase).
const API_TO_FORM = {
    asset_tag: "assetTag",
    serial_number: "serialNumber",
    part_type: "type",
    low_stock_threshold: "lowStockThreshold",
    purchase_date: "purchaseDate",
};

export default function CreatePartSection({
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

    const title = editing ? `Edit Part ${record.assetTag || "Untagged"}` : "Add Part";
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
            icon={FiPackage}
            title={title}
            ariaLabel={title}
            subtitle={editing ? "Update this part's record and stock." : "Record a component or accessory for your parts inventory."}
            saveLabel="Save Part"
        >
            <AssetFormSection title="Part information">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label={ASSET_FIELD_LABELS.assetTag} name="assetTag" error={errors.assetTag} disabled={isAssetFieldLocked(record, "asset_tag")} {...register("assetTag")} />
                    <Input label={ASSET_FIELD_LABELS.serialNumber} name="serialNumber" error={errors.serialNumber} disabled={isAssetFieldLocked(record, "serial_number")} {...register("serialNumber")} />
                    <AssetSelectField control={control} errors={errors} name="type" label="Type *" options={PART_TYPES} currentValue={record?.partType} rules={{ required: "Select a type." }} />
                    <Input label={editing ? "Brand" : "Brand *"} name="brand" error={errors.brand} {...register("brand", { required: editing ? false : "Brand is required." })} />
                    <Input label="Part name *" name="name" error={errors.name} {...register("name", { required: "Part name is required." })} />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Status and condition">
                <AssetSelectField control={control} errors={errors} name="status" label={`${ASSET_FIELD_LABELS.status} *`} options={PART_STATUSES} currentValue={record?.status} disabled={isAssetFieldLocked(record, "status")} rules={{ required: "Select a status." }} />
                <AssetConditionFields control={control} errors={errors} record={record} conditionDisabled={isAssetFieldLocked(record, "condition")} />
            </AssetFormSection>
            <AssetFormSection title="Stock">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label="Quantity in stock" name="quantity" type="number" min="0" error={errors.quantity} disabled={isAssetFieldLocked(record, "quantity")} {...register("quantity", { required: "Quantity is required.", min: { value: 0, message: "Quantity cannot be negative." } })} />
                    <Input label="Low-stock threshold" name="lowStockThreshold" type="number" min="0" error={errors.lowStockThreshold} {...register("lowStockThreshold", { required: "Threshold is required.", min: { value: 0, message: "Threshold cannot be negative." } })} />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Purchase information">
                <AssetPurchaseFields register={register} errors={errors} accountDisabled={isAssetFieldLocked(record, "account")} />
            </AssetFormSection>
            <AssetFormSection title="Location">
                <AssetSiteField control={control} lookup={siteLookup} record={record} error={errors.siteId} disabled={isAssetFieldLocked(record, "siteId", "site_id")} />
            </AssetFormSection>
            <AssetFormSection title="Notes">
                <AssetNotesField register={register} errors={errors} />
            </AssetFormSection>
        </AssetFormModal>
    );
}
