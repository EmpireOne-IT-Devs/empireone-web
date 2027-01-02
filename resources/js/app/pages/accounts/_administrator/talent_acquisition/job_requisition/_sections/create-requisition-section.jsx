import React, { useEffect, useMemo, useState } from "react";
import Button from "@/app/_components/button";
import Modal from "@/app/_components/modal";
import Input from "@/app/_components/input";
import Select from "@/app/_components/select";
import { PlusCircleIcon } from "@heroicons/react/24/outline";
import { useDispatch, useSelector } from "react-redux";
import { useForm, Controller } from "react-hook-form";
import { setAlert } from "@/app/redux/app-slice";
import { create_job_requisition_service } from "@/app/services/job-requisition-service";
import Wysiwyg from "@/app/_components/wysiwyg";
import Radio from "@/app/_components/radio";
import { peso_format } from "@/app/lib/peso-format";
import { FiBriefcase as BriefcaseIcon } from "react-icons/fi";
import { router } from "@inertiajs/react";

export default function CreateJobRequisition({
    autoOpen = false,
    hideButton = false,
}) {
    const [open, setOpen] = useState(false);
    const [selectedRequisitionId, setSelectedRequisitionId] = useState("");

    useEffect(() => {
        if (autoOpen) setOpen(true);
    }, [autoOpen]);

    const dispatch = useDispatch();
    const { data } = useSelector((store) => store.app);
    const { users } = useSelector((state) => state.job_requisitions);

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
            department_id: "",
            category: "",
            wave: "",
            location_id: "",
            site_id: "",
            type: "",
            existing_position_id: "",
            title: "",
            employment_type: "",
            number_of_positions: "",
            priority: "",
            salary_range_from: "",
            salary_range_to: "",
            target_start_date: "",
            end_date: "",
            erf_classification: "",
            target_audience: "",
            interviewer1: "",
            availability1: "",
            interview_time1: "",
            interviewer2: "",
            availability2: "",
            interview_time2: "",
            week_from1: "",
            week_to1: "",
            week_from2: "",
            week_to2: "",
            account_id: "",
            qualifications: "",
            responsibilities: "",
            approver1_id: "",
            position_level: "Rank and File",
            approver2_id: "",
            approver3_id: 3,
            work_setup: "On Site",
        },
    });

    const watchedValues = watch();
    const positionType = watch("type");
    const existingPositionId = watch("existing_position_id");
    const isFixedTerm =
        watchedValues.employment_type === "Fixed Term/Project-Based";

    const selectedPosition = useMemo(
        () =>
            data?.position?.find(
                (res) => String(res.id) === String(existingPositionId),
            ),
        [data?.position, existingPositionId],
    );
    console.log("data?.position?", selectedPosition);
    const positionRequisitions = useMemo(
        () => selectedPosition?.job_requisitions || [],
        [selectedPosition],
    );

    // Deduplicate existing requisitions by account_id for the account picker
    const accountRequisitionOptions = useMemo(() => {
        const seen = new Map();

        positionRequisitions.forEach((req) => {
            const key = req.account_id ?? `req-${req.id}`;
            if (!seen.has(key)) {
                const accountName = data?.accounts?.find(
                    (acc) => String(acc.id) === String(req.account_id),
                )?.name;

                seen.set(key, {
                    value: String(req.id),
                    label: accountName
                        ? `${accountName} (Req #${req.id})`
                        : `Account #${req.account_id ?? "N/A"} (Req #${req.id})`,
                });
            }
        });

        return Array.from(seen.values());
    }, [positionRequisitions, data?.accounts]);

    useEffect(() => {
        setSelectedRequisitionId("");
    }, [existingPositionId, positionType]);

    useEffect(() => {
        if (String(watchedValues.department_id) !== "4") {
            setValue("account_id", "");
        }
    }, [watchedValues.department_id, setValue]);

    useEffect(() => {
        if (!isFixedTerm) {
            setValue("end_date", "");
        }
    }, [isFixedTerm, setValue]);

    useEffect(() => {
        if (positionType === "Existing Position" && selectedPosition) {
            const req =
                positionRequisitions.find(
                    (r) => String(r.id) === String(selectedRequisitionId),
                ) || selectedPosition?.job_requisition;

            const salaryRange = req?.salary_range || "";
            const [salaryFrom = "", salaryTo = ""] = salaryRange.split("-");

            const [weekFrom1 = "", weekTo1 = ""] = (req?.availability1 || "")
                .split("-")
                .map((s) => s.trim());
            const [weekFrom2 = "", weekTo2 = ""] = (req?.availability2 || "")
                .split("-")
                .map((s) => s.trim());

            setValue("title", req?.title || selectedPosition?.title || "");
            setValue("approver1_id", req?.approver1_id || "");
            setValue("approver2_id", req?.approver2_id || "");

            setValue(
                "department_id",
                req?.department_id ?? selectedPosition?.department_id ?? "",
            );
            setValue("location_id", req?.location_id || "");
            setValue("site_id", req?.site_id || "");
            setValue("category", req?.category || "");
            setValue("wave", req?.wave || "");
            setValue("employment_type", req?.employment_type || "");
            setValue("target_start_date", req?.target_start_date || "");
            setValue("end_date", req?.end_date || "");
            setValue("erf_classification", req?.erf_classification || "");
            setValue("target_audience", req?.target_audience || "");
            setValue("position_level", req?.position_level || "Rank and File");
            setValue("work_setup", req?.work_setup || "On Site");

            setValue("interviewer1", req?.interviewer1 || "");
            setValue("availability1", req?.availability1 || "");
            setValue("interview_time1", req?.interview_time1 || "");
            setValue("interviewer2", req?.interviewer2 || "");
            setValue("availability2", req?.availability2 || "");
            setValue("interview_time2", req?.interview_time2 || "");

            setValue("priority", req?.priority || "");
            setValue("account_id", req?.account_id ?? "");
            setValue("number_of_positions", req?.number_of_positions || "");
            setValue("salary_range_from", salaryFrom.replace("₱", "").trim());
            setValue("salary_range_to", salaryTo.replace("₱", "").trim());
            setValue("existing_position_id", selectedPosition?.id || "");

            setValue("qualifications", req?.qualifications || "");
            setValue("responsibilities", req?.responsibilities || "");

            setValue("week_from1", weekFrom1);
            setValue("week_to1", weekTo1);
            setValue("week_from2", weekFrom2);
            setValue("week_to2", weekTo2);
        } else if (positionType === "New Position") {
            setSelectedRequisitionId("");
            setValue("title", "");
            setValue("department_id", "");
            setValue("location_id", "");
            setValue("site_id", "");
            setValue("category", "");
            setValue("wave", "");
            setValue("employment_type", "");
            setValue("target_start_date", "");
            setValue("end_date", "");
            setValue("priority", "");
            setValue("account_id", "");
            setValue("number_of_positions", "");
            setValue("salary_range_from", "");
            setValue("salary_range_to", "");
            setValue("existing_position_id", "");
            setValue("qualifications", "");
            setValue("responsibilities", "");
            setValue("approver1_id", "");
            setValue("approver2_id", 1342);
            setValue("position_level", "Rank and File");
            setValue("work_setup", "On Site");

            setValue("interviewer1", "");
            setValue("availability1", "");
            setValue("interview_time1", "");
            setValue("interviewer2", "");
            setValue("availability2", "");
            setValue("interview_time2", "");
            setValue("week_from1", "");
            setValue("week_to1", "");
            setValue("week_from2", "");
            setValue("week_to2", "");
            setValue("erf_classification", "");
            setValue("target_audience", "");
        }
    }, [
        positionType,
        selectedPosition,
        positionRequisitions,
        selectedRequisitionId,
        setValue,
    ]);

    async function onSubmit(form_data) {
        try {
            await create_job_requisition_service({
                ...form_data,
                availability1:
                    `${form_data.week_from1}-${form_data.week_to1}`.trim(),
                availability2:
                    `${form_data.week_from2}-${form_data.week_to2}`.trim(),
                salary_range: `₱${peso_format(form_data.salary_range_from)}${
                    form_data.salary_range_to
                        ? ` - ₱${peso_format(form_data.salary_range_to)}`
                        : ""
                }`,
            });
            dispatch(
                setAlert({
                    type: "success",
                    title: "Job Requisition Created Successfully!",
                    message:
                        "The job requisition has been created and is ready for review.",
                    open: true,
                }),
            );
            router.visit(window.location.pathname);
            reset();
            setSelectedRequisitionId("");
            setOpen(false);
        } catch (error) {
            dispatch(
                setAlert({
                    type: "danger",
                    title: "Failed to create job requisition",
                    message:
                        error?.response?.data?.message ||
                        error?.message ||
                        "Something went wrong",
                    open: true,
                }),
            );
        }
    }

    const sites = data?.locations?.find(
        (res) => String(res.id) === String(watchedValues.location_id),
    )?.sites;

    const weeks = [
        { value: "Sunday", label: "Sunday" },
        { value: "Monday", label: "Monday" },
        { value: "Tuesday", label: "Tuesday" },
        { value: "Wednesday", label: "Wednesday" },
        { value: "Thursday", label: "Thursday" },
        { value: "Friday", label: "Friday" },
        { value: "Saturday", label: "Saturday" },
    ];

    const handleApproverChange = (fieldName) => (val) => {
        setValue(fieldName, val?.target ? val.target.value : val);
    };

    return (
        <div>
            {!hideButton && (
                <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setOpen(true)}
                >
                    <div className="flex items-center gap-2">
                        <PlusCircleIcon className="w-5 h-5" />
                        New Job Requisition
                    </div>
                </Button>
            )}

            <Modal
                width="max-w-7xl"
                isOpen={open}
                onClose={() => setOpen(false)}
                title={
                    <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                            <BriefcaseIcon />
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold tracking-[0.1em] uppercase text-neutral-400 font-mono">
                                Talent Acquisition
                            </p>
                            <h2 className="text-[15px] font-semibold text-neutral-800 leading-snug">
                                Create Job Requisition
                            </h2>
                        </div>
                    </div>
                }
            >
                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="flex flex-col min-h-[75vh]"
                >
                    <div className="flex-1 h-[400px] overflow-y-auto space-y-6 pr-2 mb-2">
                        <div className="bg-blue-50 rounded-lg p-4 space-y-3 border border-blue-300">
                            <label className="text-sm font-medium text-gray-700">
                                <span className="text-black">
                                    Position Type *
                                </span>
                            </label>
                            <div className="space-y-3">
                                <Controller
                                    name="type"
                                    control={control}
                                    rules={{
                                        required: "Position type is required",
                                    }}
                                    render={({ field }) => (
                                        <div className="space-y-4">
                                            <div>
                                                <Radio
                                                    label="New Position"
                                                    value="New Position"
                                                    checked={
                                                        field.value ===
                                                        "New Position"
                                                    }
                                                    onChange={() =>
                                                        field.onChange(
                                                            "New Position",
                                                        )
                                                    }
                                                />
                                                <p className="ml-6 text-sm text-gray-500">
                                                    Create a requsition for a
                                                    brand new position
                                                </p>
                                            </div>

                                            <div>
                                                <Radio
                                                    label="Existing Position"
                                                    value="Existing Position"
                                                    checked={
                                                        field.value ===
                                                        "Existing Position"
                                                    }
                                                    onChange={() =>
                                                        field.onChange(
                                                            "Existing Position",
                                                        )
                                                    }
                                                />
                                                <p className="ml-6 text-sm text-gray-500">
                                                    Request additional headcount
                                                    for an existing position
                                                </p>
                                            </div>

                                            {errors.type && (
                                                <p className="text-red-500 text-sm">
                                                    {errors.type.message}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                />

                                {positionType === "Existing Position" && (
                                    <div className="mt-4 space-y-3">
                                        <Controller
                                            name="existing_position_id"
                                            control={control}
                                            rules={{
                                                required:
                                                    "Please select an existing position",
                                            }}
                                            render={({ field }) => (
                                                <Select
                                                    {...field}
                                                    label="Select Existing Position"
                                                    options={
                                                        data?.position?.map(
                                                            (res) => ({
                                                                label: res.title,
                                                                value: res.id,
                                                            }),
                                                        ) || []
                                                    }
                                                    error={
                                                        errors
                                                            .existing_position_id
                                                            ?.message
                                                    }
                                                />
                                            )}
                                        />

                                        {selectedPosition &&
                                            accountRequisitionOptions.length >
                                                0 && (
                                                <Select
                                                    label="Select Account (from Existing Requisitions)"
                                                    value={
                                                        selectedRequisitionId
                                                    }
                                                    onChange={(e) =>
                                                        setSelectedRequisitionId(
                                                            e?.target
                                                                ? e.target.value
                                                                : e,
                                                        )
                                                    }
                                                    options={
                                                        accountRequisitionOptions
                                                    }
                                                />
                                            )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {(selectedPosition?.job_requisitions.length == 0 ||
                            selectedRequisitionId) &&
                            positionType && (
                                <div className="flex gap-3">
                                    <div className="flex-1">
                                        <div className="px-1 sm:px-3">
                                            <h3 className="text-sm font-semibold text-gray-700 mb-4">
                                                Position Details
                                            </h3>

                                            <div className="space-y-4">
                                                <div className="flex flex-col md:flex-row gap-4">
                                                    <div className="flex-1 w-full">
                                                        <Input
                                                            {...register(
                                                                "title",
                                                                {
                                                                    required:
                                                                        "Title is required",
                                                                },
                                                            )}
                                                            error={
                                                                errors.title
                                                                    ?.message
                                                            }
                                                            label="Position Title"
                                                            placeholder="e.g. Senior Software Engineer"
                                                        />
                                                    </div>

                                                    <div className="flex-1 w-full">
                                                        <Controller
                                                            name="category"
                                                            control={control}
                                                            rules={{
                                                                required:
                                                                    "category is required",
                                                            }}
                                                            render={({
                                                                field,
                                                            }) => (
                                                                <Select
                                                                    {...field}
                                                                    label="Select category"
                                                                    options={[
                                                                        "Agent",
                                                                        "Support",
                                                                    ].map(
                                                                        (
                                                                            res,
                                                                        ) => ({
                                                                            label: res,
                                                                            value: res,
                                                                        }),
                                                                    )}
                                                                    error={
                                                                        errors
                                                                            .category
                                                                            ?.message
                                                                    }
                                                                />
                                                            )}
                                                        />
                                                    </div>

                                                    <div className="flex-1 w-full">
                                                        <Controller
                                                            name="department_id"
                                                            control={control}
                                                            rules={{
                                                                required:
                                                                    "Department is required",
                                                            }}
                                                            render={({
                                                                field,
                                                            }) => (
                                                                <Select
                                                                    {...field}
                                                                    disabled
                                                                    label="Select Department"
                                                                    options={data?.departments?.map(
                                                                        (
                                                                            res,
                                                                        ) => ({
                                                                            ...res,
                                                                            label: res.name,
                                                                            value: res.id,
                                                                        }),
                                                                    )}
                                                                    error={
                                                                        errors
                                                                            .department_id
                                                                            ?.message
                                                                    }
                                                                />
                                                            )}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {String(
                                                        watchedValues.department_id,
                                                    ) === "4" && (
                                                        <>
                                                            <div className="flex-1 w-full">
                                                                <Controller
                                                                    name="account_id"
                                                                    control={
                                                                        control
                                                                    }
                                                                    rules={{
                                                                        required:
                                                                            "Account is required",
                                                                    }}
                                                                    render={({
                                                                        field,
                                                                    }) => (
                                                                        <Select
                                                                            {...field}
                                                                            label="Select Account"
                                                                            options={data?.accounts?.map(
                                                                                (
                                                                                    res,
                                                                                ) => ({
                                                                                    ...res,
                                                                                    label: res.name,
                                                                                    value: res.id,
                                                                                }),
                                                                            )}
                                                                            error={
                                                                                errors
                                                                                    .account_id
                                                                                    ?.message
                                                                            }
                                                                        />
                                                                    )}
                                                                />
                                                            </div>
                                                            <div className="flex-1 w-full">
                                                                <Input
                                                                    {...register(
                                                                        "wave",
                                                                        {
                                                                            required:
                                                                                "Wave is required",
                                                                        },
                                                                    )}
                                                                    min="0"
                                                                    error={
                                                                        errors
                                                                            .wave
                                                                            ?.message
                                                                    }
                                                                    type="number"
                                                                    label="Wave"
                                                                    placeholder="Wave of account"
                                                                />
                                                            </div>
                                                        </>
                                                    )}
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <Controller
                                                        name="employment_type"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Employment type is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="Employment Type"
                                                                options={[
                                                                    {
                                                                        value: "Full-time",
                                                                        label: "Full-time",
                                                                    },
                                                                    {
                                                                        value: "Part-time",
                                                                        label: "Part-time",
                                                                    },
                                                                    {
                                                                        value: "Temporary",
                                                                        label: "Temporary",
                                                                    },
                                                                    {
                                                                        value: "Fixed Term/Project-Based",
                                                                        label: "Fixed Term/Project-Based",
                                                                    },
                                                                ]}
                                                                error={
                                                                    errors
                                                                        .employment_type
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />

                                                    <Input
                                                        {...register(
                                                            "number_of_positions",
                                                            {
                                                                required:
                                                                    "Number of Positions is required",
                                                            },
                                                        )}
                                                        error={
                                                            errors
                                                                .number_of_positions
                                                                ?.message
                                                        }
                                                        type="number"
                                                        label="Number of Positions"
                                                        placeholder="e.g. 2"
                                                    />

                                                    <Controller
                                                        name="priority"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Priority is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="Priority"
                                                                options={[
                                                                    {
                                                                        value: "Low",
                                                                        label: "Low",
                                                                    },
                                                                    {
                                                                        value: "Medium",
                                                                        label: "Medium",
                                                                    },
                                                                    {
                                                                        value: "High",
                                                                        label: "High",
                                                                    },
                                                                ]}
                                                                error={
                                                                    errors
                                                                        .priority
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <Controller
                                                        name="erf_classification"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "ERF Classification is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="ERF Classification"
                                                                options={[
                                                                    {
                                                                        value: "New Role",
                                                                        label: "New Role",
                                                                    },
                                                                    {
                                                                        value: "Additional Manpower",
                                                                        label: "Additional Manpower",
                                                                    },
                                                                    {
                                                                        value: "Internal Job Posting",
                                                                        label: "Internal Job Posting",
                                                                    },
                                                                    {
                                                                        value: "Replacement (due to resignation/termination/personnel movement)",
                                                                        label: "Replacement (due to resignation/termination/personnel movement)",
                                                                    },
                                                                ]}
                                                                error={
                                                                    errors
                                                                        .erf_classification
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />

                                                    <Controller
                                                        name="target_audience"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Target Audience is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="Target Audience"
                                                                options={[
                                                                    {
                                                                        value: "Both",
                                                                        label: "Both",
                                                                    },
                                                                    {
                                                                        value: "Internal",
                                                                        label: "Internal",
                                                                    },
                                                                    {
                                                                        value: "External",
                                                                        label: "External",
                                                                    },
                                                                ]}
                                                                error={
                                                                    errors
                                                                        .target_audience
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />

                                                    <Controller
                                                        name="position_level"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Position Level is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="Position Level"
                                                                options={[
                                                                    {
                                                                        value: "Rank and File",
                                                                        label: "Rank and File",
                                                                    },
                                                                    {
                                                                        value: "Supervisor",
                                                                        label: "Supervisor",
                                                                    },
                                                                    {
                                                                        value: "Manager",
                                                                        label: "Manager",
                                                                    },
                                                                    {
                                                                        value: "Executive",
                                                                        label: "Executive",
                                                                    },
                                                                ]}
                                                                error={
                                                                    errors
                                                                        .position_level
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <Controller
                                                        name="location_id"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Location is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="Select Location"
                                                                options={data?.locations?.map(
                                                                    (res) => ({
                                                                        label: res.name,
                                                                        value: res.id,
                                                                    }),
                                                                )}
                                                                error={
                                                                    errors
                                                                        .location_id
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />

                                                    <Controller
                                                        name="site_id"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Site is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="Select Site"
                                                                options={sites?.map(
                                                                    (res) => ({
                                                                        label: `${res.name} (${res.address})`,
                                                                        value: res.id,
                                                                    }),
                                                                )}
                                                                error={
                                                                    errors
                                                                        .site_id
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />

                                                    <Controller
                                                        name="work_setup"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "Setup is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="Work Setup"
                                                                options={[
                                                                    "Hybrid",
                                                                    "On Site",
                                                                    "Work From Home",
                                                                ].map(
                                                                    (res) => ({
                                                                        label: res,
                                                                        value: res,
                                                                    }),
                                                                )}
                                                                error={
                                                                    errors
                                                                        .work_setup
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />
                                                </div>

                                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                                    <div className="flex flex-col sm:flex-row gap-3 bg-gray-50 border border-gray-200 rounded-lg p-2">
                                                        <div className="flex-1">
                                                            <Input
                                                                {...register(
                                                                    "salary_range_from",
                                                                    {
                                                                        required:
                                                                            "Salary Range is required",
                                                                    },
                                                                )}
                                                                error={
                                                                    errors
                                                                        .salary_range_from
                                                                        ?.message
                                                                }
                                                                iconLeft="₱"
                                                                label="Salary Range From"
                                                                placeholder="e.g. 50,000"
                                                            />
                                                        </div>
                                                        <div className="flex-1">
                                                            <Input
                                                                {...register(
                                                                    "salary_range_to",
                                                                    {
                                                                        required:
                                                                            "Salary Range is required",
                                                                    },
                                                                )}
                                                                error={
                                                                    errors
                                                                        .salary_range_to
                                                                        ?.message
                                                                }
                                                                iconLeft="₱"
                                                                label="To"
                                                                placeholder="e.g. 70,000"
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col sm:flex-row gap-3 mt-2">
                                                        <div className="flex-1">
                                                            <Input
                                                                type="date"
                                                                {...register(
                                                                    "target_start_date",
                                                                    {
                                                                        required:
                                                                            "Target Start Date is required",
                                                                    },
                                                                )}
                                                                error={
                                                                    errors
                                                                        .target_start_date
                                                                        ?.message
                                                                }
                                                                label="Target Start Date"
                                                            />
                                                        </div>

                                                        {isFixedTerm && (
                                                            <div className="flex-1">
                                                                <Input
                                                                    type="date"
                                                                    {...register(
                                                                        "end_date",
                                                                        {
                                                                            required:
                                                                                "End Date is required",
                                                                            validate:
                                                                                (
                                                                                    value,
                                                                                ) =>
                                                                                    !watchedValues.target_start_date ||
                                                                                    value >=
                                                                                        watchedValues.target_start_date ||
                                                                                    "End Date must be on or after Start Date",
                                                                        },
                                                                    )}
                                                                    error={
                                                                        errors
                                                                            .end_date
                                                                            ?.message
                                                                    }
                                                                    label="End Date"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="px-1 sm:px-3">
                                            <h3 className="text-sm font-semibold text-gray-700 mb-4 mt-3">
                                                Interviewer 1
                                            </h3>

                                            <div className="space-y-4">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <Input
                                                        {...register(
                                                            "interviewer1",
                                                            {
                                                                required:
                                                                    "Interviewer is required",
                                                            },
                                                        )}
                                                        error={
                                                            errors.interviewer1
                                                                ?.message
                                                        }
                                                        label="Interviewer "
                                                        placeholder="e.g. John Doe"
                                                    />

                                                    <Input
                                                        type="time"
                                                        {...register(
                                                            "interview_time1",
                                                            {
                                                                required:
                                                                    "Interview time is required",
                                                            },
                                                        )}
                                                        error={
                                                            errors
                                                                .interview_time1
                                                                ?.message
                                                        }
                                                        label="Interview Time"
                                                    />
                                                    <div className="flex gap-2">
                                                        <Controller
                                                            name="week_from1"
                                                            control={control}
                                                            rules={{
                                                                required:
                                                                    "From is required",
                                                            }}
                                                            render={({
                                                                field,
                                                            }) => (
                                                                <Select
                                                                    {...field}
                                                                    label="From"
                                                                    options={
                                                                        weeks
                                                                    }
                                                                    error={
                                                                        errors
                                                                            .week_from1
                                                                            ?.message
                                                                    }
                                                                />
                                                            )}
                                                        />
                                                    </div>
                                                    <Controller
                                                        name="week_to1"
                                                        control={control}
                                                        rules={{
                                                            required:
                                                                "To is required",
                                                        }}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="To "
                                                                options={weeks}
                                                                error={
                                                                    errors
                                                                        .week_to1
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />
                                                </div>
                                                <h3 className="text-sm font-semibold text-gray-700 mb-4 mt-3">
                                                    Interviewer 2
                                                </h3>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <Input
                                                        {...register(
                                                            "interviewer2",
                                                        )}
                                                        error={
                                                            errors.interviewer2
                                                                ?.message
                                                        }
                                                        label="Interviewer 2 (optional)"
                                                        placeholder="e.g. John Doe"
                                                    />

                                                    <Input
                                                        type="time"
                                                        {...register(
                                                            "interview_time2",
                                                        )}
                                                        error={
                                                            errors
                                                                .interview_time2
                                                                ?.message
                                                        }
                                                        label="Interview Time 2 (optional)"
                                                    />
                                                    <Controller
                                                        name="week_from2"
                                                        control={control}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="From"
                                                                options={weeks}
                                                                error={
                                                                    errors
                                                                        .week_from2
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />
                                                    <Controller
                                                        name="week_to2"
                                                        control={control}
                                                        render={({ field }) => (
                                                            <Select
                                                                {...field}
                                                                label="To"
                                                                options={weeks}
                                                                error={
                                                                    errors
                                                                        .week_to2
                                                                        ?.message
                                                                }
                                                            />
                                                        )}
                                                    />
                                                </div>

                                                <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                                                    <p className="text-sm text-gray-600">
                                                        <span className="font-medium">
                                                            Note:
                                                        </span>{" "}
                                                        The final interviewer
                                                        will conduct the last
                                                        round of interviews,
                                                        while the
                                                        sub-interviewer will
                                                        assist in the initial
                                                        screening process.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="px-1 sm:px-3">
                                            <h3 className="text-sm font-semibold text-gray-700 mb-4">
                                                Approvers
                                            </h3>

                                            <div className="space-y-4">
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <Select
                                                        label="Approver 1 "
                                                        required
                                                        name="approver1_id"
                                                        options={
                                                            users?.users?.map(
                                                                (res) => ({
                                                                    ...res,
                                                                    label: res.name,
                                                                    value: res.id,
                                                                }),
                                                            ) || []
                                                        }
                                                        value={
                                                            watchedValues.approver1_id
                                                        }
                                                        onChange={handleApproverChange(
                                                            "approver1_id",
                                                        )}
                                                        error={
                                                            errors.approver1_id
                                                                ?.message
                                                        }
                                                    />
                                                    <Select
                                                        label="Approver 2 "
                                                        required
                                                        name="approver2_id"
                                                        options={
                                                            users?.users?.map(
                                                                (res) => ({
                                                                    ...res,
                                                                    label: res.name,
                                                                    value: res.id,
                                                                }),
                                                            ) || []
                                                        }
                                                        value={
                                                            watchedValues.approver2_id
                                                        }
                                                        onChange={handleApproverChange(
                                                            "approver2_id",
                                                        )}
                                                        error={
                                                            errors.approver2_id
                                                                ?.message
                                                        }
                                                    />
                                                    <Select
                                                        label="Approver 3 "
                                                        required
                                                        name="approver3_id"
                                                        options={
                                                            users?.users?.map(
                                                                (res) => ({
                                                                    ...res,
                                                                    label: res.name,
                                                                    value: res.id,
                                                                }),
                                                            ) || []
                                                        }
                                                        value={
                                                            watchedValues.approver3_id
                                                        }
                                                        onChange={handleApproverChange(
                                                            "approver3_id",
                                                        )}
                                                        error={
                                                            errors.approver3_id
                                                                ?.message
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="w-2/5">
                                        <div className="px-1 sm:px-3 space-y-4">
                                            <div>
                                                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                                                    <p className="text-sm text-amber-800">
                                                        <span className="font-semibold">
                                                            Note:
                                                        </span>{" "}
                                                        Please check the{" "}
                                                        <span className="font-medium">
                                                            Qualifications
                                                        </span>{" "}
                                                        and{" "}
                                                        <span className="font-medium">
                                                            Responsibilities
                                                        </span>{" "}
                                                        before submitting.
                                                    </p>
                                                </div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Qualifications *
                                                </label>
                                                <Controller
                                                    name="qualifications"
                                                    control={control}
                                                    rules={{
                                                        required:
                                                            "Qualifications is required",
                                                    }}
                                                    render={({ field }) => (
                                                        <Wysiwyg
                                                            value={field.value}
                                                            onChange={
                                                                field.onChange
                                                            }
                                                            error={
                                                                errors
                                                                    .qualifications
                                                                    ?.message
                                                            }
                                                        />
                                                    )}
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Responsibilities *
                                                </label>
                                                <Controller
                                                    name="responsibilities"
                                                    control={control}
                                                    rules={{
                                                        required:
                                                            "Responsibilities is required",
                                                    }}
                                                    render={({ field }) => (
                                                        <Wysiwyg
                                                            value={field.value}
                                                            onChange={
                                                                field.onChange
                                                            }
                                                            error={
                                                                errors
                                                                    .responsibilities
                                                                    ?.message
                                                            }
                                                        />
                                                    )}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 bg-white">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting
                                ? "Submitting..."
                                : "Create Requisition"}
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
