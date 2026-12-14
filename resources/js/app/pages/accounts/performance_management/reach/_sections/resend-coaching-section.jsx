"use client";

import React, { useState } from "react";
import { FcCustomerSupport } from "react-icons/fc";
import { useDispatch } from "react-redux";

import Button from "@/app/_components/button";
import Modal from "@/app/_components/modal";
import { create_reach_service } from "@/app/services/human-resources-service";
import { setAlert } from "@/app/redux/app-slice";
import store from "@/app/store/store";
import { get_reach_specific_leader_thunk } from "@/app/redux/employee-relation-thunk";

export default function ResendCoachingSection({ props_data }) {
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const dispatch = useDispatch();

    // Specifically check for eogs_email from employee object (or root fallback)
    const eogsEmail = props_data?.employee?.eogs_email;
    console.log("eogsEmail", eogsEmail);
    const hasEogsEmail = Boolean(eogsEmail?.trim());

    const handleOpenModal = () => {
        if (!hasEogsEmail) {
            dispatch(
                setAlert({
                    type: "error",
                    title: "No EOGS Email Found",
                    message:
                        "Cannot proceed because this employee does not have an EOGS email address.",
                    open: true,
                }),
            );
            return;
        }
        setOpen(true);
    };

    const handleResend = async () => {
        if (!props_data || !hasEogsEmail) {
            dispatch(
                setAlert({
                    type: "error",
                    title: "No EOGS Email Found",
                    message:
                        "Cannot submit without a valid employee EOGS email address.",
                    open: true,
                }),
            );
            return;
        }

        setIsSubmitting(true);
        try {
            await create_reach_service({
                ...props_data,
                employee_email: eogsEmail,
                account: props_data?.account?.name ?? props_data?.account ?? "",
            });
            await store.dispatch(get_reach_specific_leader_thunk());
            dispatch(
                setAlert({
                    type: "success",
                    title: "Email Resent Successfully!",
                    message: "The coaching session email has been resent.",
                    open: true,
                }),
            );
            setOpen(false);
        } catch (error) {
            console.error(error);
            dispatch(
                setAlert({
                    type: "error",
                    title: "Failed to Resend",
                    message: "Something went wrong while resending the email.",
                    open: true,
                }),
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div>
            <Button
                outlined
                variant="light"
                className="group flex items-center w-full px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-black/[0.04] active:bg-black/[0.08] hover:text-gray-900 transition-colors duration-150 cursor-pointer"
                onClick={handleOpenModal}
            >
                <FcCustomerSupport size={20} />
                RESEND
            </Button>

            <Modal
                width="max-w-md"
                isOpen={open}
                onClose={() => !isSubmitting && setOpen(false)}
                title="Confirm Resend"
            >
                <div className="p-6 text-center space-y-6 text-slate-800">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sky-100 text-sky-600 text-xl">
                        ✉️
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-lg font-semibold text-slate-900">
                            Are you sure you want to resend the email?
                        </h3>
                        {hasEogsEmail ? (
                            <p className="text-sm text-slate-500">
                                This will send the coaching session email again
                                to{" "}
                                <span className="font-medium text-slate-700">
                                    {eogsEmail}
                                </span>
                                .
                            </p>
                        ) : (
                            <p className="text-sm font-medium text-red-600">
                                No EOGS email is associated with this employee.
                                You cannot submit.
                            </p>
                        )}
                    </div>

                    <div className="flex items-center justify-center gap-3 pt-2">
                        <Button
                            type="button"
                            variant="danger"
                            className="w-full"
                            disabled={isSubmitting}
                            onClick={() => setOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            className="w-full"
                            disabled={!hasEogsEmail || isSubmitting}
                            loading={isSubmitting}
                            onClick={handleResend}
                        >
                            Yes, Resend
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
