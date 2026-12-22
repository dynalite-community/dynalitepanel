import type { CSSResultGroup, PropertyValues, TemplateResult } from "lit";
import { css, html, nothing } from "lit";
import { customElement, property, queryAll, state } from "lit/decorators";
import type { HomeAssistant, Route } from "@ha/types";
import { haStyle } from "@ha/resources/styles";
import { fireEvent } from "@ha/common/dom/fire_event";
import { navigate } from "@ha/common/navigate";
import {
  CONF_BOX_NUMBER,
  CONF_NAME,
  EVENT_CONFIG_CHANGED,
  ROUTE_EDIT_PANEL,
  ROUTE_PANELS,
} from "./const";
import type { Dynalite, DynalitePanelData } from "./common";
import { dynaliteGetPanels, dynaliteRoute, dynaliteSaveTemperature, panelTabs } from "./common";
import type { DynaliteInput } from "./dynalite-input";
import { DynaliteIdInput, DynaliteTextInput } from "./dynalite-input-settings";
import { DynaliteInputElement } from "./dynalite-input-element";
import "@ha/components/ha-button";
import "@ha/layouts/hass-tabs-subpage";
import "@ha/components/ha-card";
import "./dynalite-action-button";

interface DynaliteEditPanelInputs {
  boxNumber: string;
  name: string;
}

// "07" and "7" are the same box - always key panels by the plain integer string
function canonicalBox(value: string): string {
  return /^\d+$/.test(value.trim()) ? String(parseInt(value, 10)) : value;
}

@customElement("dynalite-edit-panel")
export class DynaliteEditPanel extends DynaliteInputElement<DynaliteEditPanelInputs> {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public dynalite!: Dynalite;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public narrow = false;

  // box number of the panel being edited, null for a new panel
  @property({ attribute: false }) public boxNumber!: string | null;

  @state() private _hasInitialized = false;

  @state() private _isNew = false;

  @queryAll("dynalite-input") _inputElements?: DynaliteInput[];

  protected willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);
    if (!this.dynalite) return;
    // re-initialize when navigating to another panel (e.g. after saving a new one) or when the
    // configuration is replaced (a rejected save was undone)
    if (changedProperties.has("boxNumber") || changedProperties.has("dynalite")) {
      this._hasInitialized = false;
    }
    if (!this._hasInitialized) {
      const panels = dynaliteGetPanels(this.dynalite.config);
      this._isNew = !(this.boxNumber && this.boxNumber in panels);
      const panelData: DynalitePanelData = this._isNew ? {} : panels[this.boxNumber!];
      this.result = {
        boxNumber: this._isNew ? "" : this.boxNumber!,
        name: panelData.name || "",
      };
      this.hasElementChanged = false;
      this._hasInitialized = true;
    }
    // compare by integer value, so "012" shows "Already exists" when box 12 is taken
    const taken = Object.keys(dynaliteGetPanels(this.dynalite.config)).filter(
      (box) => this._isNew || box !== this.boxNumber,
    );
    const typed = this.result.boxNumber.trim();
    this.excluded = {
      boxNumber: typed && taken.includes(canonicalBox(typed)) ? [...taken, typed] : taken,
    };
    this.placeholders = {
      name: typed ? `Panel ${canonicalBox(typed)}` : "",
    };
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.hass || !this.dynalite) {
      return nothing;
    }
    const canSave =
      this.hasElementChanged &&
      this._inputElements?.length &&
      Array.from(this._inputElements).every((elem) => elem.isValid());

    return html`
      <hass-tabs-subpage .hass=${this.hass} .tabs=${panelTabs(this.dynalite)} .route=${this.route}
        >${
          this._isNew
            ? nothing
            : html` <span slot="toolbar-icon">
                <dynalite-action-button
                  @dynalite-action-button=${this._deletePanel}
                  param=${this.boxNumber!}
                  label="Panel"
                ></dynalite-action-button>
              </span>`
        }
        <div class="content">
          <ha-card outlined>
            <div class="card-content">
              <h1>${this._isNew ? html`New Panel` : html`Edit Panel ${this.boxNumber}`}</h1>
              <p>Each Antumbra panel provides a temperature sensor.</p>
              ${this.genInputElement(CONF_BOX_NUMBER)} ${this.genInputElement(CONF_NAME)}
            </div>
            <div class="card-actions">
              <ha-button @click=${this._save} .disabled=${!canSave}>Save</ha-button>
            </div>
          </ha-card>
        </div>
      </hass-tabs-subpage>
    `;
  }

  private _save() {
    const panels = dynaliteGetPanels(this.dynalite.config);
    const newBox = canonicalBox(this.result.boxNumber);
    // keep any other per-panel keys (device_code, state_type) when editing or moving
    const res: DynalitePanelData = this._isNew ? {} : { ...panels[this.boxNumber!] };
    if (!this._isNew) delete panels[this.boxNumber!];
    if (this.result.name) res.name = this.result.name;
    else delete res.name;
    panels[newBox] = res;
    dynaliteSaveTemperature(this.dynalite.config, panels);
    this.hasElementChanged = false;
    fireEvent(this, EVENT_CONFIG_CHANGED, { value: true });
    if (newBox !== this.boxNumber) {
      navigate(`${dynaliteRoute(ROUTE_EDIT_PANEL)}/${newBox}`, { replace: true });
    }
    this.requestUpdate();
  }

  private _deletePanel(ev: CustomEvent<string>) {
    const boxNumber = ev.detail;
    const panels = dynaliteGetPanels(this.dynalite.config);
    delete panels[boxNumber];
    dynaliteSaveTemperature(this.dynalite.config, panels);
    fireEvent(this, EVENT_CONFIG_CHANGED, { value: true });
    navigate(dynaliteRoute(ROUTE_PANELS));
  }

  protected result: DynaliteEditPanelInputs = {
    boxNumber: "",
    name: "",
  };

  protected settings = {
    boxNumber: DynaliteIdInput(CONF_BOX_NUMBER, "Box Number")
      .heading("Box Number")
      .desc("Dynalite box number of the panel (1-255)")
      .required(),
    name: DynaliteTextInput(CONF_NAME)
      .heading("Panel Name")
      .desc("Name of the panel's temperature sensor"),
  };

  static get styles(): CSSResultGroup {
    return [
      haStyle,
      css`
        p {
          margin-top: 0;
        }
        .content {
          padding: 28px 20px 0;
          display: block;
          max-width: 600px;
          margin: 0 auto;
        }
      `,
    ];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-edit-panel": DynaliteEditPanel;
  }
}
