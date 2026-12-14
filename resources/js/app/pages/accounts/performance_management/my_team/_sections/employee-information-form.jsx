import React, { useEffect, useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import moment from "moment";
import {
    FiBriefcase as Briefcase,
    FiHome as Building2,
    FiMail as Mail,
    FiMapPin as MapPin,
} from "react-icons/fi";

import Button from "@/app/_components/button";
import Input from "@/app/_components/input";
import Select from "@/app/_components/select";

import { setAlert } from "@/app/redux/app-slice";
import { update_employee_information_service } from "@/app/services/account-service";
import store from "@/app/store/store";
import { get_my_team_thunk } from "@/app/redux/department-thunk";

export default function EmployeeInformationForm({ props_data, open, setOpen }) {
    const dispatch = useDispatch();
    const { data } = useSelector((state) => state.app);

    const EMPLOYMENT_STATUS_OPTIONS = [
        { label: "Probationary", value: "Probationary" },
        { label: "Regular", value: "Regular" },
    ];

    const {
        register,
        handleSubmit,
        reset,
        control,
        watch,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm({ defaultValues: {} });

    const selectedLocationId = watch("location_id");

    const leaderOptions = useMemo(
        () =>
            data?.leaders?.map((item) => ({
                label: item?.user?.name || "",
                value: item.id,
            })) || [],
        [data?.leaders],
    );

    const accountOptions = useMemo(() => {
        const list = Array.isArray(data?.accounts) ? [...data.accounts] : [];
        const currentAccount =
            props_data?.account ||
            props_data?.account_employee?.account ||
            data?.user?.account_employee?.account;

        if (
            currentAccount?.id &&
            !list.some((acc) => String(acc.id) === String(currentAccount.id))
        ) {
            list.push(currentAccount);
        }

        return list.map((item) => ({
            label: item.name,
            value: item.id,
        }));
    }, [data?.accounts, props_data, data?.user]);

    const departmentOptions = useMemo(
        () =>
            data?.departments?.map((item) => ({
                label: item.name,
                value: item.id,
            })) || [],
        [data?.departments],
    );

    const locationOptions = useMemo(
        () =>
            data?.locations?.map((item) => ({
                label: item.name,
                value: item.id,
            })) || [],
        [data?.locations],
    );

    const siteOptions = useMemo(() => {
        const sites = Array.isArray(data?.sites) ? data.sites : [];
        const filtered = selectedLocationId
            ? sites.filter(
                  (site) =>
                      String(site.location_id) === String(selectedLocationId),
              )
            : sites;

        return filtered.map((item) => ({
            label: item.address ? `${item.name} - ${item.address}` : item.name,
            value: item.id,
        }));
    }, [data?.sites, selectedLocationId]);

    useEffect(() => {
        if ((open ?? true) && props_data) {
            const employeeData = props_data?.account_employee || props_data;

            reset({
                ...employeeData,
                ...props_data,
                email: props_data?.user?.email,
                account_id:
                    props_data?.account_id ??
                    props_data?.account?.id ??
                    props_data?.account_employee?.account_id ??
                    "",
                location_id:
                    props_data?.location_id ??
                    props_data?.account_employee?.location_id ??
                    "",
                site_id:
                    props_data?.site_id ??
                    props_data?.account_employee?.site_id ??
                    "",
                started_at: employeeData?.started_at
                    ? moment(employeeData.started_at).format("YYYY-MM-DD")
                    : "",
                skills: data?.user?.skills,
                experiences: data?.user?.working_experience,
            });
        }
    }, [open, props_data, data?.user, reset]);

    const onSubmit = async (formData) => {
        try {
            await update_employee_information_service({
                ...formData,
                account_id: formData.account_id || null,
                location_id: formData.location_id || null,
                site_id: formData.site_id || null,
            });
            await store.dispatch(get_my_team_thunk());

            dispatch(
                setAlert({
                    type: "success",
                    title: "Information saved successfully!",
                    message: "Your profile has been updated.",
                    open: true,
                }),
            );
            setOpen?.(false);
        } catch (error) {
            console.error("Failed to update employee:", error);
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="mt-3 w-full px-3">
            <div className="grid grid-cols-1 gap-x-6 gap-y-4">
                <Controller
                    name="status"
                    control={control}
                    rules={{ required: true }}
                    render={({ field }) => (
                        <Select
                            label="Employment Status"
                            options={EMPLOYMENT_STATUS_OPTIONS}
                            value={field.value}
                            onChange={field.onChange}
                        />
                    )}
                />

                <Controller
                    name="e_r_leader_id"
                    control={control}
                    render={({ field }) => (
                        <Select
                            label="Immediate Supervisor"
                            options={leaderOptions}
                            value={field.value}
                            onChange={field.onChange}
                            error={errors.e_r_leader_id}
                        />
                    )}
                />

                <Controller
                    name="department_manager_id"
                    control={control}
                    rules={{ required: "Department Manager is required" }}
                    render={({ field }) => (
                        <Select
                            label="Next Level Manager"
                            required
                            options={leaderOptions}
                            value={field.value}
                            onChange={(val) => field.onChange(val)}
                            error={errors.department_manager_id?.message}
                            className="w-full"
                        />
                    )}
                />

                <Controller
                    name="account_id"
                    control={control}
                    rules={{ required: "Account is required" }}
                    render={({ field }) => (
                        <Select
                            label="Account"
                            required
                            options={accountOptions}
                            value={field.value}
                            onChange={(val) => field.onChange(val)}
                            error={errors.account_id?.message}
                            iconLeft={<Briefcase size={14} />}
                            className="w-full"
                        />
                    )}
                />

                <Controller
                    name="department_id"
                    control={control}
                    render={({ field }) => (
                        <Select
                            label="Department"
                            options={departmentOptions}
                            value={field.value}
                            onChange={field.onChange}
                            iconLeft={<Building2 size={14} />}
                        />
                    )}
                />

                <Controller
                    name="location_id"
                    control={control}
                    rules={{ required: "Location is required" }}
                    render={({ field }) => (
                        <Select
                            label="Location"
                            required
                            options={locationOptions}
                            value={field.value}
                            onChange={(val) => {
                                field.onChange(val);
                                setValue("site_id", "");
                            }}
                            error={errors.location_id?.message}
                            iconLeft={<MapPin size={14} />}
                            className="w-full"
                        />
                    )}
                />

                <Controller
                    name="site_id"
                    control={control}
                    rules={{ required: "Site is required" }}
                    render={({ field }) => (
                        <Select
                            label="Site"
                            required
                            options={siteOptions}
                            value={field.value}
                            onChange={(val) => field.onChange(val)}
                            error={errors.site_id?.message}
                            iconLeft={<MapPin size={14} />}
                            className="w-full"
                        />
                    )}
                />

                <Input
                    label="Personal Email"
                    disabled
                    name="email"
                    placeholder="yourname@gmail.com"
                    type="email"
                    {...register("email", {
                        required: "Email is required",
                        pattern: {
                            value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                            message: "Invalid email address",
                        },
                    })}
                    iconLeft={<Mail size={14} />}
                    error={errors.email}
                />

                <Input
                    label="EOGS Email"
                    name="eogs_email"
                    placeholder="eogs.yourname@gmail.com"
                    type="email"
                    {...register("eogs_email", {
                        required: "Email is required",
                        pattern: {
                            value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                            message: "Invalid email address",
                        },
                    })}
                    iconLeft={<Mail size={14} />}
                    error={errors.eogs_email}
                />

                <Button
                    type="submit"
                    variant="secondary"
                    loading={isSubmitting}
                >
                    SAVE CHANGES
                </Button>
            </div>
        </form>
    );
}