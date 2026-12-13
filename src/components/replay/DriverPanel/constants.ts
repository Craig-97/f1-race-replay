/* One replay per page, so the panel and the tower rows controlling it can share fixed ids */
export const DRIVER_PANEL_ID = 'driver-panel';

export const towerRowId = (driver: number) => `tower-row-${driver}`;
