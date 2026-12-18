import type { RenderFieldExtensionCtx } from "datocms-plugin-sdk";
import Callout from "datocms-react-ui/Callout";
import Canvas from "datocms-react-ui/Canvas";
import CardList from "datocms-react-ui/CardList";
import {
	DragHandle,
	reorder,
	type SortableDropResult,
	SortableItem,
	SortableList,
} from "datocms-react-ui/dnd";
import EmptySlot from "datocms-react-ui/EmptySlot";
import EntityRow from "datocms-react-ui/EntityRow";
import Link from "datocms-react-ui/Link";
import get from "lodash-es/get";
import AssetMenu from "../components/AssetMenu";
import AssetPreview from "../components/AssetPreview";
import { assetDetails, pluginSettingsPath } from "../lib/fieldValue";
import type { BunnyAsset, BunnyPickerResult, PluginParams, SelectionMode } from "../types";
import {
	buildCdnUrl,
	hasRequiredPluginParams,
	PICKER_MODAL_ID,
	parseStoredMultipleAssets,
	parseStoredSingleAsset,
} from "../types";
import s from "./BunnyFieldExtension.module.css";

type Props = {
	ctx: RenderFieldExtensionCtx;
	selectionMode: SelectionMode;
};

/** The assets in the field, as a list for both editors. */
function assetsOf(ctx: RenderFieldExtensionCtx, selectionMode: SelectionMode): BunnyAsset[] {
	const rawValue = get(ctx.formValues, ctx.fieldPath);
	if (selectionMode === "multiple") return parseStoredMultipleAssets(rawValue);
	const asset = parseStoredSingleAsset(rawValue);
	return asset ? [asset] : [];
}

/**
 * The bunny.net Asset and bunny.net Assets editors: the chosen files in one
 * card, each with its preview, its name (a link to the file) and its size, and
 * a ⋮ with the changes. A multiple field adds files from the card's footer and
 * reorders them by drag and drop, or with Move up and Move down. While the
 * field is empty, an empty slot opens the picker.
 */
export default function BunnyFieldExtension({ ctx, selectionMode }: Props) {
	const params = ctx.plugin.attributes.parameters as Partial<PluginParams>;
	const multiple = selectionMode === "multiple";
	const readOnly = ctx.disabled;

	if (!hasRequiredPluginParams(params)) {
		return (
			<Canvas ctx={ctx}>
				<NotConfigured ctx={ctx} />
			</Canvas>
		);
	}

	const { cdnHostname } = params;
	const assets = assetsOf(ctx, selectionMode);

	const save = async (next: BunnyAsset[]) => {
		const value = multiple ? next : next[0];
		await ctx.setFieldValue(ctx.fieldPath, next.length > 0 ? JSON.stringify(value) : null);
	};

	const openPicker = async () => {
		const result = (await ctx.openModal({
			id: PICKER_MODAL_ID,
			title: multiple ? "Choose bunny.net assets" : "Choose a bunny.net asset",
			width: "xl",
			parameters: { selectionMode, selectedAssets: assets },
		})) as BunnyPickerResult;
		if (!result) return;
		await save(Array.isArray(result) ? result : [result]);
	};

	const remove = (index: number) => save(assets.filter((_, position) => position !== index));
	const move = (from: number, to: number) => {
		const next = [...assets];
		const [asset] = next.splice(from, 1);
		next.splice(to, 0, asset);
		return save(next);
	};

	const reorderable = multiple && !readOnly && assets.length > 1;
	const browse = {
		label: multiple ? "Add assets" : "Choose asset",
		onClick: openPicker,
	};

	return (
		<Canvas ctx={ctx}>
			{/* An editable multiple field keeps the gutter of the drag handles. */}
			<div className={multiple && !readOnly ? s.gutter : undefined}>
				{/* Always the same tree, so rows don't remount when reordering
				    becomes available: the list is only disabled. */}
				<SortableList
					disabled={!reorderable}
					onDrop={(result: SortableDropResult) => save(reorder(assets, result))}
				>
					<CardList
						actionsVisibility={readOnly ? "always" : undefined}
						add={multiple && !readOnly ? browse : undefined}
						empty={
							<EmptySlot
								message={multiple ? "No assets selected" : "No asset selected"}
								action={readOnly ? undefined : browse}
							/>
						}
					>
						{assets.map((asset, index) => (
							<SortableItem
								key={asset.path}
								id={asset.path}
								index={index}
								disabled={!reorderable}
								handle
							>
								{(sortable) => (
									<CardList.Item
										ref={sortable.ref}
										className={s.item}
										row={{
											summary: (
												<>
													{reorderable && <DragHandle ref={sortable.handleRef} gutter="normal" />}
													<AssetRow asset={asset} cdnHostname={cdnHostname} />
													{sortable.dropIndicator}
												</>
											),
											actions: (
												<AssetMenu
													filename={asset.filename}
													url={buildCdnUrl(cdnHostname, asset.path)}
													readOnly={readOnly}
													onReplace={multiple ? undefined : openPicker}
													onMoveUp={
														reorderable && index > 0 ? () => move(index, index - 1) : undefined
													}
													onMoveDown={
														reorderable && index < assets.length - 1
															? () => move(index, index + 1)
															: undefined
													}
													onRemove={() => remove(index)}
												/>
											),
										}}
									/>
								)}
							</SortableItem>
						))}
					</CardList>
				</SortableList>
			</div>
		</Canvas>
	);
}

/** One file: its preview, its name (a link to the file, in a new tab) and its size. */
function AssetRow({ asset, cdnHostname }: { asset: BunnyAsset; cdnHostname: string }) {
	return (
		<EntityRow
			layout="row"
			image={
				<AssetPreview
					cdnHostname={cdnHostname}
					path={asset.path}
					filename={asset.filename}
					width={96}
				/>
			}
			title={
				<a
					href={buildCdnUrl(cdnHostname, asset.path)}
					target="_blank"
					rel="noopener noreferrer"
					draggable={false}
				>
					{asset.filename}
				</a>
			}
		>
			{assetDetails(asset)}
		</EntityRow>
	);
}

/** The plugin settings miss the storage zone: the way to them, or to an administrator. */
function NotConfigured({ ctx }: { ctx: RenderFieldExtensionCtx }) {
	if (ctx.currentRole.meta.final_permissions.can_edit_schema !== true) {
		return (
			<Callout tone="warning">
				bunny.net isn't connected yet. Ask an administrator to set it up in the plugin settings.
			</Callout>
		);
	}
	return (
		<Callout tone="warning">
			bunny.net isn't connected yet.{" "}
			<Link to={pluginSettingsPath(ctx)}>Open the plugin settings</Link> to add your storage zone.
		</Callout>
	);
}
