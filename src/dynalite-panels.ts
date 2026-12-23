import memoizeOne from "memoize-one";
import { mdiPlus } from "@mdi/js";
import type { TemplateResult } from "lit";
import { html, LitElement, nothing } from "lit";
import { customElement, property } from "lit/decorators";
import type { HomeAssistant, Route } from "@ha/types";
import type {
  DataTableColumnContainer,
  DataTableRowData,
} from "@ha/components/data-table/ha-data-table";
import { navigate } from "@ha/common/navigate";
import { CONF_BOX_NUMBER, ROUTE_EDIT_PANEL } from "./const";
import type { Dynalite, DynalitePanelRowInfo } from "./common";
import { dynaliteGetPanels, dynaliteRoute, panelTabs } from "./common";
import "@ha/layouts/hass-tabs-subpage";
import "@ha/components/data-table/ha-data-table";
import "@ha/components/ha-button";
import "@ha/components/ha-svg-icon";

@customElement("dynalite-panels")
export class DynalitePanels extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public dynalite!: Dynalite;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public narrow = false;

  protected render(): TemplateResult | typeof nothing {
    if (!this.hass || !this.dynalite) {
      return nothing;
    }
    const data = this._calculateData();
    return html`
      <hass-tabs-subpage
        .hass=${this.hass}
        .tabs=${panelTabs(this.dynalite)}
        .route=${this.route}
        has-fab
      >
        <ha-data-table
          .narrow=${this.narrow}
          .columns=${this._columns()}
          .data=${data}
          id=${CONF_BOX_NUMBER}
          .noDataText=${"No panels configured"}
          clickable
          @row-click=${this._handleRowClicked}
        ></ha-data-table>
        <ha-button slot="fab" size="l" @click=${this._createNew}>
          <ha-svg-icon slot="start" .path=${mdiPlus}></ha-svg-icon>
          Add Panel
        </ha-button>
      </hass-tabs-subpage>
    `;
  }

  private _handleRowClicked(ev) {
    const boxNumber = ev.detail.id;
    navigate(`${dynaliteRoute(ROUTE_EDIT_PANEL)}/${boxNumber}`);
  }

  private _columns = memoizeOne((): DataTableColumnContainer => {
    const columns: DataTableColumnContainer = {
      boxNumber: {
        title: "Box Number",
        main: true,
        sortable: true,
        hidden: false,
        filterable: false,
        direction: "asc",
        minWidth: "100px",
      },
      name: {
        title: "Name",
        sortable: true,
        hidden: false,
        filterable: false,
        flex: 2,
      },
    };
    return columns;
  });

  private _calculateData(): DataTableRowData[] {
    const panels = dynaliteGetPanels(this.dynalite.config);
    const data: DynalitePanelRowInfo[] = Object.keys(panels).map((box) => ({
      boxNumber: Number(box),
      name: panels[box].name || "",
    }));
    return data.sort((a, b) => a.boxNumber - b.boxNumber);
  }

  private _createNew() {
    navigate(`${dynaliteRoute(ROUTE_EDIT_PANEL)}/new`);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-panels": DynalitePanels;
  }
}
