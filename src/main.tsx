import { connect } from "datocms-plugin-sdk";
import "datocms-react-ui/styles.css";
import "./frame.css";
import { PICKER_MODAL_ID } from "./types";
import { renderLazy } from "./utils/render";

const FIELD_EXTENSION_ID = "bunnyNetPicker";
const MULTIPLE_FIELD_EXTENSION_ID = "bunnyNetMultiPicker";

connect({
	renderConfigScreen(ctx) {
		renderLazy(import("./entrypoints/ConfigScreen"), ({ default: ConfigScreen }) => (
			<ConfigScreen ctx={ctx} />
		));
	},
	manualFieldExtensions() {
		return [
			{
				id: FIELD_EXTENSION_ID,
				name: "bunny.net Asset",
				type: "editor",
				fieldTypes: ["json"],
			},
			{
				id: MULTIPLE_FIELD_EXTENSION_ID,
				name: "bunny.net Assets",
				type: "editor",
				fieldTypes: ["json"],
			},
		];
	},
	overrideFieldExtensions(field) {
		const fieldExtension = field.attributes.appearance.field_extension;

		if (
			field.attributes.field_type !== "json" ||
			(fieldExtension !== FIELD_EXTENSION_ID && fieldExtension !== MULTIPLE_FIELD_EXTENSION_ID)
		) {
			return;
		}

		return {
			editor: {
				id: fieldExtension,
			},
		};
	},
	renderFieldExtension(fieldExtensionId, ctx) {
		if (
			fieldExtensionId !== FIELD_EXTENSION_ID &&
			fieldExtensionId !== MULTIPLE_FIELD_EXTENSION_ID
		) {
			return;
		}

		const selectionMode = fieldExtensionId === FIELD_EXTENSION_ID ? "single" : "multiple";
		renderLazy(import("./entrypoints/BunnyFieldExtension"), ({ default: BunnyFieldExtension }) => (
			<BunnyFieldExtension ctx={ctx} selectionMode={selectionMode} />
		));
	},
	renderModal(modalId, ctx) {
		if (modalId === PICKER_MODAL_ID) {
			renderLazy(import("./entrypoints/BunnyPickerModal"), ({ default: BunnyPickerModal }) => (
				<BunnyPickerModal ctx={ctx} />
			));
		}
	},
});
