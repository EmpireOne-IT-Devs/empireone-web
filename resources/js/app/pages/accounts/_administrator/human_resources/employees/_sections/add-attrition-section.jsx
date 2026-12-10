import React, { useEffect, useState, useMemo } from "react";
import { useForm, Controller, useFieldArray } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { FcLeave } from "react-icons/fc";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import moment from "moment";

import Button from "@/app/_components/button";
import Modal from "@/app/_components/modal";
import Radio from "@/app/_components/radio";
import Checkbox from "../../../../../../_components/checkbox";

import { setAlert } from "@/app/redux/app-slice";
import { add_attrition_service } from "@/app/services/employee-relation-service";
import store from "@/app/store/store";
import { get_employees_thunk } from "@/app/redux/employee-relation-thunk";

const TERMINATION_REASONS = [
    "Resignation - Personal",
    "Resignation - Better Opportunity",
    "Resignation - Career Change",
    "Resignation - Medical",
    "Resignation - Education",
    "Resignation - Relocation",
    "Resignation - Compensation",
    "Resignation - Management",
    "Resignation - Culture",
    "Resignation - Schedule",
    "Resignation - Job Misfit",
    "Termination - Attendance",
    "Termination - Behavior",
    "Termination - Performance",
    "Termination - Company Policy Violation",
    "Termination - Training Fall-Out (Language Training)",
    "Termination - Training Fall-Out (Process Training)",
    "Termination - Training Fall-Out (On-The-Job Training)",
    "Termination - Absconding/ AWOL Redundancy",
    "Termination - Non-Regularization",
    "End of Contract (Fixed Term)",
];

export default function AddAttritionSection({ props_data, onAction }) {
    const [open, setOpen] = useState(false);
    const dispatch = useDispatch();
    const { data } = useSelector((store) => store.app);
    console.log("datadata", data);
    const {
        register,
        handleSubmit,
        reset,
        control,
        watch,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm({
        defaultValues: {
            separation_date: "",
            reason_for_separation: "",
            is_rehire: "",
            supervisor_id: "",
            department_manager_id: "",
            clearance_departments: [],
            last_working_date: "",
            is_liquidated: "",
            days_of_liquidated: "",
            is_send_email: false,
        },
    });

    const { fields, append, remove } = useFieldArray({
        control,
        name: "clearance_departments",
    });

    const watchedClearanceDepts = watch("clearance_departments");
    const isLiquidated = watch("is_liquidated");

    const employeeLocationId =
        props_data?.location_id ?? props_data?.location?.id ?? null;

    // Leader options filtered by the employee's location_id using data.leaders
    const leaderOptions = useMemo(() => {
        if (!data?.leaders?.length) return [];

        const filteredLeaders = employeeLocationId
            ? data.leaders.filter(
                  (item) =>
                      Number(item.location_id) === Number(employeeLocationId),
              )
            : data.leaders;

        return filteredLeaders.map((item) => ({
            label: item?.user?.name || "",
            value: item.id,
        }));
    }, [data?.leaders, employeeLocationId]);

    // Filter out departments that are already added to the clearance table
    const availableDepartmentOptions = useMemo(() => {
        const selectedDeptIds = (watchedClearanceDepts || [])
            .map((dept) => String(dept.department_id))
            .filter(Boolean);
        return (data?.departments || []).filter(
            (dept) => !selectedDeptIds.includes(String(dept.id)),
        );
    }, [data?.departments, watchedClearanceDepts]);

    const handleOpenModal = () => {
        setOpen(true);
        if (onAction) onAction();
    };

    const handleCloseModal = () => {
        setOpen(false);
        reset({
            separation_date: "",
            reason_for_separation: "",
            is_rehire: "",
            supervisor_id: "",
            department_manager_id: "",
            clearance_departments: [],
            last_working_date: "",
            is_liquidated: "",
            days_of_liquidated: "",
            is_send_email: false,
        });
    };

    useEffect(() => {
        if (open && props_data) {
            setValue("supervisor_id", props_data?.e_r_leader_id || "");
            setValue(
                "department_manager_id",
                props_data?.department_manager_id || "",
            );
        }
    }, [open, props_data, setValue]);

    const handleAddDepartment = () => {
        append({ department_id: "", assigned_leader_id: "" });
    };

    const onSubmit = async (formData) => {
        try {
            // Map clearance_departments to inject full department and assigned leader details
            const enrichedClearanceDepartments = (
                formData?.clearance_departments || []
            ).map((item) => {
                const matchedDept = (data?.departments || []).find(
                    (d) => String(d.id) === String(item.department_id),
                );
                const matchedLeader = matchedDept?.department_leaders?.find(
                    (l) => String(l.id) === String(item.assigned_leader_id),
                );

                const leaderPersonalInfo =
                    matchedLeader?.employee?.personal_information;
                const leaderName = leaderPersonalInfo
                    ? `${leaderPersonalInfo.first_name || ""} ${leaderPersonalInfo.last_name || ""}`.trim()
                    : matchedLeader?.employee?.user?.name ||
                      `Leader #${item.assigned_leader_id}`;

                return {
                    department_id: item.department_id,
                    assigned_email: matchedLeader?.employee?.eogs_email,
                    department_name: matchedDept?.name || "",
                    assigned_leader_id: item.assigned_leader_id,
                    assigned_leader_name: leaderName,
                    is_assigned_sign: false,
                    date_signed: "",
                    assigned_leader_user_id:
                        matchedLeader?.user_id ||
                        matchedLeader?.employee?.user_id ||
                        null,
                    payables: item.payables || "0.00",
                };
            });

            await add_attrition_service({
                ...props_data,
                ...formData,
                is_send_email: Boolean(formData.is_send_email),
                clearance_departments: enrichedClearanceDepartments,
                department_leaders: enrichedClearanceDepartments,
            });

            await store.dispatch(get_employees_thunk());
            dispatch(
                setAlert({
                    type: "success",
                    title: "Attrition Created Successfully!",
                    message:
                        "The exit clearance form has been generated and filed.",
                    open: true,
                }),
            );
            handleCloseModal();
        } catch (error) {
            console.error("Failed to add attrition:", error);
            dispatch(
                setAlert({
                    type: "error",
                    title: "Error",
                    message:
                        error?.response?.data?.message ||
                        "Failed to submit attrition. Please try again.",
                    open: true,
                }),
            );
        }
    };

    // Client-side validation failure logger
    const onError = (formErrors) => {
        console.warn("Form validation errors blocking submission:", formErrors);
    };

    const employeeName =
        props_data?.user?.name ||
        `${props_data?.personal_information?.first_name || ""} ${props_data?.personal_information?.last_name || ""}`.trim() ||
        "N/A";
    const accountDept =
        `${props_data?.account?.name || props_data?.account || ""} / ${props_data?.department?.name || ""}`.replace(
            /^ \/ | \/ $/g,
            "",
        ) || "N/A";

    return (
        <>
            <button
                type="button"
                onClick={handleOpenModal}
                className="group flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors"
            >
                <FcLeave
                    size={20}
                    className="shrink-0 transition-transform duration-200 ease-out group-hover:scale-110"
                />
                ADD TO ATTRITION
            </button>

            <Modal
                isOpen={open}
                onClose={handleCloseModal}
                width="max-w-5xl"
                title=""
            >
                <form
                    onSubmit={handleSubmit(onSubmit, onError)}
                    className="p-4 bg-white font-sans text-gray-900 text-xs"
                >
                    {/* Header Logo & Document Date */}
                    <div className="flex justify-between items-center mb-4">
                        <div className="flex items-center text-2xl font-black tracking-tight">
                            <span className="bg-purple-600 text-white px-2 py-0.5 rounded-l-md italic">
                                E1
                            </span>
                            <span className="text-purple-900 ml-2">
                                Empire
                                <span className="text-purple-600">One</span>CX
                            </span>
                        </div>
                        <div className="text-right">
                            <span className="font-bold uppercase tracking-wider text-gray-700">
                                DATE:{" "}
                            </span>
                            <span className="font-semibold text-gray-900">
                                {moment().format("MMMM D, YYYY")}
                            </span>
                        </div>
                    </div>

                    <div className="mb-3">
                        <h1 className="text-sm font-bold tracking-wide text-gray-800 uppercase">
                            EXIT CLEARANCE
                        </h1>
                    </div>

                    {/* Table Grid Structure */}
                    <div className="border border-gray-900 mb-4 overflow-hidden">
                        <table className="w-full border-collapse text-xs">
                            <tbody>
                                {/* Row 1 */}
                                <tr className="border-b border-gray-900">
                                    <td className="w-1/2 p-2.5 border-r border-gray-900 align-top">
                                        <span className="font-bold text-gray-800 block">
                                            Name:
                                        </span>
                                        <span className="text-gray-900 font-medium">
                                            {employeeName}
                                        </span>
                                    </td>
                                    <td className="w-1/2 p-2.5 align-top">
                                        <span className="font-bold text-gray-800 block">
                                            ID Number:
                                        </span>
                                        <span className="text-gray-900 font-medium">
                                            {props_data?.employee_id || "N/A"}
                                        </span>
                                    </td>
                                </tr>

                                {/* Row 2 */}
                                <tr className="border-b border-gray-900">
                                    <td className="w-1/2 p-2.5 border-r border-gray-900 align-top">
                                        <span className="font-bold text-gray-800 block">
                                            Account / Department:
                                        </span>
                                        <span className="text-gray-900 font-medium">
                                            {accountDept}
                                        </span>
                                    </td>
                                    <td className="w-1/2 p-2.5 align-top">
                                        <span className="font-bold text-gray-800 block">
                                            Position Title:
                                        </span>
                                        <span className="text-gray-900 font-medium">
                                            {props_data?.position || "N/A"}
                                        </span>
                                    </td>
                                </tr>

                                {/* Row 3 */}
                                <tr className="border-b border-gray-900">
                                    <td className="w-1/2 p-2.5 border-r border-gray-900 align-top">
                                        <span className="font-bold text-gray-800 block">
                                            Date Hired:
                                        </span>
                                        <span className="text-gray-900 font-medium">
                                            {props_data?.started_at || "N/A"}
                                        </span>
                                    </td>
                                    <td className="w-1/2 p-2.5 align-top">
                                        <span className="font-bold text-gray-800 block mb-0.5">
                                            Date Separated:
                                        </span>
                                        <input
                                            type="date"
                                            disabled={isSubmitting}
                                            {...register("separation_date", {
                                                required:
                                                    "Date separated is required",
                                            })}
                                            className="w-full bg-transparent border-0 outline-none p-0 focus:ring-0 text-xs text-gray-900 cursor-pointer font-medium"
                                        />
                                        {errors.separation_date && (
                                            <span className="text-xs text-red-500 block mt-1">
                                                {errors.separation_date.message}
                                            </span>
                                        )}
                                    </td>
                                </tr>

                                {/* Row 4 */}
                                <tr className="border-b border-gray-900">
                                    <td className="w-1/2 p-2.5 border-r border-gray-900 align-top">
                                        <span className="font-bold text-gray-800 block mb-0.5">
                                            Immediate Supervisor:
                                        </span>
                                        <Controller
                                            name="supervisor_id"
                                            control={control}
                                            rules={{
                                                required: "Supervisor required",
                                            }}
                                            render={({ field }) => (
                                                <select
                                                    {...field}
                                                    disabled={isSubmitting}
                                                    className="w-full bg-transparent border-0 outline-none p-0 focus:ring-0 text-xs text-gray-900 cursor-pointer font-medium"
                                                >
                                                    <option value="">
                                                        Select Supervisor...
                                                    </option>
                                                    {leaderOptions.map(
                                                        (opt) => (
                                                            <option
                                                                key={opt.value}
                                                                value={
                                                                    opt.value
                                                                }
                                                            >
                                                                {opt.label}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            )}
                                        />
                                        {errors.supervisor_id && (
                                            <span className="text-xs text-red-500 block mt-1">
                                                {errors.supervisor_id.message}
                                            </span>
                                        )}
                                    </td>
                                    <td className="w-1/2 p-2.5 align-top">
                                        <span className="font-bold text-gray-800 block mb-0.5">
                                            Department Manager:
                                        </span>
                                        <Controller
                                            name="department_manager_id"
                                            control={control}
                                            rules={{
                                                required: "Manager required",
                                            }}
                                            render={({ field }) => (
                                                <select
                                                    {...field}
                                                    disabled={isSubmitting}
                                                    className="w-full bg-transparent border-0 outline-none p-0 focus:ring-0 text-xs text-gray-900 cursor-pointer font-medium"
                                                >
                                                    <option value="">
                                                        Select Department
                                                        Manager...
                                                    </option>
                                                    {leaderOptions.map(
                                                        (opt) => (
                                                            <option
                                                                key={opt.value}
                                                                value={
                                                                    opt.value
                                                                }
                                                            >
                                                                {opt.label}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            )}
                                        />
                                        {errors.department_manager_id && (
                                            <span className="text-xs text-red-500 block mt-1">
                                                {
                                                    errors.department_manager_id
                                                        .message
                                                }
                                            </span>
                                        )}
                                    </td>
                                </tr>

                                {/* Row 5 */}
                                <tr className="border-b border-gray-900">
                                    <td className="w-1/2 p-2.5 border-r border-gray-900 align-top">
                                        <span className="font-bold text-gray-800 block">
                                            Employment Status:
                                        </span>
                                        <span className="text-gray-900 font-medium">
                                            {props_data?.status || "Regular"}
                                        </span>
                                    </td>
                                    <td className="w-1/2 p-2.5 align-top">
                                        <span className="font-bold text-gray-800 block mb-0.5">
                                            Reason for Separation:
                                        </span>
                                        <Controller
                                            name="reason_for_separation"
                                            control={control}
                                            rules={{
                                                required: "Reason required",
                                            }}
                                            render={({ field }) => (
                                                <select
                                                    {...field}
                                                    disabled={isSubmitting}
                                                    className="w-full bg-transparent border-0 outline-none p-0 focus:ring-0 text-xs text-gray-900 cursor-pointer font-medium"
                                                >
                                                    <option value="">
                                                        Select Reason...
                                                    </option>
                                                    {TERMINATION_REASONS.map(
                                                        (reason) => (
                                                            <option
                                                                key={reason}
                                                                value={reason}
                                                            >
                                                                {reason}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            )}
                                        />
                                        {errors.reason_for_separation && (
                                            <span className="text-xs text-red-500 block mt-1">
                                                {
                                                    errors.reason_for_separation
                                                        .message
                                                }
                                            </span>
                                        )}
                                    </td>
                                </tr>

                                {/* Row 6 */}
                                <tr>
                                    <td className="w-1/2 p-2.5 border-r border-gray-900 align-top">
                                        <span className="font-bold text-gray-800 block mb-0.5">
                                            Last Working Date:
                                        </span>
                                        <input
                                            type="date"
                                            disabled={isSubmitting}
                                            {...register("last_working_date", {
                                                required:
                                                    "Last working date is required",
                                            })}
                                            className="w-full bg-transparent border-0 outline-none p-0 focus:ring-0 text-xs text-gray-900 cursor-pointer font-medium"
                                        />
                                        {errors.last_working_date && (
                                            <span className="text-xs text-red-500 block mt-1">
                                                {
                                                    errors.last_working_date
                                                        .message
                                                }
                                            </span>
                                        )}
                                    </td>
                                    <td className="w-1/2 p-2.5 align-top">
                                        <span className="font-bold text-gray-800 block mb-0.5">
                                            EmpireOne Email:
                                        </span>
                                        <span className="text-gray-900 font-medium">
                                            {props_data?.eogs_email || "N/A"}
                                        </span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Liquidated Damages Selection */}
                    <div className="my-3 p-2.5 border border-gray-200 rounded bg-gray-50 flex items-center justify-between">
                        <span className="font-bold text-gray-800">
                            Liquidated Damages:
                        </span>
                        <Controller
                            name="is_liquidated"
                            control={control}
                            rules={{
                                required:
                                    "Please select Liquidated Damages option",
                            }}
                            render={({ field }) => (
                                <div className="flex gap-6">
                                    <Radio
                                        label="Yes"
                                        value="Yes"
                                        checked={field.value === "Yes"}
                                        onChange={() => field.onChange("Yes")}
                                        disabled={isSubmitting}
                                    />
                                    <Radio
                                        label="No"
                                        value="No"
                                        checked={field.value === "No"}
                                        onChange={() => {
                                            field.onChange("No");
                                            setValue("days_of_liquidated", "");
                                        }}
                                        disabled={isSubmitting}
                                    />
                                </div>
                            )}
                        />
                    </div>
                    {errors.is_liquidated && (
                        <span className="text-xs text-red-500 block mb-2">
                            {errors.is_liquidated.message}
                        </span>
                    )}

                    {/* Conditional Input for Liquidated Days */}
                    {isLiquidated === "Yes" && (
                        <div className="mb-3 p-2.5 border border-purple-200 rounded bg-purple-50/50 flex flex-col gap-1">
                            <label className="font-bold text-purple-900">
                                Days of Liquidated Damages:
                            </label>
                            <input
                                type="number"
                                min={0}
                                placeholder="Enter number of days..."
                                disabled={isSubmitting}
                                {...register("days_of_liquidated", {
                                    required:
                                        "Days of liquidated damages is required",
                                    valueAsNumber: true,
                                })}
                                className="w-full p-2 border border-gray-300 rounded focus:border-purple-600 focus:outline-none bg-white text-xs"
                            />
                            {errors.days_of_liquidated && (
                                <span className="text-xs text-red-500">
                                    {errors.days_of_liquidated.message}
                                </span>
                            )}
                        </div>
                    )}

                    {/* Rehire Eligibility Selection */}
                    <div className="my-3 p-2.5 border border-gray-200 rounded bg-gray-50 flex items-center justify-between">
                        <span className="font-bold text-gray-800">
                            Eligible for Rehire:
                        </span>
                        <Controller
                            name="is_rehire"
                            control={control}
                            rules={{
                                required: "Please confirm rehire eligibility",
                            }}
                            render={({ field }) => (
                                <div className="flex gap-6">
                                    <Radio
                                        label="Yes"
                                        value="Yes"
                                        checked={field.value === "Yes"}
                                        onChange={() => field.onChange("Yes")}
                                        disabled={isSubmitting}
                                    />
                                    <Radio
                                        label="No"
                                        value="No"
                                        checked={field.value === "No"}
                                        onChange={() => field.onChange("No")}
                                        disabled={isSubmitting}
                                    />
                                </div>
                            )}
                        />
                    </div>
                    {errors.is_rehire && (
                        <span className="text-xs text-red-500 block mb-2">
                            {errors.is_rehire.message}
                        </span>
                    )}

                    {/* Certification Text & Add Department Button */}
                    <div className="flex items-center justify-between my-3">
                        <p className="text-xs text-gray-700">
                            We are here to certify that the above employee is
                            cleared with any accountability or financial
                            obligation to the following:
                        </p>
                        <button
                            type="button"
                            onClick={handleAddDepartment}
                            disabled={
                                availableDepartmentOptions.length === 0 ||
                                isSubmitting
                            }
                            className={`flex items-center gap-1.5 px-3 py-1 font-bold rounded border transition-colors shrink-0 ml-2 ${
                                availableDepartmentOptions.length === 0 ||
                                isSubmitting
                                    ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed"
                                    : "bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200 cursor-pointer"
                            }`}
                        >
                            <FiPlus size={14} />
                            <span>Add Department</span>
                        </button>
                    </div>

                    {/* Clearance Signatures Table */}
                    <div className="border border-gray-900 overflow-x-auto mb-4">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-900 bg-gray-50 text-center font-bold text-gray-800">
                                    <th className="p-2 border-r border-gray-900 w-1/2">
                                        Department
                                    </th>
                                    <th className="p-2 border-r border-gray-900 w-1/2">
                                        Assigned Leader
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-900">
                                {fields.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={2}
                                            className="p-4 text-center text-gray-400 italic"
                                        >
                                            No clearance departments added yet.
                                            Click "+ Add Department" above to
                                            add one.
                                        </td>
                                    </tr>
                                ) : (
                                    fields.map((row, index) => {
                                        const currentDeptId =
                                            watchedClearanceDepts?.[index]
                                                ?.department_id;
                                        const selectedDept = (
                                            data?.departments || []
                                        ).find(
                                            (d) =>
                                                String(d.id) ===
                                                String(currentDeptId),
                                        );

                                        const departmentLeadersOptions =
                                            selectedDept?.department_leaders?.map(
                                                (leader) => {
                                                    const personalInfo =
                                                        leader?.employee
                                                            ?.personal_information;
                                                    const fullName =
                                                        personalInfo
                                                            ? `${personalInfo.first_name || ""} ${personalInfo.last_name || ""}`.trim()
                                                            : leader?.employee
                                                                  ?.user
                                                                  ?.name ||
                                                              `Leader #${leader.id}`;

                                                    return {
                                                        id: leader.id,
                                                        name: fullName,
                                                    };
                                                },
                                            ) || [];

                                        return (
                                            <tr
                                                key={row.id}
                                                className="hover:bg-gray-50/50 transition-colors"
                                            >
                                                {/* Department Select Cell */}
                                                <td className="p-2 border-r border-gray-900 text-gray-800">
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex-1">
                                                            <Controller
                                                                name={`clearance_departments.${index}.department_id`}
                                                                control={
                                                                    control
                                                                }
                                                                rules={{
                                                                    required:
                                                                        "Select department",
                                                                }}
                                                                render={({
                                                                    field,
                                                                }) => (
                                                                    <select
                                                                        {...field}
                                                                        disabled={
                                                                            isSubmitting
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) => {
                                                                            field.onChange(
                                                                                e,
                                                                            );
                                                                            setValue(
                                                                                `clearance_departments.${index}.assigned_leader_id`,
                                                                                "",
                                                                            );
                                                                        }}
                                                                        className="w-full py-1 px-1.5 bg-transparent border border-gray-300 rounded focus:border-purple-600 focus:outline-none text-xs font-semibold cursor-pointer"
                                                                    >
                                                                        <option value="">
                                                                            Select
                                                                            Department...
                                                                        </option>
                                                                        {selectedDept && (
                                                                            <option
                                                                                value={
                                                                                    selectedDept.id
                                                                                }
                                                                            >
                                                                                {
                                                                                    selectedDept.name
                                                                                }
                                                                            </option>
                                                                        )}
                                                                        {availableDepartmentOptions.map(
                                                                            (
                                                                                dept,
                                                                            ) => (
                                                                                <option
                                                                                    key={
                                                                                        dept.id
                                                                                    }
                                                                                    value={
                                                                                        dept.id
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        dept.name
                                                                                    }
                                                                                </option>
                                                                            ),
                                                                        )}
                                                                    </select>
                                                                )}
                                                            />
                                                            {errors
                                                                ?.clearance_departments?.[
                                                                index
                                                            ]
                                                                ?.department_id && (
                                                                <span className="text-[10px] text-red-500 block mt-0.5">
                                                                    {
                                                                        errors
                                                                            .clearance_departments[
                                                                            index
                                                                        ]
                                                                            .department_id
                                                                            .message
                                                                    }
                                                                </span>
                                                            )}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                remove(index)
                                                            }
                                                            disabled={
                                                                isSubmitting
                                                            }
                                                            className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                                                            title="Remove Department"
                                                        >
                                                            <FiTrash2
                                                                size={14}
                                                            />
                                                        </button>
                                                    </div>
                                                </td>

                                                {/* Assigned Leader Cell */}
                                                <td className="p-2 border-r border-gray-900 text-gray-800">
                                                    <Controller
                                                        name={`clearance_departments.${index}.assigned_leader_id`}
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Select assigned leader",
                                                        }}
                                                        render={({ field }) => (
                                                            <select
                                                                {...field}
                                                                disabled={
                                                                    !currentDeptId ||
                                                                    isSubmitting
                                                                }
                                                                className="w-full py-1 px-1.5 bg-transparent border border-gray-300 rounded focus:border-purple-600 focus:outline-none text-xs font-semibold cursor-pointer disabled:bg-gray-100 disabled:cursor-not-allowed"
                                                            >
                                                                <option value="">
                                                                    {!currentDeptId
                                                                        ? "Select department first..."
                                                                        : departmentLeadersOptions.length ===
                                                                            0
                                                                          ? "No leaders assigned to department"
                                                                          : "Select Leader..."}
                                                                </option>
                                                                {departmentLeadersOptions.map(
                                                                    (
                                                                        leader,
                                                                    ) => (
                                                                        <option
                                                                            key={
                                                                                leader.id
                                                                            }
                                                                            value={
                                                                                leader.id
                                                                            }
                                                                        >
                                                                            {
                                                                                leader.name
                                                                            }
                                                                        </option>
                                                                    ),
                                                                )}
                                                            </select>
                                                        )}
                                                    />
                                                    {errors
                                                        ?.clearance_departments?.[
                                                        index
                                                    ]?.assigned_leader_id && (
                                                        <span className="text-[10px] text-red-500 block mt-0.5">
                                                            {
                                                                errors
                                                                    .clearance_departments[
                                                                    index
                                                                ]
                                                                    .assigned_leader_id
                                                                    .message
                                                            }
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Send Notification Email Checkbox */}
                    <div className="my-3 p-2.5 border border-red-200 rounded bg-red-50 flex items-center gap-2 mb-12">
                        <Controller
                            name="is_send_email"
                            control={control}
                            render={({ field }) => (
                                <Checkbox
                                    id="is_send_email"
                                    label=" Send exit clearance notification email to assigned leaders and employee"
                                    checked={Boolean(field.value)}
                                    onChange={(e) =>
                                        field.onChange(e.target.checked)
                                    }
                                    disabled={isSubmitting}
                                />
                            )}
                        />
                    </div>

                    {/* Submit & Cancel Form Actions */}
                    <div className="flex justify-end gap-3 pt-3 border-t border-gray-200">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={handleCloseModal}
                            disabled={isSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            loading={isSubmitting}
                            disabled={isSubmitting}
                        >
                            Submit Attrition
                        </Button>
                    </div>
                </form>
            </Modal>
        </>
    );
}
