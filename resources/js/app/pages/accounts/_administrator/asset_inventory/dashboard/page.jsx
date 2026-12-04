import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "@/app/_components/button";
import Skeleton from "@/app/_components/skeleton";
import { resetDashboard } from "@/app/redux/asset-dashboard-slice";
import { get_asset_dashboard_thunk } from "@/app/redux/asset-dashboard-thunk";
import AssetInventory from "../layout";
import Layout from "../../../layout";
import HeaderSection from "./sections/header-section";
import CardSection from "./sections/card-section";
import AssetsValueSection from "./sections/assets-value-section";
import TransactionHistorySection from "./sections/transaction-history-section";
import StatisticCardSection from "./sections/statistic-card-section";
import AlertInventorySection from "./sections/alert-inventory-section";
import TotalAssetCardSection from "./sections/total-asset-card-section";
import { useAssetSites } from "@/app/_hooks/use-asset-sites";

export default function Page() {
    const dispatch = useDispatch();
    const { data, loading, error } = useSelector((state) => state.asset_dashboard);
    const [currency, setCurrency] = useState("PHP");
    const [locationFilter, setLocationFilter] = useState("");
    const siteLookup = useAssetSites(true);
    const request = useRef(null);

    useEffect(() => {
        dispatch(resetDashboard());
        const refresh = () => {
            if (document.visibilityState !== "visible" || request.current) return;
            const pending = dispatch(get_asset_dashboard_thunk({ location: locationFilter || undefined }));
            request.current = pending;
            pending.finally(() => {
                if (request.current === pending) request.current = null;
            });
        };
        refresh();
        const timer = window.setInterval(refresh, 30000);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
            request.current?.abort();
            request.current = null;
            dispatch(resetDashboard());
        };
    }, [dispatch, locationFilter]);

    const retry = () => {
        if (request.current) return;
        const pending = dispatch(get_asset_dashboard_thunk({ location: locationFilter || undefined }));
        request.current = pending;
        pending.finally(() => {
            if (request.current === pending) request.current = null;
        });
    };

    return (
        <Layout>
            <AssetInventory>
                <div className="space-y-4">
                    <HeaderSection
                        loading={loading}
                        onRefresh={retry}
                        updatedAt={data?.updatedAt}
                        locationFilter={locationFilter}
                        onLocationChange={setLocationFilter}
                        locations={siteLookup.locations}
                    />
                    {error && (
                        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-red-50 p-4 text-sm text-rose-900 shadow-sm">
                            <span className="font-medium">{error}{data ? " Showing the last successful update." : ""}</span>
                            <Button size="sm" variant="danger" outlined onClick={retry} loading={loading}>Retry</Button>
                        </div>
                    )}
                    {!data && !error && (
                        <div role="status" aria-label="Loading dashboard" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {[0, 1, 2, 3].map((item) => <Skeleton key={item} variant="card" />)}
                        </div>
                    )}
                    {data && (
                        <>
                            <CardSection categories={data.categories} stations={data.stations} />
                            <AssetsValueSection currency={currency} setCurrency={setCurrency} />
                            <StatisticCardSection data={data} currency={currency} />
                            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                                <div className="lg:col-span-2">
                                    <TransactionHistorySection activity={data.activity} />
                                </div>
                                <div className="space-y-4">
                                    <TotalAssetCardSection data={data} currency={currency} />
                                    <AlertInventorySection alerts={data.alerts} />
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </AssetInventory>
        </Layout>
    );
}
