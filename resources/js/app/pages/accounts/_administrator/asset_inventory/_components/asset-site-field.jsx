import React, { useState } from "react";
import { Controller } from "react-hook-form";
import { MapPin } from "lucide-react";
import Select from "@/app/_components/select";
import Button from "@/app/_components/button";

export function AssetSiteSelect({ lookup, record, required = false, disabled = false, error, inputRef, onLocationChange, ...field }) {
    const [locationId, setLocationId] = useState("");
    const selectedLocationId = field.value
        ? String(lookup.locations.find((location) =>
            location.sites?.some((site) => String(site.id) === String(field.value)),
        )?.id ?? (String(field.value) === String(record?.siteId) ? record?.locationId : locationId) ?? "")
        : locationId;
    const selectedLocation = lookup.locations.find((location) => String(location.id) === selectedLocationId);
    const locationOptions = lookup.locations.map((location) => ({ value: String(location.id), label: location.name }));
    if (selectedLocationId && !locationOptions.some((option) => option.value === selectedLocationId) && record?.locationName) {
        locationOptions.push({ value: selectedLocationId, label: record.locationName });
    }
    const siteOptions = (selectedLocation?.sites ?? []).map((site) => ({
        value: String(site.id),
        label: site.address ? `${site.name} (${site.address})` : site.name,
    }));
    if (record?.siteId && String(field.value) === String(record.siteId) && !siteOptions.some((option) => option.value === String(record.siteId))) {
        siteOptions.push({ value: String(record.siteId), label: record.siteName || `Site ${record.siteId}` });
    }

    return (
        <div className="space-y-2 sm:col-span-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                    name={`${field.name}-location`}
                    ref={!selectedLocationId ? inputRef : undefined}
                    keyboardNavigation
                    label={required ? "Select Location *" : "Select Location (optional)"}
                    options={locationOptions}
                    value={selectedLocationId}
                    onChange={(value) => {
                        if (value !== selectedLocationId) {
                            setLocationId(value);
                            field.onChange("");
                            onLocationChange?.();
                        }
                    }}
                    onBlur={field.onBlur}
                    disabled={disabled || lookup.loading || Boolean(lookup.error)}
                    error={!selectedLocationId ? error : undefined}
                    aria-required={required}
                />
                <Select
                    {...field}
                    ref={selectedLocationId ? inputRef : undefined}
                    keyboardNavigation
                    label={required ? "Select Site *" : "Select Site (optional)"}
                    options={siteOptions}
                    disabled={disabled || lookup.loading || Boolean(lookup.error) || !selectedLocationId || siteOptions.length === 0}
                    error={selectedLocationId ? error : undefined}
                    aria-required={required}
                />
            </div>
            {lookup.loading ? (
                <p role="status" className="text-xs text-gray-500">Loading locations and sites...</p>
            ) : lookup.error ? (
                <div role="alert" className="space-y-2 text-xs text-red-700">
                    <p>{lookup.error}</p>
                    <Button type="button" variant="light" size="sm" disabled={disabled} onClick={lookup.retry}>Retry loading locations and sites</Button>
                </div>
            ) : lookup.locations.length === 0 || (selectedLocation && siteOptions.length === 0) ? (
                <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <p className="flex items-center gap-2 text-sm font-medium text-gray-800">
                        <MapPin className="h-4 w-4" aria-hidden="true" /> {lookup.locations.length === 0 ? "No locations available" : "No sites for this location"}
                    </p>
                    <p className="text-xs text-gray-600">Ask an administrator to configure the location and its sites, then reload this list.</p>
                    <Button type="button" variant="light" size="sm" disabled={disabled} onClick={lookup.retry}>Reload locations and sites</Button>
                </div>
            ) : (
                <p className="text-xs text-gray-500">
                    {record && !record.siteId && !field.value && record.location
                        ? `Current location: ${record.location}. Select a site to link this record.`
                        : "Select a location, then choose one of its sites."}
                </p>
            )}
        </div>
    );
}

export default function AssetSiteField({ control, lookup, record, error, disabled = false }) {
    const [selectionChanged, setSelectionChanged] = useState(false);
    const required = !record || selectionChanged;
    return (
        <Controller
            name="siteId"
            control={control}
            rules={{ required: required ? "Select a location and site." : false }}
            render={({ field: { ref, ...field } }) => (
                <AssetSiteSelect {...field} inputRef={ref} required={required} lookup={lookup} record={record} error={error} disabled={disabled}
                    onLocationChange={() => setSelectionChanged(true)} />
            )}
        />
    );
}
