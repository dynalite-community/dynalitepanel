import type { TemplateResult } from "lit";
import { html, LitElement } from "lit";
import { customElement, property, query, state } from "lit/decorators";
import { ifDefined } from "lit/directives/if-defined";
import type { HaInput, InputType } from "@ha/components/input/ha-input";
import type { HaSelectSelectEvent } from "@ha/components/ha-select";
import type { HaSwitch } from "@ha/components/ha-switch";
import { TYPE_BOOLEAN, TYPE_NUMBER, TYPE_SELECT } from "./const";
import type { DynaliteInputSettings } from "./dynalite-input-settings";
import "@ha/components/ha-settings-row";
import "@ha/components/input/ha-input";
import "@ha/components/ha-switch";
import "@ha/components/ha-select";

// ha-select shows no label for an empty value, so an option whose value is ""
// (such as the Manual area behavior) uses this in the select instead
const EMPTY_OPTION = "__empty__";

@customElement("dynalite-input")
export class DynaliteInput extends LitElement {
  @property({ attribute: false }) public settings!: DynaliteInputSettings;

  @property({ attribute: false }) public value?: string | boolean;

  @property({ type: Boolean }) public disabled = false;

  @property({ attribute: false }) public excluded?: string[];

  @property() public helper?: string;

  @property() public placeholder?: string;

  @query("ha-input") private _input?: HaInput;

  // Validation message for a value that isn't valid, or undefined
  @state() private _error?: string;

  // A field the user hasn't typed in yet doesn't show "Required"
  @state() private _touched = false;

  protected render(): TemplateResult {
    const value =
      this.settings.suffixVal !== "%" || !this.value
        ? this.value
        : Math.round(Number(this.value) * 100) + "";
    return html`
      <ha-settings-row>
        <span slot="heading" data-for=${this.settings.nameVal}> ${this.settings.headingVal} </span>
        <span slot="description" data-for=${this.settings.nameVal}> ${this.settings.descVal} </span>
        ${
          !this.settings.typeVal || this.settings.typeVal === TYPE_NUMBER
            ? html`
                <ha-input
                  name=${this.settings.nameVal}
                  .value=${(value as string | undefined) ?? ""}
                  type=${ifDefined(this.settings.typeVal as InputType | undefined)}
                  .required=${this.settings.requiredVal ?? false}
                  .disabled=${this.disabled}
                  .min=${this.settings.minVal}
                  .max=${this.settings.maxVal}
                  .step=${this.settings.stepVal}
                  .hint=${this.helper ?? ""}
                  .placeholder=${this.placeholder ?? ""}
                  .invalid=${this._showError()}
                  .validationMessage=${this._showError() ? this._error! : ""}
                  input-suffix=${ifDefined(this.settings.suffixVal)}
                  without-spin-buttons
                  @input=${this._handleTextChange}
                  @wheel=${this._onWheel}
                ></ha-input>
              `
            : this.settings.typeVal === TYPE_BOOLEAN
              ? html`
                  <ha-switch
                    .checked=${Boolean(value)}
                    .disabled=${this.disabled}
                    @change=${this._handleBoolChange}
                  ></ha-switch>
                `
              : this.settings.typeVal === TYPE_SELECT
                ? html`
                    <ha-select
                      .value=${(value as string) || EMPTY_OPTION}
                      .options=${(this.settings.selectionVal ?? []).map(([optValue, label]) => ({
                        value: optValue || EMPTY_OPTION,
                        label,
                      }))}
                      .disabled=${this.disabled}
                      @selected=${this._handleSelect}
                    ></ha-select>
                  `
                : html`Error - Unknown type`
        }
      </ha-settings-row>
    `;
  }

  private _showError(): boolean {
    return this._error !== undefined && (this._touched || this._error !== "Required");
  }

  protected willUpdate(changedProps: Map<string, unknown>): void {
    super.willUpdate(changedProps);
    if (changedProps.has("settings")) {
      this._touched = false;
    }
  }

  protected updated(changedProps: Map<string, unknown>): void {
    super.updated(changedProps);
    if (changedProps.has("value") || changedProps.has("excluded") || changedProps.has("settings")) {
      this._validate();
    }
  }

  public isValid(): boolean {
    if ([TYPE_BOOLEAN, TYPE_SELECT].includes(this.settings.typeVal || "")) return true;
    return this._error === undefined;
  }

  // Checks the text field's value, with the browser's own checks (range, step,
  // required) and against the values that already exist
  private async _validate(): Promise<void> {
    if ([TYPE_BOOLEAN, TYPE_SELECT].includes(this.settings.typeVal || "")) {
      this._error = undefined;
      return;
    }
    await this.updateComplete;
    const input = this._input;
    if (!input) return;
    await input.updateComplete;
    const text = String(input.value ?? "").trim();
    let error: string | undefined;
    if (text === "") {
      error = this.settings.requiredVal ? "Required" : undefined;
    } else if (!input.checkValidity()) {
      error = this.settings.validationMessageVal || "Invalid value";
    } else if (this.excluded?.includes(text)) {
      error = "Already exists";
    }
    if (error !== this._error) {
      this._error = error;
      // the page's Save button depends on every field being valid
      this.dispatchEvent(new CustomEvent("dynalite-validity"));
    }
  }

  private _updateParent(name: string, value: string | boolean) {
    this.dispatchEvent(new CustomEvent("dynalite-input", { detail: { target: name, value } }));
  }

  private _handleTextChange(ev: Event) {
    const target = ev.currentTarget as HaInput;
    this._touched = true;
    const text = String(target.value ?? "");
    const value = this.settings.suffixVal !== "%" || !text ? text : Number(text) / 100 + "";
    this._updateParent(this.settings.nameVal, value);
  }

  private _handleBoolChange(ev: Event) {
    const target = ev.currentTarget as HaSwitch;
    this._updateParent(this.settings.nameVal, target.checked);
  }

  private _handleSelect(ev: HaSelectSelectEvent) {
    const value = String(ev.detail.value ?? "");
    this._updateParent(this.settings.nameVal, value === EMPTY_OPTION ? "" : value);
  }

  private _onWheel() {
    this.blur();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-input": DynaliteInput;
  }
}
