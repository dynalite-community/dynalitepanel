import type { TemplateResult } from "lit";
import { html, LitElement } from "lit";
import { ifDefined } from "lit/directives/if-defined";
import type { DynaliteInputSettings } from "./dynalite-input-settings";
import "./dynalite-input";

export abstract class DynaliteInputElement<T> extends LitElement {
  protected abstract result: T;

  protected hasElementChanged = false;

  protected abstract settings: { [key in keyof T]: DynaliteInputSettings };

  protected helpers?: { [key in keyof T]?: string };

  protected placeholders?: { [key in keyof T]?: string };

  protected disabled?: (keyof T)[];

  protected excluded?: { [key in keyof T]?: string[] };

  protected genInputElement(param: keyof T): TemplateResult {
    if (this.settings[param].nameVal !== param) throw new Error("illegal param");
    return html`
      <dynalite-input
        .settings=${this.settings[param]}
        @dynalite-input=${this.handleDynaliteInputChange}
        @dynalite-validity=${this.handleDynaliteValidity}
        .value=${this.result[param]}
        helper=${ifDefined(this.helpers?.[param])}
        placeholder=${ifDefined(this.placeholders?.[param])}
        ?disabled=${this.disabled?.includes(param)}
        .excluded=${this.excluded?.[param]}
      ></dynalite-input>
    `;
  }

  protected handleDynaliteValidity() {
    this.requestUpdate();
  }

  protected handleDynaliteInputChange(ev) {
    const detail = ev.detail;
    const target = detail.target;
    const value = detail.value;
    this.result![target] = value;
    this.hasElementChanged = true;
    this.requestUpdate();
  }
}
