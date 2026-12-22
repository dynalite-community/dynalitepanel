import { ContextProvider } from "@lit/context";
import type { PropertyValues, TemplateResult, nothing } from "lit";
import { html } from "lit";
import { customElement, property, state } from "lit/decorators";
import { applyThemesOnElement } from "@ha/common/dom/apply_themes_on_element";
import { listenMediaQuery } from "@ha/common/dom/media_query";
import { narrowViewportContext } from "@ha/data/context";
import { makeDialogManager } from "@ha/dialogs/make-dialog-manager";
import { showAlertDialog } from "@ha/dialogs/generic/show-dialog-box";
import { contextMixin } from "@ha/state/context-mixin";
import { HassBaseEl } from "@ha/state/hass-base-mixin";
import type { HomeAssistant, Route } from "@ha/types";
import {
  CONF_ACTIVE_OFF,
  EVENT_CONFIG_CHANGED,
  TIME_COVER_GENERAL_PARAMS,
  WS_GET_CONFIG,
  WS_SAVE_CONFIG,
} from "./const";
import type { Dynalite, DynaliteConfigData, DynaliteConfigResponse } from "./common";
import { capitalizeFirst, dynaliteCopy, DynaliteDefaultTemplates } from "./common";
import "./dynalite-router";
import "@ha/layouts/hass-loading-screen";
import "@ha/resources/append-ha-style";

@customElement("dynalite-panel")
class DynalitePanel extends contextMixin(HassBaseEl) {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public narrow = false;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public dynalite!: Dynalite;

  @state() private _activeEntry?: string;

  // Home Assistant's components read the viewport, translations and more from Lit contexts,
  // which don't cross into this panel's iframe, so the panel provides them itself
  // (contextMixin for those derived from hass).
  private _narrowViewportProvider = new ContextProvider(this, {
    context: narrowViewportContext,
    initialValue: this.narrow,
  });

  public connectedCallback() {
    super.connectedCallback();
    this.addEventListener(EVENT_CONFIG_CHANGED, this._updateDynalite);
  }

  protected firstUpdated(changedProps: PropertyValues<this>) {
    super.firstUpdated(changedProps);
    makeDialogManager(this);
    // "Auto" dark mode follows the browser, so follow its changes too
    listenMediaQuery("(prefers-color-scheme: dark)", () => this._applyTheme());
  }

  public disconnectedCallback() {
    this.removeEventListener(EVENT_CONFIG_CHANGED, this._updateDynalite);
    super.disconnectedCallback();
  }

  private _loadingConfig = false;

  // The configuration Home Assistant last accepted for each gateway, to undo a rejected save
  private _savedConfig: Record<string, DynaliteConfigData> = {};

  protected willUpdate(changedProps: PropertyValues<this>): void {
    super.willUpdate(changedProps);
    if (changedProps.has("narrow")) {
      this._narrowViewportProvider.setValue(this.narrow);
    }
    if (changedProps.has("hass") && this.hass) {
      if (!changedProps.get("hass")) {
        // connects the contexts provided by contextMixin
        this.hassConnected();
      }
      const oldHass = changedProps.get("hass");
      if (
        !oldHass ||
        oldHass.themes !== this.hass.themes ||
        oldHass.selectedTheme !== this.hass.selectedTheme
      ) {
        this._applyTheme();
      }
      this._updateHass(this.hass);
      // dialogs opened from the panel only get hass updates through this
      this.hassChanged(this.hass, changedProps.get("hass"));
    }
    // hass changes with every state change in Home Assistant, so only ask
    // for the config once, not again on each update while the reply is
    // on its way. A failed request is retried on the next update.
    if (this.hass && !this.dynalite && !this._loadingConfig) {
      this._loadingConfig = true;
      this._getDynaliteConfig().finally(() => {
        this._loadingConfig = false;
      });
    }
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.hass || !this.dynalite) {
      return html`<hass-loading-screen></hass-loading-screen>`;
    }
    return html`
      <dynalite-router
        .hass=${this.hass}
        .dynalite=${this.dynalite}
        .route=${this.route}
        .narrow=${this.narrow}
      ></dynalite-router>
    `;
  }

  // The panel runs in an iframe, so Home Assistant's theme (including dark
  // mode) doesn't reach it: apply the user's theme to the iframe's document.
  private _applyTheme(): void {
    if (!this.hass?.themes) {
      return;
    }
    const themes = this.hass.themes;
    applyThemesOnElement(
      document.documentElement,
      themes,
      this.hass.selectedTheme?.theme ||
        (themes.darkMode && themes.default_dark_theme
          ? themes.default_dark_theme
          : themes.default_theme),
      { ...this.hass.selectedTheme, dark: themes.darkMode },
      true,
    );
    document.body.style.backgroundColor = "var(--primary-background-color)";
    document.body.style.color = "var(--primary-text-color)";
  }

  private async _getDynaliteConfig(): Promise<void> {
    const resp: DynaliteConfigResponse = await this.hass.connection.sendMessagePromise({
      type: WS_GET_CONFIG,
    });
    if (resp) {
      const completeConfig = resp.config;
      this._savedConfig = dynaliteCopy(completeConfig);
      if (!this._activeEntry) {
        this._activeEntry = Object.keys(completeConfig)[0];
      }
      this.dynalite = {
        config: this._processDynaliteConfig(completeConfig, this._activeEntry),
        default: resp.default,
        classSelection: resp.default.DEVICE_CLASSES.map((devClass) => [
          devClass,
          capitalizeFirst(devClass),
        ]),
        completeConfig: completeConfig,
        entry_id: this._activeEntry,
      };
    }
  }

  private _processDynaliteConfig(
    completeConfig: Record<string, DynaliteConfigData>,
    entry_id: string,
  ): DynaliteConfigData {
    const curConfig = completeConfig[entry_id];
    if (!curConfig.area) curConfig.area = {};
    if (!curConfig.autodiscover) curConfig.autodiscover = false;
    if (!curConfig.default || !curConfig.default.fade) {
      curConfig.default = { fade: "0" };
    }
    if (!curConfig.active) curConfig.active = CONF_ACTIVE_OFF;
    if (!curConfig.template) curConfig.template = {};
    Object.keys(DynaliteDefaultTemplates).forEach((template) => {
      if (!curConfig.template![template]) curConfig.template![template] = {};
    });
    TIME_COVER_GENERAL_PARAMS.forEach((param) => {
      if (!(param in curConfig.template!.time_cover!)) {
        curConfig.template!.time_cover![param] = DynaliteDefaultTemplates.time_cover![param];
      }
    });
    return curConfig;
  }

  private async _updateDynalite(ev: Event) {
    const shouldSave = (ev as CustomEvent).detail.value;
    this._activeEntry = this.dynalite.entry_id;
    this.dynalite.config = this._processDynaliteConfig(
      this.dynalite.completeConfig,
      this._activeEntry,
    );
    if (shouldSave) {
      const entryId = this._activeEntry;
      const config = dynaliteCopy(this.dynalite.config);
      let error: string | undefined;
      try {
        const resp: { error?: boolean } | null = await this.hass.connection.sendMessagePromise({
          type: WS_SAVE_CONFIG,
          entry_id: entryId,
          config,
        });
        if (resp?.error) error = "the Dynalite gateway no longer exists";
      } catch (err: unknown) {
        error = (err as { message?: string })?.message || String(err);
      }
      if (!error) {
        this._savedConfig[entryId] = config;
        return;
      }
      // The pages change the configuration before saving it, so undo the rejected change,
      // or every later save would send it again and be rejected too
      this.dynalite.completeConfig[entryId] = dynaliteCopy(this._savedConfig[entryId]);
      if (this.dynalite.entry_id === entryId) {
        this.dynalite = {
          ...this.dynalite,
          config: this._processDynaliteConfig(this.dynalite.completeConfig, entryId),
        };
      }
      showAlertDialog(this, {
        title: "Changes not saved",
        text: `Home Assistant rejected the changes: ${error}. They were undone.`,
        warning: true,
      });
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "dynalite-panel": DynalitePanel;
  }
}
