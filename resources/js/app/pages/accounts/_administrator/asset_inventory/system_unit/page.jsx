import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Layout from "../../../layout";
import AssetInventory from "../layout";
import Button from "@/app/_components/button";
import { setAlert } from "@/app/redux/app-slice";
import SmartImportModal from "../_components/smart-import-modal";
import { analyze_import_thunk, commit_import_thunk } from "@/app/redux/asset-import-thunk";
import {
    create_asset_system_unit_thunk,
    delete_asset_system_unit_thunk,
    get_asset_system_units_thunk,
    update_asset_system_unit_thunk,
} from "@/app/redux/asset-system-unit-thunk";
import { clearErrors } from "@/app/redux/asset-system-unit-slice";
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
import CreateSystemUnitSection from "./sections/create-system-unit-section";
import { useAssetSites } from "@/app/_hooks/use-asset-sites";

const PER_PAGE = 10;

export default function Page() {
    const dispatch = useDispatch();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const siteLookup = useAssetSites(isCreateOpen || isImportOpen);
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [currency, setCurrency] = useState("PHP");
    const [page, setPage] = useState(1);
    const [editRecord, setEditRecord] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const { items, meta, stats, loading, error, saving, errors, saveError } = useSelector(
        (state) => state.asset_system_units,
    );
    const lastSearch = useRef("");
    const [reloadKey, setReloadKey] = useAssetRefresh(loading);

    // Typing in the search box waits briefly; filters, paging and reloads fetch straight away.
    useEffect(() => {
        const search = searchQuery.trim();
        let request;
        const timer = setTimeout(
            () => {
                lastSearch.current = search;
                request = dispatch(
                    get_asset_system_units_thunk({
                        page,
                        per_page: PER_PAGE,
                        search: search || undefined,
                        type: typeFilter || undefined,
                        status: statusFilter || undefined,
                        location: locationFilter || undefined,
                    }),
                );
            },
            search === lastSearch.current ? 0 : 300,
        );
        return () => {
            clearTimeout(timer);
            request?.abort();
        };
    }, [dispatch, page, searchQuery, typeFilter, statusFilter, locationFilter, reloadKey]);

    // Any filter change starts back at the first page.
    const withPageReset = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const hasFilters = Boolean(
        searchQuery.trim() || typeFilter || statusFilter || locationFilter,
    );

    const clearFilters = () => {
        setSearchQuery("");
        setTypeFilter("");
        setStatusFilter("");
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
        const total = Object.values(summary ?? {}).reduce(
            (sum, module) => sum + (module.imported ?? 0),
            0,
        );
        setPage(1);
        setReloadKey((value) => value + 1);
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Import complete",
                message: `${total} assets imported.`,
            }),
        );
    };

    const closeCreate = () => {
        setIsCreateOpen(false);
        dispatch(clearErrors());
    };

    const openCreate = () => {
        setEditRecord(null);
        setIsCreateOpen(true);
    };

    const openEdit = (row) => {
        setEditRecord(row);
        setIsCreateOpen(true);
    };

    useAssetEditFromQuery("system_units", openEdit);

    const toPayload = (values) => ({
        asset_tag: optionalText(values.assetTag),
        serial_number: optionalText(values.serialNumber),
        name: values.name.trim(),
        type: values.type,
        cpu: optionalText(values.cpu),
        ram: optionalText(values.ram),
        storage: optionalText(values.storage),
        os: optionalText(values.os),
        status: values.status,
        condition: optionalText(values.condition),
        nature: optionalText(values.nature),
        price: optionalNumber(values.price),
        purchase_date: optionalText(values.purchaseDate),
        account: optionalText(values.account),
        ...(values.siteId ? { siteId: Number(values.siteId) } : {}),
        station: optionalText(values.station),
    });

    // Returns true when the unit was saved so the form knows it can close.
    const handleCreateSubmit = async (values) => {
        const result = await dispatch(create_asset_system_unit_thunk(toPayload(values)));
        if (!create_asset_system_unit_thunk.fulfilled.match(result)) return false;

        const unit = result.payload.data;
        setPage(1);
        setReloadKey((value) => value + 1);
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "System unit added",
                message: `${unit.name}${unit.id ? ` (${unit.id})` : ""} was added to the inventory.`,
            }),
        );
        return true;
    };

    const handleEditSubmit = async (values) => {
        const result = await dispatch(
            update_asset_system_unit_thunk({ uuid: editRecord.uuid, data: toPayload(values) }),
        );
        if (!update_asset_system_unit_thunk.fulfilled.match(result)) return false;

        const unit = result.payload.data;
        setReloadKey((value) => value + 1);
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "System unit updated",
                message: `${unit.name}${unit.id ? ` (${unit.id})` : ""} was updated.`,
            }),
        );
        return true;
    };

    const remover = useAssetDelete({
        remove: async (row) => {
            const result = await dispatch(delete_asset_system_unit_thunk(row.uuid));
            return delete_asset_system_unit_thunk.fulfilled.match(result)
                ? null
                : (result.payload?.message ?? "Unable to delete the system unit.");
        },
        onDeleted: (row) => {
            // Deleting the only row on a later page would leave an empty page.
            if (items.length === 1 && page > 1) setPage(page - 1);
            else setReloadKey((value) => value + 1);
            dispatch(
                setAlert({
                    open: true,
                    type: "success",
                    title: "System unit deleted",
                    message: `${row.name}${row.id ? ` (${row.id})` : ""} was removed from the inventory.`,
                }),
            );
        },
    });

    return (
        <Layout>
            <AssetInventory>
                <div className="space-y-4">
                    <HeaderSection
                        onCreateClick={openCreate}
                        onImportClick={() => setIsImportOpen(true)}
                    />

                    <StatsSection stats={stats} loading={loading} />

                    <CurrencyStrip currency={currency} setCurrency={setCurrency} />

                    <SearchSection
                        searchQuery={searchQuery}
                        setSearchQuery={withPageReset(setSearchQuery)}
                        typeFilter={typeFilter}
                        setTypeFilter={withPageReset(setTypeFilter)}
                        statusFilter={statusFilter}
                        setStatusFilter={withPageReset(setStatusFilter)}
                        locationFilter={locationFilter}
                        setLocationFilter={withPageReset(setLocationFilter)}
                        resultCount={meta?.total ?? 0}
                    />

                    {error && !loading ? (
                        <div
                            role="alert"
                            className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                            <div>
                                <p className="font-medium text-red-900">Couldn’t load system units</p>
                                <p className="mt-1 text-sm text-red-700">{error}</p>
                            </div>
                            <Button
                                type="button"
                                variant="secondary"
                                outlined
                                size="sm"
                                onClick={() => setReloadKey((value) => value + 1)}
                            >
                                Retry
                            </Button>
                        </div>
                    ) : (
                        <TableSection
                            data={items}
                            currency={currency}
                            loading={loading}
                            meta={meta}
                            onPageChange={setPage}
                            hasFilters={hasFilters}
                            onClearFilters={clearFilters}
                            onCreate={openCreate}
                            onView={setViewRow}
                            onEdit={openEdit}
                            onDelete={remover.open}
                        />
                    )}

                    <CreateSystemUnitSection
                        siteLookup={siteLookup}
                        isOpen={isCreateOpen}
                        onClose={closeCreate}
                        onSubmit={editRecord ? handleEditSubmit : handleCreateSubmit}
                        submitting={saving}
                        apiErrors={errors}
                        saveError={saveError}
                        record={editRecord}
                    />
                    <AssetDetailsModal
                        isOpen={Boolean(viewRow)}
                        onClose={() => setViewRow(null)}
                        title={viewRow?.name ?? "System unit"}
                        subtitle={viewRow ? `System unit · ${viewRow.id || "Untagged"}` : null}
                        fields={getAssetDetailFields("system_units", viewRow)}
                    />
                    <DeleteAssetDialog
                        isOpen={Boolean(remover.target)}
                        onClose={remover.close}
                        onConfirm={remover.confirm}
                        label={remover.target ? `${remover.target.name}${remover.target.id ? ` (${remover.target.id})` : ""}` : null}
                        warning={
                            remover.target?.status === "Assigned"
                                ? "This system unit is marked as assigned. Deleting it does not record a return."
                                : null
                        }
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