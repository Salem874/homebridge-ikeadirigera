import EventEmitter from 'events';
import { Logger } from 'homebridge';
import { createDirigeraClient, Device } from 'dirigera';
import { Availability } from './Availability.js';
import { clearTimeout } from 'timers';
import { ContextLogger, ILogger } from './Logger.js';
import { isNil } from './common.js';

type DirigeraClient = Awaited<ReturnType<typeof createDirigeraClient>>;

const HEARTBEAT_TIMEOUT = 10 * 1000;

export class DirigeraHub {

    static async create(config: DirigeraHub.Config, logger: Logger): Promise<DirigeraHub> {
        const gatewayIP = config.host;
        if (isNil(gatewayIP)) {
            throw new Error('Invalid hub configuration. Missing [host] setting');
        }
        if (isNil(config.token) || config.token === '') {
            throw new Error('No access token configured. Pair this hub using the plugin settings in the Homebridge UI (Press the Action Button when prompted).');
        }
        const accessToken = config.token;
        const client = await createDirigeraClient({
            gatewayIP: config.host,
            accessToken
        });
        const info = await client.hub.status();
        logger.debug(`hub info [${JSON.stringify(info)}]`);
        const hub = new DirigeraHub(config, info, client, logger);
        await hub.start();
        return hub;
    }

    readonly name: string;
    readonly config: DirigeraHub.Config;
    readonly logger: ILogger;

    private readonly info: DirigeraHub.Info;
    private readonly client: DirigeraClient;
    private readonly emitter = new EventEmitter();
    private readonly availability = new Availability();
    private heartbeatTimeout: any;
    private closed = false;


    private constructor(config: DirigeraHub.Config, info: DirigeraHub.Info, client: DirigeraClient, logger: Logger) {
        this.config = config;
        this.name = config.name || info.attributes.customName;
        this.info = info;
        this.client = client;
        this.logger = new ContextLogger(logger, this.name);
        this.availability.on('change', (available, error) => {
            this.emitter.emit('availability', { available, error: error && `${error}` });
        });
    }

    async start() {
        this.client.startListeningForUpdates(update => {
            this.availability.setAvailable(true);
            this.resetHeartbeat();
            switch (update.type) {
                case 'pong':
                    this.emitter.emit('pong');
                    break;
                case 'deviceStateChanged':
                    if (update.data.attributes || typeof update.data.isReachable === 'boolean') {
                        this.emitter.emit('deviceStateChanged', {
                            id: update.data.id,
                            isReachable: update.data.isReachable,
                            attributes: update.data.attributes
                        });
                    }
                    break;
                case 'deviceConfigurationChanged':
                    if (update.data && typeof update.data.isReachable === 'boolean') {
                        this.emitter.emit('deviceStateChanged', {
                            id: update.data.id,
                            isReachable: update.data.isReachable,
                            attributes: update.data.attributes
                        });
                    }
                    break;
                case 'deviceAdded':
                    if (update.data) {
                        this.emitter.emit('deviceAdded', update.data);
                    }
                    break;
                case 'deviceRemoved':
                    if (update.removedDeviceId) {
                        this.emitter.emit('deviceRemoved', {
                            deviceId: update.removedDeviceId.id,
                            type: update.removedDeviceId.type
                        });
                    }
                    break;
            }
        });
        await this.heartbeat();
    }

    on(event: 'availability', handler: (event: { available: boolean, error?: string }) => void): void;
    on(event: 'pong', handler: () => void): void;
    on(event: 'deviceStateChanged', handler: (event: DirigeraHub.DeviceStateChange) => void): void;
    on(event: 'deviceAdded', handler: (event: Device) => void)
    on(event: 'deviceRemoved', handler: (event: { deviceId: string, type: Device['deviceType'] }) => void);
    on(event: 'availability' | 'pong' | 'deviceStateChanged' | 'deviceAdded' | 'deviceRemoved', handler: (event: any) => void) {
        this.emitter.on(event, handler);
    }

    async close() {
        this.logger.info(`[hub][${this.name}] closing...`);
        this.closed = true;
        clearTimeout(this.heartbeatTimeout);
        this.client.stopListeningForUpdates();
        this.emitter.removeAllListeners();
    }

    get id() {
        return this.info.attributes.serialNumber;
    }

    get available() {
        return this.availability.available;
    }

    async listDevices(type?: Device['type']): Promise<Device[]> {
        const devices = await this.client.devices.list();
        return type ? devices.filter(device => device.type === type) : devices;
    }

    async identifyDevice(id: string): Promise<void> {
        try {
            await this.client.devices.startIdentifying({ id });
        } catch (error) {
            this.logger.error(`Failed to identify device [${id}]. ${error}`);
        }
    }

    async getDevice(id: string): Promise<Device | undefined> {
        try {
            return await this.client.devices.get({ id });
        } catch (error) {
            return undefined;
        }
    }

    async setDeviceAttributes(id: string, attributes: any) {
        await this.client.devices.setAttributes({
            id,
            attributes
        });
    }

    private async heartbeat() {
        try {
            await this.client.hub.status();
            this.availability.setAvailable(true);
            this.logger.debug('heartbeat [success]');
        } catch (error) {
            this.availability.setAvailable(false, `${error}`);
            this.logger.debug(`heartbeat [fail] ${error}`);
        } finally {
            this.resetHeartbeat();
        }
    }

    private resetHeartbeat() {
        if (this.closed) {
            return;
        }
        clearTimeout(this.heartbeatTimeout);
        this.heartbeatTimeout = setTimeout(() => this.heartbeat(), HEARTBEAT_TIMEOUT);
    }
}

export namespace DirigeraHub {

    export type Config = {
        host: string,
        token?: string,
        name?: string,
        exposeConfiguredDevicesOnly?: boolean,
        devices?: {
            [id: string]: DeviceConfig
        }
    };

    export type DeviceConfig = {
        expose?: boolean,
        asSwitch?: boolean, // only supported by: Light, Outlet
        asDoor?: boolean, // only supported by: openCloseSensor
        name?: string,
        type?: string,
        roomName?: string,
        model?: string,
        manufacturer?: string
    };

    export type Info = Awaited<ReturnType<DirigeraClient['hub']['status']>>;

    export type DeviceStateChange = {
        id: string,
        isReachable?: boolean,
        attributes?: any
    }
}

