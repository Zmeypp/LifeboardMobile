import { registerWebModule, NativeModule } from 'expo';

import { LifeboardNotificationsModuleEvents } from './LifeboardNotifications.types';

class LifeboardNotificationsModule extends NativeModule<LifeboardNotificationsModuleEvents> {
  PI = Math.PI;
  async setValueAsync(value: string): Promise<void> {
    this.emit('onChange', { value });
  }
  hello() {
    return 'Hello world! 👋';
  }
}

export default registerWebModule(LifeboardNotificationsModule, 'LifeboardNotificationsModule');
