import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Layout from "../../../layout";
import AssetInventory from "../layout";
import { setAlert } from "@/app/redux/app-slice";
import SmartImportModal from "../_components/smart-import-modal";
import { analyze_import_thunk, commit_import_thunk } from "@/app/redux/asset-import-thunk";
import {
    get_asset_parts_thunk,
    create_asset_parts_thunk,
    update_asset_parts_thunk,
    delete_asset_parts_thunk,
} from "@/app/redux/asset-part-thunk";
import { clearErrors } from "@/app/redux/asset-part-slice";
import { useAssetDelete, useAssetEditFromQuery } from "@/app/_hooks/use-asset-row-actions";
import AssetDetailsModal from "../_components/asset-details-modal";
import DeleteAssetDialog from "../_components/delete-asset-dialog";
import { getAssetDetailFields, optionalNumber, optionalText } from "../_lib/asset-helpers";
import HeaderSection from "./sections/header-section";
import StatsSection from "./sections/stats-section";
import { useAssetRefresh } from "@/app/_hooks/use-asset-refresh";
import CurrencyStrip from "./sections/currency-strip";
import SearchSection from "./sections/search-section";
import TableSection from "./sections/table-section";
import CreatePartSection from "./sections/create-part-section";
import { useAssetSites } from "@/app/_hooks/use-asset-sites";

export default function Page() {
    const dispatch = useDispatch();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const siteLookup = useAssetSites(isCreateOpen || isImportOpen);
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [brandFilter, setBrandFilter] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [stockFilter, setStockFilter] = useState("");
    const [currency, setCurrency] = useState("PHP");
    const [page, setPage] = useState(1);
    const [editRecord, setEditRecord] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const [formError, setFormError] = useState(null);
    const { items, meta, stats, loading, error, saving, errors } = useSelector((state) => state.asset_parts);
    const [reloadKey, setReloadKey] = useAssetRefresh(loading);

    // Debounced server-side fetch on any filter/page change.
    // The parts API only supports search/status/condition — type, brand, location, and stock remain client-side UI state.
    useEffect(() => {
        const timer = setTimeout(() => {
            dispatch(
                get_asset_parts_thunk({
                    page,
                    per_page: 10,
                    search: searchQuery.trim() || undefined,
                }),
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [dispatch, page, searchQuery, typeFilter, brandFilter, locationFilter, stockFilter, reloadKey]);

    const withPageReset = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const hasFilters = Boolean(
        searchQuery.trim() || typeFilter || brandFilter || locationFilter || stockFilter,
    );

    const clearFilters = () => {
        setSearchQuery("");
        setTypeFilter("");
        setBrandFilter("");
        setLocationFilter("");
        setStockFilter("");
        setPage(1);
    };

    const brands = useMemo(
        () => [...new Set(items.map((i) => i.brand).filter(Boolean))].sort(),
        [items],
    );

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
        setPage(1);
        setReloadKey((value) => value + 1);
        const total = Object.values(summary ?? {}).reduce((sum, m) => sum + (m.imported ?? 0), 0);
        dispatch(setAlert({ open: true, type: "success", title: "Import complete", message: ` ${total} assets imported. ` }));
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

    useAssetEditFromQuery("parts", openEdit);

    // A new part starts as New; an edit keeps the form's status.
    const toPayload = (values) => ({
        asset_tag: optionalText(values.assetTag),
        serial_number: optionalText(values.serialNumber),
        name: values.name.trim(),
        brand: optionalText(values.brand),
        part_type: values.type,
        quantity: Number(values.quantity),
        low_stock_threshold: Number(values.lowStockThreshold),
        status: values.status,
        condition: optionalText(values.condition),
        nature: optionalText(values.nature),
        price: optionalNumber(values.price),
        purchase_date: optionalText(values.purchaseDate),
        account: optionalText(values.account),
        ...(values.siteId ? { siteId: Number(values.siteId) } : {}),
        notes: optionalText(values.notes),
    });

    const handleCreateSubmit = async (values) => {
        setFormError(null);
        const result = await dispatch(create_asset_parts_thunk(toPayload(values)));
        if (!create_asset_parts_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Part added",
                message: `${values.name} was added to the inventory.`,
            }),
        );
        setReloadKey((value) => value + 1);
        setPage(1);
    };

    const handleEditSubmit = async (values) => {
        setFormError(null);
        const result = await dispatch(
            update_asset_parts_thunk({ uuid: editRecord.id, data: toPayload(values) }),
        );
        if (!update_asset_parts_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        setReloadKey((value) => value + 1);
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Part updated",
                message: `${values.name} was updated.`,
            }),
        );
    };

    const remover = useAssetDelete({
        remove: async (row) => {
            const result = await dispatch(delete_asset_parts_thunk(row.id));
            return delete_asset_parts_thunk.fulfilled.match(result)
                ? null
                : (result.payload?.message ?? "Unable to delete the part.");
        },
        onDeleted: (row) => {
            // Deleting the only row on a later page would leave an empty page.
            if (items.length === 1 && page > 1) setPage(page - 1);
            else setReloadKey((value) => value + 1);
            dispatch(
                setAlert({
                    open: true,
                    type: "success",
                    title: "Part deleted",
                    message: `${row.name} (${row.assetTag || "Untagged"}) was removed from the inventory.`,
                }),
            );
        },
    });

    return (
        <Layout>
            <AssetInventory>
                <div className="space-y-4">
                    <HeaderSection onCreateClick={openCreate} onImportClick={() => setIsImportOpen(true)} />

                    <StatsSection stats={stats} loading={loading} />
                    {!stats && error && <p role="alert" className="text-sm text-red-700">{error}</p>}

                    <CurrencyStrip currency={currency} setCurrency={setCurrency} />

                    <SearchSection
                        searchQuery={searchQuery}
                        setSearchQuery={withPageReset(setSearchQuery)}
                        typeFilter={typeFilter}
                        setTypeFilter={withPageReset(setTypeFilter)}
                        brandFilter={brandFilter}
                        setBrandFilter={withPageReset(setBrandFilter)}
                        locationFilter={locationFilter}
                        setLocationFilter={withPageReset(setLocationFilter)}
                        stockFilter={stockFilter}
                        setStockFilter={withPageReset(setStockFilter)}
                        brands={brands}
                        resultCount={meta?.total ?? 0}
                        totalCount={meta?.total ?? 0}
                    />

                    <TableSection
                        data={items}
                        currency={currency}
                        loading={loading}
                        meta={meta}
                        onPageChange={setPage}
                        hasFilters={hasFilters}
                        onClearFilters={clearFilters}
                        onView={setViewRow}
                        onEdit={openEdit}
                        onDelete={remover.open}
                    />

                    <CreatePartSection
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
                        title={viewRow?.name ?? "Part"}
                        subtitle={viewRow ? `Part · ${viewRow.assetTag || "Untagged"}` : null}
                        fields={getAssetDetailFields("parts", viewRow)}
                    />
                    <DeleteAssetDialog
                        isOpen={Boolean(remover.target)}
                        onClose={remover.close}
                        onConfirm={remover.confirm}
                        label={remover.target ? `${remover.target.name} (${remover.target.assetTag || "Untagged"})` : null}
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