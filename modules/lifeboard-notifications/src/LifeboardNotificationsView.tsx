import { requireNativeView } from 'expo';
import * as React from 'react';

import { LifeboardNotificationsViewProps } from './LifeboardNotifications.types';

const NativeView: React.ComponentType<LifeboardNotificationsViewProps> =
  requireNativeView('LifeboardNotifications');

export default function LifeboardNotificationsView(props: LifeboardNotificationsViewProps) {
  return <NativeView {...props} />;
}
