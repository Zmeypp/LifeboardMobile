import { NativeModule, requireNativeModule } from "expo";

export type LifeBoardNotification = {
  notificationKey?: string | null;
  packageName: string;
  title?: string | null;
  text?: string | null;
  bigText?: string | null;
  postTime: number;
};

type LifeBoardNotificationsEvents = {
  onNotificationReceived: (
    notification: LifeBoardNotification
  ) => void;
};

declare class LifeboardNotificationsModule extends NativeModule<LifeboardNotificationsEvents> {
  getPendingNotifications(): Promise<LifeBoardNotification[]>;
  removePendingNotification(
    notificationKey: string | null | undefined,
    postTime: number
  ): Promise<boolean>;
  clearPendingNotifications(): Promise<boolean>;

  isNotificationAccessGranted(): Promise<boolean>;
}

export default requireNativeModule<LifeBoardNotificationsModule>(
  "LifeBoardNotifications"
);