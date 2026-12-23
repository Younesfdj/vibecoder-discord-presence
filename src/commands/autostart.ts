import { autostartLoaded, disableAutostart, enableAutostart } from '../core/autostart';

export async function autostart([action = 'status']: string[] = []): Promise<void> {
  if (process.platform !== 'darwin') throw new Error('Auto-start is supported on macOS.');
  switch (action) {
    case 'enable':
      enableAutostart();
      console.log('Auto-start enabled. Vibecoder watches for Discord Desktop after you log in.');
      break;
    case 'disable':
      disableAutostart();
      console.log('Auto-start disabled. Installed coding hooks can still start Vibecoder.');
      break;
    case 'status':
      console.log(autostartLoaded() ? 'Auto-start enabled' : 'Auto-start disabled');
      break;
    default:
      throw new Error('Usage: vdp autostart [enable|disable|status]');
  }
}
