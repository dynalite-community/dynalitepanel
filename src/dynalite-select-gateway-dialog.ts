import type { CSSResultGroup, TemplateResult } from "lit";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import type { HomeAssistant, Route } from "@ha/types";
import { fireEvent } from "@ha/common/dom/fire_event";
import { haStyle } from "@ha/resources/styles";
import { CONF_HOST, CONF_PORT, CONF_NAME, EVENT_DIALOG_CLOSED } from "./const";
import type { DynaliteSelectGatewayDialogParams } from "./show-dialog-select-gateway";
import "@ha/components/ha-button";
import "@ha/components/ha-dialog";
import "@ha/components/ha-dialog-footer";
import "@ha/components/radio/ha-radio-group";
import "@ha/components/radio/ha-radio-option";

@customElement("dynalite-select-gateway-dialog")
export class DynaliteSelectGatewayDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public narrow = false;

  @state() private _params?: DynaliteSelectGatewayDialogParams;

  private _result = "";

  private _hasSelectionChanged = false;

  @state() private _open = false;

  public async showDialog(params: DynaliteSelectGatewayDialogParams): Promise<void> {
    this.hass = params.hass;
    this._params = params;
    this._result = params.dynalite.entry_id;
    this._hasSelectionChanged = false;
    this._open = true;
  }

  public closeDialog(): boolean {
    this._open = false;
    return true;
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this._params) return nothing;
    const dynalite = this._params.dynalite;
    return html`
      <ha-dialog
        .open=${this._open}
        header-title="Select Dynalite Gateway"
        @closed=${this._dialogClosed}
      >
        <ha-radio-group label="Gateway" .value=${this._result} @change=${this._handleChange}>
          ${Object.entries(dynalite.completeConfig).map(
            ([entry_id, data]) => html`
              <ha-radio-option .value=${entry_id}>
                ${data[CONF_NAME] || dynalite.default.DEFAULT_NAME} - Host ${data[CONF_HOST]} Port
                ${data[CONF_PORT] || dynalite.default.DEFAULT_PORT}
              </ha-radio-option>
            `,
          )}
        </ha-radio-group>
        <ha-dialog-footer slot="footer">
          <ha-button slot="secondaryAction" appearance="plain" @click=${this.closeDialog}>
            Cancel
          </ha-button>
          <ha-button
            slot="primaryAction"
            @click=${this._save}
            .disabled=${!this._hasSelectionChanged}
          >
            Select
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
  }

  private _handleChange(ev) {
    this._result = ev.currentTarget.value;
    this._hasSelectionChanged = true;
    this.requestUpdate();
  }

  private _dialogClosed(): void {
    this._params = undefined;
    fireEvent(this, EVENT_DIALOG_CLOSED, { dialog: this.localName });
  }

  private _save(): void {
    this._params?.onSave(this._result);
    this.closeDialog();
  }

  static get styles(): CSSResultGroup {
    return [
      haStyle,
      css`
        ha-radio-group {
          display: block;
        }
      `,
    ];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-select-gateway-dialog": DynaliteSelectGatewayDialog;
  }
}
