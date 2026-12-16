import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import moment from "moment";
import { MapPin, Plus, Search, Trash2 } from "lucide-react";
import Button from "@/app/_components/button";
import Input from "@/app/_components/input";
import Modal from "@/app/_components/modal";
import Select from "@/app/_components/select";
import {
    record_paper_liability_thunk,
    search_paper_employees_thunk,
} from "@/app/redux/asset-liability-form-thunk";
import { search_asset_inventory_thunk } from "@/app/redux/asset-device-thunk";

const EMPTY_ITEM = { assetCategory: "", assetUuid: "" };
const CATEGORY_LABELS = {
    devices: "Devices",
    monitors: "Monitors",
    system_units: "System units",
    peripherals: "Peripherals",
    parts: "Parts",
    other_assets: "Other assets",
};
const CURRENCY = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
});
const EMPLOYEE_ACCOUNT_ERROR =
    "Employee account not found. Please verify the employee's account before proceeding.";
const EMPLOYEE_SIGNATURE_ERROR =
    "Employee signature not found. Please ensure that the employee has an existing signature on their profile.";

function assetUuidOf(asset) {
    return asset.id.slice(asset.category.length + 1);
}

function assetDescription(asset) {
    const brandModel = [asset.brand, asset.model].filter(Boolean).join(" ");
    return brandModel || asset.name || asset.deviceType || "Registered asset";
}

function assetOptionLabel(asset) {
    const description = assetDescription(asset);
    return asset.assetTag ? `${asset.assetTag} — ${description}` : description;
}

function SearchableLookup({
    name,
    label,
    placeholder,
    searchHint,
    onSearch,
    onSelect,
    onClear,
    renderSelected,
    error,
}) {
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(null);
    const [results, setResults] = useState([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [searchError, setSearchError] = useState("");
    const [activeIndex, setActiveIndex] = useState(-1);
    const listId = useId();
    const wrapperRef = useRef(null);
    const inputRef = useRef(null);
    const normalizedQuery = query.trim();
    const showResults = isOpen && !selected && normalizedQuery.length >= 2;
    const listVisible = showResults && (isSearching || hasSearched);
    const hasOptions = showResults && !isSearching && results.length > 0;

    useEffect(() => {
        if (selected || normalizedQuery.length < 2) {
            setResults([]);
            setHasSearched(false);
            setIsSearching(false);
            return undefined;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setIsSearching(true);
            setSearchError("");
            try {
                const matches = await onSearch(normalizedQuery, controller.signal);
                if (!controller.signal.aborted) {
                    setResults(matches);
                    setHasSearched(true);
                    setIsOpen(true);
                    setActiveIndex(-1);
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setSearchError(error.message || "Unable to complete this search.");
                    setResults([]);
                    setHasSearched(false);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsSearching(false);
                }
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [normalizedQuery, onSearch, selected]);

    const chooseOption = (option) => {
        setSelected(option);
        setQuery(option.label);
        setResults([]);
        setHasSearched(false);
        setSearchError("");
        setIsOpen(false);
        setActiveIndex(-1);
        onSelect(option);
    };

    const handleChange = (event) => {
        const nextQuery = event.target.value;
        if (selected) {
            setSelected(null);
            onClear();
        }
        setQuery(nextQuery);
        setResults([]);
        setHasSearched(false);
        setSearchError("");
        setActiveIndex(-1);
        setIsOpen(true);
    };

    const clearSearch = () => {
        setQuery("");
        setResults([]);
        setHasSearched(false);
        setSearchError("");
        setIsOpen(false);
        inputRef.current?.focus();
    };

    const handleKeyDown = (event) => {
        if (event.key === "Escape") {
            setIsOpen(false);
            return;
        }
        if (event.key === "ArrowDown" && results.length > 0) {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex((current) => Math.min(current + 1, results.length - 1));
            return;
        }
        if (event.key === "ArrowUp" && results.length > 0) {
            event.preventDefault();
            setActiveIndex((current) => Math.max(current - 1, 0));
            return;
        }
        if (event.key === "Enter" && !selected && normalizedQuery.length >= 2) {
            event.preventDefault();
            if (showResults && results[activeIndex]) chooseOption(results[activeIndex]);
        }
    };

    return (
        <div ref={wrapperRef} className="relative">
            <Input
                label={label}
                name={name}
                ref={inputRef}
                value={query}
                placeholder={placeholder}
                maxLength={150}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={listVisible}
                aria-controls={hasOptions ? listId : undefined}
                aria-activedescendant={
                    hasOptions && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
                }
                aria-invalid={Boolean(error)}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onFocus={() => {
                    if (!selected && normalizedQuery.length >= 2) setIsOpen(true);
                }}
                onBlur={(event) => {
                    if (!wrapperRef.current?.contains(event.relatedTarget)) setIsOpen(false);
                }}
                error={error}
            />
            {!selected && normalizedQuery.length < 2 && (
                <p className="mt-1 text-xs text-gray-600">{searchHint}</p>
            )}
            {listVisible && (
                <div
                    aria-busy={isSearching}
                    className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg"
                >
                    {isSearching && (
                        <div role="status" className="px-3 py-2 text-sm text-gray-600">
                            Searching...
                        </div>
                    )}
                    {!isSearching && results.length > 0 && (
                        <div id={listId} role="listbox" aria-label={`${label} results`}>
                            {results.map((option, index) => (
                                <button
                                    id={`${listId}-option-${index}`}
                                    key={option.value}
                                    type="button"
                                    role="option"
                                    aria-selected={activeIndex === index}
                                    className={`flex w-full flex-col rounded-md px-3 py-2 text-left text-sm hover:bg-violet-50 ${
                                        activeIndex === index ? "bg-violet-50" : ""
                                    }`}
                                    onMouseDown={(event) => event.preventDefault()}
                                    onMouseEnter={() => setActiveIndex(index)}
                                    onClick={() => chooseOption(option)}
                                >
                                    <span className="font-medium text-gray-900">{option.label}</span>
                                    {option.meta && (
                                        <span className="mt-0.5 text-xs text-gray-600">{option.meta}</span>
                                    )}
                                </button>
                            ))}
                        </div>
                    )}
                    {!isSearching && hasSearched && results.length === 0 && !searchError && (
                        <div role="status" className="px-3 py-3 text-sm text-gray-700">
                            <span className="flex items-center gap-2 font-medium">
                                <Search size={16} aria-hidden="true" />
                                No matching records
                            </span>
                            <span className="mt-1 block text-xs text-gray-600">
                                Try a different name, employee number, or asset tag.
                            </span>
                            <Button
                                type="button"
                                variant="secondary"
                                outlined
                                size="sm"
                                className="mt-2"
                                onClick={clearSearch}
                            >
                                Clear search
                            </Button>
                        </div>
                    )}
                </div>
            )}
            {searchError && <p role="alert" className="mt-1 text-sm text-red-700">{searchError}</p>}
            {selected && renderSelected?.(selected)}
        </div>
    );
}

function PaperAssetItem({
    index,
    control,
    errors,
    setValue,
    clearErrors,
    dispatch,
    onRemove,
    canRemove,
}) {
    const categoryName = `items.${index}.assetCategory`;
    const uuidName = `items.${index}.assetUuid`;
    const selectedError = errors.items?.[index]?.assetUuid;
    const searchAssets = useCallback(async (query, signal) => {
        const result = await dispatch(search_asset_inventory_thunk(
            { search: query, per_page: 20 },
            { signal },
        )).unwrap();
        return result.data.map((asset) => ({
            value: asset.id,
            label: assetOptionLabel(asset),
            meta: [
                CATEGORY_LABELS[asset.category] || asset.category,
                asset.locationName,
            ].filter(Boolean).join(" | "),
            record: asset,
        }));
    }, [dispatch]);

    return (
        <fieldset className="space-y-3 rounded-lg border border-gray-200 p-3">
            <legend className="px-1 text-sm font-medium">Item {index + 1}</legend>
            <Controller
                name={uuidName}
                control={control}
                rules={{ required: "Search and select a registered asset." }}
                render={({ field }) => (
                    <SearchableLookup
                        name={field.name}
                        label="Search registered assets"
                        placeholder="Search by asset tag, brand, or model"
                        searchHint="Type at least two characters to search all inventory categories."
                        onSearch={searchAssets}
                        onSelect={(option) => {
                            const asset = option.record;
                            field.onChange(assetUuidOf(asset));
                            setValue(categoryName, asset.category, { shouldDirty: true });
                            clearErrors(uuidName);
                        }}
                        onClear={() => {
                            field.onChange("");
                            setValue(categoryName, "", { shouldDirty: true });
                        }}
                        error={selectedError}
                        renderSelected={(option) => {
                            const asset = option.record;
                            return (
                                <div
                                    role="region"
                                    aria-label={`Selected asset details for ${assetOptionLabel(asset)}`}
                                    className="mt-3 rounded-lg border border-violet-100 bg-violet-50/50 p-3"
                                >
                                    <h4 className="mb-2 text-sm font-semibold text-gray-900">
                                        Verify inventory details
                                    </h4>
                                    <dl className="grid gap-3 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3">
                                        <div>
                                            <dt className="text-xs text-gray-600">Inventory category</dt>
                                            <dd className="text-sm text-gray-900">
                                                {CATEGORY_LABELS[asset.category] || asset.category}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Asset type</dt>
                                            <dd className="text-sm text-gray-900">
                                                {asset.deviceType || CATEGORY_LABELS[asset.category] || "—"}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Brand / Model</dt>
                                            <dd className="text-sm text-gray-900">{assetDescription(asset)}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Asset tag</dt>
                                            <dd className="text-sm text-gray-900">{asset.assetTag || "Untagged"}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Serial number</dt>
                                            <dd className="text-sm text-gray-900">{asset.serialNumber || "—"}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Condition in inventory</dt>
                                            <dd className="text-sm text-gray-900">{asset.condition || "—"}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Purchase value</dt>
                                            <dd className="text-sm text-gray-900">
                                                {asset.price == null ? "—" : CURRENCY.format(asset.price)}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Status</dt>
                                            <dd className="text-sm text-gray-900">{asset.status || "—"}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Availability</dt>
                                            <dd className="text-sm text-gray-900">
                                                {asset.availability || "Not tracked"}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-gray-600">Inventory location</dt>
                                            <dd className="text-sm text-gray-900">{asset.locationName || "—"}</dd>
                                        </div>
                                    </dl>
                                </div>
                            );
                        }}
                    />
                )}
            />
            {canRemove && (
                <Button type="button" variant="danger" outlined size="sm" onClick={onRemove}>
                    <Trash2 size={16} aria-hidden="true" /> Remove item {index + 1}
                </Button>
            )}
        </fieldset>
    );
}

export default function RecordPaperFormSection({ onClose, onRecorded, locationLookup }) {
    const dispatch = useDispatch();
    const [submitError, setSubmitError] = useState("");
    const [selectedEmployeeReady, setSelectedEmployeeReady] = useState(null);
    const [profileLocation, setProfileLocation] = useState("");
    const prefilledLocation = useRef("");
    const {
        control,
        register,
        handleSubmit,
        setError,
        clearErrors,
        setValue,
        getValues,
        formState: { errors, isSubmitting },
    } = useForm({
        defaultValues: {
            employeeProfileId: "",
            accountProgram: "",
            location: "",
            signedDate: moment().format("YYYY-MM-DD"),
            issueDate: moment().format("YYYY-MM-DD"),
            items: [{ ...EMPTY_ITEM }],
        },
    });
    const { fields, append, remove } = useFieldArray({ control, name: "items" });
    const locationOptions = useMemo(
        () => [...new Set(locationLookup.locations.map((location) => location.name).filter(Boolean))]
            .map((name) => ({ value: name, label: name })),
        [locationLookup.locations],
    );

    // Suggest the employee's profile location, but never replace a location the recorder picked.
    useEffect(() => {
        const current = getValues("location");
        if (current && current !== prefilledLocation.current) return;
        const match = locationOptions.some((option) => option.value === profileLocation) ? profileLocation : "";
        prefilledLocation.current = match;
        if (match === current) return;
        setValue("location", match);
        if (match) clearErrors("location");
    }, [profileLocation, locationOptions, getValues, setValue, clearErrors]);

    const searchEmployees = useCallback(async (query, signal) => {
        const result = await dispatch(search_paper_employees_thunk(query, { signal })).unwrap();
        return result.data.map((employee) => ({
            value: String(employee.id),
            label: `${employee.name} (${employee.employeeNumber})`,
            meta: `Employee number: ${employee.employeeNumber}`,
            record: employee,
        }));
    }, [dispatch]);

    const submit = async (values) => {
        setSubmitError("");
        clearErrors();
        const payload = {
            ...values,
            items: values.items.map(({ assetCategory, assetUuid }) => ({ assetCategory, assetUuid })),
        };
        try {
            const response = await dispatch(record_paper_liability_thunk(payload)).unwrap();
            onRecorded(response.data);
        } catch (error) {
            for (const [field, messages] of Object.entries(error.errors ?? {})) {
                setError(field, { type: "server", message: messages[0] });
            }
            setSubmitError(error.message);
        }
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
          width="max-w-2xl"
            trapFocus
            title="Record paper liability form"
            description="Enter the signed paper form details and link its listed items to registered assets."
        >
            <form onSubmit={handleSubmit(submit)} className="space-y-5 p-1">
                <div className="space-y-3">
                    <Controller
                        name="employeeProfileId"
                        control={control}
                        rules={{ required: "Search and select an employee." }}
                        render={({ field }) => (
                            <SearchableLookup
                                name={field.name}
                                label="Search by employee name or number"
                                placeholder="Enter a name or employee number"
                                searchHint="Type at least two characters to find an employee."
                                onSearch={searchEmployees}
                                onSelect={(option) => {
                                    const employee = option.record;
                                    field.onChange(option.value);
                                    setSelectedEmployeeReady(
                                        Boolean(employee.hasAccount && employee.hasSignature),
                                    );
                                    setValue("accountProgram", employee.accountProgram || "");
                                    setProfileLocation(employee.location || "");
                                    clearErrors("employeeProfileId");
                                }}
                                onClear={() => {
                                    field.onChange("");
                                    setSelectedEmployeeReady(null);
                                    setValue("accountProgram", "");
                                    setProfileLocation("");
                                }}
                                error={errors.employeeProfileId}
                                renderSelected={(option) => (
                                    <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
                                        <h4 className="mb-2 text-sm font-semibold text-gray-900">
                                            Employee information
                                        </h4>
                                        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                            <div>
                                                <dt className="text-xs text-gray-600">Employee number</dt>
                                                <dd className="text-sm text-gray-900">
                                                    {option.record.employeeNumber || "—"}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs text-gray-600">Account / Program</dt>
                                                <dd className="text-sm text-gray-900">
                                                    {option.record.accountProgram || "—"}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs text-gray-600">Hire date</dt>
                                                <dd className="text-sm text-gray-900">
                                                    {option.record.hireDate || "—"}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs text-gray-600">Location</dt>
                                                <dd className="text-sm text-gray-900">
                                                    {option.record.location || "—"}
                                                </dd>
                                            </div>
                                        </dl>
                                        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                                            <div>
                                                <dt className="text-xs text-gray-600">System account</dt>
                                                <dd className={option.record.hasAccount ? "text-sm text-green-700" : "text-sm text-red-700"}>
                                                    {option.record.hasAccount ? "Found" : "Not found"}
                                                </dd>
                                                {!option.record.hasAccount && (
                                                    <p role="alert" className="mt-1 text-xs text-red-700">
                                                        {EMPLOYEE_ACCOUNT_ERROR}
                                                    </p>
                                                )}
                                            </div>
                                            <div>
                                                <dt className="text-xs text-gray-600">Saved signature</dt>
                                                <dd className={option.record.hasSignature ? "text-sm text-green-700" : "text-sm text-red-700"}>
                                                    {option.record.hasSignature ? "Found" : "Not found"}
                                                </dd>
                                                {!option.record.hasSignature && (
                                                    <p role="alert" className="mt-1 text-xs text-red-700">
                                                        {EMPLOYEE_SIGNATURE_ERROR}
                                                    </p>
                                                )}
                                            </div>
                                        </dl>
                                    </div>
                                )}
                            />
                        )}
                    />
                    <input type="hidden" {...register("accountProgram")} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                        label="Date signed on paper"
                        type="date"
                        {...register("signedDate", { required: "Select the signed date." })}
                        error={errors.signedDate}
                    />
                    <Input
                        label="Date issued"
                        type="date"
                        {...register("issueDate", { required: "Select the issue date." })}
                        error={errors.issueDate}
                    />
                </div>

                <div className="space-y-2">
                    <Controller
                        name="location"
                        control={control}
                        rules={{ required: "Select the issue location." }}
                        render={({ field }) => (
                            <Select
                                {...field}
                                keyboardNavigation
                                label="Issue location"
                                options={locationOptions}
                                disabled={locationLookup.loading || Boolean(locationLookup.error) || locationOptions.length === 0}
                                error={errors.location}
                                aria-required
                            />
                        )}
                    />
                    {locationLookup.loading ? (
                        <p role="status" className="text-xs text-gray-600">Loading locations…</p>
                    ) : locationLookup.error ? (
                        <div role="alert" className="space-y-2 text-xs text-red-700">
                            <p>{locationLookup.error}</p>
                            <Button type="button" variant="secondary" outlined size="sm" onClick={locationLookup.retry}>
                                Retry loading locations
                            </Button>
                        </div>
                    ) : locationOptions.length === 0 ? (
                        <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
                            <p className="flex items-center gap-2 text-sm font-medium text-gray-800">
                                <MapPin size={16} aria-hidden="true" /> No locations available
                            </p>
                            <p className="text-xs text-gray-600">
                                Ask an administrator to add a location, then reload this list.
                            </p>
                            <Button type="button" variant="secondary" outlined size="sm" onClick={locationLookup.retry}>
                                Reload locations
                            </Button>
                        </div>
                    ) : (
                        <p className="text-xs text-gray-600">Select the location written on the paper form.</p>
                    )}
                </div>

                <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900">Paper form items</h3>
                            <p className="text-xs text-gray-600">
                                Search all inventory by asset tag, brand, or model.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            outlined
                            size="sm"
                            onClick={() => append({ ...EMPTY_ITEM })}
                        >
                            <Plus size={16} aria-hidden="true" /> Add item
                        </Button>
                    </div>
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        Recording this form assigns each selected asset to the employee and marks the paper acknowledgment complete using their saved profile signature.
                    </p>
                    {fields.map((field, index) => (
                        <PaperAssetItem
                            key={field.id}
                            index={index}
                            control={control}
                            errors={errors}
                            setValue={setValue}
                            clearErrors={clearErrors}
                            dispatch={dispatch}
                            canRemove={fields.length > 1}
                            onRemove={() => remove(index)}
                        />
                    ))}
                </div>

                <div className="space-y-1">
                    <Input
                        label="Scanned signed document (optional)"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        {...register("scan")}
                        error={errors.scan}
                    />
                    <p className="text-xs text-gray-600">PDF, JPG, JPEG, or PNG; maximum 10 MB.</p>
                </div>

                {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
                    <Button type="button" variant="secondary" outlined onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" loading={isSubmitting} disabled={selectedEmployeeReady === false}>
                        Record paper form
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
