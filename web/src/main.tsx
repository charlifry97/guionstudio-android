import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './mobile.css';
import './skins.css';
import {applySkin, loadGlass, loadSkin} from './lib/skin';
import {installDeviceClass} from './lib/device';
import {installMobileDrawers} from './lib/mobileDrawers';
import {installMobilePopovers} from './lib/mobilePopovers';
import {installMobileChrome} from './lib/mobileChrome';

applySkin(loadSkin(), loadGlass());

// Móvil, tablet o escritorio: ajusta la interfaz antes de pintarla
installDeviceClass();

createRoot(document.getElementById('root')!).render(<App />);
installMobileDrawers();
installMobilePopovers();
installMobileChrome();
