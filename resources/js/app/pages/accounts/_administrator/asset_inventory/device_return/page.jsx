import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { motion, useReducedMotion } from "framer-motion";
import Layout from "../../../layout";
import AssetInventory from "../layout";
import { setAlert } from "@/app/redux/app-slice";
import {
    inspect_device_return_thunk,
    list_device_returns_thunk,
    record_device_return_thunk,
    search_issued_device_returns_thunk,
} from "@/app/redux/device-return-thunk";
import { clear_issued_device_return_search } from "@/app/redux/device-return-slice";
import HeaderSection from "./sections/header-section";
import SearchSection from "./sections/search-section";
import TableSection from "./sections/table-section";
import ProcessReturnSection from "./sections/process-return-section";
import InspectReturnSection from "./sections/inspect-return-section";

const PER_PAGE = 10;

export default function Page() {
    const dispatch = useDispatch();
    const reduceMotion = useReducedMotion();
    const { list, issued, recording, inspection } = useSelector(
        (state) => state.asset_device_returns,
    );
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [returnToInspect, setReturnToInspect] = useState(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [reasonFilter, setReasonFilter] = useState("");
    const [conditionFilter, setConditionFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [page, setPage] = useState(1);
    const [refreshVersion, setRefreshVersion] = useState(0);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchQuery.trim());
        }, 300);
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    const listParams = useMemo(() => ({
        page,
        per_page: PER_PAGE,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(reasonFilter ? { reason: reasonFilter } : {}),
        ...(conditionFilter ? { condition: conditionFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
    }), [page, debouncedSearch, reasonFilter, conditionFilter, statusFilter]);

    useEffect(() => {
        const request = dispatch(list_device_returns_thunk(listParams));
        return () => request.abort();
    }, [dispatch, listParams, refreshVersion]);

    const withPageReset = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const hasFilters = Boolean(
        searchQuery.trim() || reasonFilter || conditionFilter || statusFilter,
    );

    const clearFilters = () => {
        setSearchQuery("");
        setDebouncedSearch("");
        setReasonFilter("");
        setConditionFilter("");
        setStatusFilter("");
        setPage(1);
    };

    const searchIssuedAssets = useCallback(
        (params) => dispatch(search_issued_device_returns_thunk(params)),
        [dispatch],
    );
    const clearIssuedSearch = useCallback(
        () => dispatch(clear_issued_device_return_search()),
        [dispatch],
    );

    const refreshReturns = () => {
        setPage(1);
        setRefreshVersion((version) => version + 1);
    };

    const handleCreateSubmit = async (values) => {
        const response = await dispatch(record_device_return_thunk(values)).unwrap();
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Return recorded",
                message: `${response.data.assetTag || "Asset"} from ${response.data.employeeName || "the employee"} is pending inspection.`,
            }),
        );
        refreshReturns();
    };

    const handleInspectSubmit = async ({ uuid, ...values }) => {
        const response = await dispatch(
            inspect_device_return_thunk({ uuid, ...values }),
        ).unwrap();
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Inspection completed",
                message: `${response.data.assetTag || "Asset"} is now ${response.data.status.toLowerCase()}.`,
            }),
        );
        setReturnToInspect(null);
        refreshReturns();
    };

    const handleView = (row) => {
        const details = [
            `${row.employeeName || "Unknown employee"} — ${row.reason} / ${row.condition}.`,
            `Status: ${row.status}.`,
            row.notes ? `Return notes: ${row.notes}` : null,
            row.inspectionNotes ? `Inspection notes: ${row.inspectionNotes}` : null,
        ].filter(Boolean);
        dispatch(
            setAlert({
                open: true,
                type: "info",
                title: row.assetTag || "Asset return",
                message: details.join(" "),
            }),
        );
    };

    return (
        <Layout>
            <AssetInventory>
                <motion.div
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 340, damping: 28 }}
                    className="space-y-4"
                >
                    <HeaderSection
                        onCreateClick={() => {
                            clearIssuedSearch();
                            setIsCreateOpen(true);
                        }}
                    />

                    <SearchSection
                        searchQuery={searchQuery}
                        setSearchQuery={withPageReset(setSearchQuery)}
                        reasonFilter={reasonFilter}
                        setReasonFilter={withPageReset(setReasonFilter)}
                        conditionFilter={conditionFilter}
                        setConditionFilter={withPageReset(setConditionFilter)}
                        statusFilter={statusFilter}
                        setStatusFilter={withPageReset(setStatusFilter)}
                        resultCount={list.meta?.total ?? 0}
                    />

                    <TableSection
                        data={list.items}
                        loading={list.loading}
                        error={list.error?.message}
                        meta={list.meta}
                        onPageChange={setPage}
                        hasFilters={hasFilters}
                        onClearFilters={clearFilters}
                        onCreateClick={() => setIsCreateOpen(true)}
                        onRetry={() => dispatch(list_device_returns_thunk(listParams))}
                        onView={handleView}
                        onInspect={setReturnToInspect}
                    />

                    <ProcessReturnSection
                        isOpen={isCreateOpen}
                        onClose={() => {
                            setIsCreateOpen(false);
                            clearIssuedSearch();
                        }}
                        onSubmit={handleCreateSubmit}
                        onSearchIssued={searchIssuedAssets}
                        onClearIssued={clearIssuedSearch}
                        issuedAssets={issued.items}
                        issuedTotal={issued.meta?.total ?? 0}
                        issuedLoading={issued.loading}
                        submitting={recording.loading}
                    />

                    <InspectReturnSection
                        assetReturn={returnToInspect}
                        onClose={() => setReturnToInspect(null)}
                        onSubmit={handleInspectSubmit}
                        submitting={inspection.loading}
                    />
                </motion.div>
            </AssetInventory>
        </Layout>
    );
}
