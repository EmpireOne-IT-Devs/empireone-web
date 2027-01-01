import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Layout from "../../../layout";
import AssetInventory from "../layout";
import Button from "@/app/_components/button";
import { setAlert } from "@/app/redux/app-slice";
import HeaderSection from "./sections/header-section";
import StatsSection from "./sections/stats-section";
import { useAssetRefresh } from "@/app/_hooks/use-asset-refresh";
import CurrencyStrip from "./sections/currency-strip";
import SearchSection from "./sections/search-section";
import TableSection from "./sections/table-section";
import CreateDeviceSection from "./sections/create-device-section";
import SmartImportModal from "../_components/smart-import-modal";
import {
    analyze_import_thunk,
    commit_import_thunk,
} from "@/app/redux/asset-import-thunk";
import {
    create_asset_device_thunk,
    delete_inventory_asset_thunk,
    get_asset_devices_thunk,
    get_inventory_asset_thunk,
    search_asset_inventory_thunk,
    update_asset_device_thunk,
} from "@/app/redux/asset-device-thunk";
import { clearErrors } from "@/app/redux/asset-device-slice";
import { useAssetDelete } from "@/app/_hooks/use-asset-row-actions";
import AssetDetailsModal from "../_components/asset-details-modal";
import DeleteAssetDialog from "../_components/delete-asset-dialog";
import { assetBase, CATEGORY_PAGES, getAssetDetailFields, optionalNumber, optionalText } from "../_lib/asset-helpers";
import { INVENTORY_CATEGORIES } from "./sections/device-helpers";
import { useAssetSites } from "@/app/_hooks/use-asset-sites";

// Combined-list ids look like "parts:<uuid>".
const uuidOf = (row) => row.id.slice(row.category.length + 1);
const nameOf = (row) =>
    row.name ?? ([row.brand, row.model].filter(Boolean).join(" ") || row.deviceType || row.assetTag || "Unnamed asset");

export default function Page() {
    const dispatch = useDispatch();
    const { inventory: { items, meta, loading, error }, stats, loading: statsLoading, error: statsError, saving, errors } = useSelector(
        (state) => state.asset_devices,
    );

    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const siteLookup = useAssetSites(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [category, setCategory] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [availabilityFilter, setAvailabilityFilter] = useState("");
    const [currency, setCurrency] = useState("PHP");
    const [page, setPage] = useState(1);
    const [refresh, setRefresh] = useAssetRefresh(loading || statsLoading);
    const [editRecord, setEditRecord] = useState(null);
    const [formError, setFormError] = useState(null);
    const [busyRowId, setBusyRowId] = useState(null);
    // { row, loading, error, record } for the row being viewed.
    const [view, setView] = useState(null);

    useEffect(() => {
        let request;
        const timer = setTimeout(() => {
            request = dispatch(
                search_asset_inventory_thunk({
                    page,
                    per_page: 10,
                    search: searchQuery.trim() || undefined,
                    category: category || undefined,
                    status: statusFilter || undefined,
                    location: locationFilter || undefined,
                    device_type: typeFilter || undefined,
                    availability: availabilityFilter || undefined,
                }),
            );
        }, 300);
        return () => {
            clearTimeout(timer);
            request?.abort();
        };
    }, [dispatch, page, searchQuery, category, statusFilter, locationFilter, typeFilter, availabilityFilter, refresh]);

    useEffect(() => {
        if (category === "devices") dispatch(get_asset_devices_thunk({ per_page: 1 }));
    }, [dispatch, category, refresh]);

    const withPageReset = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const hasFilters = Boolean(
        searchQuery.trim() || category || statusFilter || locationFilter || typeFilter || availabilityFilter,
    );

    const clearFilters = () => {
        setSearchQuery("");
        setCategory("");
        setStatusFilter("");
        setLocationFilter("");
        setTypeFilter("");
        setAvailabilityFilter("");
        setPage(1);
    };

    const changeCategory = (value) => {
        setCategory(value);
        setTypeFilter("");
        setAvailabilityFilter("");
        setPage(1);
    };

    const refreshInventory = () => {
        setPage(1);
        setRefresh((value) => value + 1);
    };

    const closeForm = () => {
        setIsCreateOpen(false);
        setFormError(null);
        dispatch(clearErrors());
    };

    const openCreate = () => {
        setEditRecord(null);
        setIsCreateOpen(true);
    };

    // A refusal that is not about one field (for example an asset awaiting acknowledgment) is shown in the form.
    const reportFailure = (result) =>
        setFormError(Object.keys(result.payload?.errors ?? {}).length ? null : (result.payload?.message ?? "Unable to save."));

    const toPayload = (values) => ({
        asset_tag: optionalText(values.assetTag),
        serial_number: optionalText(values.serialNumber),
        device_type: values.deviceType,
        brand: values.brand.trim(),
        model: optionalText(values.model),
        status: values.status,
        availability: values.availability,
        condition: optionalText(values.condition),
        nature: optionalText(values.nature),
        price: optionalNumber(values.price),
        purchase_date: optionalText(values.purchaseDate),
        account: optionalText(values.account),
        issued_to: optionalText(values.issuedTo),
        received_by: optionalText(values.receivedBy),
        notes: optionalText(values.notes),
        ...(values.siteId ? { siteId: Number(values.siteId) } : {}),
    });

    const handleCreateSubmit = async (values) => {
        setFormError(null);
        const payload = toPayload(values);
        const result = await dispatch(create_asset_device_thunk(payload));
        if (!create_asset_device_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Device added",
                message: `${payload.asset_tag || "Untagged asset"} was added to the inventory.`,
            }),
        );
        refreshInventory();
    };

    const handleEditSubmit = async (values) => {
        setFormError(null);
        const payload = toPayload(values);
        const result = await dispatch(update_asset_device_thunk({ uuid: editRecord.id, data: payload }));
        if (!update_asset_device_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        setRefresh((value) => value + 1);
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Device updated",
                message: `${payload.asset_tag || "Untagged asset"} was updated.`,
            }),
        );
    };

    const handleAnalyze = async (rows) => {
        const result = await dispatch(analyze_import_thunk(rows));
        if (analyze_import_thunk.fulfilled.match(result)) {
            return result.payload;
        }
        throw result.payload;
    };

    const handleImport = async (modules, siteId) => {
        const result = await dispatch(commit_import_thunk({ modules, siteId }));
        if (commit_import_thunk.fulfilled.match(result)) {
            return result.payload;
        }
        throw result.payload;
    };

    const handleImportDone = (summary) => {
        const total = Object.values(summary ?? {}).reduce(
            (sum, m) => sum + (m.imported ?? 0),
            0,
        );
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Import complete",
                message: `${total} assets imported across all modules.`,
            }),
        );
        refreshInventory();
    };

    // The combined list carries only a summary of each row, so the full record is loaded on demand.
    const loadAsset = async (row) => {
        const result = await dispatch(get_inventory_asset_thunk({ category: row.category, uuid: uuidOf(row) }));
        return get_inventory_asset_thunk.fulfilled.match(result)
            ? { record: result.payload.data }
            : { error: result.payload?.message ?? "Unable to load the asset." };
    };

    const handleView = async (row) => {
        setView({ row, loading: true, error: null, record: null });
        const { record, error } = await loadAsset(row);
        // Ignore the answer if the dialog was closed or another row was opened meanwhile.
        setView((current) =>
            current?.row.id === row.id ? { row, loading: false, error: error ?? null, record: record ?? null } : current,
        );
    };

    const handleEdit = async (row) => {
        if (busyRowId) return;
        setBusyRowId(row.id);
        const { record, error } = await loadAsset(row);
        setBusyRowId(null);
        if (error) {
            dispatch(setAlert({ open: true, type: "error", title: "Could not open the device", message: error }));
            return;
        }
        setEditRecord(record);
        setIsCreateOpen(true);
    };

    const remover = useAssetDelete({
        remove: async (row) => {
            const result = await dispatch(delete_inventory_asset_thunk({ category: row.category, uuid: uuidOf(row) }));
            return delete_inventory_asset_thunk.fulfilled.match(result)
                ? null
                : (result.payload?.message ?? "Unable to delete the asset.");
        },
        onDeleted: (row) => {
            // Deleting the only row on a later page would leave an empty page.
            if (items.length === 1 && page > 1) setPage(page - 1);
            setRefresh((value) => value + 1);
            dispatch(
                setAlert({
                    open: true,
                    type: "success",
                    title: "Asset deleted",
                    message: `${row.assetTag || "Untagged asset"} was removed from the inventory.`,
                }),
            );
        },
    });

    const deleteWarning = (row) => {
        if (!row) return null;
        if (row.availability !== null && row.issuedTo) {
            return `This asset is recorded as issued to ${row.issuedTo}. Deleting it does not record a return.`;
        }
        if (row.quantity > 0) {
            return `This removes the whole record, including the ${row.quantity} still in stock.`;
        }
        return null;
    };

    return (
        <Layout>
            <AssetInventory>
                <div className="space-y-4">
                    <HeaderSection
                        onCreateClick={openCreate}
                        onImportClick={() => setIsImportOpen(true)}
                    />

                    {category === "devices" && <StatsSection stats={stats} loading={statsLoading} />}
                    {category === "devices" && !stats && statsError && (
                        <p role="alert" className="text-sm text-red-700">{statsError}</p>
                    )}

                    <CurrencyStrip currency={currency} setCurrency={setCurrency} />

                    <SearchSection
                        searchQuery={searchQuery}
                        setSearchQuery={withPageReset(setSearchQuery)}
                        category={category}
                        setCategory={changeCategory}
                        statusFilter={statusFilter}
                        setStatusFilter={withPageReset(setStatusFilter)}
                        locationFilter={locationFilter}
                        setLocationFilter={withPageReset(setLocationFilter)}
                        locations={siteLookup.locations}
                        typeFilter={typeFilter}
                        setTypeFilter={withPageReset(setTypeFilter)}
                        availabilityFilter={availabilityFilter}
                        setAvailabilityFilter={withPageReset(setAvailabilityFilter)}
                        resultCount={meta?.total}
                        loading={loading}
                        fieldErrors={error?.errors}
                    />

                    {error && !loading ? (
                        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                            <p>{error.message}</p>
                            <Button type="button" variant="secondary" outlined size="sm" onClick={refreshInventory}>Retry</Button>
                        </div>
                    ) : <TableSection
                        data={items}
                        currency={currency}
                        loading={loading}
                        meta={meta}
                        onPageChange={setPage}
                        hasFilters={hasFilters}
                        onClearFilters={clearFilters}
                        onView={handleView}
                        onEdit={handleEdit}
                        onDelete={remover.open}
                        editHref={(row) =>
                            row.category === "devices"
                                ? null
                                : `${assetBase()}/${CATEGORY_PAGES[row.category]}?edit=${encodeURIComponent(uuidOf(row))}`
                        }
                        busyRowId={busyRowId}
                    />}

                    <CreateDeviceSection
                        siteLookup={siteLookup}
                        isOpen={isCreateOpen}
                        onClose={closeForm}
                        onSubmit={editRecord ? handleEditSubmit : handleCreateSubmit}
                        submitting={saving}
                        apiErrors={errors}
                        saveError={formError}
                        record={editRecord}
                    />

                    <AssetDetailsModal
                        isOpen={Boolean(view)}
                        onClose={() => setView(null)}
                        title={view ? nameOf(view.row) : "Asset"}
                        subtitle={view ? `${INVENTORY_CATEGORIES[view.row.category]} · ${view.row.assetTag || "Untagged"}` : null}
                        loading={view?.loading}
                        error={view?.error}
                        onRetry={() => handleView(view.row)}
                        fields={
                            view?.record
                                ? getAssetDetailFields(view.row.category, {
                                      // Stock items take their recipients from the list; devices and monitors carry their own.
                                      issuedTo: view.row.issuedTo,
                                      receivedBy: view.row.receivedBy,
                                      ...view.record,
                                  })
                                : []
                        }
                    />

                    <DeleteAssetDialog
                        isOpen={Boolean(remover.target)}
                        onClose={remover.close}
                        onConfirm={remover.confirm}
                        label={remover.target?.assetTag || "Untagged asset"}
                        warning={deleteWarning(remover.target)}
                        busy={remover.busy}
                        error={remover.error}
                    />

                    <SmartImportModal
                        siteLookup={siteLookup}
                        isOpen={isImportOpen}
                        onClose={() => setIsImportOpen(false)}
                        onAnalyze={handleAnalyze}
                        onImport={handleImport}
                        onDone={handleImportDone}
                    />
                </div>
            </AssetInventory>
        </Layout>
    );
}