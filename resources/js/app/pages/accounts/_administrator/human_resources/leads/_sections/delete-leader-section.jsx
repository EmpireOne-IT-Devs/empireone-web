import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { FaTrash } from "react-icons/fa6";
import { FiAlertTriangle } from "react-icons/fi";

import Button from "@/app/_components/button";
import Modal from "@/app/_components/modal";
import { setAlert } from "@/app/redux/app-slice";
import { get_leader_thunk } from "@/app/redux/employee-relation-thunk";
import { delete_leaders_service } from "@/app/services/er-leaders-service";
import store from "@/app/store/store";

export default function DeleteLeaderSection({ props_data }) {
    const dispatch = useDispatch();
    const [open, setOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const subordinatesCount = Number(props_data?.subordinates_count ?? 0);
    const hasMembers = subordinatesCount > 0;

    const leaderName =
        `${props_data?.employee?.personal_information?.first_name ?? props_data?.user?.name ?? ""} ${props_data?.employee?.personal_information?.last_name ?? ""}`.trim();

    const handleDelete = async () => {
        if (!props_data?.id || hasMembers) return;

        try {
            setIsDeleting(true);
            await delete_leaders_service(props_data.id);
            await store.dispatch(get_leader_thunk())
            dispatch(
                setAlert({
                    type: "success",
                    title: "Leader Deleted Successfully!",
                }),
            );
            setOpen(false);
        } catch (error) {
            console.error("Failed to delete leader:", error);
            dispatch(
                setAlert({
                    type: "error",
                    title:
                        error?.response?.data?.message ||
                        "Failed to delete leader. Please try again.",
                }),
            );
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <>
            <Button
                variant="danger"
                onClick={() => setOpen(true)}
                title={
                    hasMembers
                        ? `Cannot delete: ${subordinatesCount} handled member(s) assigned`
                        : "Delete Leader"
                }
            >
                <FaTrash />
            </Button>

            <Modal
                isOpen={open}
                onClose={() => !isDeleting && setOpen(false)}
                width="max-w-md"
                title={
                    <div className="flex items-center gap-3 p-2">
                        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-red-50 text-red-600 shrink-0">
                            <FiAlertTriangle className="text-lg" />
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold tracking-[0.1em] uppercase text-neutral-400 font-mono">
                                Employee Relations
                            </p>
                            <h2 className="text-[15px] font-semibold text-neutral-800 leading-snug">
                                Delete Team Leader
                            </h2>
                        </div>
                    </div>
                }
            >
                <div className="p-3 flex flex-col gap-4 w-full">
                    {hasMembers ? (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 leading-relaxed">
                            Cannot remove{" "}
                            <span className="font-semibold">
                                {leaderName || "this leader"}
                            </span>{" "}
                            because they still have{" "}
                            <span className="font-semibold">
                                {subordinatesCount}{" "}
                                {subordinatesCount === 1 ? "member" : "members"}
                            </span>{" "}
                            assigned. Please reassign or remove all handled members first.
                        </div>
                    ) : (
                        <p className="text-sm text-neutral-600 leading-relaxed">
                            Are you sure you want to remove{" "}
                            <span className="font-semibold text-neutral-800">
                                {leaderName || "this leader"}
                            </span>
                            ? This action cannot be undone.
                        </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="primary"
                            onClick={() => setOpen(false)}
                            className="w-full"
                            disabled={isDeleting}
                        >
                            {hasMembers ? "Close" : "Cancel"}
                        </Button>
                        {!hasMembers && (
                            <Button
                                type="button"
                                variant="danger"
                                className="w-full"
                                onClick={handleDelete}
                                loading={isDeleting}
                            >
                                DELETE
                            </Button>
                        )}
                    </div>
                </div>
            </Modal>
        </>
    );
}