import * as React from 'react';

import { LifeboardNotificationsViewProps } from './LifeboardNotifications.types';

export default function LifeboardNotificationsView(props: LifeboardNotificationsViewProps) {
  return (
    <div>
      <iframe
        style={{ flex: 1 }}
        src={props.url}
        onLoad={() => props.onLoad({ nativeEvent: { url: props.url } })}
      />
    </div>
  );
}
