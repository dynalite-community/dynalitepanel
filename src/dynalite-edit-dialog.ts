import type { CSSResultGroup, TemplateResult } from "lit";
import { css, html, nothing } from "lit";
import { customElement, property, queryAll, state } from "lit/decorators";
import type { HomeAssistant, Route } from "@ha/types";
import { fireEvent } from "@ha/common/dom/fire_event";
import { haStyle } from "@ha/resources/styles";
import { CONF_DYNET_ID, EVENT_DIALOG_CLOSED } from "./const";
import type { DynaliteInput } from "./dynalite-input";
import type { DynaliteEditDialogParams, DynaliteRowData } from "./show-dialog-dynalite-edit";
import { DynaliteInputElement } from "./dynalite-input-element";
import "@ha/components/ha-button";
import "@ha/components/ha-dialog";
import "@ha/components/ha-dialog-footer";
import "./dynalite-action-button";

@customElement("dynalite-edit-dialog")
export class DynaliteEditDialog extends DynaliteInputElement<DynaliteRowData> {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public narrow = false;

  @state() private _params?: DynaliteEditDialogParams;

  protected result = {};

  protected settings = {};

  @state() private _isNew = false;

  @state() private _open = false;

  @queryAll("dynalite-input") _inputElements?: DynaliteInput[];

  public async showDialog(params: DynaliteEditDialogParams): Promise<void> {
    this.hass = params.hass;
    this._params = params;
    this.result = params.value;
    this.settings = params.inputs;
    this.excluded = { dynetId: params.excluded };
    this.disabled = (params.disabled as any) || [];
    this._isNew = !(CONF_DYNET_ID in this._params.value);
    this._open = true;
  }

  public closeDialog(): boolean {
    this._open = false;
    return true;
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this._params) return nothing;
    this._genHelpers();
    const canSave =
      this.hasElementChanged &&
      this._inputElements?.length &&
      Array.from(this._inputElements).every((elem) => elem.isValid());
    const title = this._isNew
      ? `New ${this._params.name}`
      : `Edit ${this._params.name} ${this._params.value.dynetId}`;
    return html`
      <ha-dialog .open=${this._open} header-title=${title} @closed=${this._dialogClosed}>
        ${
          this._params.onDelete
            ? html`<dynalite-action-button
                slot="headerActionItems"
                @dynalite-action-button=${this._onDelete}
                param=${this._params.value.dynetId || ""}
                label=${this._params.name}
              ></dynalite-action-button>`
            : nothing
        }
        <div class="content">
          ${Object.keys(this._params.inputs).map((field) => this.genInputElement(field as any))}
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button slot="secondaryAction" appearance="plain" @click=${this.closeDialog}>
            Cancel
          </ha-button>
          <ha-button slot="primaryAction" @click=${this._save} .disabled=${!canSave}>
            Update
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
  }

  private _onDelete(ev): void {
    const dynetId = ev.detail;
    this._params!.onDelete!(dynetId);
    this.closeDialog();
  }

  private _dialogClosed(): void {
    this._params = undefined;
    this.hasElementChanged = false;
    fireEvent(this, EVENT_DIALOG_CLOSED, { dialog: this.localName });
  }

  private _save(): void {
    this._params?.onSave(this._params);
    this.closeDialog();
  }

  private _genHelpers(): void {
    const res: Record<string, string> = {};
    if (this._params?.value.dynetId || (this.result as DynaliteRowData).dynetId) {
      Object.entries(this._params!.helpers!).forEach(([key, value]) => {
        res[key] = value.replace(CONF_DYNET_ID, (this.result as DynaliteRowData).dynetId!);
      });
    } else {
      Object.entries(this._params!.helpers!).forEach(([key, value]) => {
        if (!value.includes(CONF_DYNET_ID)) {
          res[key] = value;
        }
      });
    }
    this.helpers = res;
  }

  static get styles(): CSSResultGroup {
    return [
      haStyle,
      css`
        .content {
          display: block;
        }
      `,
    ];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-edit-dialog": DynaliteEditDialog;
  }
}
