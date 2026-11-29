export interface DemoParcel {
  id: string;
  name: string;
  crop: string;
  areaHectares: number;
  moistureIndex: string;
  status: "Optimal" | "Monitor" | "Scheduled";
}

export const DEMO_PARCELS: DemoParcel[] = [
  {
    id: "DEMO-P01",
    name: "North Ridge Plot",
    crop: "Winter Wheat",
    areaHectares: 18.4,
    moistureIndex: "42% (Demo)",
    status: "Optimal",
  },
  {
    id: "DEMO-P02",
    name: "Riverbend Terrace",
    crop: "Soybeans",
    areaHectares: 12.7,
    moistureIndex: "31% (Demo)",
    status: "Monitor",
  },
  {
    id: "DEMO-P03",
    name: "Meadow South",
    crop: "Cover Clover",
    areaHectares: 9.2,
    moistureIndex: "38% (Demo)",
    status: "Scheduled",
  },
];

export const DEMO_METRICS = [
  {
    label: "Managed Area (Demo)",
    value: "40.3 ha",
    note: "Sample geospatial extent",
  },
  {
    label: "Active Parcels (Demo)",
    value: "3 plots",
    note: "Static placeholder dataset",
  },
  {
    label: "External Integrations",
    value: "Not Connected",
    note: "No live satellite, weather, or IoT feeds",
  },
];
