import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@inertiajs/react";
import { FiAlertCircle, FiArrowLeft, FiRefreshCw } from "react-icons/fi";
import NoneRegularizeForm from "./_sections/none-regularize-form";
import store from "@/app/store/store";
import { get_performance_evaluation_by_id_thunk } from "@/app/redux/employee-relation-thunk";

function NoneRegularizeSkeleton() {
    return (
        <div className="flex items-center flex-col justify-center w-full bg-slate-100 min-h-screen py-8 px-4 font-sans">
            <div className="w-full max-w-[850px] bg-white border border-slate-300 shadow-xl p-8 space-y-6 animate-pulse">
                {/* Top Navigation Bar */}
                <div className="flex justify-between items-center border-b border-slate-200 pb-4 mb-2">
                    <div className="h-8 w-28 bg-slate-200 rounded-lg" />
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-20 bg-slate-200 rounded-lg" />
                        <div className="h-7 w-32 bg-slate-200 rounded-md" />
                    </div>
                </div>

                {/* Header Grid */}
                <div className="border border-slate-200 grid grid-cols-1 md:grid-cols-3">
                    <div className="p-4 flex items-center justify-center border-b md:border-b-0 md:border-r border-slate-200">
                        <div className="h-14 w-32 bg-slate-200 rounded" />
                    </div>
                    <div className="md:col-span-2 p-4 flex flex-col items-center justify-center gap-2">
                        <div className="h-3 w-48 bg-slate-200 rounded" />
                        <div className="h-5 w-64 bg-slate-200 rounded" />
                    </div>
                </div>

                {/* Title */}
                <div className="flex justify-center pt-2">
                    <div className="h-5 w-60 bg-slate-200 rounded" />
                </div>

                {/* Info Table */}
                <div className="border border-slate-200 divide-y divide-slate-200">
                    {[...Array(4)].map((_, idx) => (
                        <div
                            key={idx}
                            className="grid grid-cols-2 divide-x divide-slate-200"
                        >
                            <div className="p-3">
                                <div className="h-3 w-3/4 bg-slate-200 rounded" />
                            </div>
                            <div className="p-3">
                                <div className="h-3 w-2/3 bg-slate-200 rounded" />
                            </div>
                        </div>
                    ))}
                </div>

                {/* Body Paragraphs */}
                <div className="space-y-3 pt-2">
                    <div className="h-3 w-44 bg-slate-200 rounded" />
                    <div className="h-3 w-full bg-slate-200 rounded" />
                    <div className="h-3 w-11/12 bg-slate-200 rounded" />
                    <div className="h-3 w-5/6 bg-slate-200 rounded" />
                </div>

                {/* Performance Summary Table */}
                <div className="space-y-2">
                    <div className="h-3 w-48 bg-slate-200 rounded" />
                    <div className="border border-slate-200 divide-y divide-slate-200">
                        <div className="h-9 bg-slate-100" />
                        <div className="h-10 bg-white" />
                        <div className="h-10 bg-white" />
                        <div className="h-10 bg-slate-100" />
                    </div>
                </div>

                {/* Signatures */}
                <div className="pt-8 grid grid-cols-1 sm:grid-cols-2 gap-8">
                    <div className="space-y-2 flex flex-col items-center">
                        <div className="h-10 w-full border-b border-slate-300" />
                        <div className="h-3 w-32 bg-slate-200 rounded" />
                    </div>
                    <div className="space-y-2 flex flex-col items-center">
                        <div className="h-10 w-full border-b border-slate-300" />
                        <div className="h-3 w-32 bg-slate-200 rounded" />
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function NoneRegularizePage() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const isMountedRef = useRef(true);
    const requestIdRef = useRef(0);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const fetchEvaluation = useCallback(async () => {
        const evaluationId =
            typeof window !== "undefined"
                ? window.location.pathname.split("/")[4]
                : null;

        if (!evaluationId) {
            if (isMountedRef.current) {
                setError("Invalid or missing evaluation ID.");
                setLoading(false);
            }
            return;
        }

        const requestId = ++requestIdRef.current;

        if (isMountedRef.current) {
            setLoading(true);
            setError(null);
        }

        try {
            const action = await store.dispatch(
                get_performance_evaluation_by_id_thunk(evaluationId),
            );

            if (action?.meta?.requestStatus === "rejected") {
                throw new Error(
                    action?.payload?.message ||
                        action?.error?.message ||
                        "Failed to load evaluation.",
                );
            }
        } catch (err) {
            if (isMountedRef.current && requestId === requestIdRef.current) {
                setError(
                    err?.response?.data?.message ||
                        err?.message ||
                        "Failed to load evaluation. Please try again.",
                );
            }
        } finally {
            if (isMountedRef.current && requestId === requestIdRef.current) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        fetchEvaluation();
    }, [fetchEvaluation]);

    if (loading) {
        return <NoneRegularizeSkeleton />;
    }

    if (error) {
        return (
            <div className="flex items-center justify-center w-full bg-slate-100 min-h-screen py-8 px-4 font-sans text-slate-900">
                <div className="w-full max-w-md bg-white border border-slate-300 shadow-xl p-8 text-center space-y-4">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                        <FiAlertCircle className="w-6 h-6" />
                    </div>
                    <h2 className="text-base font-bold text-slate-900">
                        Unable to Load Evaluation
                    </h2>
                    <p className="text-xs text-slate-600">{error}</p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                        <Link
                            href="/auth/login"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-4 py-2 rounded-lg border border-slate-300 transition-all"
                        >
                            <FiArrowLeft className="w-4 h-4" /> Go to Login
                        </Link>
                        <button
                            type="button"
                            onClick={fetchEvaluation}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition-all cursor-pointer"
                        >
                            <FiRefreshCw className="w-4 h-4" /> Retry
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return <NoneRegularizeForm />;
}