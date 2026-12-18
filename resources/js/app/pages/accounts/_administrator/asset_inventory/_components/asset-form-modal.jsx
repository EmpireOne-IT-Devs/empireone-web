import React from "react";
import { FiSave } from "react-icons/fi";
import Modal from "@/app/_components/modal";
import Button from "@/app/_components/button";

export default function AssetFormModal({
    ariaLabel,
    children,
    editing,
    handleClose,
    handleSubmit,
    hasFieldErrors = false,
    icon: Icon,
    isOpen,
    onSubmit,
    saveError,
    submitting,
    title,
    isSubmitting,
    subtitle,
    saveLabel,
    formLocked = false,
    lockMessage,
}) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            trapFocus
            ariaLabel={ariaLabel}
            width="max-w-xl"
            title={
                <div>
                    <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-snug text-neutral-800">
                        {Icon && <Icon className="h-4 w-4 text-purple-600" aria-hidden="true" />}
                        {title}
                    </h2>
                    {subtitle && <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>}
                </div>
            }
        >
            <form
                onSubmit={handleSubmit(onSubmit)}
                className="mt-4 flex flex-col gap-5 p-2"
                noValidate
            >
                {lockMessage && (
                    <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        {lockMessage}
                    </p>
                )}
                <fieldset disabled={formLocked} className="space-y-5 border-0 p-0">
                    {children}
                </fieldset>
                {saveError && !hasFieldErrors && (
                    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {saveError}
                    </p>
                )}
                <div className="mt-1 flex flex-col justify-end gap-2 border-t border-gray-100 pt-4 sm:flex-row">
                    <Button
                        type="button"
                        variant="secondary"
                        outlined
                        onClick={handleClose}
                        className="w-full sm:w-auto"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="success"
                        disabled={isSubmitting || submitting || formLocked}
                        loading={isSubmitting || submitting}
                        className="w-full sm:w-auto"
                    >
                        <FiSave className="mr-2 h-4 w-4" />
                        {editing ? "Save changes" : saveLabel}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
