import { DirigeraHub } from '../DirigeraHub.js';
import { PlatformAccessory, Service } from 'homebridge';
import { Device } from 'dirigera';
import { DirigeraPlatform } from '../DirigeraPlatform.js';
import { BlindsAttributes } from '../dirigera.js';
import { isNumber } from '../common.js';
import { DirigeraDevice } from './DirigeraDevice.js';

const isBlindState = (value: any): value is BlindsAttributes['blindsState'] =>
    value === 'stopped' || value === 'up' || value === 'down';

export class Blinds extends DirigeraDevice<BlindsAttributes> {

    static readonly create = async (platform: DirigeraPlatform, hub: DirigeraHub, accessory: PlatformAccessory, device: Device): Promise<Blinds> => {
        return new Blinds(platform, hub, accessory, device);
    }

    private readonly battery?: Service;

    private constructor(platform: DirigeraPlatform, hub: DirigeraHub, accessory: PlatformAccessory, device: Device) {
        super(platform, hub, accessory, device, accessory.getService(platform.Service.WindowCovering) ?? accessory.addService(platform.Service.WindowCovering));

        if (isNumber(device.attributes.batteryPercentage)) {
            this.battery = accessory.getService(platform.Service.Battery) ?? accessory.addService(platform.Service.Battery);
            this.battery.getCharacteristic(platform.Characteristic.BatteryLevel)
                .setValue(device.attributes.batteryPercentage)
                .onGet(() => this.device.attributes.batteryPercentage as number);
        }

        if (isBlindState(device.attributes.blindsState)) {

            this.service.getCharacteristic(platform.Characteristic.HoldPosition)
                .onSet(async () => {
                    const blindsState = 'stopped';
                    await hub.setDeviceAttributes(device.id, { blindsState } as BlindsAttributes);
                    device.attributes.blindsState = blindsState;
                });

            this.service.getCharacteristic(platform.Characteristic.PositionState)
                .setValue(this.positionState)
                .onGet(() => this.positionState);

            // device.attributes always holds the raw DIRIGERA values (0 = open, 100 = closed);
            // they're only inverted at the HomeKit boundary (HomeKit: 100 = open).
            this.service.getCharacteristic(platform.Characteristic.TargetPosition)
                .setValue(this.homeKitLevel(device.attributes.blindsTargetLevel))
                .onGet(() => {
                    this.assertAvailable();
                    return this.homeKitLevel(this.device.attributes.blindsTargetLevel);
                })
                .onSet(async value => {
                    this.assertAvailable();
                    const blindsTargetLevel = 100 - <number>value;
                    await hub.setDeviceAttributes(device.id, { blindsTargetLevel } as BlindsAttributes);
                    this.device.attributes.blindsTargetLevel = blindsTargetLevel;
                });

            this.service.getCharacteristic(platform.Characteristic.CurrentPosition)
                .setValue(this.homeKitLevel(device.attributes.blindsCurrentLevel))
                .onGet(() => {
                    this.assertAvailable();
                    return this.homeKitLevel(this.device.attributes.blindsCurrentLevel);
                });
        }
    }

    private homeKitLevel(level?: number) {
        return isNumber(level) ? Math.min(100, Math.max(0, 100 - level)) : 0;
    }

    private get positionState() {
        const C = this.platform.Characteristic.PositionState;
        const state = this.device.attributes.blindsState;
        return state === 'down' ? C.DECREASING : state === 'up' ? C.INCREASING : C.STOPPED;
    }

    update(attributes: BlindsAttributes) {
        const C = this.platform.Characteristic;
        if (isNumber(attributes.batteryPercentage) && this.battery) {
            this.device.attributes.batteryPercentage = attributes.batteryPercentage;
            this.battery.updateCharacteristic(C.BatteryLevel, attributes.batteryPercentage);
        }
        if (isNumber(attributes.blindsTargetLevel)) {
            this.device.attributes.blindsTargetLevel = attributes.blindsTargetLevel;
            this.service.updateCharacteristic(C.TargetPosition, this.homeKitLevel(attributes.blindsTargetLevel));
        }
        if (isNumber(attributes.blindsCurrentLevel)) {
            this.device.attributes.blindsCurrentLevel = attributes.blindsCurrentLevel;
            this.service.updateCharacteristic(C.CurrentPosition, this.homeKitLevel(attributes.blindsCurrentLevel));
        }
        if (isBlindState(attributes.blindsState)) {
            this.device.attributes.blindsState = attributes.blindsState;
            this.service.updateCharacteristic(C.PositionState, this.positionState);
        }
    }

    async close(){
    }
}