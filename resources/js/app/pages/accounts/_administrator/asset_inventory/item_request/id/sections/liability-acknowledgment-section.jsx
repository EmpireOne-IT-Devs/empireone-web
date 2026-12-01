import React from "react";
import Button from "@/app/_components/button";
import AcknowledgmentControls from "@/app/pages/acknowledgment/liability_form/sections/acknowledgment-controls";
import OnBehalfAcknowledgmentControls from "@/app/pages/acknowledgment/liability_form/sections/on-behalf-acknowledgment-controls";
import { AssetAccountabilityDocument } from "@/app/pages/acknowledgment/liability_form/sections/asset-accountability-document";
import useLiabilityForm from "@/app/pages/acknowledgment/liability_form/sections/use-liability-form";

export default function LiabilityAcknowledgmentSection({ uuid, onAcknowledged }) {
    const { form, loading, error, reload, run, busy, actionError } = useLiabilityForm(uuid);

    return (
        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div>
                <h2 className="text-base font-semibold text-gray-900">Asset acknowledgment</h2>
                <p className="text-sm text-gray-500">Review the complete agreement before confirming receipt.</p>
            </div>
            {loading ? (
                <p role="status" className="text-sm text-gray-600">Loading accountability form...</p>
            ) : error || !form ? (
                <div role="alert" className="space-y-2 text-sm text-red-700">
                    <p>{error?.message ?? "The accountability form could not be loaded."}</p>
                    <Button type="button" variant="secondary" outlined onClick={reload}>Retry</Button>
                </div>
            ) : (
                <>
                    <AssetAccountabilityDocument form={form} />
                    <AcknowledgmentControls form={form} run={run} busy={busy} actionError={actionError} reload={reload} onAcknowledged={() => onAcknowledged({ onBehalf: false })} />
                    {form.canAcknowledgeOnBehalf && (
                        <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
                            <p className="text-sm text-gray-600">
                                {form.employeeName} has not acknowledged this form yet. If they already received the asset, you can acknowledge on their behalf.
                            </p>
                            <OnBehalfAcknowledgmentControls form={form} run={run} busy={busy} actionError={actionError} reload={reload} onAcknowledged={() => onAcknowledged({ onBehalf: true })} />
                        </div>
                    )}
                    {form.status === "Acknowledged" && <p role="status" className="text-sm text-green-700">The acknowledgment has been saved.</p>}
                    {form.status === "Voided" && <p role="status" className="text-sm text-gray-600">This form was voided and cannot be acknowledged.</p>}
                </>
            )}
        </section>
    );
}
