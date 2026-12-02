import React, { useRef } from "react";
import Modal from "@/app/_components/modal";
import Button from "@/app/_components/button";
import Skeleton from "@/app/_components/skeleton";

export default function AssetDetailsModal({ isOpen, onClose, onRetry, ...content }) {
    // The page clears its selection on close; keep showing the last asset while the dialog fades out.
    const shown = useRef(content);
    if (isOpen) shown.current = content;
    const { title, subtitle, fields = [], loading = false, error = null } = shown.current;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            width="max-w-2xl"
            trapFocus
            title={
                <div>
                    <h2 className="text-[15px] font-semibold leading-snug text-neutral-800">{title}</h2>
                    {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-2">
                {loading ? (
                    <div role="status" aria-label="Loading asset details">
                        <Skeleton lines={8} />
                    </div>
                ) : error ? (
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                        <p>{error}</p>
                        {onRetry && (
                            <Button type="button" variant="secondary" outlined size="sm" onClick={onRetry}>
                                Retry
                            </Button>
                        )}
                    </div>
                ) : (
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                        {fields.map((field) => (
                            <div key={field.label} className={`min-w-0 ${field.wide ? "sm:col-span-2 lg:col-span-3" : ""}`}>
                                <dt className="text-xs font-medium text-gray-500">{field.label}</dt>
                                <dd className="mt-0.5 whitespace-pre-line break-words text-sm text-gray-900">
                                    {field.value === null || field.value === undefined || field.value === "" ? "—" : field.value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}

                <div className="flex justify-end border-t border-gray-100 pt-4">
                    <Button type="button" variant="secondary" outlined onClick={onClose} className="w-full sm:w-auto">
                        Close
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
