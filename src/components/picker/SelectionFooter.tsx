import Button from "datocms-react-ui/Button";
import EntityRow from "datocms-react-ui/EntityRow";
import Toolbar from "datocms-react-ui/Toolbar";
import { XIcon } from "../../icons";
import type { BunnyAsset } from "../../types";
import AssetPreview from "../AssetPreview";
import styles from "./SelectionFooter.module.css";
import type { Selection } from "./useSelection";

type Props = {
	selection: Selection;
	cdnHostname: string;
	onApply: () => void;
};

function countLabel(count: number): string {
	return count === 1 ? "1 asset selected" : `${count} assets selected`;
}

/** One selected asset: its preview, its name and the cross that takes it out. */
function TrayChip({
	asset,
	cdnHostname,
	onRemove,
}: {
	asset: BunnyAsset;
	cdnHostname: string;
	onRemove: () => void;
}) {
	return (
		<li className={styles.chip}>
			<EntityRow
				layout="inline"
				image={
					<AssetPreview
						cdnHostname={cdnHostname}
						path={asset.path}
						filename={asset.filename}
						width={48}
					/>
				}
				title={asset.filename}
			/>
			<Button
				tone="ghost"
				size="micro"
				iconOnly
				icon={XIcon}
				label={`Remove ${asset.filename}`}
				onClick={onRemove}
			/>
		</li>
	);
}

/**
 * The bottom of a multiple picker: the count, the staged selection in the
 * free width (its chips wrap, from any folder), then Clear and the one primary
 * action, which waits for a change to the field's selection.
 */
export default function SelectionFooter({ selection, cdnHostname, onApply }: Props) {
	const count = selection.assets.length;
	return (
		<Toolbar>
			<Toolbar.Subtitle>
				<span role="status" aria-live="polite">
					{countLabel(count)}
				</span>
			</Toolbar.Subtitle>
			{count > 0 ? (
				<Toolbar.Fill className={styles.trayPart}>
					<ul className={styles.tray} aria-label="Selected assets">
						{selection.assets.map((asset) => (
							<TrayChip
								key={asset.path}
								asset={asset}
								cdnHostname={cdnHostname}
								onRemove={() => selection.remove(asset.path)}
							/>
						))}
					</ul>
				</Toolbar.Fill>
			) : (
				<Toolbar.Space />
			)}
			<Toolbar.Button
				label="Clear"
				disabled={count === 0 ? { reason: "Nothing is selected." } : undefined}
				onClick={selection.clear}
			/>
			<Toolbar.Button
				tone="primary"
				label="Apply selection"
				disabled={selection.changed ? undefined : { reason: "Nothing has changed yet." }}
				onClick={onApply}
			/>
		</Toolbar>
	);
}
