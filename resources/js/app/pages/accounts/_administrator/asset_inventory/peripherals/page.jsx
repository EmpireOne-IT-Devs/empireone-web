import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Layout from "../../../layout";
import AssetInventory from "../layout";
import { setAlert } from "@/app/redux/app-slice";
import SmartImportModal from "../_components/smart-import-modal";
import { analyze_import_thunk, commit_import_thunk } from "@/app/redux/asset-import-thunk";
import {
    get_asset_peripherals_thunk,
    create_asset_peripherals_thunk,
    update_asset_peripherals_thunk,
    delete_asset_peripherals_thunk,
} from "@/app/redux/asset-peripheral-thunk";
import { clearErrors } from "@/app/redux/asset-peripheral-slice";
import { useAssetDelete, useAssetEditFromQuery } from "@/app/_hooks/use-asset-row-actions";
import AssetDetailsModal from "../_components/asset-details-modal";
import DeleteAssetDialog from "../_components/delete-asset-dialog";
import { getAssetDetailFields, optionalNumber, optionalText } from "../_lib/asset-helpers";
import HeaderSection from "./sections/header-section";
import StatsSection from "./sections/stats-section";
import CurrencyStrip from "./sections/currency-strip";
import SearchSection from "./sections/search-section";
import TableSection from "./sections/table-section";
import CreatePeripheralSection from "./sections/create-peripheral-section";
import { useAssetSites } from "@/app/_hooks/use-asset-sites";

const nameOf = (row) => [row.brand, row.model].filter(Boolean).join(" ") || row.peripheralType || "Unnamed peripheral";

export default function Page() {
    const dispatch = useDispatch();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const siteLookup = useAssetSites(isCreateOpen || isImportOpen);
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [stockFilter, setStockFilter] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [currency, setCurrency] = useState("PHP");
    const [page, setPage] = useState(1);
    const [reloadKey, setReloadKey] = useState(0);
    const [editRecord, setEditRecord] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const [formError, setFormError] = useState(null);
    const { items, meta, stats, loading, saving, errors } = useSelector((state) => state.asset_peripherals);

    // Debounced server-side fetch on any filter/page change.
    // The peripherals API only supports search/status/condition — type, stock, and location remain client-side UI state.
    useEffect(() => {
        const timer = setTimeout(() => {
            dispatch(
                get_asset_peripherals_thunk({
                    page,
                    per_page: 10,
                    search: searchQuery.trim() || undefined,
                }),
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [dispatch, page, searchQuery, typeFilter, stockFilter, locationFilter, reloadKey]);

    const withPageReset = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const hasFilters = Boolean(
        searchQuery.trim() || typeFilter || stockFilter || locationFilter,
    );

    const clearFilters = () => {
        setSearchQuery("");
        setTypeFilter("");
        setStockFilter("");
        setLocationFilter("");
        setPage(1);
    };

    const handleAnalyze = async (rows) => {
        const result = await dispatch(analyze_import_thunk(rows));
        if (analyze_import_thunk.fulfilled.match(result)) return result.payload;
        throw result.payload;
    };

    const handleImport = async (modules, siteId) => {
        const result = await dispatch(commit_import_thunk({ modules, siteId }));
        if (commit_import_thunk.fulfilled.match(result)) return result.payload;
        throw result.payload;
    };

    const handleImportDone = (summary) => {
        const total = Object.values(summary ?? {}).reduce((sum, m) => sum + (m.imported ?? 0), 0);
        dispatch(setAlert({ open: true, type: "success", title: "Import complete", message: ` ${total} assets imported. ` }));
        setIsImportOpen(false);
        dispatch(
            get_asset_peripherals_thunk({
                page: 1,
                per_page: 10,
                search: searchQuery.trim() || undefined,
            }),
        );
        setPage(1);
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

    const openEdit = (record) => {
        setEditRecord(record);
        setIsCreateOpen(true);
    };

    // A refusal that is not about one field (for example an asset awaiting acknowledgment) is shown in the form.
    const reportFailure = (result) =>
        setFormError(Object.keys(result.payload?.errors ?? {}).length ? null : (result.payload?.message ?? "Unable to save."));

    useAssetEditFromQuery("peripherals", openEdit);

    // A new peripheral starts with the form's supplied asset tag, if any.
    const toPayload = (values) => ({
        asset_tag: optionalText(values.assetTag),
        serial_number: optionalText(values.serialNumber),
        peripheral_type: values.type,
        brand: optionalText(values.brand),
        model: optionalText(values.model),
        description: optionalText(values.description),
        quantity: Number(values.quantity),
        low_stock_threshold: Number(values.lowStockThreshold),
        status: values.status,
        condition: optionalText(values.condition),
        price: optionalNumber(values.price),
        purchase_date: optionalText(values.purchaseDate),
        account: optionalText(values.account),
        notes: optionalText(values.notes),
        ...(values.siteId ? { siteId: Number(values.siteId) } : {}),
    });

    const handleCreateSubmit = async (values) => {
        setFormError(null);
        const result = await dispatch(create_asset_peripherals_thunk(toPayload(values)));
        if (!create_asset_peripherals_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Peripheral added",
                message: `${values.brand} ${values.model} was added to stock.`,
            }),
        );
        dispatch(
            get_asset_peripherals_thunk({
                page: 1,
                per_page: 10,
                search: searchQuery.trim() || undefined,
            }),
        );
        setPage(1);
    };

    const handleEditSubmit = async (values) => {
        setFormError(null);
        const result = await dispatch(
            update_asset_peripherals_thunk({ uuid: editRecord.id, data: toPayload(values) }),
        );
        if (!update_asset_peripherals_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        setReloadKey((value) => value + 1);
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Peripheral updated",
                message: `${values.assetTag || "Untagged peripheral"} was updated.`,
            }),
        );
    };

    const remover = useAssetDelete({
        remove: async (row) => {
            const result = await dispatch(delete_asset_peripherals_thunk(row.id));
            return delete_asset_peripherals_thunk.fulfilled.match(result)
                ? null
                : (result.payload?.message ?? "Unable to delete the peripheral.");
        },
        onDeleted: (row) => {
            // Deleting the only row on a later page would leave an empty page.
            if (items.length === 1 && page > 1) setPage(page - 1);
            else setReloadKey((value) => value + 1);
            dispatch(
                setAlert({
                    open: true,
                    type: "success",
                    title: "Peripheral deleted",
                    message: `${nameOf(row)} (${row.assetTag || "Untagged"}) was removed from the inventory.`,
                }),
            );
        },
    });

    return (
        <Layout>
            <AssetInventory>
                <div className="space-y-4">
                    <HeaderSection onCreateClick={openCreate} onImportClick={() => setIsImportOpen(true)} />

                    <StatsSection items={items} stats={stats} />

                    <CurrencyStrip currency={currency} setCurrency={setCurrency} />

                    <SearchSection
                        searchQuery={searchQuery}
                        setSearchQuery={withPageReset(setSearchQuery)}
                        typeFilter={typeFilter}
                        setTypeFilter={withPageReset(setTypeFilter)}
                        stockFilter={stockFilter}
                        setStockFilter={withPageReset(setStockFilter)}
                        locationFilter={locationFilter}
                        setLocationFilter={withPageReset(setLocationFilter)}
                        resultCount={meta?.total ?? 0}
                    />

                    <TableSection
                        data={items}
                        loading={loading}
                        meta={meta}
                        onPageChange={setPage}
                        hasFilters={hasFilters}
                        onClearFilters={clearFilters}
                        onView={setViewRow}
                        onEdit={openEdit}
                        onDelete={remover.open}
                    />

                    <CreatePeripheralSection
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
                        isOpen={Boolean(viewRow)}
                        onClose={() => setViewRow(null)}
                        title={viewRow ? nameOf(viewRow) : "Peripheral"}
                        subtitle={viewRow ? `Peripheral · ${viewRow.assetTag || "Untagged"}` : null}
                        fields={getAssetDetailFields("peripherals", viewRow)}
                    />
                    <DeleteAssetDialog
                        isOpen={Boolean(remover.target)}
                        onClose={remover.close}
                        onConfirm={remover.confirm}
                        label={remover.target ? `${nameOf(remover.target)} (${remover.target.assetTag || "Untagged"})` : null}
                        warning={
                            remover.target?.quantity > 0
                                ? `This removes the whole record, including the ${remover.target.quantity} still in stock.`
                                : null
                        }
                        busy={remover.busy}
                        error={remover.error}
                    />
                    <SmartImportModal siteLookup={siteLookup} isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} onAnalyze={handleAnalyze} onImport={handleImport} onDone={handleImportDone} />
                </div>
            </AssetInventory>
        </Layout>
    );
}