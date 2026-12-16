import React from "react";
import { Controller } from "react-hook-form";
import Input from "@/app/_components/input";
import Select from "@/app/_components/select";
import TextArea from "@/app/_components/textarea";
import {
    ASSET_CONDITIONS,
    ASSET_NATURES,
    optionsWith,
} from "../_lib/asset-helpers";

export function AssetFormSection({ title, children }) {
    return (
        <section className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
            {children}
        </section>
    );
}

export function AssetSelectField({
    control,
    currentValue,
    errors,
    label,
    name,
    options,
    rules,
}) {
    return (
        <Controller
            name={name}
            control={control}
            rules={rules}
            render={({ field }) => (
                <Select
                    keyboardNavigation
                    label={label}
                    name={name}
                    options={optionsWith(options, currentValue)}
                    value={field.value}
                    onChange={field.onChange}
                    error={errors[name]}
                />
            )}
        />
    );
}

export function AssetConditionFields({ control, errors, record, includeNature = true }) {
    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AssetSelectField
                control={control}
                errors={errors}
                name="condition"
                label="Condition"
                options={ASSET_CONDITIONS}
                currentValue={record?.condition}
            />
            {includeNature && (
                <AssetSelectField
                    control={control}
                    errors={errors}
                    name="nature"
                    label="Nature"
                    options={ASSET_NATURES}
                    currentValue={record?.nature}
                />
            )}
        </div>
    );
}

export function AssetPurchaseFields({
    errors,
    includePrice = true,
    priceName = "price",
    pricePlaceholder = "e.g. ₱2,250",
    register,
}) {
    return (
        <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {includePrice && (
                    <Input
                        label="Price"
                        name={priceName}
                        type="number"
                        min="0"
                        placeholder={pricePlaceholder}
                        error={errors[priceName]}
                        {...register(priceName, {
                            min: { value: 0, message: "Price cannot be negative." },
                        })}
                    />
                )}
                <Input
                    label="Purchase date"
                    name="purchaseDate"
                    type="date"
                    error={errors.purchaseDate}
                    {...register("purchaseDate")}
                />
            </div>
            <Input
                label="Account"
                name="account"
                error={errors.account}
                {...register("account")}
            />
        </>
    );
}

export function AssetNotesField({ errors, name = "notes", register, rows = 3 }) {
    return (
        <TextArea
            label="Notes"
            name={name}
            rows={rows}
            error={errors[name]?.message}
            {...register(name)}
        />
    );
}
