import type { Device, Light, Blinds, OpenCloseSensor, Outlet, EnvironmentSensor, WaterSensor, MotionSensor } from 'dirigera';

// dirigera >= 2 only exposes device types from the package root (deep imports are blocked by
// its `exports` map) and ships types for every device we support. The attribute types are derived here.
export type XDevice = Device;
export type CommonDeviceAttributes = Device['attributes'];
export type LightAttributes = Light['attributes'];
export type BlindsAttributes = Blinds['attributes'];
export type OpenCloseSensorAttributes = OpenCloseSensor['attributes'];
export type OutletAttributes = Outlet['attributes'];
export type EnvironmentSensorAttributes = EnvironmentSensor['attributes'];
export type WaterSensorAttributes = WaterSensor['attributes'];
export type XMotionSensorAttributes = MotionSensor['attributes'];
export type { WaterSensor, MotionSensor };
export type SwitchAttributes = Outlet['attributes'] | Light['attributes'];
