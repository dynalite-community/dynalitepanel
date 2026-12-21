import { mdiDelete, mdiDotsVertical } from "@mdi/js";
import type { TemplateResult } from "lit";
import { html, LitElement } from "lit";
import { customElement, property } from "lit/decorators";
import type { HaDropdownSelectEvent } from "@ha/components/ha-dropdown";
import { showConfirmationDialog } from "@ha/dialogs/generic/show-dialog-box";
import "@ha/components/ha-dropdown";
import "@ha/components/ha-dropdown-item";
import "@ha/components/ha-icon-button";
import "@ha/components/ha-svg-icon";

@customElement("dynalite-action-button")
export class DynaliteActionButton extends LitElement {
  @property({ type: String }) public param!: string;

  @property({ type: String }) public label!: string;

  protected render(): TemplateResult {
    return html`
      <ha-dropdown @wa-select=${this._handleAction}>
        <ha-icon-button
          slot="trigger"
          label="Additional Actions"
          .path=${mdiDotsVertical}
        ></ha-icon-button>
        <ha-dropdown-item value="delete" variant="danger">
          <ha-svg-icon slot="icon" .path=${mdiDelete}></ha-svg-icon>
          Delete ${this.label}
        </ha-dropdown-item>
      </ha-dropdown>
    `;
  }

  private async _handleAction(ev: HaDropdownSelectEvent) {
    // Don't let the selection reach a dropdown this button sits in
    ev.stopPropagation();
    if (ev.detail.item.value !== "delete") return;
    if (
      !(await showConfirmationDialog(this, {
        title: `Delete ${this.label} ${this.param}`,
        text: `Are you sure you want to delete ${this.label.toLowerCase()} ${this.param}?`,
        confirmText: "Delete",
        destructive: true,
      }))
    ) {
      return;
    }
    this.dispatchEvent(new CustomEvent("dynalite-action-button", { detail: this.param }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-action-button": DynaliteActionButton;
  }
}
