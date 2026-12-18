import React from "react";
import { FiPackage } from "react-icons/fi";
import Input from "@/app/_components/input";
import TextArea from "@/app/_components/textarea";
import useAssetForm from "@/app/_hooks/use-asset-form";
import {
    PERIPHERAL_STATUSES,
    PERIPHERAL_TYPES,
} from "./peripheral-helpers";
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
    type: "Keyboard",
    brand: "",
    model: "",
    price: "",
    quantity: "0",
    lowStockThreshold: "5",
    siteId: "",
    status: "Active",
    description: "",
    serialNumber: "",
    condition: "",
    purchaseDate: "",
    account: "",
    notes: "",
};

const toFormValues = (record) => ({
    assetTag: record.assetTag ?? "",
    type: record.peripheralType ?? "",
    brand: record.brand ?? "",
    model: record.model ?? "",
    price: record.price ?? "",
    quantity: String(record.quantity ?? 0),
    lowStockThreshold: String(record.lowStockThreshold ?? 0),
    siteId: record.siteId == null ? "" : String(record.siteId),
    status: record.status ?? "",
    description: record.description ?? "",
    serialNumber: record.serialNumber ?? "",
    condition: record.condition ?? "",
    purchaseDate: record.purchaseDate ?? "",
    account: record.account ?? "",
    notes: record.notes ?? "",
});

// Maps API field names (snake_case) to form field names (camelCase).
const API_TO_FORM = {
    asset_tag: "assetTag",
    serial_number: "serialNumber",
    peripheral_type: "type",
    low_stock_threshold: "lowStockThreshold",
    purchase_date: "purchaseDate",
};

export default function CreatePeripheralSection({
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
    // Imported peripherals can lack a brand or model, so an edit does not insist on them.
    const requiredOnAdd = (message) => (editing ? false : message);
    const mark = (label) => (editing ? label : `${label} *`);

    const title = editing ? `Edit Peripheral ${record.assetTag || "Untagged"}` : "Add Peripheral";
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
            subtitle={editing ? "Update this stock item's record." : "Create a stock item for your organization."}
            saveLabel="Save Peripheral"
        >
            <AssetFormSection title="Peripheral information">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label={ASSET_FIELD_LABELS.assetTag} name="assetTag" error={errors.assetTag} disabled={isAssetFieldLocked(record, "asset_tag")} {...register("assetTag")} />
                    <Input label={ASSET_FIELD_LABELS.serialNumber} name="serialNumber" error={errors.serialNumber} disabled={isAssetFieldLocked(record, "serial_number")} {...register("serialNumber")} />
                    <AssetSelectField control={control} errors={errors} name="type" label="Type *" options={PERIPHERAL_TYPES} currentValue={record?.peripheralType} rules={{ required: "Select a type." }} />
                    <Input label={mark("Brand")} name="brand" error={errors.brand} {...register("brand", { required: requiredOnAdd("Brand is required.") })} />
                    <Input label={mark("Model")} name="model" error={errors.model} {...register("model", { required: requiredOnAdd("Model is required.") })} />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Status and condition">
                <AssetSelectField control={control} errors={errors} name="status" label={`${ASSET_FIELD_LABELS.status} *`} options={PERIPHERAL_STATUSES} currentValue={record?.status} disabled={isAssetFieldLocked(record, "status")} rules={{ required: "Select a status." }} />
                <AssetConditionFields control={control} errors={errors} record={record} includeNature={false} />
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
            <AssetFormSection title="Description and notes">
                <TextArea label="Description" name="description" rows={3} error={errors.description?.message} {...register("description")} />
                <AssetNotesField register={register} errors={errors} />
            </AssetFormSection>
        </AssetFormModal>
    );
}
