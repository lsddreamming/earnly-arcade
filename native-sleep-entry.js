import { Capacitor, registerPlugin } from '@capacitor/core';
const plugin = registerPlugin('EarnlySleep');
window.EarnlySleepNative = Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('EarnlySleep') ? {
  plugin, fileURL: path => Capacitor.convertFileSrc(path)
} : null;
