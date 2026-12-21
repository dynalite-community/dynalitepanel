import type { CSSResultGroup, TemplateResult } from "lit";
import { css, html, nothing } from "lit";
import { customElement, property, queryAll, state } from "lit/decorators";
import type { HomeAssistant, Route } from "@ha/types";
import { haStyle } from "@ha/resources/styles";
import { fireEvent } from "@ha/common/dom/fire_event";
import { navigate } from "@ha/common/navigate";
import {
  AREA_GENERAL_PARAMS,
  CONF_ADVANCED,
  CONF_AREA,
  CONF_CHANNEL,
  CONF_CHANNEL_COVER,
  CONF_CLASS,
  CONF_CLOSE,
  CONF_DURATION,
  CONF_DYNET_ID,
  CONF_FADE,
  CONF_LIGHT,
  CONF_NAME,
  CONF_NODEFAULT,
  CONF_OPEN,
  CONF_PRESET,
  CONF_PRESET_SCENES,
  CONF_PRESET_SELECT,
  ROOM_TEMPLATES,
  CONF_ROOM_OFF,
  CONF_ROOM_ON,
  CONF_STOP,
  CONF_TEMPERATURE,
  CONF_TEMPLATE,
  CONF_TILT,
  CONF_TILT_ENABLED,
  CONF_TIME_COVER,
  EVENT_CONFIG_CHANGED,
  ROOM_PARAMS,
  TEMPLATE_CHOICES,
  TEMPERATURE_ACTIVE,
  TEMPERATURE_PASSIVE,
  TIME_COVER_ADVANCED_PARAMS,
  TIME_COVER_GENERAL_PARAMS,
} from "./const";
import type { Dynalite, DynaliteAreaData, DynaliteChannelData, DynalitePresetData } from "./common";
import { dynaliteCopy, DynaliteDefaultTemplates, enumeratedTemplates, panelTabs } from "./common";
import type { DynaliteInput } from "./dynalite-input";
import {
  DynaliteBooleanInput,
  DynaliteDurationInput,
  DynaliteFadeInput,
  DynaliteIdInput,
  DynaliteSelectInput,
  DynaliteTextInput,
} from "./dynalite-input-settings";
import { DynaliteInputElement } from "./dynalite-input-element";
import "@ha/components/ha-button";
import "@ha/layouts/hass-tabs-subpage";
import "@ha/components/ha-card";
import "./dynalite-action-button";
import "./dynalite-preset-table";
import "./dynalite-channel-table";

// Every area setting this page edits; any other key is kept as stored
const EDITED_AREA_PARAMS = [
  CONF_CHANNEL,
  CONF_PRESET,
  ...AREA_GENERAL_PARAMS,
  ...ROOM_PARAMS,
  ...TIME_COVER_ADVANCED_PARAMS,
  CONF_PRESET_SELECT,
  CONF_PRESET_SCENES,
];

interface DynaliteEditAreaInputs {
  dynetId: string;
  name: string;
  template: string;
  class: string;
  duration: string;
  tiltEnabled: boolean;
  tilt: string;
  fade: string;
  nodefault: boolean;
  temperature: string;
  preset_select: boolean;
  preset_scenes: boolean;
  advanced: boolean;
  room_on: string;
  room_off: string;
  open: string;
  close: string;
  stop: string;
  channel_cover: string;
}

@customElement("dynalite-edit-area")
export class DynaliteEditArea extends DynaliteInputElement<DynaliteEditAreaInputs> {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public dynalite!: Dynalite;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public narrow = false;

  @property({ attribute: false }) public areaNumber!: string;

  @state() private _hasInitialized = false;

  @state() private _isNew = false;

  @state() private _channels: Record<string, DynaliteChannelData> = {};

  @state() private _presets: Record<string, DynalitePresetData> = {};

  @queryAll("dynalite-input") _inputElements?: DynaliteInput[];

  protected willUpdate(changedProperties: Map<string | number | symbol, unknown>): void {
    super.willUpdate(changedProperties);
    if (!this.dynalite) return;
    // re-initialize when the configuration is replaced (a rejected save was undone)
    if (changedProperties.has("dynalite")) this._hasInitialized = false;
    if (!this._hasInitialized) {
      this.helpers = { fade: `Default: ${this.dynalite.config.default?.fade}` };
      enumeratedTemplates.forEach(([template, param]) => {
        const defValue =
          this.dynalite.config.template![template][param] ||
          DynaliteDefaultTemplates[template][param];
        this.helpers![param] = `Default: ${defValue}`;
      });
      this.settings.class.selection(this.dynalite.classSelection);
      if (this.areaNumber && this.areaNumber in (this.dynalite.config.area || {})) {
        this._isNew = false;
        this.disabled = [CONF_DYNET_ID];
      } else {
        this._isNew = true;
        this.excluded = { dynetId: Object.keys(this.dynalite.config!.area!) };
      }
      const areaData: DynaliteAreaData = this.dynalite.config.area![this.areaNumber] || {};
      const calcTilt = parseFloat(
        CONF_TILT in areaData
          ? areaData.tilt!
          : CONF_TILT in this.dynalite.config.template!.time_cover!
            ? this.dynalite.config.template!.time_cover.tilt!
            : DynaliteDefaultTemplates.time_cover!.tilt!,
      );
      this.result = {
        dynetId: this.areaNumber || "",
        name: areaData.name || "",
        template: areaData.template || "",
        class:
          areaData.class ||
          this.dynalite.config.template?.time_cover?.class ||
          DynaliteDefaultTemplates.time_cover!.class!,
        duration: areaData.duration || "",
        tiltEnabled: calcTilt !== 0,
        tilt: areaData.tilt || "",
        fade: areaData.fade || "",
        nodefault: areaData.nodefault || false,
        temperature: areaData.temperature || "",
        preset_select: areaData.preset_select || false,
        // on unless turned off
        preset_scenes: areaData.preset_scenes !== false,
        advanced: enumeratedTemplates.some(
          ([_template, param]) => areaData[param] && !TIME_COVER_GENERAL_PARAMS.includes(param),
        ),
        room_on: areaData.room_on || "",
        room_off: areaData.room_off || "",
        open: areaData.open || "",
        close: areaData.close || "",
        stop: areaData.stop || "",
        channel_cover: areaData.channel_cover || "",
      };
      this._channels = JSON.parse(JSON.stringify(areaData.channel || {}));
      this._presets = JSON.parse(JSON.stringify(areaData.preset || {}));
      this._hasInitialized = true;
    }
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
                  @dynalite-action-button=${this._deleteArea}
                  param=${this.areaNumber}
                  label="Area"
                ></dynalite-action-button>
              </span>`
        }
        <div class="content">
          <ha-card outlined>
            <div class="card-content">
              <h1>${this._isNew ? html`New Area` : html`Edit Area ${this.areaNumber}`}</h1>
              <h2>Area Settings</h2>
              ${this.genInputElement(CONF_DYNET_ID)} ${this.genInputElement(CONF_NAME)}
              ${this.genInputElement(CONF_TEMPLATE)}
              ${
                this.result.template === CONF_TIME_COVER
                  ? html`
                      ${this.genInputElement(CONF_CLASS)} ${this.genInputElement(CONF_DURATION)}
                      ${this.genInputElement(CONF_TILT_ENABLED)}
                      ${this.result.tiltEnabled ? this.genInputElement(CONF_TILT) : nothing}
                    `
                  : nothing
              }
              ${
                this.result.template === CONF_LIGHT
                  ? html`${this.genInputElement(CONF_PRESET_SELECT)}
                    ${this.genInputElement(CONF_PRESET_SCENES)}`
                  : nothing
              }
              ${this.genInputElement(CONF_FADE)} ${this.genInputElement(CONF_NODEFAULT)}
              ${this.genInputElement(CONF_TEMPERATURE)}
              <h2>Area Specific Presets</h2>
              <dynalite-preset-table
                .hass=${this.hass}
                .narrow=${this.narrow}
                .route=${this.route}
                .presets=${this._presets || {}}
                default-fade=${
                  this.result.fade !== "" ? this.result.fade : this.dynalite.config.default!.fade!
                }
                @dynalite-table=${this._onDynaliteTableEvent}
              ></dynalite-preset-table>
              <h2>Area Specific Channels</h2>
              <dynalite-channel-table
                .hass=${this.hass}
                .narrow=${this.narrow}
                .route=${this.route}
                .channels=${this._channels || {}}
                default-fade=${
                  this.result.fade !== "" ? this.result.fade : this.dynalite.config.default!.fade!
                }
                @dynalite-table=${this._onDynaliteTableEvent}
              ></dynalite-channel-table>
              ${
                ROOM_TEMPLATES.includes(this.result.template) ||
                this.result.template === CONF_TIME_COVER
                  ? html`<h2>Area Specific Behavior</h2>
                      ${this.genInputElement(CONF_ADVANCED)}
                      ${
                        this.result.advanced
                          ? ROOM_TEMPLATES.includes(this.result.template)
                            ? html`${this.genInputElement(CONF_ROOM_ON)}
                              ${this.genInputElement(CONF_ROOM_OFF)}`
                            : this.result.template === CONF_TIME_COVER
                              ? html`${this.genInputElement(CONF_OPEN)}
                                ${this.genInputElement(CONF_CLOSE)}
                                ${this.genInputElement(CONF_STOP)}
                                ${this.genInputElement(CONF_CHANNEL_COVER)}`
                              : nothing
                          : nothing
                      }`
                  : nothing
              }
            </div>
            <div class="card-actions">
              <ha-button @click=${this._save} .disabled=${!canSave}>Save</ha-button>
            </div>
          </ha-card>
        </div>
      </hass-tabs-subpage>
    `;
  }

  private _onDynaliteTableEvent(_ev: CustomEvent) {
    this.hasElementChanged = true;
    this.requestUpdate();
  }

  private _save() {
    // fill complete and send update signal
    // Start from the stored area without the settings this page edits, so
    // settings it doesn't know about (from a newer integration) are kept.
    const res: DynaliteAreaData = dynaliteCopy(
      this.dynalite.config.area![this.result.dynetId] || {},
    );
    EDITED_AREA_PARAMS.forEach((param) => delete res[param]);
    res.channel = dynaliteCopy(this._channels);
    res.preset = dynaliteCopy(this._presets);
    AREA_GENERAL_PARAMS.forEach((param) => {
      if (this.result[param]) res[param] = this.result[param];
    });
    if (this.result.template === CONF_LIGHT && this.result.preset_select) res.preset_select = true;
    if (this.result.template === CONF_LIGHT && !this.result.preset_scenes) {
      res.preset_scenes = false;
    }
    if (this.result.template) {
      if (ROOM_TEMPLATES.includes(this.result.template) && this.result.advanced) {
        ROOM_PARAMS.forEach((param) => {
          if (this.result[param]) res[param] = this.result[param];
        });
      }
      if (this.result.template === CONF_TIME_COVER) {
        const params = this.result.advanced
          ? TIME_COVER_ADVANCED_PARAMS
          : TIME_COVER_GENERAL_PARAMS;
        params.forEach((param) => {
          if (this.result[param]) res[param] = this.result[param];
        });
        if (!this.result.tiltEnabled) res.tilt = "0";
      }
    }
    this.dynalite.config.area![this.result.dynetId] = res;
    this.hasElementChanged = false;
    fireEvent(this, EVENT_CONFIG_CHANGED, { value: true });
    this.requestUpdate();
  }

  private _deleteArea(ev) {
    const areaNumber = ev.detail;
    delete this.dynalite.config.area![areaNumber];
    fireEvent(this, EVENT_CONFIG_CHANGED, { value: true });
    navigate("/dynalite/areas");
  }

  protected result: DynaliteEditAreaInputs = {
    dynetId: "",
    name: "",
    template: "",
    class: "",
    duration: "",
    tiltEnabled: false,
    tilt: "",
    fade: "",
    nodefault: false,
    temperature: "",
    preset_select: false,
    preset_scenes: true,
    advanced: false,
    room_on: "",
    room_off: "",
    open: "",
    close: "",
    stop: "",
    channel_cover: "",
  };

  protected settings = {
    dynetId: DynaliteIdInput(CONF_DYNET_ID, CONF_AREA)
      .heading("Number")
      .desc("Dynalite area number (1-255)")
      .required(),
    name: DynaliteTextInput(CONF_NAME)
      .heading("Area Name")
      .desc("Usually a room or a function")
      .required(),
    template: DynaliteSelectInput(CONF_TEMPLATE)
      .heading("Area Behavior")
      .desc("Configure specific area behaviors")
      .selection(TEMPLATE_CHOICES),
    class: DynaliteSelectInput(CONF_CLASS).heading("Type").desc("Blind type"),
    duration: DynaliteDurationInput(CONF_DURATION)
      .heading("Open/Close Duration")
      .desc("Time in seconds to open this blind"),
    tiltEnabled: DynaliteBooleanInput(CONF_TILT_ENABLED)
      .heading("Enable Tilt")
      .desc("Enable tilt for this blind"),
    tilt: DynaliteDurationInput(CONF_TILT)
      .heading("Tilt Duration")
      .desc("Time in seconds to open this tilt"),
    fade: DynaliteFadeInput(CONF_FADE)
      .heading("Fade Time")
      .desc("Default fade for this area (seconds)"),
    preset_select: DynaliteBooleanInput(CONF_PRESET_SELECT)
      .heading("Preset Control")
      .desc("Also add a control to pick any of the area's presets (e.g. a dimmer level)"),
    preset_scenes: DynaliteBooleanInput(CONF_PRESET_SCENES)
      .heading("Preset Scenes")
      .desc("Add a scene for each named preset other than on and off, e.g. for voice"),
    nodefault: DynaliteBooleanInput(CONF_NODEFAULT)
      .heading("Ignore Default Presets")
      .desc("Do not use the globally configured presets"),
    temperature: DynaliteSelectInput(CONF_TEMPERATURE)
      .heading("Temperature Sensor")
      .desc("Passive: only use the reports panels send. Active: also ask every 5 minutes")
      .selection([
        ["", "Off"],
        [TEMPERATURE_PASSIVE, "Passive"],
        [TEMPERATURE_ACTIVE, "Active"],
      ]),
    advanced: DynaliteBooleanInput(CONF_ADVANCED)
      .heading("Area-specific Behaviors")
      .desc("Advanced only"),
    room_on: DynaliteIdInput(CONF_ROOM_ON, CONF_PRESET)
      .heading("Turn On")
      .desc("Preset that turns this area on"),
    room_off: DynaliteIdInput(CONF_ROOM_OFF, CONF_PRESET)
      .heading("Turn Off")
      .desc("Preset that turns this area off"),
    open: DynaliteIdInput(CONF_OPEN, CONF_PRESET).heading("Open").desc("Preset to open this blind"),
    close: DynaliteIdInput(CONF_CLOSE, CONF_PRESET)
      .heading("Close")
      .desc("Preset to close this blind"),
    stop: DynaliteIdInput(CONF_STOP, CONF_PRESET).heading("Stop").desc("Preset to stop this blind"),
    channel_cover: DynaliteIdInput(CONF_CHANNEL_COVER, CONF_CHANNEL)
      .heading("Controlling channel")
      .desc("Channel number to control this blind"),
  };

  static get styles(): CSSResultGroup {
    return [
      haStyle,
      css`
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
    "dynalite-edit-area": DynaliteEditArea;
  }
}
