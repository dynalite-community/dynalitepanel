import { mdiDevices, mdiPuzzle, mdiThermometer } from "@mdi/js";
import { BASE_URL, ROUTE_AREAS, ROUTE_GLOBAL_SETTINGS, ROUTE_PANELS } from "./const";

export interface DynaliteChannelData {
  name?: string;
  fade?: string;
  type?: string;
}

export interface DynalitePresetData {
  name?: string;
  fade?: string;
  level?: string;
}

export interface DynaliteAreaData {
  name?: string;
  template?: string;
  fade?: string;
  class?: string;
  duration?: string;
  tilt?: string;
  nodefault?: boolean;
  temperature?: string;
  channel?: Record<string, DynaliteChannelData>;
  preset?: Record<string, DynalitePresetData>;
  preset_select?: boolean;
  preset_scenes?: boolean;
  room_on?: string;
  room_off?: string;
  open?: string;
  close?: string;
  stop?: string;
  channel_cover?: string;
}

export interface DynaliteRoomData {
  room_on?: string;
  room_off?: string;
}

export interface DynaliteCoverData {
  open?: string;
  close?: string;
  stop?: string;
  channel_cover?: string;
  class?: string;
  duration?: string;
  tilt?: string;
}

export interface DynaliteTemplateData {
  room?: DynaliteRoomData;
  time_cover?: DynaliteCoverData;
}

export const DynaliteDefaultTemplates: DynaliteTemplateData = {
  room: { room_on: "1", room_off: "4" },
  time_cover: {
    open: "1",
    close: "2",
    stop: "4",
    channel_cover: "2",
    class: "blind",
    duration: "60",
    tilt: "3",
  },
};

export const enumeratedTemplates: string[][] = Object.entries(DynaliteDefaultTemplates)
  .map(([template, conf]) => Object.keys(conf).map((param) => [template, param]))
  .flat(1);

export interface DynalitePanelData {
  name?: string;
  device_code?: number | string;
  state_type?: number | string;
}

export type DynalitePanelDict = Record<string, DynalitePanelData>;

export interface DynaliteTemperatureData {
  device_code?: number | string;
  state_type?: number | string;
  // the integration also accepts a plain list of box numbers; the panel always saves a dict
  panel?: DynalitePanelDict | (number | string)[];
}

export interface DynaliteConfigData {
  host: string;
  port: string;
  name?: string;
  autodiscover?: boolean;
  default?: { fade?: string };
  active?: string;
  area?: Record<string, DynaliteAreaData>;
  preset?: Record<string, DynalitePresetData>;
  template?: DynaliteTemplateData;
  temperature?: DynaliteTemperatureData;
}

export interface DynaliteDefaultData {
  DEFAULT_NAME: string;
  DEVICE_CLASSES: string[];
  DEFAULT_PORT: string;
  // set by integrations that support panel temperature sensors
  TEMPERATURE?: boolean;
}

export interface Dynalite {
  config: DynaliteConfigData;
  default: DynaliteDefaultData;
  classSelection: string[][];
  completeConfig: Record<string, DynaliteConfigData>;
  entry_id: string;
}

export interface DynaliteConfigResponse {
  config: Record<string, DynaliteConfigData>;
  default: DynaliteDefaultData;
}

export interface DynaliteAreaRowInfo {
  // some things are modified (e.g. presets and channels presented as strings)
  dynetId: string;
  name?: string;
  template?: string;
  fade?: string;
  channel?: string;
  preset?: string;
}

export interface DynalitePanelRowInfo {
  boxNumber: number;
  name: string;
}

export function dynaliteRoute(route: string) {
  return `${BASE_URL}/${route}`;
}

const allPanelTabs = [
  {
    path: dynaliteRoute(ROUTE_AREAS),
    name: "Dynalite Areas",
    iconPath: mdiPuzzle,
    iconColor: "#2D338F",
    core: true,
  },
  {
    path: dynaliteRoute(ROUTE_GLOBAL_SETTINGS),
    name: "Global Settings",
    iconPath: mdiDevices,
    iconColor: "#2D338F",
    core: true,
  },
  {
    path: dynaliteRoute(ROUTE_PANELS),
    name: "Panels",
    iconPath: mdiThermometer,
    iconColor: "#2D338F",
    core: true,
  },
];

// The Panels tab only shows when the integration supports panel temperature sensors
export function panelTabs(dynalite: Dynalite) {
  return dynalite.default.TEMPERATURE
    ? allPanelTabs
    : allPanelTabs.filter((tab) => tab.path !== dynaliteRoute(ROUTE_PANELS));
}

export function dynaliteCopy<T>(src: T): T {
  return JSON.parse(JSON.stringify(src));
}

export function capitalizeFirst(val: string): string {
  if (!val) return "";
  return val[0].toUpperCase() + val.substring(1);
}

// Panels (temperature sensors) as a dict keyed by box number, also when configured as a list
export function dynaliteGetPanels(config: DynaliteConfigData): DynalitePanelDict {
  const panel = config.temperature?.panel;
  if (!panel) return {};
  if (Array.isArray(panel)) {
    const result: DynalitePanelDict = {};
    panel.forEach((box) => {
      result[String(box)] = {};
    });
    return result;
  }
  return dynaliteCopy(panel);
}

// Write the panels (and optionally the global temperature settings) back into the config,
// keeping all other temperature keys and omitting the temperature section if it is empty
export function dynaliteSaveTemperature(
  config: DynaliteConfigData,
  panels: DynalitePanelDict,
  settings?: { device_code?: number; state_type?: number },
): void {
  const temperature: DynaliteTemperatureData = { ...(config.temperature || {}) };
  if (settings) {
    (["device_code", "state_type"] as const).forEach((key) => {
      if (settings[key] === undefined) delete temperature[key];
      else temperature[key] = settings[key];
    });
  }
  if (Object.keys(panels).length) temperature.panel = panels;
  else delete temperature.panel;
  if (Object.keys(temperature).length) config.temperature = temperature;
  else delete config.temperature;
}
