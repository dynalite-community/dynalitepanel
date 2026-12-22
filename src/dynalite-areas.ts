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
import { CONF_DYNET_ID, ROUTE_EDIT, TEMPLATE_COVER, TEMPLATE_MANUAL, TEMPLATE_ROOM } from "./const";
import type { Dynalite, DynaliteAreaRowInfo } from "./common";
import { panelTabs, dynaliteRoute } from "./common";
import "@ha/layouts/hass-tabs-subpage";
import "@ha/components/data-table/ha-data-table";
import "@ha/components/ha-button";
import "@ha/components/ha-svg-icon";

@customElement("dynalite-areas")
export class DynaliteAreas extends LitElement {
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
          .columns=${this._columns(this.narrow)}
          .data=${data}
          id=${CONF_DYNET_ID}
          clickable
          @row-click=${this._handleRowClicked}
        ></ha-data-table>
        <ha-button slot="fab" size="l" @click=${this._createNew}>
          <ha-svg-icon slot="start" .path=${mdiPlus}></ha-svg-icon>
          Define New Area
        </ha-button>
      </hass-tabs-subpage>
    `;
  }

  private _handleRowClicked(ev) {
    const dynetId = ev.detail.id;
    navigate(`${dynaliteRoute(ROUTE_EDIT)}/${dynetId}`);
  }

  private _columns = memoizeOne((narrow: boolean): DataTableColumnContainer => {
    const columns: DataTableColumnContainer = {
      dynetId: {
        title: "Area Number",
        main: true,
        sortable: true,
        hidden: false,
        filterable: false,
        minWidth: "100px",
      },
      name: {
        title: "Name",
        sortable: true,
        hidden: false,
        filterable: false,
        flex: 2,
      },
      template: {
        title: "Behavior",
        sortable: true,
        hidden: narrow,
        filterable: false,
      },
      fade: {
        title: "Fade",
        sortable: true,
        hidden: narrow,
        filterable: false,
      },
      preset: {
        title: "Presets",
        sortable: true,
        hidden: narrow,
        filterable: false,
        flex: 2,
      },
      channel: {
        title: "Channels",
        sortable: true,
        hidden: narrow,
        filterable: false,
        flex: 2,
      },
    };
    return columns;
  });

  private _calculateData(): DataTableRowData[] {
    function calcSingleArea(areaNum: string, areaConfig: any): DynaliteAreaRowInfo {
      const templateNames = { room: TEMPLATE_ROOM, time_cover: TEMPLATE_COVER };
      return {
        name: areaConfig.name,
        dynetId: areaNum,
        template: areaConfig.template ? templateNames[areaConfig.template] : TEMPLATE_MANUAL,
        fade: areaConfig.fade,
        preset: areaConfig.preset ? Object.keys(areaConfig.preset).join(", ") : "-",
        channel: areaConfig.channel ? Object.keys(areaConfig.channel).join(", ") : "-",
      };
    }
    const areas = this.dynalite.config.area!;
    const areaNumbers = Object.keys(areas);
    const data = areaNumbers.map((area) => calcSingleArea(area, areas[area]));
    return data;
  }

  private _createNew() {
    navigate(`${dynaliteRoute(ROUTE_EDIT)}/new`);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-areas": DynaliteAreas;
  }
}
