import { mdiPlus } from "@mdi/js";
import type { CSSResultGroup, TemplateResult } from "lit";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import type {
  DataTableColumnContainer,
  DataTableRowData,
} from "@ha/components/data-table/ha-data-table";
import type { HomeAssistant, Route } from "@ha/types";
import { haStyle } from "@ha/resources/styles";
import { CONF_DYNET_ID } from "./const";
import type { DynaliteEditDialogParams, DynaliteRowData } from "./show-dialog-dynalite-edit";
import { showDynaliteEditDialog } from "./show-dialog-dynalite-edit";
import type { DynaliteInputSettings } from "./dynalite-input-settings";
import "@ha/components/data-table/ha-data-table";
import "@ha/components/ha-button";
import "@ha/components/ha-svg-icon";

export interface DynaliteTableSettings {
  name: string;
  inputs: Record<string, DynaliteInputSettings>;
}

@customElement("dynalite-table")
export class DynaliteTable extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public narrow = false;

  @property({ attribute: false }) public settings!: DynaliteTableSettings;

  @property({ attribute: false }) public data!: Record<string, DynaliteRowData>;

  @property({ attribute: false }) public helpers?: Record<string, string>;

  @state() private _processedData: DataTableRowData[] = [];

  @state() private _columns: DataTableColumnContainer = {};

  protected willUpdate(_changedProperties: Map<string | number | symbol, unknown>): void {
    this._processedData = Object.entries(this.data).map(([num, rowData]) => {
      const temp: DynaliteRowData = {};
      Object.entries(this.settings.inputs).forEach(([field, data]) => {
        const value =
          field === CONF_DYNET_ID
            ? num
            : field in rowData && data.suffixVal === "%"
              ? Math.round(Number(rowData[field]) * 100) + "%"
              : rowData[field];
        temp[field] = data.transformVal(value);
      });
      return temp;
    });
    // XXX move to memoizeOne
    this._columns = {};
    Object.entries(this.settings.inputs).forEach(([field, input]) => {
      // Columns share the width in proportion to their percentage widths
      const width = this.narrow ? input.narrowWidthVal : input.widthVal;
      this._columns[field] = {
        title: input.headingVal!,
        flex: width ? parseFloat(width) / 15 : 1,
        hidden: this.narrow && !input.narrowWidthVal,
        sortable: true,
        filterable: false,
      };
    });
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.hass) {
      return nothing;
    }
    return html`
      <div class="dynalite-table">
        <ha-data-table
          .narrow=${this.narrow}
          .columns=${this._columns}
          .data=${this._processedData}
          clickable
          id=${CONF_DYNET_ID}
          auto-height
          @row-click=${this._handleRowClicked}
        >
        </ha-data-table>
        <ha-button class="dynalite-fab" @click=${this._addRow}>
          <ha-svg-icon slot="start" .path=${mdiPlus}></ha-svg-icon>
          Add ${this.settings.name}
        </ha-button>
      </div>
    `;
  }

  private _handleRowClicked(ev) {
    const dynetId = ev.detail.id;
    // Edit a copy: the dialog changes the row as you type, and Cancel must
    // leave the stored row (which has no dynetId key) as it was.
    const value: DynaliteRowData = { ...this.data[dynetId], dynetId };
    showDynaliteEditDialog(this, {
      hass: this.hass,
      name: this.settings.name,
      value: value,
      inputs: this.settings.inputs,
      excluded: undefined,
      disabled: [CONF_DYNET_ID],
      helpers: this.helpers,
      onSave: this._saveRow.bind(this),
      onDelete: this._deleteRow.bind(this),
    });
  }

  private _saveRow(params: DynaliteEditDialogParams): void {
    const newRow: DynaliteRowData = JSON.parse(JSON.stringify(params.value));
    const dynetId = newRow.dynetId!;
    delete newRow.dynetId;
    this.data[dynetId] = newRow;
    this.dispatchEvent(new CustomEvent("dynalite-table"));
    this.requestUpdate();
  }

  private async _addRow(_ev) {
    showDynaliteEditDialog(this, {
      hass: this.hass,
      name: this.settings.name,
      value: {},
      inputs: this.settings.inputs,
      excluded: Object.keys(this.data),
      disabled: undefined,
      helpers: this.helpers,
      onSave: this._saveRow.bind(this),
    });
  }

  private _deleteRow(dynetId: string): void {
    delete this.data[dynetId];
    this.dispatchEvent(new CustomEvent("dynalite-table"));
    this.requestUpdate();
  }

  static get styles(): CSSResultGroup {
    return [
      haStyle,
      css`
        .dynalite-table {
          position: relative;
        }
        .dynalite-fab {
          display: inline-flex;
          position: absolute;
          bottom: -15px;
          right: 0;
        }
      `,
    ];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-table": DynaliteTable;
  }
}
