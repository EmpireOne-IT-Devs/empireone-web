import React from "react";
import { FiMonitor } from "react-icons/fi";
import Input from "@/app/_components/input";
import useAssetForm from "@/app/_hooks/use-asset-form";
import {
    AVAILABILITY,
    MONITOR_STATUSES,
    MONITOR_TYPES,
} from "./monitor-helpers";
import { ASSET_FIELD_LABELS } from "../../_lib/asset-helpers";
import AssetFormModal from "../../_components/asset-form-modal";
import {
    AssetConditionFields,
    AssetFormSection,
    AssetNotesField,
    AssetPurchaseFields,
    AssetSelectField,
} from "../../_components/asset-form-fields";
import AssetSiteField from "../../_components/asset-site-field";

const DEFAULT_VALUES = {
    assetTag: "",
    serialNumber: "",
    brand: "",
    model: "",
    screenSize: "",
    deviceType: "LED Monitor",
    resolution: "",
    status: "Available",
    availability: "Available",
    siteId: "",
    station: "",
    issuedTo: "",
    receivedBy: "",
    price: "",
    purchaseDate: "",
    account: "",
    condition: "",
    nature: "",
    notes: "",
};

const toFormValues = (record) => ({
    assetTag: record.assetTag ?? "",
    serialNumber: record.serialNumber ?? "",
    brand: record.brand ?? "",
    model: record.model ?? "",
    screenSize: record.screenSize ?? "",
    deviceType: record.monitorType ?? "",
    resolution: record.resolution ?? "",
    status: record.status ?? "",
    availability: record.availability ?? "",
    siteId: record.siteId == null ? "" : String(record.siteId),
    station: record.site ?? "",
    issuedTo: record.issuedTo ?? "",
    receivedBy: record.receivedBy ?? "",
    price: record.price ?? "",
    purchaseDate: record.purchaseDate ?? "",
    account: record.account ?? "",
    condition: record.condition ?? "",
    nature: record.nature ?? "",
    notes: record.notes ?? "",
});

// Maps API field names (snake_case) to form field names (camelCase).
const API_TO_FORM = {
    asset_tag: "assetTag",
    serial_number: "serialNumber",
    screen_size: "screenSize",
    monitor_type: "deviceType",
    issued_to: "issuedTo",
    received_by: "receivedBy",
    purchase_date: "purchaseDate",
    site: "station",
};
export default function CreateMonitorSection({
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
    const requiredOnAdd = (message) => (editing ? false : message);
    const mark = (label) => (editing ? label : `${label} *`);

    const title = editing ? `Edit Monitor ${record.assetTag || "Untagged"}` : "Add Monitor";
    return (
        <AssetFormModal
            isOpen={isOpen}
            handleClose={handleClose}
            handleSubmit={handleSubmit}
            onSubmit={onSubmit}
            editing={editing}
            submitting={submitting}
            isSubmitting={isSubmitting}
            saveError={saveError}
            icon={FiMonitor}
            title={title}
            ariaLabel={title}
            subtitle={editing ? "Update this monitor's record." : "Create a monitor record for your asset inventory."}
            saveLabel="Save Monitor"
        >
            <AssetFormSection title="Monitor information">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label={ASSET_FIELD_LABELS.assetTag} name="assetTag" error={errors.assetTag} {...register("assetTag")} />
                    <Input label={ASSET_FIELD_LABELS.serialNumber} name="serialNumber" error={errors.serialNumber} {...register("serialNumber")} />
                    <Input label="Brand *" name="brand" error={errors.brand} {...register("brand", { required: "Brand is required." })} />
                    <Input label={mark("Model")} name="model" error={errors.model} {...register("model", { required: requiredOnAdd("Model is required.") })} />
                    <Input label={mark("Screen size")} name="screenSize" error={errors.screenSize} {...register("screenSize", { required: requiredOnAdd("Screen size is required.") })} />
                    <AssetSelectField control={control} errors={errors} name="deviceType" label="Monitor type" options={MONITOR_TYPES} currentValue={record?.monitorType} />
                    <Input label="Resolution" name="resolution" error={errors.resolution} {...register("resolution")} />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Status and condition">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <AssetSelectField control={control} errors={errors} name="status" label={`${ASSET_FIELD_LABELS.status} *`} options={MONITOR_STATUSES} currentValue={record?.status} rules={{ required: "Select a status." }} />
                    <AssetSelectField control={control} errors={errors} name="availability" label={`${ASSET_FIELD_LABELS.availability} *`} options={AVAILABILITY} currentValue={record?.availability} rules={{ required: "Select availability." }} />
                </div>
                <AssetConditionFields control={control} errors={errors} record={record} />
            </AssetFormSection>
            <AssetFormSection title="Purchase information">
                <AssetPurchaseFields register={register} errors={errors} />
            </AssetFormSection>
            <AssetFormSection title="Location and assignment">
                <AssetSiteField control={control} lookup={siteLookup} record={record} error={errors.siteId} />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input label={ASSET_FIELD_LABELS.station} name="station" error={errors.station} {...register("station")} />
                    <Input label={ASSET_FIELD_LABELS.issuedTo} name="issuedTo" error={errors.issuedTo} {...register("issuedTo")} />
                    <Input label={ASSET_FIELD_LABELS.receivedBy} name="receivedBy" error={errors.receivedBy} {...register("receivedBy")} />
                </div>
            </AssetFormSection>
            <AssetFormSection title="Notes">
                <AssetNotesField register={register} errors={errors} />
            </AssetFormSection>
        </AssetFormModal>
    );
}
