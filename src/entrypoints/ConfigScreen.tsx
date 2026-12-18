import type { RenderConfigScreenCtx } from "datocms-plugin-sdk";
import Button from "datocms-react-ui/Button";
import Canvas from "datocms-react-ui/Canvas";
import FieldWrapper from "datocms-react-ui/FieldWrapper";
import { Page } from "datocms-react-ui/Page";
import PasswordInput from "datocms-react-ui/PasswordInput";
import SelectInput from "datocms-react-ui/SelectInput";
import StringInput from "datocms-react-ui/StringInput";
import SwitchInput from "datocms-react-ui/SwitchInput";
import { type FormEvent, useState } from "react";
import type { PluginParams } from "../types";
import {
	DEFAULT_S3_REGION,
	DEFAULT_STORAGE_HOST_SUFFIX,
	getStorageBaseUrl,
	getStorageRegionOption,
	S3_STORAGE_REGION_OPTIONS,
	STORAGE_REGION_OPTIONS,
} from "../types";
import s from "./ConfigScreen.module.css";

type Props = {
	ctx: RenderConfigScreenCtx;
};

type Values = Required<PluginParams>;

type Errors = Partial<Record<"storageZoneName" | "storageApiKey" | "cdnHostname", string>>;

const S3_REGION_NAMES = S3_STORAGE_REGION_OPTIONS.map((option) => option.label.split(",")[0]).join(
	", ",
);

function savedValues(ctx: RenderConfigScreenCtx): Values {
	const params = ctx.plugin.attributes.parameters as Partial<PluginParams>;
	return {
		storageZoneName: params.storageZoneName || "",
		storageApiKey: params.storageApiKey || "",
		cdnHostname: params.cdnHostname || "",
		storageRegion: getStorageRegionOption(params.storageRegion || "de").value,
		useCustomHostSuffix: params.useCustomHostSuffix ?? Boolean(params.storageHostSuffix?.trim()),
		storageHostSuffix: params.storageHostSuffix || "",
		s3Enabled: params.s3Enabled ?? false,
	};
}

function validate(values: Values): Errors {
	const errors: Errors = {};
	if (!values.storageZoneName.trim()) errors.storageZoneName = "Enter the storage zone name.";
	if (!values.storageApiKey.trim()) errors.storageApiKey = "Enter the storage API key.";
	if (!values.cdnHostname.trim()) errors.cdnHostname = "Enter the CDN hostname.";
	return errors;
}

function isSame(a: Values, b: Values): boolean {
	return (Object.keys(a) as (keyof Values)[]).every((key) => a[key] === b[key]);
}

export default function ConfigScreen({ ctx }: Props) {
	const [saved, setSaved] = useState(() => savedValues(ctx));
	const [values, setValues] = useState(saved);
	const [submitted, setSubmitted] = useState(false);
	const [saving, setSaving] = useState(false);

	const errors = submitted ? validate(values) : {};
	const dirty = !isSame(values, saved);

	const update = <K extends keyof Values>(key: K, value: Values[K]) =>
		setValues((current) => ({ ...current, [key]: value }));

	const handleSubmit = async (event: FormEvent) => {
		event.preventDefault();
		setSubmitted(true);
		if (Object.keys(validate(values)).length > 0) return;
		const next: Values = {
			...values,
			storageZoneName: values.storageZoneName.trim(),
			storageApiKey: values.storageApiKey.trim(),
			cdnHostname: values.cdnHostname.trim(),
			storageHostSuffix: values.storageHostSuffix.trim(),
		};
		setSaving(true);
		try {
			await ctx.updatePluginParameters(next);
			setSaved(next);
			setValues(next);
			setSubmitted(false);
			ctx.notice("Settings saved.");
		} catch {
			ctx.alert("Couldn't save the settings. Try again.");
		} finally {
			setSaving(false);
		}
	};

	const regionOptions = values.s3Enabled ? S3_STORAGE_REGION_OPTIONS : STORAGE_REGION_OPTIONS;
	const baseUrl = getStorageBaseUrl(
		values.storageRegion,
		values.useCustomHostSuffix ? values.storageHostSuffix : undefined,
		values.s3Enabled,
	);

	return (
		<Canvas ctx={ctx}>
			<form onSubmit={handleSubmit} noValidate>
				<FieldWrapper
					label="Storage zone name"
					required
					hint="The name of your bunny.net storage zone."
					error={errors.storageZoneName}
				>
					<StringInput
						value={values.storageZoneName}
						onChange={(value) => update("storageZoneName", value ?? "")}
					/>
				</FieldWrapper>
				<FieldWrapper
					label="Storage API key"
					required
					hint="A password from the zone's FTP & API Access settings. Use a zone just for this plugin, and the read-only password if editors don't need to upload."
					error={errors.storageApiKey}
				>
					<PasswordInput
						value={values.storageApiKey}
						autoComplete="off"
						onChange={(value) => update("storageApiKey", value ?? "")}
					/>
				</FieldWrapper>
				<FieldWrapper
					label="CDN hostname"
					required
					hint={`The hostname of your Pull Zone. Files are served from https://${
						values.cdnHostname.trim() || "myzone.b-cdn.net"
					}/.`}
					error={errors.cdnHostname}
				>
					<StringInput
						value={values.cdnHostname}
						placeholder="myzone.b-cdn.net"
						onChange={(value) => update("cdnHostname", value ?? "")}
					/>
				</FieldWrapper>
				<FieldWrapper label="Storage region" hint={`The Storage API is at ${baseUrl}.`}>
					<SelectInput
						options={regionOptions}
						value={values.storageRegion}
						onChange={(value) => {
							if (value) update("storageRegion", value);
						}}
					/>
				</FieldWrapper>
				<FieldWrapper
					hint={`Turn this on if S3-compatible access is enabled for the zone in the bunny.net dashboard. S3 zones are available in ${S3_REGION_NAMES}.`}
				>
					<SwitchInput
						label="S3 storage zone"
						value={values.s3Enabled}
						onChange={(value) => {
							update("s3Enabled", Boolean(value));
							if (value && !getStorageRegionOption(values.storageRegion).s3Available) {
								update("storageRegion", DEFAULT_S3_REGION);
							}
						}}
					/>
				</FieldWrapper>
				<Page.Section className={s.lastSection}>
					<Page.SectionTitle>Advanced</Page.SectionTitle>
					<FieldWrapper
						hint={`Points the plugin at a non-production deployment of bunny.net instead of ${DEFAULT_STORAGE_HOST_SUFFIX}. Leave it off unless bunny.net support asks you to change it: the storage API key is sent to this host.`}
					>
						<SwitchInput
							label="Use a custom storage host suffix"
							value={values.useCustomHostSuffix}
							onChange={(value) => update("useCustomHostSuffix", Boolean(value))}
						/>
					</FieldWrapper>
					{values.useCustomHostSuffix && (
						<Page.Group title="Custom storage host">
							<FieldWrapper
								label="Storage host suffix"
								hint="Combined with the region's prefix to make the Storage API address shown under Storage region."
							>
								<StringInput
									value={values.storageHostSuffix}
									placeholder={DEFAULT_STORAGE_HOST_SUFFIX}
									code
									onChange={(value) => update("storageHostSuffix", value ?? "")}
								/>
							</FieldWrapper>
						</Page.Group>
					)}
				</Page.Section>
				<Button
					submit
					tone="primary"
					label="Save settings"
					busy={saving}
					disabled={dirty || saving ? undefined : { reason: "There are no changes to save." }}
				/>
			</form>
		</Canvas>
	);
}
