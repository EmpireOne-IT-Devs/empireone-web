import React from "react";
import { FiArchive } from "react-icons/fi";
import Input from "@/app/_components/input";
import TextArea from "@/app/_components/textarea";
import useAssetForm from "@/app/_hooks/use-asset-form";
import {
    ASSET_CATEGORIES,
    ASSET_STATUSES,
} from "./other-asset-helpers";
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
    name: "",
    category: "Furniture",
    purchasePrice: "",
    purchaseDate: "",
    siteId: "",
    assignedTo: "",
    status: "Available",
    details: "",
    serialNumber: "",
    condition: "",
    nature: "",
    account: "",
    notes: "",
};

const toFormValues = (record) => ({
    assetTag: record.assetTag ?? "",
    name: record.name ?? "",
    category: record.category ?? "",
    purchasePrice: record.price ?? "",
    purchaseDate: record.purchaseDate ?? "",
    siteId: record.siteId == null ? "" : String(record.siteId),
    assignedTo: record.assignedTo ?? "",
    status: record.status ?? "",
    details: record.details ?? "",
    serialNumber: record.serialNumber ?? "",
    condition: record.condition ?? "",
    nature: record.nature ?? "",
    account: record.account ?? "",
    notes: record.notes ?? "",
});

// Maps API field names (snake_case) to form field names (camelCase).
const API_TO_FORM = {
    asset_tag: "assetTag",
    price: "purchasePrice",
    purchase_date: "purchaseDate",
    assigned_to: "assignedTo",
    serial_number: "serialNumber",
};

export default function CreateOtherAssetSection({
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

    const title = editing ? `Edit Asset ${record.assetTag || "Untagged"}` : "Add Other Asset";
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
            icon={FiArchive}
            title={title}
            ariaLabel={editing ? `Edit Other Asset ${record.assetTag || "Untagged"}` : title}
            subtitle={editing ? "Update this asset's record." : "Register a facility, furniture, or miscellaneous asset."}
            saveLabel="Save Asset"
        >
            <AssetFormSection title="Asset information">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label={ASSET_FIELD_LABELS.assetTag} name="assetTag" error={errors.assetTag} disabled={isAssetFieldLocked(record, "asset_tag")} {...register("assetTag")} />
                    <Input label={ASSET_FIELD_LABELS.serialNumber} name="serialNumber" error={errors.serialNumber} disabled={isAssetFieldLocked(record, "serial_number")} {...register("serialNumber")} />
                    <Input label="Asset name *" name="name" error={errors.name} {...register("name", { required: "Asset name is required.", minLength: { value: 2, message: "Asset name is too short." } })} />
                    <AssetSelectField control={control} errors={errors} name="category" label="Category *" options={ASSET_CATEGORIES} currentValue={record?.category} rules={{ required: "Select a category." }} />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Status and condition">
                <AssetSelectField control={control} errors={errors} name="status" label={`${ASSET_FIELD_LABELS.status} *`} options={ASSET_STATUSES} currentValue={record?.status} disabled={isAssetFieldLocked(record, "status")} rules={{ required: "Select a status." }} />
                <AssetConditionFields control={control} errors={errors} record={record} conditionDisabled={isAssetFieldLocked(record, "condition")} />
            </AssetFormSection>
            <AssetFormSection title="Purchase information">
                <AssetPurchaseFields register={register} errors={errors} priceName="purchasePrice" accountDisabled={isAssetFieldLocked(record, "account")} />
            </AssetFormSection>
            <AssetFormSection title="Location and assignment">
                <AssetSiteField control={control} lookup={siteLookup} record={record} error={errors.siteId} disabled={isAssetFieldLocked(record, "siteId", "site_id")} />
                <Input label="Assigned to" name="assignedTo" error={errors.assignedTo} disabled={isAssetFieldLocked(record, "assigned_to")} {...register("assignedTo")} />
            </AssetFormSection>
            <AssetFormSection title="Details and notes">
                <TextArea label="Details" name="details" rows={3} error={errors.details?.message} {...register("details")} />
                <AssetNotesField register={register} errors={errors} />
            </AssetFormSection>
        </AssetFormModal>
    );
}
